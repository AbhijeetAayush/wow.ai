"""
Modal worker for mashup generation.
Uses YouTube audio source, stem separation, analysis, and mix rendering.
"""

from __future__ import annotations

import json
import math
import os
import tempfile
import subprocess
from typing import Dict, Any, List, Optional, Tuple

import modal


APP_NAME = "wow-mashup-worker"
DEFAULT_SEGMENT_SECONDS = 20
MAX_OUTPUT_SECONDS = 240

image = (
    modal.Image.debian_slim()
    .apt_install("ffmpeg")
    .run_commands("python -m pip install --upgrade pip setuptools wheel cython")
    .pip_install_from_requirements("backend/mashup_worker/requirements.txt")
    .run_commands("python -m pip install --no-build-isolation madmom==0.16.1")
)

app = modal.App(APP_NAME, image=image)


def _get_env(name: str, default: str = "") -> str:
    return os.getenv(name, default)


def _supabase():
    from supabase import create_client

    return create_client(_get_env("SUPABASE_URL"), _get_env("SUPABASE_KEY"))


def _update_job(job_id: str, updates: Dict[str, Any]) -> None:
    supabase = _supabase()
    supabase.table("mashup_jobs").update(updates).eq("id", job_id).execute()


def _get_job(job_id: str) -> Dict[str, Any]:
    supabase = _supabase()
    res = supabase.table("mashup_jobs").select("*").eq("id", job_id).execute()
    if not res.data:
        raise RuntimeError("Mashup job not found")
    return res.data[0]


def _upsert_track_metadata(deezer_id: str, track_name: str, artist_name: str, metadata: Dict[str, Any]) -> None:
    supabase = _supabase()
    payload = {
        "deezer_id": deezer_id,
        "track_name": track_name,
        "artist_name": artist_name,
        "metadata": metadata,
    }
    supabase.table("track_metadata").upsert(payload, on_conflict="deezer_id").execute()


def _get_track_by_deezer_id(deezer_id: str) -> Dict[str, Any]:
    import requests

    url = f"https://api.deezer.com/track/{deezer_id}"
    res = requests.get(url, timeout=20)
    res.raise_for_status()
    data = res.json()
    return {
        "track_name": data.get("title") or "",
        "artist_name": (data.get("artist") or {}).get("name") or "",
    }


def _get_youtube_video_id(track_name: str, artist_name: str) -> Optional[str]:
    import requests

    api_key = _get_env("YOUTUBE_API_KEY")
    if not api_key:
        return None
    query = f"{track_name} {artist_name}".strip()
    params = {
        "part": "snippet",
        "q": query,
        "type": "video",
        "maxResults": 1,
        "key": api_key,
    }
    res = requests.get("https://www.googleapis.com/youtube/v3/search", params=params, timeout=20)
    res.raise_for_status()
    data = res.json()
    items = data.get("items") or []
    if not items:
        return None
    return items[0]["id"]["videoId"]


def _download_youtube_audio(video_id: str, out_dir: str) -> str:
    url = f"https://www.youtube.com/watch?v={video_id}"
    out_template = os.path.join(out_dir, "audio.%(ext)s")
    cmd = [
        "yt-dlp",
        "-x",
        "--audio-format",
        "wav",
        "-o",
        out_template,
        "--no-playlist",
        url,
    ]
    subprocess.run(cmd, check=True)
    return os.path.join(out_dir, "audio.wav")


def _separate_stems(audio_path: str, out_dir: str) -> Tuple[Optional[str], Optional[str]]:
    """
    Returns (vocals_path, instrumental_path) if separation succeeds.
    """
    model_name = "htdemucs_ft"
    target_dir = os.path.join(out_dir, "stems")
    use_mdx = _get_env("MASHUP_USE_MDX", "0") == "1"
    try:
        if use_mdx:
            try:
                cmd = ["python", "-m", "mdx_net", "--input", audio_path, "--output", target_dir]
                subprocess.run(cmd, check=True)
            except Exception:
                pass
        cmd = [
            "demucs",
            "-n",
            model_name,
            "--two-stems",
            "vocals",
            "-o",
            target_dir,
            audio_path,
        ]
        subprocess.run(cmd, check=True)
        base = os.path.splitext(os.path.basename(audio_path))[0]
        stem_dir = os.path.join(target_dir, model_name, base)
        vocals = os.path.join(stem_dir, "vocals.wav")
        instrumental = os.path.join(stem_dir, "no_vocals.wav")
        if os.path.exists(vocals) and os.path.exists(instrumental):
            return vocals, instrumental
    except Exception:
        pass
    return None, None


