"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useAnimation } from "framer-motion";
import { useRouter } from "next/navigation";
import { api, getAuthToken, Artist } from "@/lib/api";
import Navbar from "@/components/Navbar";

export default function ProfilePage() {
  const router = useRouter();
  const [currentTime, setCurrentTime] = useState("00:00");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [phoneVisible, setPhoneVisible] = useState(false);
  const [wPulse, setWPulse] = useState(false);
  const oControls = useAnimation();
  const wLeftControls = useAnimation();
  const wRightControls = useAnimation();
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);
  const [selectedArtistNames, setSelectedArtistNames] = useState<string[]>([]);
  const [showLanguagePicker, setShowLanguagePicker] = useState(false);
  const [showArtistPicker, setShowArtistPicker] = useState(false);
  const [availableArtists, setAvailableArtists] = useState<Artist[]>([]);
  const [loadingArtists, setLoadingArtists] = useState(false);
  const [displayedArtistsCount, setDisplayedArtistsCount] = useState(20);
  const [hasMoreArtists, setHasMoreArtists] = useState(true);
  const artistObserver = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const hours = now.getHours().toString().padStart(2, "0");
      const minutes = now.getMinutes().toString().padStart(2, "0");
      setCurrentTime(`${hours}:${minutes}`);
    };
    updateTime();
    const interval = setInterval(updateTime, 60000);
    return () => clearInterval(interval);
  }, []);

  // Animation sequence: O goes up, phone comes from bottom, then W's pulse
  useEffect(() => {
    const timer1 = setTimeout(() => {
      oControls.start({
        y: -80,
        opacity: 0,
        scale: 0.8,
        transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] }
      });
    }, 1500);

    const timer2 = setTimeout(() => {
      setPhoneVisible(true);
    }, 1700);

    const timer3 = setTimeout(() => {
      setWPulse(true);
      wLeftControls.start({
        scale: [1, 1.15, 1, 1.1, 1],
        transition: { 
          duration: 1.5, 
          ease: "easeInOut",
          times: [0, 0.3, 0.6, 0.8, 1]
        }
      });
      wRightControls.start({
        scale: [1, 1.15, 1, 1.1, 1],
        transition: { 
          duration: 1.5, 
          ease: "easeInOut",
          times: [0, 0.3, 0.6, 0.8, 1]
        }
      });
    }, 3500);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
    };
  }, [oControls, wLeftControls, wRightControls]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      router.push("/");
      return;
    }

    const loadProfile = async () => {
      try {
        const profile = await api.getUserProfile();
        const prefs = profile.profile?.preferences || {};
        setEmail(profile.email || "");
        setName(profile.name || "");
        setSelectedLanguages(prefs.languages || []);
        setSelectedArtistNames(prefs.artists || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load profile");
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, [router]);

  const initials = useMemo(() => {
    const source = name || email || "U";
    return source
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "U";
  }, [name, email]);

  const loadArtists = async () => {
    if (selectedLanguages.length === 0) {
      setAvailableArtists([]);
      return;
    }
    setLoadingArtists(true);
    try {
      const combined: Artist[] = [];
      const seen = new Set<string>();

      for (const lang of selectedLanguages) {
        const names = (LANGUAGE_SPECIFIC_ARTISTS[lang] || []).slice(0, 12);
        if (names.length === 0) {
          continue;
        }

        try {
          const response = await api.getArtistsByLanguage([lang], { [lang]: names });
          const artists = response.artists || [];
          for (const artist of artists) {
            if (!seen.has(artist.artist_id)) {
              combined.push(artist);
              seen.add(artist.artist_id);
            }
          }
        } catch {
          for (const name of names.slice(0, 5)) {
            try {
              const res = await api.searchArtists(name, 3);
              if (res.artists && res.artists.length > 0) {
                const best = res.artists[0];
                if (!seen.has(best.artist_id)) {
                  combined.push(best);
                  seen.add(best.artist_id);
                }
              }
            } catch {
              // ignore
            }
          }
        }
      }

      combined.sort((a, b) => (b.nb_fan || 0) - (a.nb_fan || 0));
      setAvailableArtists(combined);
      setDisplayedArtistsCount(20);
      setHasMoreArtists(combined.length > 20);
    } catch (err) {
      setAvailableArtists([]);
    } finally {
      setLoadingArtists(false);
    }
  };

  useEffect(() => {
    if (!showArtistPicker) return;
    setDisplayedArtistsCount(20);
    setHasMoreArtists(availableArtists.length > 20);
  }, [availableArtists, showArtistPicker]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting && hasMoreArtists && !loadingArtists) {
          const nextCount = displayedArtistsCount + 20;
          setDisplayedArtistsCount(nextCount);
          setHasMoreArtists(nextCount < availableArtists.length);
        }
      },
      { threshold: 0.1 }
    );

    const currentTarget = artistObserver.current;
    if (currentTarget) {
      observer.observe(currentTarget);
    }

    return () => {
      if (currentTarget) {
        observer.unobserve(currentTarget);
      }
    };
  }, [displayedArtistsCount, hasMoreArtists, loadingArtists, availableArtists.length]);

  const toggleLanguage = (code: string) => {
    if (selectedLanguages.includes(code)) {
      setSelectedLanguages((prev) => prev.filter((l) => l !== code));
    } else if (selectedLanguages.length < 3) {
      setSelectedLanguages((prev) => [...prev, code]);
    }
  };

  const toggleArtist = (artistName: string) => {
    if (selectedArtistNames.includes(artistName)) {
      setSelectedArtistNames((prev) => prev.filter((name) => name !== artistName));
    } else {
      setSelectedArtistNames((prev) => [...prev, artistName]);
    }
  };

  const handleSave = async () => {
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      await api.savePreferences({
        languages: selectedLanguages,
        artists: selectedArtistNames,
        onboarding_complete: true,
      });
      setSuccess("Preferences updated");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update preferences");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative w-screen min-h-screen overflow-hidden bg-[#0a0a0a]">
      <Navbar />
      <div className="absolute inset-0 bg-gradient-to-br from-[#0a0a0a] via-[#121212] to-[#0d0d0d]" />
      <motion.div
        animate={{
          background: [
            "radial-gradient(circle at 20% 50%, rgba(255, 255, 255, 0.04) 0%, transparent 60%)",
            "radial-gradient(circle at 80% 50%, rgba(255, 255, 255, 0.04) 0%, transparent 60%)",
            "radial-gradient(circle at 20% 50%, rgba(255, 255, 255, 0.04) 0%, transparent 60%)",
          ],
        }}
        transition={{
          duration: 12,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="absolute inset-0"
      />

      {/* WOW mosaic background (same style as login) */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1 }}
        className="absolute inset-0 flex items-center justify-center z-0 pointer-events-none overflow-hidden"
      >
        <h1
          className="text-[160px] sm:text-[220px] md:text-[280px] lg:text-[360px] xl:text-[420px] font-black tracking-[-0.05em] select-none text-white/8 relative flex items-center justify-center"
          style={{
            fontFamily: "system-ui, -apple-system, sans-serif",
            letterSpacing: "-0.05em",
            textShadow: "0 0 100px rgba(255, 255, 255, 0.02)",
            filter: "blur(0.8px) contrast(1.1)",
            transform: "perspective(1000px) rotateX(2deg) rotateY(-1deg) scale(1.01)",
            opacity: 0.12,
          }}
        >
          <motion.span
            animate={wLeftControls}
            className="inline-block"
          >
            W
          </motion.span>
          <motion.span
            animate={oControls}
            className="inline-block"
            style={{ marginLeft: "-0.05em", marginRight: "-0.05em" }}
          >
            O
          </motion.span>
          <motion.span
            animate={wRightControls}
            className="inline-block"
          >
            W
          </motion.span>
        </h1>

        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{
            backgroundImage: `
              repeating-linear-gradient(0deg, 
                transparent 0px, 
                transparent 6px, 
                rgba(255, 255, 255, 0.15) 6px, 
                rgba(255, 255, 255, 0.15) 7px, 
                transparent 7px, 
                transparent 13px
              ),
              repeating-linear-gradient(90deg, 
                transparent 0px, 
                transparent 6px, 
                rgba(255, 255, 255, 0.15) 6px, 
                rgba(255, 255, 255, 0.15) 7px, 
                transparent 7px, 
                transparent 13px
              )
            `,
            backgroundSize: "13px 13px",
            mixBlendMode: "overlay",
            opacity: 0.5,
            maskImage: "radial-gradient(ellipse 75% 50% at center, black 40%, transparent 70%)",
            WebkitMaskImage: "radial-gradient(ellipse 75% 50% at center, black 40%, transparent 70%)",
            transform: "perspective(1000px) rotateX(1.5deg) rotateY(-0.5deg)",
          }}
        />

        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{
            backgroundImage: `
              repeating-linear-gradient(0deg, 
                transparent 0px, 
                transparent 10px, 
                rgba(255, 255, 255, 0.1) 10px, 
                rgba(255, 255, 255, 0.1) 11px, 
                transparent 11px, 
                transparent 21px
              ),
              repeating-linear-gradient(90deg, 
                transparent 0px, 
                transparent 10px, 
                rgba(255, 255, 255, 0.1) 10px, 
                rgba(255, 255, 255, 0.1) 11px, 
                transparent 11px, 
                transparent 21px
              )
            `,
            backgroundSize: "21px 21px",
            mixBlendMode: "screen",
            opacity: 0.3,
            maskImage: "radial-gradient(ellipse 75% 50% at center, black 40%, transparent 70%)",
            WebkitMaskImage: "radial-gradient(ellipse 75% 50% at center, black 40%, transparent 70%)",
            transform: "perspective(1000px) rotateX(1deg) rotateY(-0.3deg)",
          }}
        />

        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{
            backgroundImage: `
              repeating-linear-gradient(45deg, 
                transparent 0px, 
                transparent 4px, 
                rgba(255, 255, 255, 0.08) 4px, 
                rgba(255, 255, 255, 0.08) 5px, 
                transparent 5px, 
                transparent 9px
              ),
              repeating-linear-gradient(-45deg, 
                transparent 0px, 
                transparent 4px, 
                rgba(255, 255, 255, 0.08) 4px, 
                rgba(255, 255, 255, 0.08) 5px, 
                transparent 5px, 
                transparent 9px
              )
            `,
            backgroundSize: "9px 9px",
            mixBlendMode: "overlay",
            opacity: 0.4,
            maskImage: "radial-gradient(ellipse 75% 50% at center, black 40%, transparent 70%)",
            WebkitMaskImage: "radial-gradient(ellipse 75% 50% at center, black 40%, transparent 70%)",
            transform: "perspective(1000px) rotateX(0.5deg) rotateY(-0.2deg) scale(1.1)",
          }}
        />
      </motion.div>

      <div className="relative z-10 flex items-center justify-center min-h-screen px-4 pt-20 sm:pt-24 pb-6">
        <motion.div
          initial={{ y: 120, opacity: 0 }}
          animate={phoneVisible ? { y: 0, opacity: 1 } : { y: 120, opacity: 0 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-[300px] sm:max-w-[340px] md:max-w-[360px]"
        >
          <div className="relative overflow-hidden" style={{ borderRadius: "clamp(32px, 8vw, 47px)" }}>
            <div
              className="relative w-full flex flex-col"
              style={{
                background: "rgba(12, 12, 12, 0.88)",
                backdropFilter: "blur(26px) saturate(200%)",
                WebkitBackdropFilter: "blur(26px) saturate(200%)",
                border: "clamp(4px, 1.5vw, 8px) solid rgba(255, 255, 255, 0.15)",
                borderRadius: "clamp(32px, 8vw, 47px)",
                boxShadow: "0 20px 60px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.05) inset",
                minHeight: "clamp(600px, 76vh, 700px)",
                height: "min(76vh, 680px)",
                maxHeight: "calc(100vh - 180px)",
                overflow: "hidden",
              }}
            >
              <div
                className="absolute top-0 left-1/2 -translate-x-1/2 z-20"
                style={{
                  width: "clamp(120px, 25vw, 150px)",
                  height: "clamp(24px, 4vw, 30px)",
                  background: "#0a0a0a",
                  borderRadius: "0 0 clamp(16px, 3vw, 20px) clamp(16px, 3vw, 20px)",
                  borderLeft: "clamp(4px, 1.5vw, 8px) solid rgba(255, 255, 255, 0.15)",
                  borderRight: "clamp(4px, 1.5vw, 8px) solid rgba(255, 255, 255, 0.15)",
                  borderBottom: "clamp(4px, 1.5vw, 8px) solid rgba(255, 255, 255, 0.15)",
                }}
              >
                <div
                  className="absolute top-0 left-1/2 -translate-x-1/2"
                  style={{
                    width: "clamp(48px, 10vw, 60px)",
                    height: "clamp(4px, 1vw, 6px)",
                    background: "rgba(255, 255, 255, 0.1)",
                    borderRadius: "0 0 clamp(8px, 1.5vw, 10px) clamp(8px, 1.5vw, 10px)",
                    marginTop: "clamp(6px, 1.5vw, 8px)",
                  }}
                />
              </div>

              <div className="absolute top-0 left-0 right-0 h-10 sm:h-12 z-10 flex items-center justify-between px-4 sm:px-6 md:px-8 pt-1 sm:pt-2">
                <div className="text-white/80 text-[10px] sm:text-xs font-medium">{currentTime}</div>
                <div className="flex items-center gap-1">
                  <div className="w-4 h-2 border border-white/60 rounded-sm">
                    <div className="w-3 h-1.5 bg-white/80 rounded-sm m-0.5" />
                  </div>
                  <div className="w-5 h-2.5 border border-white/60 rounded-sm relative">
                    <div className="absolute top-0.5 left-0.5 w-3 h-1.5 bg-white/80 rounded-sm" />
                    <div className="absolute top-0.5 right-0.5 w-1 h-1.5 bg-white/80 rounded-sm" />
                  </div>
                </div>
              </div>

              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  borderRadius: "clamp(24px, 6vw, 39px)",
                  background: "linear-gradient(to bottom right, rgba(255, 255, 255, 0.12), transparent)",
                }}
              />
              <div
                className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent"
                style={{ marginTop: "clamp(36px, 6vw, 48px)" }}
              />
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  borderRadius: "clamp(24px, 6vw, 39px)",
                  background: "linear-gradient(to top, rgba(0, 0, 0, 0.3), transparent)",
                }}
              />

              <div className="relative z-10 flex flex-1 flex-col min-h-0">
                <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden pt-16 sm:pt-18 px-4 sm:px-5 pb-4 custom-scrollbar">
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                    className="text-center mb-6"
                  >
                    <div className="mx-auto w-24 h-24 rounded-full bg-white/10 border border-white/20 flex items-center justify-center mb-4">
                      <span className="text-white text-2xl font-semibold">{initials}</span>
                    </div>
                    <h1 className="text-3xl sm:text-4xl font-extralight tracking-[-0.02em] text-white">
                      {name || "Your Profile"}
                    </h1>
                    <p className="text-[#a0a0a0] text-xs sm:text-sm mt-1">{email || ""}</p>
                    <div className="mt-4 w-10 sm:w-12 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent mx-auto" />
                  </motion.div>

                  {loading ? (
                    <div className="text-center text-sm text-white/70 py-12">Loading profile...</div>
                  ) : (
                    <div className="space-y-4">
                      {error && (
                        <div className="p-3 rounded-lg text-sm text-red-400 bg-red-500/10 border border-red-500/20">
                          {error}
                        </div>
                      )}
                      {success && (
                        <div className="p-3 rounded-lg text-sm text-emerald-400 bg-emerald-500/10 border border-emerald-500/20">
                          {success}
                        </div>
                      )}

                      <div>
                        <div className="flex items-center justify-between">
                          <label className="text-[11px] uppercase tracking-[0.2em] text-white/50">Languages</label>
                          <button
                            onClick={() => setShowLanguagePicker(true)}
                            className="text-xs text-white/70 hover:text-white transition-colors"
                          >
                            Edit
                          </button>
                        </div>
                        <div className="mt-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 min-h-[52px]">
                          {selectedLanguages.length === 0 ? (
                            <span className="text-white/30 text-sm">Select up to 3 languages</span>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              {selectedLanguages.map((code) => {
                                const lang = ALL_LANGUAGES.find((l) => l.code === code);
                                return (
                                  <span
                                    key={code}
                                    className="px-2.5 py-1 rounded-full text-xs text-white/90 bg-white/10 border border-white/10"
                                  >
                                    {lang?.name || code}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </div>
                        <p className="mt-2 text-[11px] text-white/40">Max 3 languages.</p>
                      </div>

                      <div>
                        <div className="flex items-center justify-between">
                          <label className="text-[11px] uppercase tracking-[0.2em] text-white/50">Artists</label>
                          <button
                            onClick={() => {
                              setShowArtistPicker(true);
                              loadArtists();
                            }}
                            className="text-xs text-white/70 hover:text-white transition-colors"
                          >
                            Edit
                          </button>
                        </div>
                        <div className="mt-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 min-h-[52px]">
                          {selectedArtistNames.length === 0 ? (
                            <span className="text-white/30 text-sm">Select artists from your languages</span>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              {selectedArtistNames.map((artist) => (
                                <span
                                  key={artist}
                                  className="px-2.5 py-1 rounded-full text-xs text-white/90 bg-white/10 border border-white/10"
                                >
                                  {artist}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <p className="mt-2 text-[11px] text-white/40">Tap Edit to choose artists.</p>
                      </div>
                    </div>
                  )}
                </div>

                {!loading && (
                  <div className="flex-shrink-0 px-4 sm:px-5 pt-4 pb-6 sm:pb-8">
                    <button
                      onClick={handleSave}
                      disabled={saving}
                      className="w-full py-3 rounded-xl text-white text-sm font-medium transition-all duration-300"
                      style={{
                        background: "rgba(255, 255, 255, 0.12)",
                        border: "1px solid rgba(255, 255, 255, 0.18)",
                      }}
                    >
                      {saving ? "Saving..." : "Save Preferences"}
                    </button>
                  </div>
                )}
              </div>

              {showLanguagePicker && (
                <div className="absolute inset-0 z-30 bg-black/75 backdrop-blur-lg flex flex-col">
                  <div
                    className="px-4 pb-3 flex items-center justify-between border-b border-white/10"
                    style={{ paddingTop: "clamp(48px, 8vw, 64px)" }}
                  >
                    <h3 className="text-white text-base font-medium">Choose Languages</h3>
                    <button
                      onClick={() => setShowLanguagePicker(false)}
                      className="text-white/70 text-sm hover:text-white"
                    >
                      Done
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto custom-scrollbar px-2 py-2">
                    {ALL_LANGUAGES.map((lang) => {
                      const active = selectedLanguages.includes(lang.code);
                      const disabled = !active && selectedLanguages.length >= 3;
                      return (
                        <button
                          key={lang.code}
                          onClick={() => toggleLanguage(lang.code)}
                          disabled={disabled}
                          className={`w-full flex items-center justify-between px-4 py-3 rounded-xl mb-2 text-left transition-all ${
                            active ? "bg-white/18 border border-white/30" : "bg-white/8 border border-white/10"
                          } ${disabled ? "opacity-50 cursor-not-allowed" : "hover:bg-white/12"}`}
                        >
                          <div>
                            <div className="text-white text-sm">{lang.name}</div>
                            <div className="text-white/50 text-xs">{lang.nativeName}</div>
                          </div>
                          <span className="text-white/70 text-xs">
                            {active ? "Selected" : disabled ? "Max 3" : ""}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {showArtistPicker && (
                <div className="absolute inset-0 z-30 bg-black/75 backdrop-blur-lg flex flex-col">
                  <div
                    className="px-4 pb-3 flex items-center justify-between border-b border-white/10"
                    style={{ paddingTop: "clamp(48px, 8vw, 64px)" }}
                  >
                    <h3 className="text-white text-base font-medium">Choose Artists</h3>
                    <button
                      onClick={() => setShowArtistPicker(false)}
                      className="text-white/70 text-sm hover:text-white"
                    >
                      Done
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto custom-scrollbar px-2 py-2">
                    {selectedLanguages.length === 0 ? (
                      <div className="text-white/60 text-sm px-4 py-6">
                        Select languages first.
                      </div>
                    ) : loadingArtists ? (
                      <div className="text-white/60 text-sm px-4 py-6">Loading artists...</div>
                    ) : availableArtists.length === 0 ? (
                      <div className="text-white/60 text-sm px-4 py-6">No artists found.</div>
                    ) : (
                      availableArtists.slice(0, displayedArtistsCount).map((artist) => {
                        const active = selectedArtistNames.includes(artist.artist_name);
                        return (
                          <button
                            key={artist.artist_id}
                            onClick={() => toggleArtist(artist.artist_name)}
                            className={`w-full flex items-center justify-between px-4 py-3 rounded-xl mb-2 text-left transition-all ${
                              active ? "bg-white/18 border border-white/30" : "bg-white/8 border border-white/10"
                            } hover:bg-white/12`}
                          >
                            <div className="text-white text-sm">{artist.artist_name}</div>
                            {artist.picture_url ? (
                              <img
                                src={artist.picture_url}
                                alt={artist.artist_name}
                                className="w-9 h-9 rounded-full object-cover border border-white/10"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-full bg-white/10 border border-white/10" />
                            )}
                          </button>
                        );
                      })
                    )}
                    <div ref={artistObserver} className="h-4" />
                  </div>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>

      <style jsx>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.05);
          border-radius: 3px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.2);
          border-radius: 3px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.3);
        }
      `}</style>
    </div>
  );
}

interface Language {
  code: string;
  name: string;
  nativeName: string;
}

const ALL_LANGUAGES: Language[] = [
  { code: "en", name: "English", nativeName: "English" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी" },
  { code: "es", name: "Spanish", nativeName: "Español" },
  { code: "fr", name: "French", nativeName: "Français" },
  { code: "de", name: "German", nativeName: "Deutsch" },
  { code: "it", name: "Italian", nativeName: "Italiano" },
  { code: "ja", name: "Japanese", nativeName: "日本語" },
  { code: "ko", name: "Korean", nativeName: "한국어" },
  { code: "pt", name: "Portuguese", nativeName: "Português" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు" },
  { code: "pa", name: "Punjabi", nativeName: "ਪੰਜਾਬੀ" },
  { code: "bn", name: "Bengali", nativeName: "বাংলা" },
  { code: "mr", name: "Marathi", nativeName: "मराठी" },
  { code: "gu", name: "Gujarati", nativeName: "ગુજરાતી" },
  { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ" },
  { code: "ml", name: "Malayalam", nativeName: "മലയാളം" },
  { code: "or", name: "Odia", nativeName: "ଓଡ଼ିଆ" },
  { code: "as", name: "Assamese", nativeName: "অসমীয়া" },
  { code: "ur", name: "Urdu", nativeName: "اردو" },
  { code: "zh", name: "Chinese", nativeName: "中文" },
  { code: "ar", name: "Arabic", nativeName: "العربية" },
  { code: "ru", name: "Russian", nativeName: "Русский" },
  { code: "tr", name: "Turkish", nativeName: "Türkçe" },
  { code: "vi", name: "Vietnamese", nativeName: "Tiếng Việt" },
  { code: "th", name: "Thai", nativeName: "ไทย" },
  { code: "id", name: "Indonesian", nativeName: "Bahasa Indonesia" },
  { code: "nl", name: "Dutch", nativeName: "Nederlands" },
  { code: "pl", name: "Polish", nativeName: "Polski" },
  { code: "sv", name: "Swedish", nativeName: "Svenska" },
];

const LANGUAGE_SPECIFIC_ARTISTS: Record<string, string[]> = {
  "hi": ["Arijit Singh", "Jubin Nautiyal", "Lata Mangeshkar", "Mohammed Rafi", "Kishore Kumar", "Shreya Ghoshal", "Sonu Nigam", "Atif Aslam", "Rahat Fateh Ali Khan", "Neha Kakkar", "Darshan Raval", "Armaan Malik", "Amit Trivedi", "Vishal-Shekhar"],
  "en": ["Ed Sheeran", "Taylor Swift", "The Weeknd", "Billie Eilish", "Post Malone", "Ariana Grande", "Drake", "Justin Bieber", "Dua Lipa", "The Chainsmokers", "Coldplay", "Imagine Dragons", "Maroon 5", "Bruno Mars"],
  "ta": ["A.R. Rahman", "Ilaiyaraaja", "Anirudh Ravichander", "Harris Jayaraj", "Yuvan Shankar Raja", "G.V. Prakash", "Dhanush", "Sid Sriram", "S.P. Balasubrahmanyam", "P. Susheela"],
  "te": ["S.P. Balasubrahmanyam", "P. Susheela", "K.S. Chithra", "M.M. Keeravani", "Devi Sri Prasad", "Thaman S", "Anup Rubens", "Mickey J Meyer", "Sid Sriram", "Sreerama Chandra"],
  "pa": ["Gurdas Maan", "Diljit Dosanjh", "Gippy Grewal", "Amrinder Gill", "Harbhajan Mann", "Jazzy B", "Babbu Maan", "Surjit Bindrakhia", "Kuldeep Manak", "Amar Singh Chamkila"],
  "bn": ["R.D. Burman", "Manna Dey", "Hemanta Mukherjee", "Lata Mangeshkar", "Asha Bhosle", "Kishore Kumar", "Shreya Ghoshal", "Arijit Singh", "Anupam Roy", "Shreya Ghoshal"],
  "mr": ["Lata Mangeshkar", "Asha Bhosle", "Kishore Kumar", "Shreya Ghoshal", "Ajay-Atul", "Anand Shinde", "Vaishali Samant", "Sadhana Sargam", "Udit Narayan", "Sonu Nigam"],
  "gu": ["Kirtidan Gadhvi", "Aditya Gadhvi", "Osman Mir", "Geeta Rabari", "Falguni Pathak", "Kavita Paresh", "Manasi Parekh", "Aishwarya Majmudar", "Bhoomi Trivedi", "Jigardan Gadhavi"],
  "kn": ["Ravichandran", "Rajkumar", "Puneeth Rajkumar", "Shankar Nag", "Vijay Prakash", "Sonu Nigam", "Shreya Ghoshal", "Hariharan", "K.S. Chithra", "S.P. Balasubrahmanyam"],
  "ml": ["K.J. Yesudas", "P. Jayachandran", "M.G. Sreekumar", "K.S. Chithra", "S. Janaki", "P. Susheela", "Vidyasagar", "M. Jayachandran", "Gopi Sundar", "Shreya Ghoshal"],
  "es": ["Enrique Iglesias", "Shakira", "Ricky Martin", "J Balvin", "Bad Bunny", "Maluma", "Luis Fonsi", "Daddy Yankee", "Marc Anthony", "Jennifer Lopez"],
  "fr": ["Edith Piaf", "Charles Aznavour", "Stromae", "Indila", "Zaz", "Christine and the Queens", "Angèle", "Mylène Farmer", "Francis Cabrel", "Johnny Hallyday"],
  "de": ["Rammstein", "Tokio Hotel", "Kraftwerk", "Nena", "Die Toten Hosen", "Herbert Grönemeyer", "Xavier Naidoo", "AnnenMayKantereit", "Cro", "Mark Forster"],
  "it": ["Andrea Bocelli", "Eros Ramazzotti", "Laura Pausini", "Tiziano Ferro", "Gigi D'Agostino", "Vasco Rossi", "Ligabue", "Jovanotti", "Negramaro", "Tiziano Ferro"],
  "ja": ["ONE OK ROCK", "Radwimps", "Yoasobi", "LiSA", "Aimer", "Kenshi Yonezu", "King Gnu", "Official Hige Dandism", "BTS", "Perfume"],
  "ko": ["BTS", "BLACKPINK", "IU", "Taeyeon", "EXO", "Red Velvet", "TWICE", "Stray Kids", "NewJeans", "LE SSERAFIM"],
  "pt": ["Anitta", "Caetano Veloso", "Gilberto Gil", "Marisa Monte", "Seu Jorge", "Ivete Sangalo", "Roberto Carlos", "Djavan", "Tim Maia", "Rita Lee"],
  "zh": ["Jay Chou", "G.E.M.", "Jolin Tsai", "Mayday", "Faye Wong", "Eason Chan", "Leehom Wang", "A-Mei", "Stefanie Sun", "S.H.E"],
};
