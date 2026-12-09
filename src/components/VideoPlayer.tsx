import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Server,
  ChevronLeft,
  ChevronRight,
  ListVideo,
  Minimize2,
  Maximize2,
  ExternalLink,
  Keyboard,
  Volume2,
  VolumeX,
  Play,
  Pause,
  PictureInPicture2,
} from 'lucide-react';
import { useStore } from '../store/useStore';
import { buildMovieTVServers } from '../lib/providers';
import {
  buildAnimeServers,
  fetchJikanAnimeEpisodes,
  fetchJikanAnimeRelations,
  resolveAnimeTmdbId,
} from '../lib/anime';
import { getTVDetails, getTVSeasonDetails } from '../lib/tmdb';
import {
  AnimeAudioType,
  AnimeEpisodeInfo,
  AnimeRelationItem,
  ReplaySegment,
} from '../types';

interface UnifiedSourceOption {
  id: string;
  name: string;
  quality?: string;
  embedUrl: string;
}

interface TmdbEpisodeItem {
  episode_number: number;
  name: string;
  overview?: string;
  still_path?: string | null;
}

declare global {
  interface Window {
    Hls?: {
      isSupported: () => boolean;
      new (config?: Record<string, unknown>): {
        loadSource: (url: string) => void;
        attachMedia: (media: HTMLVideoElement) => void;
        destroy: () => void;
      };
    };
  }
}

function loadHlsScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.Hls) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-metime-hls="true"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject());
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js';
    script.async = true;
    script.dataset.metimeHls = 'true';
    script.onload = () => resolve();
    script.onerror = () => reject();
    document.head.appendChild(script);
  });
}

