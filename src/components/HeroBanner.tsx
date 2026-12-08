import React, { useState, useEffect, useMemo } from 'react';
import { fetchPublicSportsDirect } from '../lib/sportsClient';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Info, Plus, Star, Calendar, Clock, Tv, Radio } from 'lucide-react';
import { Movie, SportEvent, SportsSnapshot } from '../types';
import { getBackdropUrl, getTitle, getReleaseYear, getMovieDetails, getTVDetails, getLogoUrl } from '../lib/tmdb';
import { useStore } from '../store/useStore';
import { GlassButton } from './ui/GlassButton';

interface HeroBannerProps {
  movies?: Movie[];
}

type BannerSlide =
  | { kind: 'media'; movie: Movie }
  | { kind: 'sport'; event: SportEvent };

const HeroBanner: React.FC<HeroBannerProps> = ({ movies = [] }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [currentDetails, setCurrentDetails] = useState<any>(null);
  const [logoPath, setLogoPath] = useState<string | null>(null);
  const [isFetchingDetails, setIsFetchingDetails] = useState<boolean>(true);
  const [liveSports, setLiveSports] = useState<SportEvent[]>([]);
  const [timerKey, setIframeKey] = useState(0);

  const {
    setSelectedMedia,
    setIsModalOpen,
    addToWatchlist,
    removeFromWatchlist,
    isInWatchlist,
    setPlayerMedia,
    setIsPlayerOpen,
    setActiveTab,
  } = useStore();

  // Push-based SSE subscription to track live sports for the hero banner
  useEffect(() => {
    let active = true;
    let eventSource: EventSource | null = null;

    const applySnapshot = (snapshot: SportsSnapshot) => {
      if (!active) return;
      const playableLive = (snapshot.liveEvents || [])
        .filter((e) => e.sources.length > 0)
        .slice(0, 3);
      setLiveSports(playableLive);
    };

    const initBannerSports = async () => {
      try {
        const res = await fetch('/api/sports');
        if (res.ok) {
          const snapshot = (await res.json()) as SportsSnapshot;
          applySnapshot(snapshot);

          eventSource = new EventSource('/api/sports/events');
          eventSource.addEventListener('sports_update', (event: MessageEvent) => {
            try {
              applySnapshot(JSON.parse(event.data) as SportsSnapshot);
            } catch {
              // Ignore malformed SSE payload
            }
          });
          return;
        }
      } catch {
        // Fall through to direct client fetch
      }

      const direct = await fetchPublicSportsDirect();
      applySnapshot(direct);
    };

    void initBannerSports();

    return () => {
      active = false;
      if (eventSource) eventSource.close();
    };
  }, []);

  const slides: BannerSlide[] = useMemo(() => {
    const sportSlides: BannerSlide[] = liveSports.map((event) => ({
      kind: 'sport',
      event,
    }));
    const mediaSlides: BannerSlide[] = movies
      .slice(0, 7)
      .filter((m) => m.backdrop_path)
      .map((movie) => ({ kind: 'media', movie }));

    return [...sportSlides, ...mediaSlides];
  }, [liveSports, movies]);

  const safeIndex = slides.length > 0 ? currentIndex % slides.length : 0;
  const activeSlide = slides[safeIndex];

  useEffect(() => {
    if (!activeSlide || activeSlide.kind !== 'media') {
      setCurrentDetails(null);
      setLogoPath(null);
      setIsFetchingDetails(false);
      return;
    }

    const current = activeSlide.movie;
    setCurrentDetails(null);
    setLogoPath(null);
    setIsFetchingDetails(true);

    const fetchDetails = async () => {
      try {
        const data = current.media_type === 'tv'
          ? await getTVDetails(current.id)
          : await getMovieDetails(current.id);
        setCurrentDetails(data);

        const unsealedData = data as any;
        if (unsealedData?.images?.logos && unsealedData.images.logos.length > 0) {
          const engLogo = unsealedData.images.logos.find((l: any) => l.iso_639_1 === 'en') || unsealedData.images.logos[0];
          setLogoPath(engLogo.file_path);
        }
      } catch {
        // ignore safely
      } finally {
        setIsFetchingDetails(false);
      }
    };
    fetchDetails();
  }, [activeSlide]);

  useEffect(() => {
    if (!isAutoPlaying || slides.length === 0) return;
    const t = setInterval(() => {
      setCurrentIndex((p) => (p + 1) % slides.length);
      setIframeKey((k) => k + 1);
    }, 7000);
    return () => clearInterval(t);
  }, [isAutoPlaying, slides.length, timerKey]);

  const goTo = (i: number) => {
    setCurrentIndex(i);
    setIframeKey((k) => k + 1);
    setIsAutoPlaying(false);
    setTimeout(() => setIsAutoPlaying(true), 10000);
  };

  if (!activeSlide) return null;

  const navbarMatchGlassStyle: React.CSSProperties = {
    backgroundColor: 'rgba(13, 17, 23, 0.1)',
    backdropFilter: 'blur(4px) saturate(100%) brightness(100%)',
    WebkitBackdropFilter: 'blur(4px) saturate(100%) brightness(100%)',
    border: 'none',
    boxShadow: '0 1px 1px rgba(0, 0, 0, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
  };

  const isSportSlide = activeSlide.kind === 'sport';
  const currentMovie = activeSlide.kind === 'media' ? activeSlide.movie : null;
  const currentSport = activeSlide.kind === 'sport' ? activeSlide.event : null;

  const inWatchlist = currentMovie ? isInWatchlist(currentMovie.id) : false;
  const isTV = currentMovie?.media_type === 'tv';

  const getRuntimeLabel = () => {
    if (!currentMovie) return null;
    if (isTV) {
      const seasons = currentDetails?.number_of_seasons;
      return seasons ? `${seasons} Season${seasons > 1 ? 's' : ''}` : 'Series';
    }
    const mins = currentDetails?.runtime;
    if (!mins) return null;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return h > 0 ? `${h}h ${m > 0 ? `${m}m` : ''}`.trim() : `${m}m`;
  };

  const runtimeLabel = getRuntimeLabel();
  const fallbackSportsBackdrop = movies.find((m) => m.backdrop_path)?.backdrop_path || null;
  const backdropSrc = isSportSlide
    ? currentSport?.posterUrl || (fallbackSportsBackdrop ? getBackdropUrl(fallbackSportsBackdrop) : '')
    : getBackdropUrl(currentMovie?.backdrop_path || null);

  return (
    <div
      className="relative h-screen min-h-[720px] max-h-[950px] w-full overflow-hidden bg-[#020204]"
      style={{ fontFamily: '"Inter", sans-serif' }}
    >
      {/* ── Cinematic Backdrop ── */}
      <AnimatePresence mode="sync">
        <motion.div
          key={safeIndex}
          className="absolute inset-0 z-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.9, ease: [0.25, 1, 0.5, 1] }}
        >
          {backdropSrc && (
            <img
              src={backdropSrc}
              alt=""
              className="w-full h-full object-cover brightness-[1.04] contrast-[1.03]"
            />
          )}

          <div className="absolute inset-0 z-10 pointer-events-none bg-gradient-to-t from-[#020204] via-[#020204]/15 to-transparent mix-blend-normal" />
          <div className="absolute inset-0 z-10 pointer-events-none bg-gradient-to-b from-white/[0.08] via-transparent to-[#020204]/10" />
          <div className="absolute inset-0 z-10 pointer-events-none bg-gradient-to-r from-[#020204]/30 via-transparent to-transparent" />
        </motion.div>
      </AnimatePresence>

      {/* ── Content Stage ── */}
      <div className="relative z-20 h-full flex flex-col justify-center px-8 md:px-16 lg:px-24 pt-10 max-w-[1400px] mx-auto">
        <AnimatePresence mode="wait">
          <motion.div
            key={safeIndex}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-[680px]"
          >
            {/* Unified Title Frame Container */}
            <div className="mb-6 select-none flex items-center min-h-[200px]">
              {isSportSlide && currentSport ? (
                <div>
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-red-600/25 border border-red-500/40 text-red-300 text-xs font-bold uppercase tracking-wider mb-4">
                    <Radio size={14} className="animate-pulse" />
                    <span>LIVE EVENT · {currentSport.sport}</span>
                  </div>
                  <h1
                    className="text-4xl md:text-[56px] lg:text-[64px] font-black leading-[0.95] text-white uppercase tracking-tighter drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)]"
                    style={{ fontWeight: 950, letterSpacing: '-0.03em' }}
                  >
                    {currentSport.title}
                  </h1>
                </div>
              ) : isFetchingDetails ? (
                <div className="h-[140px] w-48 bg-transparent" />
              ) : logoPath && currentMovie ? (
                <img
                  src={getLogoUrl(logoPath)}
                  alt={getTitle(currentMovie)}
                  className="max-h-[140px] w-auto object-contain"
                />
              ) : currentMovie ? (
                <h1
                  className="text-5xl md:text-[64px] lg:text-[72px] font-black leading-[0.9] text-white uppercase tracking-tighter drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)]"
                  style={{ fontWeight: 950, letterSpacing: '-0.03em' }}
                >
                  {getTitle(currentMovie)}
                </h1>
              ) : null}
            </div>

            {/* Metadata Row Layer */}
            {isSportSlide && currentSport ? (
              <div className="flex items-center gap-2.5 mb-6 flex-wrap">
                <GlassButton
                  variant="text"
                  className="!h-9 text-[13px] font-bold select-none !rounded-full pointer-events-none"
                  style={{ ...navbarMatchGlassStyle, padding: '0.382rem 1rem' }}
                >
                  <span className="w-2 h-2 rounded-full bg-red-500 mr-2 animate-ping" />
                  <span className="text-white">{currentSport.league}</span>
                </GlassButton>

                <GlassButton
                  variant="text"
                  className="!h-9 text-[13px] font-bold select-none !rounded-full pointer-events-none"
                  style={{ ...navbarMatchGlassStyle, padding: '0.382rem 1rem' }}
                >
                  <Tv size={13} className="text-white/55 flex-shrink-0 mr-1.5" />
                  <span className="text-white">
                    {currentSport.sources.length} Live {currentSport.sources.length === 1 ? 'Feed' : 'Feeds'}
                  </span>
                </GlassButton>
              </div>
            ) : currentMovie ? (
              <div className="flex items-center gap-2.5 mb-6 flex-wrap">
                <GlassButton
                  variant="text"
                  className="!h-9 text-[13px] font-bold select-none !rounded-full pointer-events-none"
                  style={{ ...navbarMatchGlassStyle, padding: '0.382rem 1rem' }}
                >
                  <Star size={13} className="text-amber-400 fill-amber-400 flex-shrink-0 mr-1.5" />
                  <span className="text-white">{currentMovie.vote_average ? currentMovie.vote_average.toFixed(1) : '7.9'}</span>
                </GlassButton>

                <GlassButton
                  variant="text"
                  className="!h-9 text-[13px] font-bold select-none !rounded-full pointer-events-none"
                  style={{ ...navbarMatchGlassStyle, padding: '0.382rem 1rem' }}
                >
                  <Calendar size={13} className="text-white/55 flex-shrink-0 mr-1.5" />
                  <span className="text-white">{getReleaseYear(currentMovie)}</span>
                </GlassButton>

                {runtimeLabel && (
                  <GlassButton
                    variant="text"
                    className="!h-9 text-[13px] font-bold select-none !rounded-full pointer-events-none"
                    style={{ ...navbarMatchGlassStyle, padding: '0.382rem 1rem' }}
                  >
                    {isTV
                      ? <Tv size={13} className="text-white/55 flex-shrink-0 mr-1.5" />
                      : <Clock size={13} className="text-white/55 flex-shrink-0 mr-1.5" />
                    }
                    <span className="text-white">{runtimeLabel}</span>
                  </GlassButton>
                )}
              </div>
            ) : null}

            {/* DESCRIPTION LAYER */}
            <div className="mb-8 max-w-[560px]">
              <p
                className="text-white/95 text-base md:text-[17px] leading-relaxed select-text font-serif antialiased tracking-wide line-clamp-3 overflow-hidden text-ellipsis"
                style={{
                  fontFamily: '"New York Medium", Georgia, Cambria, serif',
                  fontWeight: 400,
                  display: '-webkit-box',
                  WebkitLineClamp: 3,
                  WebkitBoxOrient: 'vertical',
                }}
              >
                {isSportSlide && currentSport
                  ? `Streaming live now in ${currentSport.league}. Switch between ${currentSport.sources.length} verified broadcast sources inside the player.`
                  : currentMovie?.overview || 'No description available for this specific entertainment frame sequence.'}
              </p>
            </div>

            {/* Action Buttons Group Stage */}
            {isSportSlide && currentSport ? (
              <div className="flex items-center gap-3">
                <GlassButton
                  variant="text"
                  onClick={() => {
                    setPlayerMedia({
                      id: Date.now(),
                      type: 'sports',
                      sportEvent: currentSport,
                      initialSourceIndex: 0,
                    });
                    setIsPlayerOpen(true);
                  }}
                  className="!h-[43.7px] !text-[15px]"
                  style={{ ...navbarMatchGlassStyle, backgroundColor: 'rgba(220, 38, 38, 0.35)', padding: '0.618rem 1.618rem' }}
                >
                  <Play size={15} className="text-white fill-current flex-shrink-0 mr-2" />
                  <span>Watch Live</span>
                </GlassButton>

                <GlassButton
                  variant="text"
                  onClick={() => setActiveTab('sports')}
                  className="!h-[43.7px] !text-[15px]"
                  style={{ ...navbarMatchGlassStyle, padding: '0.618rem 1.618rem' }}
                >
                  <Radio size={15} className="text-white/80 flex-shrink-0 mr-2" />
                  <span>All Sports</span>
                </GlassButton>
              </div>
            ) : currentMovie ? (
              <div className="flex items-center gap-3">
                <GlassButton
                  variant="text"
                  onClick={() => {
                    setPlayerMedia({ id: currentMovie.id, type: isTV ? 'tv' : 'movie', season: 1, episode: 1 });
                    setIsPlayerOpen(true);
                  }}
                  className="!h-[43.7px] !text-[15px]"
                  style={{ ...navbarMatchGlassStyle, padding: '0.618rem 1.618rem' }}
                >
                  <Play size={15} className="text-white fill-current flex-shrink-0 mr-2" />
                  <span>Play</span>
                </GlassButton>

                <GlassButton
                  variant="text"
                  onClick={() => { setSelectedMedia(currentMovie); setIsModalOpen(true); }}
                  className="!h-[43.7px] !text-[15px]"
                  style={{ ...navbarMatchGlassStyle, padding: '0.618rem 1.618rem' }}
                >
                  <Info size={15} className="text-white/80 flex-shrink-0 mr-2" />
                  <span>Info</span>
                </GlassButton>

                <GlassButton
                  variant="icon"
                  onClick={() => inWatchlist ? removeFromWatchlist(currentMovie.id) : addToWatchlist(currentMovie)}
                  className="!w-[43.7px] !h-[43.7px]"
                  style={{
                    ...navbarMatchGlassStyle,
                    backgroundColor: inWatchlist ? 'rgba(239, 68, 68, 0.18)' : 'rgba(13, 17, 23, 0.2)',
                  }}
                >
                  <Plus
                    size={18}
                    className={`transition-all duration-300 ${inWatchlist ? 'rotate-45 text-red-400' : 'text-white'}`}
                  />
                </GlassButton>
              </div>
            ) : null}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* ── Progress Filling Capsule Bar Node ── */}
      <div className="absolute bottom-11 left-1/2 -translate-x-1/2 z-20 flex items-center justify-center gap-[8px] min-w-[200px]">
        {slides.map((_: BannerSlide, i: number) => {
          const isActive = i === safeIndex;
          return (
            <button
              key={i}
              onClick={() => goTo(i)}
              className="relative h-[7px] rounded-full overflow-hidden bg-white/20 transition-all duration-300 shadow-[0_1px_4px_rgba(0,0,0,0.5)] cursor-pointer"
              style={{ width: isActive ? '24px' : '7px' }}
            >
              {isActive && (
                <motion.div
                  key={timerKey}
                  className="absolute inset-y-0 left-0 bg-white rounded-full"
                  initial={{ width: '0%' }}
                  animate={{ width: '100%' }}
                  transition={{ duration: 7, ease: 'linear' }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default HeroBanner;