def _estimate_bpm(y: "np.ndarray", sr: int) -> float:
    import numpy as np
    import librosa
    try:
        import madmom

        proc = madmom.features.beats.RNNBeatProcessor()
        act = proc(y)
        tracker = madmom.features.beats.BeatTrackingProcessor(fps=100)
        beats = tracker(act)
        if len(beats) >= 2:
            intervals = np.diff(beats)
            return float(60.0 / np.median(intervals))
    except Exception:
        pass
    tempo, _ = librosa.beat.beat_track(y=y, sr=sr)
    return float(tempo) if tempo else 120.0


def _estimate_downbeats(y: "np.ndarray") -> List[float]:
    try:
        import madmom

        proc = madmom.features.downbeats.RNNDownBeatProcessor()
        act = proc(y)
        tracker = madmom.features.downbeats.DBNDownBeatTrackingProcessor(beats_per_bar=[4])
        downbeats = tracker(act)
        return [float(t) for t, beat in downbeats if int(beat) == 1]
    except Exception:
        return []


def _estimate_key(y: "np.ndarray", sr: int) -> str:
    import numpy as np
    import librosa
    chroma = librosa.feature.chroma_cqt(y=y, sr=sr)
    avg = chroma.mean(axis=1)
    keys = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
    return keys[int(np.argmax(avg))]


def _select_segment(y: "np.ndarray", sr: int, segment_seconds: int = DEFAULT_SEGMENT_SECONDS) -> Tuple[int, int]:
    import numpy as np
    import librosa
    total_seconds = len(y) / sr
    if total_seconds <= segment_seconds:
        return 0, len(y)
    try:
        from pychorus import find_and_output_chorus

        start_time = find_and_output_chorus(y, sr)
        if isinstance(start_time, (int, float)) and start_time >= 0:
            start = int(start_time * sr)
            end = min(len(y), start + int(segment_seconds * sr))
            return start, end
    except Exception:
        pass
    hop = 512
    frame_len = 2048
    energy = None
    try:
        import essentia.standard as es

        energies = []
        for frame in es.FrameGenerator(y, frameSize=frame_len, hopSize=hop):
            energies.append(es.Energy()(frame))
        energy = np.array(energies)
    except Exception:
        pass
    if energy is None or energy.size == 0:
        energy = librosa.feature.rms(y=y, frame_length=frame_len, hop_length=hop)[0]
    if energy.size == 0:
        mid_start = int(((total_seconds / 2) - (segment_seconds / 2)) * sr)
        return mid_start, mid_start + int(segment_seconds * sr)
    peak_frame = int(np.argmax(energy))
    peak_time = peak_frame * hop / sr
    start_time = max(0.0, peak_time - (segment_seconds / 2))
    start = int(start_time * sr)
    end = min(len(y), start + int(segment_seconds * sr))
    return start, end


def _detect_chorus_start(y: np.ndarray, sr: int) -> Optional[float]:
    try:
        from pychorus import find_and_output_chorus

        start_time = find_and_output_chorus(y, sr)
        if isinstance(start_time, (int, float)) and start_time >= 0:
            return float(start_time)
    except Exception:
        pass
    return None


def _time_stretch(y: "np.ndarray", rate: float) -> "np.ndarray":
    import librosa
    if rate <= 0:
        return y
    try:
        from pytsmod import wsola

        return wsola(y, rate)
    except Exception:
        return librosa.effects.time_stretch(y, rate)


def _normalize_audio(y: "np.ndarray") -> "np.ndarray":
    import numpy as np
    peak = np.max(np.abs(y)) or 1.0
    return (y / peak) * 0.9


def _mix_segments(segments: List["np.ndarray"]) -> "np.ndarray":
    import numpy as np
    if not segments:
        return np.array([], dtype=np.float32)
    max_len = max(len(s) for s in segments)
    mix = np.zeros(max_len, dtype=np.float32)
    for s in segments:
        mix[: len(s)] += s
    mix /= max(1, len(segments))
    return _normalize_audio(mix)


def _compute_energy_curve(y: "np.ndarray", hop: int = 512, frame_len: int = 2048) -> List[float]:
    import numpy as np
    import librosa
    try:
        import essentia.standard as es

        energies = []
        for frame in es.FrameGenerator(y, frameSize=frame_len, hopSize=hop):
            energies.append(es.Energy()(frame))
        return [float(v) for v in energies[:2000]]
    except Exception:
        rms = librosa.feature.rms(y=y, frame_length=frame_len, hop_length=hop)[0]
        return [float(v) for v in rms[:2000]]


