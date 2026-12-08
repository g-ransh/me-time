import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, X, Radio } from 'lucide-react';
import { useStore } from '../store/useStore';
import { getTVDetails, getTVSeasonDetails } from '../lib/tmdb';

interface PlayerSourceOption {
  id: string;
  name: string;
  label: string;
  url: string;
}

const MEDIA_PROVIDERS = [
  {
    id: 'cinesrc',
    name: 'Server 1',
    label: 'HD',
    buildUrl: (id: number, type: 'movie' | 'tv', s: number, e: number) =>
      type === 'tv'
        ? `https://cinesrc.st/embed/tv/${id}/${s}/${e}?initial_quality=720p`
        : `https://cinesrc.st/embed/movie/${id}?initial_quality=720p`,
  },
  {
    id: '2embed',
    name: 'Server 2',
    label: 'Fast',
    buildUrl: (id: number, type: 'movie' | 'tv', s: number, e: number) =>
      type === 'tv'
        ? `https://www.2embed.cc/embedtv/${id}&s=${s}&e=${e}`
        : `https://www.2embed.cc/embed/${id}`,
  },
  {
    id: 'vidking',
    name: 'Server 3',
    label: 'Backup',
    buildUrl: (id: number, type: 'movie' | 'tv', s: number, e: number) =>
      type === 'tv'
        ? `https://vidking.net/embed/tv/${id}/${s}/${e}`
        : `https://vidking.net/embed/movie/${id}`,
  },
];

