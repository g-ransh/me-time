import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ArrowLeft, Server, ChevronDown, ListVideo, Check, X, Clock } from 'lucide-react';
import { useStore } from '../store/useStore';
import {
  getTitle,
  getBackdropUrl,
  getTVDetails,
  getTVSeasonDetails,
  TVEpisodeItem,
} from '../lib/tmdb';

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
  const {
    isPlayerOpen,
    setIsPlayerOpen,
    playerMedia,
    setPlayerMedia,
    addToContinueWatching,
  } = useStore();

  const [providerIndex, setProviderIndex] = useState(0);
  const [showSourceMenu, setShowSourceMenu] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [loadStatus, setLoadStatus] = useState<'loading' | 'loaded'>('loading');

  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [panelSeason, setPanelSeason] = useState(playerMedia?.season ?? 1);
  const [totalSeasons, setTotalSeasons] = useState(1);
  const [episodes, setEpisodes] = useState<TVEpisodeItem[]>([]);
  const [panelLoading, setPanelLoading] = useState(false);

  const episodeCache = useRef<Record<number, TVEpisodeItem[]>>({});
  const sourceMenuRef = useRef<HTMLDivElement>(null);
  const autoFallbackRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const season = playerMedia?.season ?? 1;
  const episode = playerMedia?.episode ?? 1;
  const type = playerMedia?.type ?? 'movie';
  const isSports = type === 'sports';
  const isTV = type === 'tv';

  const sourceOptions: PlayerSourceOption[] = useMemo(() => {
    if (!playerMedia) return [];
    if (playerMedia.type === 'sports' && playerMedia.sportEvent) {
      return (playerMedia.sportEvent.sources || []).map((src, idx) => ({
        id: src.id || `sport-src-${idx}`,
        name: src.name,
        label: src.quality || 'HD',
        url: src.embedUrl,
      }));
    }
    const mediaType: 'movie' | 'tv' = playerMedia.type === 'tv' ? 'tv' : 'movie';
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

  // Persist playback progress & full artwork metadata immediately
  useEffect(() => {
    if (!isPlayerOpen || !playerMedia || playerMedia.type === 'sports') return;
    const mediaAsset: any = playerMedia.movie || playerMedia;

    addToContinueWatching({
      id: playerMedia.id,
      type: playerMedia.type,
      season: isTV ? season : undefined,
      episode: isTV ? episode : undefined,
      movie: {
        ...mediaAsset,
        id: playerMedia.id,
        title: mediaAsset.title || mediaAsset.name || 'Untitled',
        name: mediaAsset.name || mediaAsset.title || 'Untitled',
        poster_path: mediaAsset.poster_path || null,
        backdrop_path: mediaAsset.backdrop_path || null,
        release_date: mediaAsset.release_date || '',
        first_air_date: mediaAsset.first_air_date || '',
        media_type: playerMedia.type,
      },
    });
  }, [
    isPlayerOpen,
    playerMedia?.id,
    playerMedia?.type,
    isTV,
    season,
    episode,
    addToContinueWatching,
  ]);

  // Reset provider & episode cache on title change
  useEffect(() => {
    setProviderIndex(playerMedia?.initialSourceIndex ?? 0);
    setIframeKey((k) => k + 1);
    setLoadStatus('loading');
    setShowSourceMenu(false);
    setIsPanelOpen(false);

    episodeCache.current = {};
    setEpisodes([]);
    setTotalSeasons(1);
    setPanelSeason(playerMedia?.season ?? 1);
    setPanelLoading(false);
  }, [playerMedia?.id, playerMedia?.type, playerMedia?.sportEvent?.id, playerMedia?.initialSourceIndex]);

  // Auto-rotate to backup server if primary stream stalls
  useEffect(() => {
    if (!isPlayerOpen || loadStatus !== 'loading' || sourceOptions.length <= 1) {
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
  }, [isPlayerOpen, loadStatus, safeProviderIndex, sourceOptions.length]);

  // Lock page scroll while player is open
  useEffect(() => {
    document.body.style.overflow = isPlayerOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isPlayerOpen]);

  // Close server popover on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (sourceMenuRef.current && !sourceMenuRef.current.contains(e.target as Node)) {
        setShowSourceMenu(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Keyboard Escape handler
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!isPlayerOpen) return;
      if (e.key === 'Escape') {
        if (isPanelOpen) setIsPanelOpen(false);
        else if (showSourceMenu) setShowSourceMenu(false);
        else handleClose();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isPlayerOpen, isPanelOpen, showSourceMenu]);

  // Load TV seasons and episode list
  useEffect(() => {
    if (!isPlayerOpen || !isTV || !playerMedia?.id) return;

    const fetchSeasonData = async () => {
      if (episodeCache.current[panelSeason]) {
        setEpisodes(episodeCache.current[panelSeason]);
        setPanelLoading(false);
        return;
      }
      setPanelLoading(true);
      try {
        const seriesData = await getTVDetails(playerMedia.id);
        if (seriesData?.number_of_seasons) {
          setTotalSeasons(Math.max(1, seriesData.number_of_seasons));
        }
        const data = await getTVSeasonDetails(playerMedia.id, panelSeason);
        const fetchedEpisodes = data?.episodes || [];
        episodeCache.current[panelSeason] = fetchedEpisodes;
        setEpisodes(fetchedEpisodes);
      } catch {
        setEpisodes([]);
      } finally {
        setPanelLoading(false);
      }
    };

    fetchSeasonData();
  }, [playerMedia?.id, panelSeason, isPlayerOpen, isTV]);

  if (!isPlayerOpen || !playerMedia) return null;

  const headerTitle = isSports
    ? playerMedia.sportEvent?.title || 'Live Sports Broadcast'
    : playerMedia.movie
      ? getTitle(playerMedia.movie)
      : 'Now Playing';

  const handleClose = () => {
    setIsPlayerOpen(false);
    setPlayerMedia(null);
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-[#07090d] text-white flex flex-col overflow-hidden select-none">
      {/* Floating Top Liquid Glass Controls Overlay */}
      <div
        className="absolute top-0 inset-x-0 z-40 flex items-center justify-between gap-4 px-4 sm:px-8 pt-5 pb-12 pointer-events-none"
        style={{
          background:
            'linear-gradient(to bottom, rgba(7,9,13,0.88) 0%, rgba(7,9,13,0.42) 60%, transparent 100%)',
        }}
      >
        {/* Left: Circular Back Button + Title */}
        <div className="flex items-center gap-3.5 min-w-0 flex-1 pointer-events-auto">
          <button
            type="button"
            onClick={handleClose}
            aria-label="Back"
            className="liquid-glass w-11 h-11 rounded-full inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <ArrowLeft size={17} />
          </button>

          <div className="min-w-0 flex items-center gap-2.5">
            {isSports && (
              <span className="px-2.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold tracking-wider uppercase shrink-0">
                LIVE
              </span>
            )}
            <div className="min-w-0">
              <h1 className="font-display text-[15px] sm:text-[17px] font-semibold text-white truncate">
                {headerTitle}
              </h1>
              {isTV && (
                <p className="text-[12px] text-white/65 tabular-nums">
                  Season {season} · Episode {episode}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Right: TV Episode Pill + Borderless Liquid Glass Server Menu */}
        <div className="flex items-center gap-2.5 z-50 pointer-events-auto" ref={sourceMenuRef}>
          {isTV && (
            <button
              type="button"
              onClick={() => {
                setPanelSeason(season);
                setIsPanelOpen(true);
              }}
              aria-label="Episodes"
              className="liquid-glass h-11 px-4 rounded-full text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer tabular-nums"
            >
              <ListVideo size={15} />
              <span>{`S${season} · E${episode}`}</span>
            </button>
          )}

          {currentSource && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowSourceMenu((s) => !s)}
                aria-label="Select stream server"
                className="liquid-glass h-11 px-4 rounded-full text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer"
              >
                <Server size={14} className="text-sky-400" />
                <span className="max-w-[140px] sm:max-w-[200px] truncate">
                  {currentSource.name}
                </span>
                <span className="text-[10px] uppercase text-white/60 font-semibold">
                  {currentSource.label}
                </span>
                <ChevronDown size={14} className="text-white/70" />
              </button>

              {showSourceMenu && (
                <div className="liquid-glass-surface absolute right-0 top-full mt-2.5 w-64 rounded-[24px] p-1.5 z-50 max-h-80 overflow-y-auto scrollbar-hide">
                  {sourceOptions.map((src, idx) => {
                    const isSelected = idx === safeProviderIndex;
                    return (
                      <button
                        key={src.id}
                        type="button"
                        onClick={() => {
                          setProviderIndex(idx);
                          setShowSourceMenu(false);
                          setLoadStatus('loading');
                          setIframeKey((k) => k + 1);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-4 py-2.5 rounded-full text-[13px] transition-all cursor-pointer ${
                          isSelected
                            ? 'liquid-glass-prominent font-semibold'
                            : 'text-white/85 hover:text-white hover:bg-white/10 font-medium'
                        }`}
                      >
                        <span className="truncate">{src.name}</span>
                        <span className="inline-flex items-center gap-1.5 text-[10px] uppercase font-semibold opacity-75 shrink-0">
                          <span>{src.label}</span>
                          {isSelected && <Check size={13} />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main Unsandboxed Iframe Canvas */}
      <div className="relative flex-1 w-full h-full bg-black z-10">
        {loadStatus === 'loading' && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#07090d] text-center px-4">
            <p className="font-display text-[17px] font-semibold text-white mb-1">
              {headerTitle}
            </p>
            <p className="text-[13px] text-white/55">
              Connecting to {currentSource?.name || 'stream server'}…
            </p>
          </div>
        )}

        {currentUrl ? (
          <iframe
            key={iframeKey}
            src={currentUrl}
            className="w-full h-full border-0 absolute inset-0"
            allowFullScreen
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            loading="eager"
            title={headerTitle}
            onLoad={() => setLoadStatus('loaded')}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-sm text-white/55">
            No stream source available for this title.
          </div>
        )}
      </div>

      {/* Borderless Liquid Glass TV Season & Episode Drawer */}
      {isPanelOpen && isTV && (
        <>
          <div
            onClick={() => setIsPanelOpen(false)}
            className="absolute inset-0 z-[100] bg-black/65 backdrop-blur-xl cursor-pointer"
          />

          <div className="liquid-glass-surface absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[92vw] max-w-3xl h-[78vh] z-[101] rounded-[28px] p-6 md:p-8 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between mb-5 shrink-0">
              <div>
                <p className="text-[12px] text-white/55">Episodes</p>
                <h2 className="font-display text-[20px] font-semibold text-white">
                  Select Season &amp; Episode
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setIsPanelOpen(false)}
                aria-label="Close episode drawer"
                className="liquid-glass w-10 h-10 rounded-full flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Season Capsule Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-4 border-b border-white/[0.08] scrollbar-hide shrink-0">
              {Array.from({ length: totalSeasons }).map((_, idx) => {
                const sNum = idx + 1;
                const active = panelSeason === sNum;
                return (
                  <button
                    key={sNum}
                    type="button"
                    onClick={() => setPanelSeason(sNum)}
                    className={`px-4 py-1.5 rounded-full text-[12px] whitespace-nowrap cursor-pointer tabular-nums transition-all ${
                      active
                        ? 'liquid-glass-prominent font-semibold'
                        : 'liquid-glass text-white/80 hover:text-white font-medium'
                    }`}
                  >
                    Season {sNum}
                  </button>
                );
              })}
            </div>

            {/* Episodes List */}
            <div className="flex-1 overflow-y-auto mt-4 space-y-2.5 scrollbar-hide pr-1">
              {panelLoading
                ? Array.from({ length: 5 }).map((_, idx) => (
                    <div key={idx} className="w-full h-20 rounded-[20px] bg-white/[0.05]" />
                  ))
                : episodes.map((ep) => {
                    const isCurrent = season === panelSeason && episode === ep.episode_number;
                    const still = getBackdropUrl(
                      ep.still_path || playerMedia.movie?.backdrop_path || null,
                      'w300'
                    );
                    return (
                      <button
                        key={ep.id}
                        type="button"
                        onClick={() => {
                          setPlayerMedia({
                            ...playerMedia,
                            season: panelSeason,
                            episode: ep.episode_number,
                          });
                          setIsPanelOpen(false);
                          setLoadStatus('loading');
                          setIframeKey((k) => k + 1);
                        }}
                        className={`w-full flex items-center gap-4 p-3 rounded-[20px] text-left transition-all cursor-pointer active:scale-[0.99] ${
                          isCurrent
                            ? 'bg-white/18 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
                            : 'bg-white/[0.05] hover:bg-white/[0.11]'
                        }`}
                      >
                        <span
                          className={`text-[13px] font-semibold w-5 text-center tabular-nums ${
                            isCurrent ? 'text-white' : 'text-white/45'
                          }`}
                        >
                          {ep.episode_number}
                        </span>

                        <div className="w-28 aspect-video rounded-[12px] overflow-hidden bg-black/40 shrink-0">
                          {still && (
                            <img
                              src={still}
                              alt={ep.name}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <h3 className="text-[14px] font-semibold text-white truncate">
                            {ep.name}
                          </h3>
                          <div className="flex items-center gap-2 mt-1 text-[11px] text-white/55 tabular-nums">
                            {ep.air_date && <span>{ep.air_date}</span>}
                            {ep.runtime && (
                              <span className="inline-flex items-center gap-1">
                                <Clock size={10} />
                                {ep.runtime}m
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default VideoPlayer;