def _align_to_reference(ref: "np.ndarray", target: "np.ndarray", max_shift: int = 44100) -> "np.ndarray":
    import numpy as np
    """
    Rough alignment using cross-correlation (fast-align-audio style).
    """
    if ref.size == 0 or target.size == 0:
        return target
    ref_slice = ref[: max_shift]
    tgt_slice = target[: max_shift]
    corr = np.correlate(tgt_slice, ref_slice, mode="full")
    shift = np.argmax(corr) - (len(ref_slice) - 1)
    if shift > 0:
        return np.pad(target, (shift, 0))[: len(target)]
    if shift < 0:
        return target[-shift:]
    return target

def _apply_mastering(in_path: str, out_path: str) -> str:
    ref = _get_env("MASHUP_REFERENCE_WAV")
    if not ref or not os.path.exists(ref):
        return in_path
    try:
        import matchering as mg

        mg.process(target=in_path, reference=ref, results=out_path)
        return out_path
    except Exception:
        return in_path


def _stem_cache_keys(deezer_id: str) -> Tuple[str, str]:
    prefix = _get_env("MASHUP_OUTPUT_PREFIX", "mashups/")
    return (
        f"{prefix}stems/{deezer_id}/vocals.wav",
        f"{prefix}stems/{deezer_id}/instrumental.wav",
    )


def _download_stems_from_s3(deezer_id: str, out_dir: str) -> Tuple[Optional[str], Optional[str]]:
    import boto3

    bucket = _get_env("MASHUP_OUTPUT_BUCKET")
    if not bucket:
        return None, None
    region = _get_env("MASHUP_OUTPUT_REGION")
    s3 = boto3.client("s3", region_name=region or None)
    vocals_key, instr_key = _stem_cache_keys(deezer_id)
    try:
        vocals_path = os.path.join(out_dir, "vocals.wav")
        instr_path = os.path.join(out_dir, "instrumental.wav")
        s3.download_file(bucket, vocals_key, vocals_path)
        s3.download_file(bucket, instr_key, instr_path)
        return vocals_path, instr_path
    except Exception:
        return None, None


def _upload_stems_to_s3(deezer_id: str, vocals_path: str, instrumental_path: str) -> None:
    import boto3

    bucket = _get_env("MASHUP_OUTPUT_BUCKET")
    if not bucket:
        return
    region = _get_env("MASHUP_OUTPUT_REGION")
    s3 = boto3.client("s3", region_name=region or None)
    vocals_key, instr_key = _stem_cache_keys(deezer_id)
    try:
        s3.upload_file(vocals_path, bucket, vocals_key, ExtraArgs={"ContentType": "audio/wav"})
        s3.upload_file(instrumental_path, bucket, instr_key, ExtraArgs={"ContentType": "audio/wav"})
    except Exception:
        pass


def _upload_to_s3(local_path: str, key: str) -> str:
    import boto3

    bucket = _get_env("MASHUP_OUTPUT_BUCKET")
    region = _get_env("MASHUP_OUTPUT_REGION")
    if not bucket:
        raise RuntimeError("MASHUP_OUTPUT_BUCKET not configured")
    s3 = boto3.client("s3", region_name=region or None)
    s3.upload_file(local_path, bucket, key, ExtraArgs={"ContentType": "audio/mpeg"})
    return f"https://{bucket}.s3.amazonaws.com/{key}"


