"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Check, X, Globe, Music, Loader2 } from "lucide-react";
import { getAuthToken, api, Artist } from "@/lib/api";
import Navbar from "@/components/Navbar";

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

const INDIAN_LANGUAGES = ["ta", "te", "pa", "bn", "mr", "gu", "kn", "ml", "or", "as", "ur"];

function getLocationBasedLanguages(): Language[] {
  const suggested: Language[] = [];
  
  if (typeof window !== "undefined") {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (timezone.includes("Asia/Kolkata") || timezone.includes("India")) {
      const indianLangs = ALL_LANGUAGES.filter(lang => INDIAN_LANGUAGES.includes(lang.code));
      suggested.push(...indianLangs);
    }
  }
  
  return suggested;
}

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

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<"languages" | "artists">("languages");
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);
  const [selectedArtists, setSelectedArtists] = useState<Artist[]>([]);
  const [artists, setArtists] = useState<Artist[]>([]);
  const [allArtistsLoaded, setAllArtistsLoaded] = useState<Artist[]>([]);
  const [displayedArtistsCount, setDisplayedArtistsCount] = useState(20);
  const [loadingArtists, setLoadingArtists] = useState(false);
  const [artistsPage, setArtistsPage] = useState(1);
  const [hasMoreArtists, setHasMoreArtists] = useState(true);
  const [saving, setSaving] = useState(false);
  
  const observerTarget = useRef<HTMLDivElement>(null);
  const [languagesToShow, setLanguagesToShow] = useState<Language[]>([]);

  useEffect(() => {
    const checkAuth = async () => {
      const token = getAuthToken();
      if (!token) {
        router.push("/");
        return;
      }

      // Verify token is still valid
      try {
        await api.verifyToken(token);
      } catch (err) {
        console.error("Token verification failed, redirecting to login:", err);
        router.push("/");
        return;
      }

      const suggested = getLocationBasedLanguages();
      const allLangs = [...ALL_LANGUAGES];
      const english = allLangs.find(l => l.code === "en");
      const hindi = allLangs.find(l => l.code === "hi");
      
      // Get regional languages (excluding English and Hindi)
      const regionalLangs = suggested.filter(l => l.code !== "en" && l.code !== "hi");
      
      // Get all other languages (excluding English, Hindi, and regional)
      const regionalCodes = new Set(regionalLangs.map(l => l.code));
      const otherLangs = allLangs.filter(l => 
        l.code !== "en" && 
        l.code !== "hi" && 
        !regionalCodes.has(l.code)
      );
      
      // Order: English (1st), Hindi (2nd), Regional languages, Other languages
      const firstTwo = [english, hindi].filter(Boolean) as Language[];
      setLanguagesToShow([...firstTwo, ...regionalLangs, ...otherLangs]);
    };

    checkAuth();
  }, [router]);

  useEffect(() => {
    if (step === "artists" && selectedLanguages.length > 0 && allArtistsLoaded.length === 0) {
      // Reset artists when switching to artist step
      setArtists([]);
      setAllArtistsLoaded([]);
      setDisplayedArtistsCount(20);
      setArtistsPage(1);
      setHasMoreArtists(true);
      // eslint-disable-next-line react-hooks/exhaustive-deps
      loadArtists();
    }
  }, [step, selectedLanguages]);

  const loadArtists = useCallback(async () => {
    if (loadingArtists) return;
    
    setLoadingArtists(true);
    try {
      // Build artist names by language map
      const artistNamesByLang: Record<string, string[]> = {};
      for (const langCode of selectedLanguages) {
        const languageArtists = LANGUAGE_SPECIFIC_ARTISTS[langCode] || [];
        if (languageArtists.length > 0) {
          artistNamesByLang[langCode] = languageArtists;
        }
      }
      
      if (Object.keys(artistNamesByLang).length === 0) {
        setLoadingArtists(false);
        return;
      }
      
      try {
        // Use the new endpoint that handles language combinations and caching
        const response = await api.getArtistsByLanguage(selectedLanguages, artistNamesByLang);
        if (response.artists && response.artists.length > 0) {
          // Artists are already sorted by popularity from backend
          setAllArtistsLoaded(response.artists);
          setArtists(response.artists.slice(0, displayedArtistsCount));
          setHasMoreArtists(response.artists.length > displayedArtistsCount);
        } else {
          setAllArtistsLoaded([]);
          setArtists([]);
          setHasMoreArtists(false);
        }
      } catch (err) {
        console.error("Failed to load artists:", err);
        // Fallback to individual language searches
        const allArtists: Artist[] = [];
        for (const langCode of selectedLanguages) {
          const languageArtists = LANGUAGE_SPECIFIC_ARTISTS[langCode] || [];
          for (const artistName of languageArtists.slice(0, 5)) {
            try {
              const fallbackResponse = await api.searchArtists(artistName, 3);
              if (fallbackResponse.artists && fallbackResponse.artists.length > 0) {
                const bestMatch = fallbackResponse.artists.find(a => 
                  a.artist_name.toLowerCase().includes(artistName.toLowerCase()) ||
                  artistName.toLowerCase().includes(a.artist_name.toLowerCase())
                ) || fallbackResponse.artists[0];
                allArtists.push(bestMatch);
              }
            } catch (fallbackErr) {
              console.error(`Failed to load artist ${artistName}:`, fallbackErr);
            }
          }
        }
        
        // Remove duplicates and sort by popularity
        const uniqueArtists = Array.from(
          new Map(allArtists.map(a => [a.artist_id, a])).values()
        );
        uniqueArtists.sort((a, b) => (b.nb_fan || 0) - (a.nb_fan || 0));
        
        setAllArtistsLoaded(uniqueArtists);
        setArtists(uniqueArtists.slice(0, displayedArtistsCount));
        setHasMoreArtists(uniqueArtists.length > displayedArtistsCount);
      }
    } catch (err) {
      console.error("Failed to load artists:", err);
    } finally {
      setLoadingArtists(false);
    }
  }, [selectedLanguages, displayedArtistsCount]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting && step === "artists" && hasMoreArtists && !loadingArtists) {
          // Load more artists from already loaded data (infinite scroll)
          const nextCount = displayedArtistsCount + 20;
          setDisplayedArtistsCount(nextCount);
          setArtists(allArtistsLoaded.slice(0, nextCount));
          setHasMoreArtists(nextCount < allArtistsLoaded.length);
        }
      },
      { threshold: 0.1 }
    );

    const currentTarget = observerTarget.current;
    if (currentTarget) {
      observer.observe(currentTarget);
    }

    return () => {
      if (currentTarget) {
        observer.unobserve(currentTarget);
      }
    };
  }, [step, hasMoreArtists, loadingArtists, displayedArtistsCount, allArtistsLoaded]);

  const toggleLanguage = (code: string) => {
    if (selectedLanguages.includes(code)) {
      setSelectedLanguages(prev => prev.filter(l => l !== code));
    } else if (selectedLanguages.length < 3) {
      setSelectedLanguages(prev => [...prev, code]);
    }
  };

  const toggleArtist = (artist: Artist) => {
    if (selectedArtists.some(a => a.artist_id === artist.artist_id)) {
      setSelectedArtists(prev => prev.filter(a => a.artist_id !== artist.artist_id));
    } else {
      setSelectedArtists(prev => [...prev, artist]);
    }
  };

  const handleLanguageConfirm = () => {
    if (selectedLanguages.length > 0) {
      setStep("artists");
    }
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      // Verify token before saving
      const token = getAuthToken();
      if (!token) {
        alert("Session expired. Please log in again.");
        router.push("/");
        return;
      }

      // Try to verify token first
      try {
        await api.verifyToken(token);
      } catch (verifyErr) {
        console.error("Token expired, redirecting to login:", verifyErr);
        alert("Your session has expired. Please log in again.");
        router.push("/");
        return;
      }

      await api.savePreferences({
        languages: selectedLanguages,
        artists: selectedArtists.map(a => a.artist_name),
        onboarding_complete: true,
      });
      router.push("/dashboard");
    } catch (err) {
      console.error("Failed to save preferences:", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to save preferences. Please try again.";
      if (errorMessage.includes("401") || errorMessage.includes("expired") || errorMessage.includes("Invalid")) {
        alert("Your session has expired. Please log in again.");
        router.push("/");
      } else {
        alert(errorMessage);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a0a0a] via-[#121212] to-[#0d0d0d] flex items-center justify-center p-4 pt-32 sm:pt-36">
      <Navbar />
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-4xl relative z-10"
        style={{
          background: "rgba(255, 255, 255, 0.05)",
          backdropFilter: "blur(20px) saturate(200%)",
          WebkitBackdropFilter: "blur(20px) saturate(200%)",
          border: "1px solid rgba(255, 255, 255, 0.1)",
          borderRadius: "24px",
          padding: "32px",
        }}
      >
        <AnimatePresence mode="wait">
          {step === "languages" && (
            <motion.div
              key="languages"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.3 }}
            >
              <div className="flex items-center gap-3 mb-6">
                <Globe className="w-6 h-6 text-white" />
                <h2 className="text-3xl font-light text-white">Select Your Languages</h2>
              </div>
              <p className="text-white/60 mb-6">Choose up to 3 languages you enjoy listening to</p>
              
              <div className="max-h-[500px] overflow-y-auto pr-2 custom-scrollbar mb-6">
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {languagesToShow.length === 0 ? (
                    <div className="col-span-full text-center py-12">
                      <Loader2 className="w-8 h-8 text-white animate-spin mx-auto mb-4" />
                      <p className="text-white/60">Loading languages...</p>
                    </div>
                  ) : (
                    languagesToShow.map((lang) => (
                    <motion.button
                      key={lang.code}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => toggleLanguage(lang.code)}
                      disabled={!selectedLanguages.includes(lang.code) && selectedLanguages.length >= 3}
                      className={`p-4 rounded-xl text-left transition-all duration-300 ${
                        selectedLanguages.includes(lang.code)
                          ? "bg-white/20 border-2 border-white/40"
                          : "bg-white/5 border-2 border-white/10 hover:bg-white/10"
                      } ${!selectedLanguages.includes(lang.code) && selectedLanguages.length >= 3 ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-white font-medium text-sm">{lang.name}</span>
                          {selectedLanguages.includes(lang.code) && (
                            <Check className="w-4 h-4 text-white" />
                          )}
                        </div>
                        <span className="text-white/60 text-xs">{lang.nativeName}</span>
                      </motion.button>
                    ))
                  )}
                </div>
              </div>
              
              <div className="flex justify-between items-center">
                <span className="text-white/60 text-sm">
                  {selectedLanguages.length} of 3 selected
                </span>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={handleLanguageConfirm}
                  disabled={selectedLanguages.length === 0}
                  className={`px-8 py-3 rounded-xl text-white font-medium transition-all duration-300 ${
                    selectedLanguages.length === 0
                      ? "bg-white/10 cursor-not-allowed"
                      : "bg-white/20 hover:bg-white/30"
                  }`}
                >
                  Confirm
                </motion.button>
              </div>
            </motion.div>
          )}

          {step === "artists" && (
            <motion.div
              key="artists"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.3 }}
            >
              <div className="flex items-center gap-3 mb-6">
                <Music className="w-6 h-6 text-white" />
                <h2 className="text-3xl font-light text-white">Select Your Favorite Artists</h2>
              </div>
              <p className="text-white/60 mb-6">Choose artists you love from your selected languages</p>
              
              <div className="max-h-[500px] overflow-y-auto pr-2 custom-scrollbar mb-6">
                {artists.length === 0 && loadingArtists ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                    {Array.from({ length: 12 }).map((_, i) => (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: i * 0.05 }}
                        className="relative"
                      >
                        <div
                          className="relative aspect-square rounded-xl overflow-hidden"
                          style={{
                            background: "rgba(255, 255, 255, 0.03)",
                            backdropFilter: "blur(20px) saturate(200%)",
                            WebkitBackdropFilter: "blur(20px) saturate(200%)",
                            border: "1px solid rgba(255, 255, 255, 0.08)",
                          }}
                        >
                          <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent" />
                          <div 
                            className="absolute inset-0"
                            style={{ 
                              background: "linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.1), transparent)",
                              animation: "shimmer 2s infinite",
                            }}
                          />
                        </div>
                        <div className="mt-2 h-4 bg-white/5 rounded" style={{
                          backdropFilter: "blur(10px)",
                          border: "1px solid rgba(255, 255, 255, 0.05)",
                        }} />
                      </motion.div>
                    ))}
                  </div>
                ) : artists.length === 0 ? (
                  <div className="flex items-center justify-center py-12">
                    <p className="text-white/60">No artists found</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                    {artists.map((artist) => (
                      <motion.button
                        key={artist.artist_id}
                        whileHover={{ scale: 1.02, y: -2 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => toggleArtist(artist)}
                        className="relative group"
                      >
                        <div
                          className={`relative aspect-square rounded-xl overflow-hidden transition-all duration-300 ${
                            selectedArtists.some(a => a.artist_id === artist.artist_id)
                              ? "ring-4 ring-white/40"
                              : "ring-2 ring-white/10"
                          }`}
                        >
                          {artist.picture_url ? (
                            <img
                              src={artist.picture_url}
                              alt={artist.artist_name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full bg-white/10 flex items-center justify-center">
                              <Music className="w-12 h-12 text-white/40" />
                            </div>
                          )}
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                            {selectedArtists.some(a => a.artist_id === artist.artist_id) && (
                              <div className="w-12 h-12 rounded-full bg-white/90 flex items-center justify-center">
                                <Check className="w-6 h-6 text-black" />
                              </div>
                            )}
                          </div>
                        </div>
                        <p className="text-white text-sm font-medium mt-2 text-center truncate">
                          {artist.artist_name}
                        </p>
                      </motion.button>
                    ))}
                  </div>
                )}
                <div ref={observerTarget} className="h-4" />
                {loadingArtists && artists.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 mt-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <motion.div
                        key={`loading-${i}`}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: i * 0.1 }}
                        className="relative"
                      >
                        <div
                          className="relative aspect-square rounded-xl overflow-hidden"
                          style={{
                            background: "rgba(255, 255, 255, 0.03)",
                            backdropFilter: "blur(20px) saturate(200%)",
                            WebkitBackdropFilter: "blur(20px) saturate(200%)",
                            border: "1px solid rgba(255, 255, 255, 0.08)",
                          }}
                        >
                          <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent" />
                          <div 
                            className="absolute inset-0"
                            style={{ 
                              background: "linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.1), transparent)",
                              animation: "shimmer 2s infinite",
                            }}
                          />
                        </div>
                        <div className="mt-2 h-4 bg-white/5 rounded" style={{
                          backdropFilter: "blur(10px)",
                          border: "1px solid rgba(255, 255, 255, 0.05)",
                        }} />
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>
              
              <div className="flex justify-between items-center">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setStep("languages")}
                  className="px-6 py-3 rounded-xl text-white font-medium transition-all duration-300 bg-white/10 hover:bg-white/20"
                >
                  Back
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={handleFinish}
                  disabled={saving}
                  className="px-8 py-3 rounded-xl text-white font-medium transition-all duration-300 bg-white/20 hover:bg-white/30 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Finish"
                  )}
                </motion.button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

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
        @keyframes shimmer {
          0% {
            transform: translateX(-100%);
          }
          100% {
            transform: translateX(100%);
          }
        }
      `}</style>
    </div>
  );
}
