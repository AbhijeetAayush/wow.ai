"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Search, Music, Sparkles, Check, X } from "lucide-react";
import Navbar from "@/components/Navbar";
import { api, Track, MashupJob, getAuthToken } from "@/lib/api";
import { useRouter } from "next/navigation";

const MAX_TRACKS = 5;
const MIN_TRACKS = 3;

export default function MashupsPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<Track[]>([]);
  const [selected, setSelected] = useState<Track[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<any | null>(null);
  const [job, setJob] = useState<MashupJob | null>(null);
  const [polling, setPolling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      router.push("/");
    }
  }, [router]);

  useEffect(() => {
    const loadTemplates = async () => {
      try {
        const res = await api.listMashupTemplates();
        setTemplates(res.templates || []);
        if (res.templates && res.templates.length > 0) {
          setSelectedTemplate(res.templates[0]);
        }
      } catch (err) {
        setTemplates([]);
      }
    };
    loadTemplates();
  }, []);

  const canGenerate = selected.length >= MIN_TRACKS && selected.length <= MAX_TRACKS;

  const search = async () => {
    if (!query.trim()) return;
    setSearching(true);
    setError(null);
    try {
      const res = await api.searchTracks(query.trim(), 20);
      setResults(res.tracks || []);
    } catch (err) {
      setResults([]);
      setError("Search failed. Please try again.");
    } finally {
      setSearching(false);
    }
  };

  const toggleSelect = (track: Track) => {
    setSelected((prev) => {
      const exists = prev.find((t) => t.deezer_id === track.deezer_id);
      if (exists) {
        return prev.filter((t) => t.deezer_id !== track.deezer_id);
      }
      if (prev.length >= MAX_TRACKS) return prev;
      return [...prev, track];
    });
  };

  const selectedIds = useMemo(() => selected.map((t) => t.deezer_id), [selected]);

  const startMashup = async () => {
    if (!canGenerate) return;
    setError(null);
    try {
      const templateConfig = selectedTemplate?.config || {};
      const res = await api.createMashup(selectedIds, {
        template: templateConfig.template || selectedTemplate?.id,
      });
      setJob(res.job);
      setPolling(true);
    } catch (err: any) {
      setError(err?.message || "Failed to create mashup job.");
    }
  };

  useEffect(() => {
    if (!polling || !job?.id) return;
    let active = true;
    const interval = setInterval(async () => {
      try {
        const res = await api.getMashup(job.id);
        if (!active) return;
        setJob(res.job);
        if (["completed", "failed"].includes(res.job.status)) {
          setPolling(false);
        }
      } catch (err) {
        if (!active) return;
        setPolling(false);
      }
    }, 5000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [polling, job?.id]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a0a0a] via-[#121212] to-[#0d0d0d]">
      <Navbar />

      <div className="relative z-10 px-4 sm:px-6 md:px-8 lg:px-12 pt-24 sm:pt-28 pb-8">
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6"
          >
            <div className="flex items-center gap-3">
              <Sparkles className="w-6 h-6 text-white/80" />
              <h1 className="text-3xl sm:text-4xl font-light text-white">Create Mashup</h1>
            </div>
            <p className="text-white/60 mt-2">
              Select {MIN_TRACKS}–{MAX_TRACKS} tracks and generate a mashup.
            </p>
          </motion.div>

          <div className="mb-6 flex items-center gap-3">
            <div className="flex-1 relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-white/50 w-4 h-4" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search tracks to add…"
                className="w-full pl-11 pr-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-white/20"
              />
            </div>
            <button
              onClick={search}
              disabled={searching}
              className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm transition-all"
            >
              {searching ? "Searching…" : "Search"}
            </button>
          </div>

          {templates.length > 0 && (
            <div className="mb-6">
              <label className="text-white/70 text-sm">Mashup template</label>
              <div className="mt-2">
                <select
                  value={selectedTemplate?.id || ""}
                  onChange={(e) => {
                    const next = templates.find((t) => t.id === e.target.value);
                    setSelectedTemplate(next || null);
                  }}
                  className="w-full max-w-sm bg-white/5 border border-white/10 text-white text-sm rounded-xl px-3 py-2"
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                {selectedTemplate?.description && (
                  <p className="text-white/50 text-xs mt-2">{selectedTemplate.description}</p>
                )}
              </div>
            </div>
          )}

          {error && (
            <div className="mb-4 text-red-400 text-sm">{error}</div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
              <h2 className="text-white text-lg mb-3">Results</h2>
              <div className="space-y-3 max-h-[420px] overflow-y-auto pr-2">
                {results.length === 0 && (
                  <p className="text-white/40 text-sm">Search for tracks to begin.</p>
                )}
                {results.map((track) => {
                  const isSelected = selectedIds.includes(track.deezer_id);
                  return (
                    <button
                      key={track.deezer_id}
                      onClick={() => toggleSelect(track)}
                      className="w-full flex items-center gap-3 text-left p-2 rounded-xl hover:bg-white/5 transition-colors"
                    >
                      <div className="w-12 h-12 rounded-lg overflow-hidden bg-white/5 flex items-center justify-center">
                        {track.album_art_url ? (
                          <img src={track.album_art_url} alt={track.track_name} className="w-full h-full object-cover" />
                        ) : (
                          <Music className="w-5 h-5 text-white/40" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-white text-sm truncate">{track.track_name}</p>
                        <p className="text-white/50 text-xs truncate">{track.artist_name}</p>
                      </div>
                      {isSelected ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <span className="text-white/40 text-xs">Add</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
              <h2 className="text-white text-lg mb-3">Selected</h2>
              <div className="space-y-3">
                {selected.length === 0 && (
                  <p className="text-white/40 text-sm">Pick {MIN_TRACKS}–{MAX_TRACKS} tracks.</p>
                )}
                {selected.map((track) => (
                  <div key={track.deezer_id} className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg overflow-hidden bg-white/5 flex items-center justify-center">
                      {track.album_art_url ? (
                        <img src={track.album_art_url} alt={track.track_name} className="w-full h-full object-cover" />
                      ) : (
                        <Music className="w-4 h-4 text-white/40" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-white text-sm truncate">{track.track_name}</p>
                      <p className="text-white/50 text-xs truncate">{track.artist_name}</p>
                    </div>
                    <button onClick={() => toggleSelect(track)} className="text-white/40 hover:text-white/80">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                onClick={startMashup}
                disabled={!canGenerate}
                className="mt-4 w-full py-3 rounded-xl bg-white/15 hover:bg-white/20 text-white text-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Generate Mashup
              </button>

              {job && (
                <div className="mt-4 text-sm text-white/80">
                  <div>Status: {job.status}</div>
                  {job.stage && <div>Stage: {job.stage}</div>}
                  {typeof job.progress === "number" && <div>Progress: {job.progress}%</div>}
                  {job.output_url && (
                    <div className="mt-2">
                      <audio controls src={job.output_url} className="w-full">
                        <track kind="captions" />
                      </audio>
                    </div>
                  )}
                  {job.error && <div className="mt-2 text-red-400">{job.error}</div>}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