@app.function(timeout=3600, secrets=[modal.Secret.from_name("wow-mashup-secrets")])
def process_job(job_id: str) -> None:
    import numpy as np
    import librosa
    import soundfile as sf

    job = _get_job(job_id)
    config = job.get("config") or {}
    mode = config.get("mode") or "mashup"
    template = config.get("template") or "energy_build"
    _update_job(job_id, {"status": "running", "stage": "download", "progress": 5})

    track_ids = job.get("track_ids") or []
    if not track_ids:
        _update_job(job_id, {"status": "failed", "error": "No track_ids provided", "progress": 100})
        return

    segments = []
    vocal_segments = []
    instrumental_segments = []
    bpms = []
    keys = []
    with tempfile.TemporaryDirectory() as tmpdir:
        for idx, deezer_id in enumerate(track_ids):
            meta = _get_track_by_deezer_id(deezer_id)
            track_name = meta["track_name"]
            artist_name = meta["artist_name"]
            video_id = _get_youtube_video_id(track_name, artist_name)
            if not video_id:
                _update_job(job_id, {"status": "failed", "error": f"No playback for {deezer_id}", "progress": 100})
                return

            audio_path = None
            cached_vocals, cached_instr = _download_stems_from_s3(deezer_id, tmpdir)
            if cached_vocals and cached_instr:
                vocals_path, instrumental_path = cached_vocals, cached_instr
            else:
                audio_path = _download_youtube_audio(video_id, tmpdir)
                vocals_path, instrumental_path = _separate_stems(audio_path, tmpdir)
                if vocals_path and instrumental_path:
                    _upload_stems_to_s3(deezer_id, vocals_path, instrumental_path)
            if not vocals_path and not instrumental_path:
                audio_path = _download_youtube_audio(video_id, tmpdir)
                vocals_path, instrumental_path = _separate_stems(audio_path, tmpdir)
            source_path = vocals_path or instrumental_path or audio_path
            y, sr = librosa.load(source_path, sr=None, mono=True)
            bpm = _estimate_bpm(y, sr)
            key = _estimate_key(y, sr)
            downbeats = _estimate_downbeats(y)
            energy_curve = _compute_energy_curve(y)
            chorus_start = _detect_chorus_start(y, sr)
            bpms.append(bpm)
            keys.append(key)

            start, end = _select_segment(y, sr)
            if vocals_path:
                v, _ = librosa.load(vocals_path, sr=sr, mono=True)
                vocal_segments.append(v[start:end])
            if instrumental_path:
                instr, _ = librosa.load(instrumental_path, sr=sr, mono=True)
                instrumental_segments.append(instr[start:end])
            segments.append(y[start:end])

            _upsert_track_metadata(
                deezer_id,
                track_name,
                artist_name,
                {
                    "bpm": bpm,
                    "key": key,
                    "downbeats": downbeats,
                    "energy_curve": energy_curve,
                    "chorus_start": chorus_start,
                },
            )

            _update_job(
                job_id,
                {
                    "stage": f"analyze_{idx + 1}",
                    "progress": min(60, 10 + int((idx + 1) / max(1, len(track_ids)) * 40)),
                },
            )

        if mode == "metadata":
            _update_job(job_id, {"status": "completed", "progress": 100, "stage": "metadata"})
            return

        if bpms and (max(bpms) / max(1.0, min(bpms))) > 1.8:
            _update_job(job_id, {"status": "failed", "error": "Incompatible BPM range", "progress": 100})
            return

        target_bpm = float(np.median(bpms)) if bpms else 120.0
        stretched = []
        base_segments = segments
        if template == "vocal_focus" and vocal_segments:
            base_segments = vocal_segments
        elif template == "instrumental_heavy" and instrumental_segments:
            base_segments = instrumental_segments
        for seg, bpm in zip(base_segments, bpms):
            rate = bpm / target_bpm if bpm > 0 else 1.0
            stretched.append(_time_stretch(seg, rate))

        _update_job(job_id, {"stage": "mixing", "progress": 75})
        aligned = []
        ref = stretched[0] if stretched else np.array([], dtype=np.float32)
        for seg in stretched:
            aligned.append(_align_to_reference(ref, seg))
        mix = _mix_segments(aligned)
        if mix.size == 0:
            _update_job(job_id, {"status": "failed", "error": "Mix failed", "progress": 100})
            return

        mix = mix[: int(MAX_OUTPUT_SECONDS * sr)]
        wav_path = os.path.join(tmpdir, "mashup.wav")
        sf.write(wav_path, mix, sr, format="WAV")
        mastered = _apply_mastering(wav_path, os.path.join(tmpdir, "mashup_mastered.wav"))
        out_path = os.path.join(tmpdir, "mashup.mp3")
        y_m, sr_m = librosa.load(mastered, sr=None, mono=True)
        sf.write(out_path, y_m, sr_m, format="MP3")

        _update_job(job_id, {"stage": "upload", "progress": 90})
        key_prefix = _get_env("MASHUP_OUTPUT_PREFIX", "mashups/")
        output_key = f"{key_prefix}{job_id}.mp3"
        url = _upload_to_s3(out_path, output_key)
        _update_job(job_id, {"status": "completed", "progress": 100, "output_url": url, "stage": "done"})


if __name__ == "__main__":
    import sys

    if len(sys.argv) < 2:
        raise SystemExit("Usage: modal_worker.py <job_id>")
    process_job.call(sys.argv[1])