const NativeHlsPlayer: React.FC<{
  streamUrl: string;
  title: string;
  posterUrl?: string;
}> = ({ streamUrl, title, posterUrl }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !streamUrl) return;

    let hlsInstance: { destroy: () => void } | null = null;
    let cancelled = false;

    const startPlayback = async () => {
      if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = streamUrl;
        video.play().catch(() => setIsPlaying(false));
        return;
      }

      try {
        await loadHlsScript();
        if (cancelled || !window.Hls || !window.Hls.isSupported()) {
          video.src = streamUrl;
          video.play().catch(() => setIsPlaying(false));
          return;
        }
        const hls = new window.Hls({ enableWorker: true, lowLatencyMode: true });
        hls.loadSource(streamUrl);
        hls.attachMedia(video);
        hlsInstance = hls;
        video.play().catch(() => setIsPlaying(false));
      } catch {
        video.src = streamUrl;
      }
    };

    startPlayback();

    return () => {
      cancelled = true;
      if (hlsInstance) hlsInstance.destroy();
    };
  }, [streamUrl]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      v.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setIsMuted(v.muted);
  };

  const togglePiP = async () => {
    const v = videoRef.current;
    if (!v || !document.pictureInPictureEnabled) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await v.requestPictureInPicture();
      }
    } catch {
      // Ignore PiP rejection
    }
  };

  return (
    <div className="relative w-full h-full bg-black flex items-center justify-center group">
      <video
        ref={videoRef}
        poster={posterUrl}
        playsInline
        autoPlay
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onClick={togglePlay}
        className="w-full h-full object-contain cursor-pointer"
      />

      {/* Clean Native HLS Bottom Control Bar */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 liquid-glass-dock px-4 py-2 rounded-full flex items-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className="w-8 h-8 rounded-full hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
        >
          {isPlaying ? <Pause size={15} /> : <Play size={15} className="fill-current" />}
        </button>

        <button
          type="button"
          onClick={toggleMute}
          aria-label={isMuted ? 'Unmute' : 'Mute'}
          className="w-8 h-8 rounded-full hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
        >
          {isMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
        </button>

        <span className="text-[12px] font-medium text-white/80 max-w-[200px] truncate px-1">
          {title}
        </span>

        <button
          type="button"
          onClick={togglePiP}
          aria-label="Picture in Picture"
          className="w-8 h-8 rounded-full hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
        >
          <PictureInPicture2 size={15} />
        </button>
      </div>
    </div>
  );
};

const VideoPlayer: React.FC = () => {
  const {
    playerMedia,
    setPlayerMedia,
    isPlayerOpen,
    setIsPlayerOpen,
    isMiniPlayer,
    setIsMiniPlayer,
    continueWatching,
    addToContinueWatching,
    updateWatchProgress,
  } = useStore();

  const [selectedServerIdx, setSelectedServerIdx] = useState(0);
  const [selectedSegmentIdx, setSelectedSegmentIdx] = useState(0);
  const [season, setSeason] = useState<number>(1);
  const [episode, setEpisode] = useState<number>(1);
  const [animeAudio, setAnimeAudio] = useState<AnimeAudioType>('sub');
  const [animeTmdbId, setAnimeTmdbId] = useState<number | null>(null);
  const [jikanEpisodes, setJikanEpisodes] = useState<AnimeEpisodeInfo[]>([]);
  const [jikanRelations, setJikanRelations] = useState<AnimeRelationItem[]>([]);
  const [tvSeasonsCount, setTvSeasonsCount] = useState<number>(1);
  const [tvEpisodes, setTvEpisodes] = useState<TmdbEpisodeItem[]>([]);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isUltrawideFill, setIsUltrawideFill] = useState(false);
  const [hudVisible, setHudVisible] = useState(true);

  const hudTimeoutRef = useRef<number | null>(null);

  // Sync local playback state whenever playerMedia changes
  useEffect(() => {
    if (!playerMedia) return;
    setSelectedServerIdx(0);
    setSelectedSegmentIdx(0);
    setSeason(playerMedia.season || 1);
    setEpisode(playerMedia.episode || 1);
    setAnimeAudio(playerMedia.audioType || 'sub');
    setIsDrawerOpen(false);
    setIsShortcutsOpen(false);
  }, [playerMedia?.id, playerMedia?.type]);

  // Resolve TMDB cross-ID & Jikan episode titles/filler tags for Anime
  useEffect(() => {
    if (!playerMedia || playerMedia.type !== 'anime') {
      setAnimeTmdbId(null);
      setJikanEpisodes([]);
      setJikanRelations([]);
      return;
    }

    let cancelled = false;
    const title = playerMedia.title || playerMedia.movie?.title || '';
    const isMovie = Boolean(playerMedia.isAnimeMovie);

    if (title) {
      resolveAnimeTmdbId(title, isMovie, playerMedia.anilistId)
        .then((resolvedId) => {
          if (!cancelled) setAnimeTmdbId(resolvedId ?? null);
        })
        .catch(() => {
          if (!cancelled) setAnimeTmdbId(null);
        });
    }

    if (playerMedia.malId) {
      fetchJikanAnimeEpisodes(playerMedia.malId, 2)
        .then((eps) => {
          if (!cancelled) setJikanEpisodes(eps);
        })
        .catch(() => {});

      fetchJikanAnimeRelations(playerMedia.malId)
        .then((rels) => {
          if (!cancelled) setJikanRelations(rels);
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [
    playerMedia?.id,
    playerMedia?.type,
    playerMedia?.title,
    playerMedia?.anilistId,
    playerMedia?.malId,
    playerMedia?.isAnimeMovie,
  ]);

  // Fetch TV seasons & episodes for Series drawer
  useEffect(() => {
    if (!playerMedia || playerMedia.type !== 'tv') {
      setTvEpisodes([]);
      return;
    }

    let cancelled = false;
    getTVDetails(playerMedia.id)
      .then((details) => {
        if (!cancelled && details.number_of_seasons) {
          setTvSeasonsCount(details.number_of_seasons);
        }
      })
      .catch(() => {});

    getTVSeasonDetails(playerMedia.id, season)
      .then((seasonData) => {
        if (!cancelled && Array.isArray(seasonData?.episodes)) {
          setTvEpisodes(seasonData.episodes);
        }
      })
      .catch(() => {
        if (!cancelled) setTvEpisodes([]);
      });

    return () => {
      cancelled = true;
    };
  }, [playerMedia?.id, playerMedia?.type, season]);

  // Persist Continue Watching entry for Movies, Series, and Anime
  useEffect(() => {
    if (!isPlayerOpen || !playerMedia || playerMedia.type === 'sports') return;

    const title =
      playerMedia.title ||
      playerMedia.movie?.title ||
      playerMedia.movie?.name ||
      'Watching';

    addToContinueWatching({
      id: playerMedia.id,
      type: playerMedia.type,
      title,
      poster_path: playerMedia.posterUrl || playerMedia.movie?.poster_path || null,
      backdrop_path: playerMedia.movie?.backdrop_path || playerMedia.posterUrl || null,
      season: playerMedia.type === 'tv' ? season : undefined,
      episode:
        playerMedia.type === 'tv' ||
        (playerMedia.type === 'anime' && !playerMedia.isAnimeMovie)
          ? episode
          : undefined,
      movie: playerMedia.movie,
    });
  }, [
    isPlayerOpen,
    playerMedia?.id,
    playerMedia?.type,
    season,
    episode,
    addToContinueWatching,
  ]);

  // Listen to real-time postMessage watch progress from VidLink & VidSrc
  useEffect(() => {
    if (!isPlayerOpen || !playerMedia || playerMedia.type === 'sports') return;

    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin || '';
      const payload = event.data;
      if (!payload || typeof payload !== 'object') return;

      // VidLink MEDIA_DATA
      if (origin.includes('vidlink.pro') && payload.type === 'MEDIA_DATA') {
        const inner = payload.data || {};
        const watched = Number(inner.watched || inner.currentTime || 0);
        const duration = Number(inner.duration || 0);
        if (watched > 0) {
          updateWatchProgress(playerMedia.id, watched, duration, season, episode);
        }
      }

      // VidSrc PLAYER_EVENT
      if (origin.includes('vidsrc') && payload.type === 'PLAYER_EVENT') {
        const inner = payload.data || {};
        const watched = Number(inner.player_progress || 0);
        const duration = Number(inner.player_duration || 0);
        if (watched > 0) {
          updateWatchProgress(playerMedia.id, watched, duration, season, episode);
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [isPlayerOpen, playerMedia, season, episode, updateWatchProgress]);

  // Saved resume timestamp (startAt)
  const savedStartAt = useMemo(() => {
    if (!playerMedia) return undefined;
    if (playerMedia.startAt) return playerMedia.startAt;
    const saved = continueWatching.find(
      (c) =>
        c.id === playerMedia.id &&
        c.type === playerMedia.type &&
        (playerMedia.type !== 'tv' || (c.season === season && c.episode === episode)) &&
        (playerMedia.type !== 'anime' || c.episode === episode)
    );
    return saved?.watchedSeconds;
  }, [playerMedia, continueWatching, season, episode]);

  // Replay segments (1st Half, 2nd Half, Q1-Q4, Main Card, etc.)
  const replaySegments: ReplaySegment[] = useMemo(
    () => playerMedia?.replaySegments || [],
    [playerMedia?.replaySegments]
  );

  const activeSegment = replaySegments[selectedSegmentIdx] || null;

  // Build unified server options for Movie, TV, Anime, Sports, Replay, or Live TV
  const sourceOptions: UnifiedSourceOption[] = useMemo(() => {
    if (!playerMedia) return [];

    if (playerMedia.type === 'sports') {
      if (activeSegment && activeSegment.sources.length > 0) {
        return activeSegment.sources.map((s) => ({
          id: s.id,
          name: s.name,
          quality: s.quality,
          embedUrl: s.embedUrl,
        }));
      }
      return (playerMedia.sportEvent?.sources || []).map((s) => ({
        id: s.id,
        name: s.name,
        quality: s.quality,
        embedUrl: s.embedUrl,
      }));
    }

    if (playerMedia.type === 'anime') {
      return buildAnimeServers({
        anilistId: playerMedia.anilistId || playerMedia.id,
        malId: playerMedia.malId,
        tmdbId: animeTmdbId,
        isMovie: Boolean(playerMedia.isAnimeMovie),
        episode,
        audio: animeAudio,
        startAt: savedStartAt,
      });
    }

    return buildMovieTVServers({
      tmdbId: playerMedia.id,
      type: playerMedia.type === 'tv' ? 'tv' : 'movie',
      season,
      episode,
      startAt: savedStartAt,
      originalLanguage: playerMedia.movie?.original_language,
    });
  }, [
    playerMedia,
    activeSegment,
    animeTmdbId,
    episode,
    animeAudio,
    season,
    savedStartAt,
  ]);

  const safeServerIdx =
    sourceOptions.length > 0 ? selectedServerIdx % sourceOptions.length : 0;
  const activeSource = sourceOptions[safeServerIdx] || null;
  const activeUrl = activeSource?.embedUrl || '';
  const isHlsStream = activeUrl.toLowerCase().includes('.m3u8');

  const displayTitle = useMemo(() => {
    if (!playerMedia) return '';
    const base =
      playerMedia.title ||
      playerMedia.movie?.title ||
      playerMedia.movie?.name ||
      playerMedia.sportEvent?.title ||
      'Now Playing';
    if (playerMedia.type === 'tv') return `${base} · S${season} E${episode}`;
    if (playerMedia.type === 'anime' && !playerMedia.isAnimeMovie) {
      return `${base} · Ep ${episode}`;
    }
    return base;
  }, [playerMedia, season, episode]);

  const handleClose = useCallback(() => {
    setIsPlayerOpen(false);
    setPlayerMedia(null);
  }, [setIsPlayerOpen, setPlayerMedia]);

  const cycleNextServer = useCallback(() => {
    if (sourceOptions.length <= 1) return;
    setSelectedServerIdx((prev) => (prev + 1) % sourceOptions.length);
  }, [sourceOptions.length]);

  const handlePrevStep = useCallback(() => {
    if (!playerMedia) return;
    if (replaySegments.length > 1) {
      setSelectedSegmentIdx((prev) => Math.max(0, prev - 1));
      setSelectedServerIdx(0);
      return;
    }
    if (
      (playerMedia.type === 'tv' ||
        (playerMedia.type === 'anime' && !playerMedia.isAnimeMovie)) &&
      episode > 1
    ) {
      setEpisode((e) => e - 1);
    }
  }, [playerMedia, replaySegments.length, episode]);

  const handleNextStep = useCallback(() => {
    if (!playerMedia) return;
    if (replaySegments.length > 1) {
      setSelectedSegmentIdx((prev) =>
        Math.min(replaySegments.length - 1, prev + 1)
      );
      setSelectedServerIdx(0);
      return;
    }
    if (
      playerMedia.type === 'tv' ||
      (playerMedia.type === 'anime' && !playerMedia.isAnimeMovie)
    ) {
      setEpisode((e) => e + 1);
    }
  }, [playerMedia, replaySegments.length]);

  // Keyboard Shortcuts (S, P, N, A, E, M, F, ?, Esc)
  useEffect(() => {
    if (!isPlayerOpen || !playerMedia) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = e.key.toLowerCase();
      if (key === 'escape') {
        if (isMiniPlayer) setIsMiniPlayer(false);
        else handleClose();
      } else if (key === 's') {
        cycleNextServer();
      } else if (key === 'p') {
        handlePrevStep();
      } else if (key === 'n') {
        handleNextStep();
      } else if (key === 'a' && playerMedia.type === 'anime') {
        setAnimeAudio((prev) => (prev === 'sub' ? 'dub' : 'sub'));
      } else if (
        key === 'e' &&
        (playerMedia.type === 'tv' ||
          (playerMedia.type === 'anime' && !playerMedia.isAnimeMovie))
      ) {
        setIsDrawerOpen((prev) => !prev);
      } else if (key === 'm') {
        setIsMiniPlayer(!isMiniPlayer);
      } else if (key === 'f') {
        setIsUltrawideFill((prev) => !prev);
      } else if (e.key === '?') {
        setIsShortcutsOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isPlayerOpen,
    playerMedia,
    isMiniPlayer,
    setIsMiniPlayer,
    handleClose,
    cycleNextServer,
    handlePrevStep,
    handleNextStep,
  ]);

  // Auto-hide HUD after 3.5s of mouse inactivity
  const revealHud = () => {
    setHudVisible(true);
    if (hudTimeoutRef.current) window.clearTimeout(hudTimeoutRef.current);
    hudTimeoutRef.current = window.setTimeout(() => {
      if (!isDrawerOpen && !isShortcutsOpen) {
        setHudVisible(false);
      }
    }, 3500);
  };

  if (!isPlayerOpen || !playerMedia) return null;

  const hasEpisodeControls =
    playerMedia.type === 'tv' ||
    (playerMedia.type === 'anime' && !playerMedia.isAnimeMovie);

  const animeEpisodeCount =
    playerMedia.episodesCount || jikanEpisodes.length || 24;

  // Docked Mini-Player Mode
  if (isMiniPlayer) {
    return (
      <div className="fixed bottom-5 right-5 z-50 w-[340px] sm:w-[400px] aspect-video rounded-[20px] overflow-hidden shadow-2xl border border-white/15 bg-black">
        {isHlsStream ? (
          <NativeHlsPlayer
            streamUrl={activeUrl}
            title={displayTitle}
            posterUrl={playerMedia.posterUrl}
          />
        ) : activeUrl ? (
          <iframe
            key={activeUrl}
            src={activeUrl}
            title={displayTitle}
            referrerPolicy="no-referrer"
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
            allowFullScreen
            className="w-full h-full border-0"
          />
        ) : null}

        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
          <span className="liquid-glass px-3 py-1 rounded-full text-[11px] font-semibold text-white truncate">
            {displayTitle}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsMiniPlayer(false)}
              title="Expand player"
              className="liquid-glass w-7 h-7 rounded-full inline-flex items-center justify-center cursor-pointer"
            >
              <Maximize2 size={13} />
            </button>
            <button
              type="button"
              onClick={handleClose}
              title="Close player"
              className="liquid-glass w-7 h-7 rounded-full inline-flex items-center justify-center cursor-pointer"
            >
              <X size={13} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      onMouseMove={revealHud}
      className="fixed inset-0 z-50 bg-black flex flex-col overflow-hidden select-none"
    >
      {/* Auto-Hiding Top Floating HUD */}
      <div
        className={`absolute top-0 inset-x-0 z-30 p-4 sm:p-6 bg-gradient-to-b from-black/85 via-black/45 to-transparent transition-opacity duration-300 ${
          hudVisible || isDrawerOpen || isShortcutsOpen
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Left: Back/Close + Title */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close player"
              className="liquid-glass w-10 h-10 rounded-full inline-flex items-center justify-center cursor-pointer shrink-0 hover:bg-white/15"
            >
              <X size={18} />
            </button>

            <div className="min-w-0">
              <h2 className="text-[15px] sm:text-[17px] font-bold text-white truncate">
                {displayTitle}
              </h2>
              {activeSource && (
                <p className="text-[11px] text-white/60 truncate">
                  {activeSource.name}
                  {activeSegment ? ` · ${activeSegment.label}` : ''}
                </p>
              )}
            </div>
          </div>

          {/* Center / Right Controls */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Full-Match Replay Segment Switcher (1st Half | 2nd Half | Q1-Q4 | Main Card) */}
            {replaySegments.length > 0 && (
              <div className="liquid-glass-dock p-1 rounded-full inline-flex items-center gap-1 overflow-x-auto max-w-full">
                {replaySegments.map((seg, idx) => (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() => {
                      setSelectedSegmentIdx(idx);
                      setSelectedServerIdx(0);
                    }}
                    className={`h-8 px-3.5 rounded-full text-[12px] whitespace-nowrap cursor-pointer transition-all ${
                      idx === selectedSegmentIdx
                        ? 'liquid-glass-prominent font-semibold'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    {seg.label}
                  </button>
                ))}
              </div>
            )}

            {/* Anime SUB / DUB Toggle */}
            {playerMedia.type === 'anime' && (
              <div className="liquid-glass-dock p-1 rounded-full inline-flex items-center">
                {(['sub', 'dub'] as AnimeAudioType[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setAnimeAudio(mode)}
                    className={`h-8 px-3 rounded-full text-[11px] font-bold uppercase cursor-pointer transition-all ${
                      animeAudio === mode
                        ? 'liquid-glass-prominent text-white'
                        : 'text-white/65 hover:text-white'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            )}

            {/* Prev / Next Episode & Episode Drawer */}
            {hasEpisodeControls && (
              <div className="liquid-glass-dock p-1 rounded-full inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={handlePrevStep}
                  disabled={episode <= 1}
                  title="Previous episode (P)"
                  className="w-8 h-8 rounded-full inline-flex items-center justify-center disabled:opacity-35 hover:bg-white/10 cursor-pointer"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen((prev) => !prev)}
                  className="h-8 px-3 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 hover:bg-white/10 cursor-pointer"
                >
                  <ListVideo size={14} />
                  <span>Ep {episode}</span>
                </button>
                <button
                  type="button"
                  onClick={handleNextStep}
                  title="Next episode (N)"
                  className="w-8 h-8 rounded-full inline-flex items-center justify-center hover:bg-white/10 cursor-pointer"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}

            {/* Mirror / Server Switcher Dropdown */}
            {sourceOptions.length > 0 && (
              <div className="liquid-glass h-10 px-3.5 rounded-full inline-flex items-center gap-2">
                <Server size={14} className="text-white/70 shrink-0" />
                <select
                  value={safeServerIdx}
                  onChange={(e) => setSelectedServerIdx(Number(e.target.value))}
                  aria-label="Select stream server"
                  className="bg-transparent text-[12px] font-semibold text-white focus:outline-none cursor-pointer pr-1"
                >
                  {sourceOptions.map((src, idx) => (
                    <option key={src.id} value={idx} className="bg-[#0b0f17] text-white">
                      {src.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Open Original Source Page Fallback (for Sports Replays) */}
            {playerMedia.replayFallbackUrl && (
              <a
                href={playerMedia.replayFallbackUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="liquid-glass h-10 px-3.5 rounded-full text-[12px] font-medium inline-flex items-center gap-1.5 text-white/85 hover:text-white"
              >
                <ExternalLink size={13} />
                <span className="hidden sm:inline">Source Page</span>
              </a>
            )}

            {/* Mini-Player Dock Button */}
            <button
              type="button"
              onClick={() => setIsMiniPlayer(true)}
              title="Mini-player (M)"
              className="liquid-glass w-10 h-10 rounded-full hidden sm:inline-flex items-center justify-center cursor-pointer text-white/80 hover:text-white"
            >
              <Minimize2 size={15} />
            </button>

            {/* Keyboard Shortcuts Popover Button */}
            <button
              type="button"
              onClick={() => setIsShortcutsOpen((prev) => !prev)}
              title="Keyboard shortcuts (?)"
              className="liquid-glass w-10 h-10 rounded-full hidden md:inline-flex items-center justify-center cursor-pointer text-white/80 hover:text-white"
            >
              <Keyboard size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Shortcuts Help Popover */}
      {isShortcutsOpen && (
        <div className="absolute top-20 right-6 z-40 liquid-glass-surface rounded-[20px] p-4 w-72 text-[12px] space-y-2 border border-white/15">
          <div className="flex items-center justify-between pb-1.5 border-b border-white/10">
            <span className="font-bold text-white">Player Shortcuts</span>
            <button
              type="button"
              onClick={() => setIsShortcutsOpen(false)}
              className="text-white/60 hover:text-white cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
          <div className="flex justify-between text-white/80">
            <span>Next Server / Mirror</span>
            <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono">S</kbd>
          </div>
          <div className="flex justify-between text-white/80">
            <span>Prev / Next Ep or Half</span>
            <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono">P / N</kbd>
          </div>
          <div className="flex justify-between text-white/80">
            <span>Toggle Sub / Dub</span>
            <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono">A</kbd>
          </div>
          <div className="flex justify-between text-white/80">
            <span>Episode Drawer</span>
            <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono">E</kbd>
          </div>
          <div className="flex justify-between text-white/80">
            <span>Mini-Player</span>
            <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono">M</kbd>
          </div>
          <div className="flex justify-between text-white/80">
            <span>Ultrawide Fill / Fit</span>
            <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono">F</kbd>
          </div>
        </div>
      )}

      {/* Episode & Franchise Drawer (Series + Anime with Jikan Titles & Filler Tags) */}
      {isDrawerOpen && hasEpisodeControls && (
        <div className="absolute top-20 right-4 sm:right-6 bottom-6 z-40 w-[330px] sm:w-[380px] liquid-glass-surface rounded-[24px] p-4 flex flex-col border border-white/15 overflow-hidden">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <h3 className="text-[14px] font-bold text-white">
              {playerMedia.type === 'tv' ? `Season ${season} Episodes` : 'Episodes'}
            </h3>
            <button
              type="button"
              onClick={() => setIsDrawerOpen(false)}
              className="w-7 h-7 rounded-full hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>

          {/* Season Selector for TV */}
          {playerMedia.type === 'tv' && tvSeasonsCount > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide py-2.5 border-b border-white/10">
              {Array.from({ length: tvSeasonsCount }).map((_, idx) => {
                const sNum = idx + 1;
                return (
                  <button
                    key={sNum}
                    type="button"
                    onClick={() => {
                      setSeason(sNum);
                      setEpisode(1);
                    }}
                    className={`px-3 py-1 rounded-full text-[12px] whitespace-nowrap cursor-pointer ${
                      season === sNum
                        ? 'liquid-glass-prominent font-semibold'
                        : 'liquid-glass text-white/75'
                    }`}
                  >
                    S{sNum}
                  </button>
                );
              })}
            </div>
          )}

          {/* Episode List */}
          <div className="flex-1 overflow-y-auto space-y-1.5 py-3 pr-1">
            {playerMedia.type === 'tv'
              ? (tvEpisodes.length > 0
                  ? tvEpisodes
                  : Array.from({ length: 24 }).map((_, i) => ({
                      episode_number: i + 1,
                      name: `Episode ${i + 1}`,
                    }))
                ).map((epItem) => {
                  const active = epItem.episode_number === episode;
                  return (
                    <button
                      key={epItem.episode_number}
                      type="button"
                      onClick={() => {
                        setEpisode(epItem.episode_number);
                        setIsDrawerOpen(false);
                      }}
                      className={`w-full px-3.5 py-2.5 rounded-[14px] text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        active
                          ? 'liquid-glass-prominent font-semibold'
                          : 'hover:bg-white/[0.07] text-white/85'
                      }`}
                    >
                      <span className="text-[13px] truncate">
                        <span className="opacity-65 mr-2 tabular-nums">
                          {epItem.episode_number}.
                        </span>
                        {epItem.name}
                      </span>
                    </button>
                  );
                })
              : Array.from({ length: animeEpisodeCount }).map((_, idx) => {
                  const epNum = idx + 1;
                  const jikanMeta = jikanEpisodes.find((je) => je.number === epNum);
                  const active = epNum === episode;

                  return (
                    <button
                      key={epNum}
                      type="button"
                      onClick={() => {
                        setEpisode(epNum);
                        setIsDrawerOpen(false);
                      }}
                      className={`w-full px-3.5 py-2.5 rounded-[14px] text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        active
                          ? 'liquid-glass-prominent font-semibold'
                          : 'hover:bg-white/[0.07] text-white/85'
                      }`}
                    >
                      <span className="text-[13px] truncate">
                        <span className="opacity-65 mr-2 tabular-nums">{epNum}.</span>
                        {jikanMeta?.title || `Episode ${epNum}`}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {jikanMeta?.filler && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-semibold">
                            Filler
                          </span>
                        )}
                        {jikanMeta?.recap && (
                          <span className="px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 text-[10px] font-semibold">
                            Recap
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
          </div>

          {/* Jikan Franchise Relations Footer */}
          {playerMedia.type === 'anime' && jikanRelations.length > 0 && (
            <div className="pt-2.5 border-t border-white/10">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-white/50 mb-1.5">
                Related Seasons & Movies
              </p>
              <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                {jikanRelations.slice(0, 6).map((rel) => (
                  <span
                    key={`${rel.relationType}-${rel.id}`}
                    className="liquid-glass px-2.5 py-1 rounded-full text-[11px] text-white/80 truncate max-w-full"
                  >
                    {rel.relationType}: {rel.title}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Player Surface (Native HLS .m3u8 OR Unsandboxed Multi-Server Iframe) */}
      <div className="flex-1 w-full h-full relative flex items-center justify-center bg-black">
        {!activeUrl ? (
          <div className="liquid-glass-surface rounded-[24px] p-8 max-w-md text-center space-y-4">
            <p className="text-[16px] font-semibold text-white">
              No direct embed stream found for this event.
            </p>
            <p className="text-[13px] text-white/65">
              This match host restricts direct framing. You can watch it directly on the original replay page.
            </p>
            {playerMedia.replayFallbackUrl && (
              <a
                href={playerMedia.replayFallbackUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="liquid-glass-prominent h-10 px-5 rounded-full text-[13px] font-semibold inline-flex items-center gap-2"
              >
                <ExternalLink size={14} />
                <span>Open Original Source</span>
              </a>
            )}
          </div>
        ) : isHlsStream ? (
          <NativeHlsPlayer
            streamUrl={activeUrl}
            title={displayTitle}
            posterUrl={playerMedia.posterUrl}
          />
        ) : (
          <iframe
            key={activeUrl}
            src={activeUrl}
            title={displayTitle}
            referrerPolicy="no-referrer"
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
            allowFullScreen
            className={`w-full h-full border-0 transition-transform duration-300 ${
              isUltrawideFill ? 'scale-[1.14]' : 'scale-100'
            }`}
          />
        )}
      </div>
    </div>
  );
};

export default VideoPlayer;