const VideoPlayer: React.FC = () => {
  const { isPlayerOpen, setIsPlayerOpen, playerMedia, setPlayerMedia, addToContinueWatching } = useStore();

  const [providerIndex, setProviderIndex] = useState(0);
  const [showSourceMenu, setShowSourceMenu] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [loadStatus, setLoadStatus] = useState<'loading' | 'loaded' | 'failed'>('loading');
  const [, setIsPlaying] = useState(true);

  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [panelSeason, setPanelSeason] = useState(playerMedia?.season ?? 1);
  const [totalSeasons, setTotalSeasons] = useState(1);
  const [episodes, setEpisodes] = useState<any[]>([]);
  const [panelLoading, setPanelLoading] = useState(false);
  const [, setPanelError] = useState(false);

  const episodeCache = useRef<{ [seasonNum: number]: any[] }>({});
  const sourceMenuRef = useRef<HTMLDivElement>(null);
  const autoFallbackRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const season = playerMedia?.season ?? 1;
  const episode = playerMedia?.episode ?? 1;
  const type = playerMedia?.type ?? 'movie';
  const isSports = type === 'sports';

  const sourceOptions: PlayerSourceOption[] = useMemo(() => {
    if (!playerMedia) return [];
    if (playerMedia.type === 'sports' && playerMedia.sportEvent) {
      return playerMedia.sportEvent.sources.map((src) => ({
        id: src.id,
        name: src.name,
        label: src.quality,
        url: src.embedUrl,
      }));
    }
    const mediaType = playerMedia.type === 'tv' ? 'tv' : 'movie';
    return MEDIA_PROVIDERS.map((p) => ({
      id: p.id,
      name: p.name,
      label: p.label,
      url: p.buildUrl(playerMedia.id, mediaType, season, episode),
    }));
  }, [playerMedia, season, episode]);

  const safeProviderIndex = sourceOptions.length > 0 ? providerIndex % sourceOptions.length : 0;
  const currentSource = sourceOptions[safeProviderIndex];
  const currentUrl = currentSource?.url || '';

  const crystalGlassStyle = {
    backgroundColor: 'rgba(10, 10, 14, 0.1)',
    backgroundImage: 'linear-gradient(135deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0.01) 100%)',
    backdropFilter: 'blur(5px) saturate(170%) brightness(115%)',
    WebkitBackdropFilter: 'blur(5px) saturate(170%) brightness(115%)',
    border: 'none',
    boxShadow: 'inset 0 1px 0 0 rgba(255, 255, 255, 0.15)',
  };

  const containerPanelStyle = {
    backgroundColor: 'rgba(10, 10, 14, 0.2)',
    backgroundImage: 'linear-gradient(135deg, rgba(255,255,255,0.03) 0%, rgba(255,255,255,0.005) 100%)',
    backdropFilter: 'blur(5px) saturate(180%) brightness(100%)',
    WebkitBackdropFilter: 'blur(5px) saturate(180%) brightness(100%)',
    border: 'none',
    boxShadow: 'inset 0 1px 1px 0 rgba(255, 255, 255, 0.15)',
  };

  useEffect(() => {
    if (!isPlayerOpen || !playerMedia || playerMedia.type === 'sports') return;

    const mediaAsset = playerMedia as any;
    const historyItem = {
      id: playerMedia.id,
      type: playerMedia.type,
      season: playerMedia.type === 'tv' ? season : undefined,
      episode: playerMedia.type === 'tv' ? episode : undefined,
      title: mediaAsset.title || mediaAsset.name || 'Unknown Title',
      poster_path: mediaAsset.poster_path || null,
      backdrop_path: mediaAsset.backdrop_path || null,
      movie: {
        ...mediaAsset,
        id: playerMedia.id,
        title: mediaAsset.title || mediaAsset.name || 'Unknown Title',
        name: mediaAsset.name || mediaAsset.title || 'Unknown Title',
        poster_path: mediaAsset.poster_path || null,
        backdrop_path: mediaAsset.backdrop_path || null,
        media_type: playerMedia.type,
      },
      watchedAt: Date.now(),
    };

    const currentHistory = JSON.parse(localStorage.getItem('orb_continue_watching') || '[]');
    const filteredHistory = currentHistory.filter((item: any) => item.id !== playerMedia.id);

    localStorage.setItem('orb_continue_watching', JSON.stringify([historyItem, ...filteredHistory]));
  }, [playerMedia?.id, season, episode, isPlayerOpen, playerMedia?.type]);

  useEffect(() => {
    setProviderIndex(playerMedia?.initialSourceIndex ?? 0);
    setIframeKey((k) => k + 1);
    setLoadStatus('loading');
    setIsPlaying(true);

    episodeCache.current = {};
    setEpisodes([]);
    setTotalSeasons(1);
    setPanelSeason(playerMedia?.season ?? 1);
    setPanelError(false);
    setPanelLoading(false);
  }, [playerMedia?.id, playerMedia?.sportEvent?.id]);

  useEffect(() => {
    if (loadStatus !== 'loading' || sourceOptions.length <= 1) {
      if (autoFallbackRef.current) clearTimeout(autoFallbackRef.current);
      return;
    }

    autoFallbackRef.current = setTimeout(() => {
      setProviderIndex((p) => (p + 1) % sourceOptions.length);
      setIframeKey((k) => k + 1);
    }, 9000);

    return () => {
      if (autoFallbackRef.current) clearTimeout(autoFallbackRef.current);
    };
  }, [loadStatus, safeProviderIndex, sourceOptions.length]);

  useEffect(() => {
    document.body.style.overflow = isPlayerOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isPlayerOpen]);

  useEffect(() => {
    const handleMessage = () => {
      setIsPlaying((p) => !p);
    };
    window.addEventListener('blur', handleMessage);
    return () => window.removeEventListener('blur', handleMessage);
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (sourceMenuRef.current && !sourceMenuRef.current.contains(e.target as Node)) {
        setShowSourceMenu(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!isPlayerOpen) return;
      if (e.key === 'Escape') {
        if (isPanelOpen) setIsPanelOpen(false);
        else if (showSourceMenu) setShowSourceMenu(false);
        else setIsPlayerOpen(false);
      }
      if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isPlayerOpen, isPanelOpen, showSourceMenu]);

  useEffect(() => {
    if (!isPlayerOpen || type !== 'tv' || !playerMedia?.id) return;

    const fetchSeasonData = async () => {
      if (episodeCache.current[panelSeason]) {
        setEpisodes(episodeCache.current[panelSeason]);
        setPanelLoading(false);
        setPanelError(false);
        return;
      }
      setPanelLoading(true);
      setPanelError(false);
      try {
        const seriesData = await getTVDetails(playerMedia.id);
        if (seriesData?.number_of_seasons) {
          setTotalSeasons(seriesData.number_of_seasons);
        }
        const data = await getTVSeasonDetails(playerMedia.id, panelSeason);
        const fetchedEpisodes = data?.episodes || [];
        episodeCache.current[panelSeason] = fetchedEpisodes;
        setEpisodes(fetchedEpisodes);
      } catch {
        setPanelError(true);
      } finally {
        setPanelLoading(false);
      }
    };
    fetchSeasonData();
  }, [playerMedia?.id, panelSeason, isPlayerOpen, type]);

  if (!playerMedia) return null;

  const headerTitle = isSports
    ? playerMedia.sportEvent?.title || 'Live Sports Broadcast'
    : type === 'tv'
      ? `Season ${season} · Episode ${episode}`
      : 'Feature Presentation';

  return (
    <AnimatePresence>
      {isPlayerOpen && (
        <motion.div
          className="fixed inset-0 z-[999] bg-[#020204] flex flex-col overflow-hidden select-none"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {/* ── TOP BAR CONTROL ROW ── */}
          <div
            className="absolute top-0 left-0 right-0 z-40 flex items-center justify-between gap-[26px] px-6 pt-6 pb-[42px] pointer-events-none"
            style={{ background: 'linear-gradient(to bottom, rgba(4,4,6,0.96) 0%, rgba(4,4,6,0.38) 61.8%, transparent 100%)' }}
          >
            <div className="flex items-center gap-[16px] min-w-0 flex-1 pointer-events-auto">
              <motion.button
                onClick={() => setIsPlayerOpen(false)}
                className="w-[42px] h-[42px] rounded-full flex items-center justify-center text-white/70 hover:text-white transition-all cursor-pointer shrink-0"
                style={crystalGlassStyle}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
              >
                <ArrowLeft size={16} />
              </motion.button>
              <div className="min-w-0 text-left flex items-center gap-3">
                {isSports && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-red-600/25 border border-red-500/40 text-red-400 text-[11px] font-bold uppercase shrink-0">
                    <Radio size={12} className="animate-pulse" />
                    LIVE
                  </span>
                )}
                <p className="text-white/90 font-medium text-sm md:text-base tracking-tight truncate">
                  {headerTitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-[10px] z-50 pointer-events-auto" ref={sourceMenuRef}>
              {type === 'tv' && (
                <motion.button
                  onClick={(e) => {
                    e.stopPropagation();
                    setPanelSeason(season);
                    setIsPanelOpen(true);
                  }}
                  className="px-[21px] py-[13px] rounded-full text-xs font-medium text-white flex items-center transition-all cursor-pointer group"
                  style={crystalGlassStyle}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                >
                  <span className="text-white/90 group-hover:text-white transition-colors">{`S${season} · E${episode}`}</span>
                </motion.button>
              )}

              {currentSource && (
                <div className="relative">
                  <motion.button
                    onClick={() => setShowSourceMenu((s) => !s)}
                    className="flex items-center gap-2 px-[21px] py-[13px] rounded-full text-xs font-medium text-white/80 hover:text-white transition-all cursor-pointer"
                    style={crystalGlassStyle}
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                  >
                    <span>{currentSource.name}</span>
                  </motion.button>

                  <AnimatePresence>
                    {showSourceMenu && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: -5 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: -5 }}
                        className="absolute right-0 top-full mt-[10px] w-60 rounded-2xl overflow-hidden p-1.5 border shadow-2xl max-h-80 overflow-y-auto"
                        style={{
                          backgroundColor: 'rgba(12, 12, 16, 0.85)',
                          backgroundImage: 'linear-gradient(135deg, rgba(255,255,255,0.03) 0%, rgba(255,255,255,0.05) 100%)',
                          backdropFilter: 'blur(45px) saturate(180%) brightness(110%)',
                          WebkitBackdropFilter: 'blur(45px) saturate(180%) brightness(110%)',
                          borderColor: 'rgba(255, 255, 255, 0.1)',
                          boxShadow: '0 35px 80px -20px rgba(0, 0, 0, 0.95), inset 0 1px 1px 0 rgba(255, 255, 255, 0.15)',
                        }}
                      >
                        {sourceOptions.map((p, i) => (
                          <button
                            key={p.id}
                            onClick={() => {
                              setProviderIndex(i);
                              setShowSourceMenu(false);
                              setLoadStatus('loading');
                              setIframeKey((k) => k + 1);
                            }}
                            className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left rounded-xl text-xs font-medium transition-all cursor-pointer ${
                              i === safeProviderIndex
                                ? 'bg-white/15 text-white'
                                : 'text-white/50 hover:text-white hover:bg-white/5'
                            }`}
                          >
                            <span className="truncate">{p.name}</span>
                            <span className="text-[10px] opacity-50 font-semibold uppercase shrink-0">{p.label}</span>
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </div>

          {/* ── UNSANDBOXED HIGH PERFORMANCE IFRAME EMBED PORT ── */}
          <div className="flex-1 w-full h-full relative bg-black z-10">
            <AnimatePresence>
              {loadStatus === 'loading' && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#050508]"
                >
                  <div className="text-center mb-6 px-4">
                    <p className="text-white/90 font-medium text-base md:text-lg tracking-tight mb-1">
                      {headerTitle}
                    </p>
                    <p className="text-white/40 text-xs tracking-wide">
                      Connecting to {currentSource?.name || 'stream node'}...
                    </p>
                  </div>
                  <div className="w-32 h-[2px] bg-white/5 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full w-1/2"
                      style={{ background: 'linear-gradient(90deg, transparent, #ef4444, transparent)' }}
                      animate={{ x: ['-100%', '300%'] }}
                      transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {currentUrl && (
              <iframe
                key={iframeKey}
                src={currentUrl}
                className="w-full h-full border-0 absolute inset-0"
                allowFullScreen
                allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                referrerPolicy="strict-origin-when-cross-origin"
                loading="eager"
                title={headerTitle}
                onLoad={() => {
                  setLoadStatus('loaded');

                  if (playerMedia && playerMedia.type !== 'sports') {
                    const mediaAsset = playerMedia as any;
                    try {
                      addToContinueWatching({
                        id: playerMedia.id,
                        type: playerMedia.type,
                        season: type === 'tv' ? season : undefined,
                        episode: type === 'tv' ? episode : undefined,
                        movie: {
                          ...mediaAsset,
                          id: playerMedia.id,
                          title: mediaAsset.title || mediaAsset.name || 'Unknown Title',
                          name: mediaAsset.name || mediaAsset.title || 'Unknown Title',
                          poster_path: mediaAsset.poster_path || null,
                          backdrop_path: mediaAsset.backdrop_path || null,
                          media_type: playerMedia.type,
                        },
                      });
                    } catch {
                      // Local cache fallback already persisted
                    }
                  }
                }}
              />
            )}
          </div>

          {/* ── EPISODE SELECTOR SLIDING DRAWER PANEL (TV ONLY) ── */}
          <AnimatePresence>
            {isPanelOpen && type === 'tv' && (
              <>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setIsPanelOpen(false)}
                  className="absolute inset-0 z-[100] bg-black/60 backdrop-blur-xl cursor-pointer"
                />
                <motion.div
                  initial={{ scale: 0.97, opacity: 0, y: 20 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  exit={{ scale: 0.97, opacity: 0, y: 20 }}
                  className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[92vw] max-w-4xl h-[76vh] z-[101] rounded-3xl p-6 md:p-8 flex flex-col overflow-hidden text-left"
                  style={containerPanelStyle}
                >
                  <div className="flex items-center justify-between mb-5 shrink-0">
                    <div>
                      <h3 className="text-[16px] font-medium text-white/30">Navigation Index</h3>
                      <p className="text-base font-medium text-white tracking-tight">Select Season & Track</p>
                    </div>
                    <motion.button
                      onClick={() => setIsPanelOpen(false)}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-white/60 hover:text-white cursor-pointer transition-all"
                      style={crystalGlassStyle}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                    >
                      <X size={14} />
                    </motion.button>
                  </div>

                  <div className="flex items-center gap-[10px] overflow-x-auto pb-4 border-b border-white/5 scrollbar-none shrink-0">
                    {Array.from({ length: totalSeasons }).map((_, idx) => {
                      const sNum = idx + 1;
                      const isTargetActive = panelSeason === sNum;
                      return (
                        <motion.button
                          key={sNum}
                          onClick={() => setPanelSeason(sNum)}
                          className="px-[21px] py-[13px] rounded-full text-xs font-medium transition-all whitespace-nowrap cursor-pointer text-white flex items-center justify-center"
                          style={{
                            ...crystalGlassStyle,
                            backgroundColor: isTargetActive ? 'rgba(239, 68, 68, 0.5)' : 'rgba(255, 255, 255, 0.03)',
                            borderColor: isTargetActive ? 'rgba(239, 68, 68, 0.4)' : 'rgba(255, 255, 255, 0.1)',
                            boxShadow: isTargetActive ? 'inset 0 1px 0 0 rgba(255, 255, 255, 0.2)' : '0 0px 0 rgba(0, 0, 0, 0.2)',
                          }}
                          whileHover={{ scale: 0.96 }}
                          whileTap={{ scale: 1.04 }}
                        >
                          Season {sNum}
                        </motion.button>
                      );
                    })}
                  </div>

                  <div className="flex-1 overflow-y-auto mt-4 space-y-2.5 custom-scrollbar pr-1">
                    {panelLoading
                      ? Array.from({ length: 4 }).map((_, idx) => (
                          <div key={idx} className="w-full h-20 rounded-xl bg-white/[0.02] border border-white/5 animate-pulse flex items-center p-3 gap-4">
                            <div className="w-24 h-full bg-white/5 rounded-lg" />
                            <div className="flex-1 space-y-2">
                              <div className="w-1/3 h-3 bg-white/5 rounded" />
                              <div className="w-1/2 h-2 bg-white/5 rounded" />
                            </div>
                          </div>
                        ))
                      : episodes.map((ep) => {
                          const isCurrent = season === panelSeason && episode === ep.episode_number;
                          return (
                            <motion.div
                              key={ep.id}
                              onClick={() => {
                                if (!playerMedia) return;
                                setPlayerMedia({ ...playerMedia, season: panelSeason, episode: ep.episode_number });
                                setIsPanelOpen(false);
                                setIframeKey((k) => k + 1);
                              }}
                              className="flex items-center gap-4 p-3 rounded-xl border transition-all cursor-pointer select-none group"
                              style={{
                                backgroundColor: isCurrent ? 'rgba(239, 68, 68, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                                borderColor: 'rgba(255, 255, 255, 0)',
                                backdropFilter: 'blur(10px) saturate(180%) brightness(100%)',
                                WebkitBackdropFilter: 'blur(10px) saturate(180%) brightness(100%)',
                              }}
                              whileHover={{ x: 4, backgroundColor: isCurrent ? 'rgba(239, 68, 68, 0.15)' : 'rgba(255, 255, 255, 0.04)' }}
                            >
                              <span className={`text-xs font-medium w-4 text-center ${isCurrent ? 'text-red-300' : 'text-white/20'}`}>
                                {ep.episode_number}
                              </span>
                              <div className="w-24 aspect-video rounded-lg overflow-hidden border border-white/5 bg-white/5 shrink-0">
                                {ep.still_path ? (
                                  <img
                                    src={`https://image.tmdb.org/t/p/w300${ep.still_path}`}
                                    alt=""
                                    className="w-full h-full object-cover opacity-60 transition-opacity group-hover:opacity-80"
                                  />
                                ) : (
                                  <div className="w-full h-full bg-neutral-900" />
                                )}
                              </div>
                              <div className="flex-1 min-w-0 text-left">
                                <h4 className={`text-xs md:text-sm font-medium truncate ${isCurrent ? 'text-red-300' : 'text-white/90 group-hover:text-white'}`}>
                                  {ep.name}
                                </h4>
                                <div className="flex items-center gap-2 mt-0.5 text-[10px] font-medium text-white/30">
                                  {ep.air_date && <span>{ep.air_date}</span>}
                                  {ep.runtime && <span>• {ep.runtime}m</span>}
                                </div>
                              </div>
                            </motion.div>
                          );
                        })}
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default VideoPlayer;