import React, { useState, useEffect, useMemo } from 'react';
import { Play, Info, Plus, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { Movie } from '../types';
import {
  getBackdropUrl,
  getTitle,
  getReleaseYear,
  getMediaLogo,
  getMovieDetails,
  getTVDetails,
  formatMediaRatings,
} from '../lib/tmdb';
import { useStore } from '../store/useStore';
import BrandBadges from './BrandBadges';

interface HeroBannerProps {
  movies: Movie[];
}

const LOGO_BASE = 'https://image.tmdb.org/t/p/w500';

const HeroBanner: React.FC<HeroBannerProps> = ({ movies }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [logoPath, setLogoPath] = useState<string | null>(null);
  const [extraMeta, setExtraMeta] = useState<{
    runtimeText: string;
    genres: string[];
  }>({ runtimeText: '', genres: [] });

  const {
    setPlayerMedia,
    setIsPlayerOpen,
    setSelectedMedia,
    setIsModalOpen,
    addToWatchlist,
    removeFromWatchlist,
    isInWatchlist,
  } = useStore();

  const slides = useMemo(
    () => movies.filter((m) => Boolean(m.backdrop_path)).slice(0, 6),
    [movies]
  );

  const safeIndex = slides.length > 0 ? currentIndex % slides.length : 0;
  const active = slides[safeIndex];

  const isTV =
    active?.media_type === 'tv' ||
    Boolean(active && ('first_air_date' in active || 'name' in active));

  useEffect(() => {
    if (!active) return;
    const backdrop = getBackdropUrl(active.backdrop_path, 'w780');
    if (backdrop) {
      window.dispatchEvent(new CustomEvent('metime:ambient', { detail: backdrop }));
    }

    let cancelled = false;
    setLogoPath(null);
    setExtraMeta({ runtimeText: '', genres: [] });

    const mediaKind: 'movie' | 'tv' = isTV ? 'tv' : 'movie';

    getMediaLogo(mediaKind, active.id).then((path) => {
      if (!cancelled) setLogoPath(path);
    });

    (mediaKind === 'tv' ? getTVDetails(active.id) : getMovieDetails(active.id))
      .then((detail) => {
        if (cancelled) return;
        const runtimeText = detail.runtime
          ? `${Math.floor(detail.runtime / 60)}h ${detail.runtime % 60}m`
          : detail.number_of_seasons
            ? `${detail.number_of_seasons} Season${detail.number_of_seasons > 1 ? 's' : ''}`
            : '';
        const genres = (detail.genres || []).slice(0, 3).map((g) => g.name);
        setExtraMeta({ runtimeText, genres });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [active?.id, isTV]);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % slides.length);
    }, 8500);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  if (!active) {
    return <div className="w-full min-h-[72vh]" />;
  }

  const title = getTitle(active);
  const year = getReleaseYear(active);
  const ratings = formatMediaRatings(active.vote_average, active.id);
  const saved = isInWatchlist(active.id);

  const goPrev = () => setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setCurrentIndex((prev) => (prev + 1) % slides.length);

  return (
    <section className="relative w-full min-h-[82vh] md:min-h-[86vh] flex items-end overflow-hidden select-none">
      {/* Full-Bleed 16:9 Backdrop */}
      <img
        key={active.id}
        src={getBackdropUrl(active.backdrop_path, 'w1280')}
        alt={title}
        className="absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-700"
      />

      {/* Left & Top Reading Scrims */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(to right, rgba(7,9,13,0.92) 0%, rgba(7,9,13,0.52) 44%, transparent 80%)',
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'linear-gradient(to bottom, rgba(7,9,13,0.65) 0%, transparent 25%)',
        }}
      />

      {/* Smooth Multi-Stop Blurred Transition into Homepage Content */}
      <div
        className="absolute inset-x-0 bottom-0 h-56 pointer-events-none"
        style={{
          background:
            'linear-gradient(to top, rgba(7,9,13,0.96) 0%, rgba(7,9,13,0.72) 38%, rgba(7,9,13,0.22) 72%, transparent 100%)',
        }}
      />

      {/* Circular Side Carousel Controls matching screenshot */}
      {slides.length > 1 && (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous slide"
            className="liquid-glass hidden lg:inline-flex w-10 h-10 rounded-full items-center justify-center absolute left-4 top-1/2 -translate-y-1/2 z-30 cursor-pointer"
          >
            <ChevronLeft size={18} />
          </button>

          <button
            type="button"
            onClick={goNext}
            aria-label="Next slide"
            className="liquid-glass hidden lg:inline-flex w-10 h-10 rounded-full items-center justify-center absolute right-4 top-1/2 -translate-y-1/2 z-30 cursor-pointer"
          >
            <ChevronRight size={18} />
          </button>
        </>
      )}

      {/* Hero Content Container */}
      <div className="relative z-20 w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-14 pb-12 pt-32">
        <div className="max-w-2xl">
          {/* Official Title Logo */}
          <div className="mb-4">
            {logoPath ? (
              <img
                src={`${LOGO_BASE}${logoPath}`}
                alt={title}
                className="max-h-[82px] sm:max-h-[112px] w-auto object-contain drop-shadow-[0_6px_24px_rgba(0,0,0,0.85)]"
              />
            ) : (
              <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white leading-[1.08]">
                {title}
              </h1>
            )}
          </div>

          {/* Real TMDB / IMDb / Rotten Tomatoes Logos + Inline Metadata */}
          <div className="flex items-center gap-3 flex-wrap mb-3.5 tabular-nums">
            <BrandBadges ratings={ratings} />

            {year && (
              <>
                <span className="text-white/35">•</span>
                <span className="text-[13px] text-white/90 font-medium">{year}</span>
              </>
            )}

            {extraMeta.runtimeText && (
              <>
                <span className="text-white/35">•</span>
                <span className="text-[13px] text-white/90 font-medium">
                  {extraMeta.runtimeText}
                </span>
              </>
            )}

            {extraMeta.genres.length > 0 && (
              <>
                <span className="text-white/35">•</span>
                <span className="text-[13px] text-white/75">{extraMeta.genres.join(', ')}</span>
              </>
            )}
          </div>

          {/* 3-Line Synopsis */}
          <p className="max-w-xl text-[14px] sm:text-[15px] text-white/85 leading-relaxed line-clamp-3 mb-6">
            {active.overview || 'Stream instantly in crisp high definition on metime.'}
          </p>

          {/* Borderless Liquid Glass Action Pills */}
          <div className="flex items-center gap-3 flex-wrap mb-7">
            <button
              type="button"
              onClick={() => {
                setPlayerMedia({
                  id: active.id,
                  type: isTV ? 'tv' : 'movie',
                  season: 1,
                  episode: 1,
                  movie: active,
                });
                setIsPlayerOpen(true);
              }}
              className="liquid-glass-prominent h-11 px-6 rounded-full text-[14px] inline-flex items-center gap-2 cursor-pointer"
            >
              <Play size={15} className="fill-current" />
              <span>{isTV ? 'Play S1 E1' : 'Play'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedMedia({ ...active, media_type: isTV ? 'tv' : 'movie' });
                setIsModalOpen(true);
              }}
              className="liquid-glass h-11 px-5 rounded-full text-[14px] font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Info size={16} />
              <span>More info</span>
            </button>

            <button
              type="button"
              onClick={() =>
                saved
                  ? removeFromWatchlist(active.id)
                  : addToWatchlist({ ...active, media_type: isTV ? 'tv' : 'movie' })
              }
              aria-label={saved ? 'Remove from list' : 'Add to list'}
              title={saved ? 'Remove from list' : 'Add to list'}
              className={`w-11 h-11 rounded-full inline-flex items-center justify-center cursor-pointer ${
                saved ? 'liquid-glass-prominent' : 'liquid-glass'
              }`}
            >
              {saved ? <Check size={17} /> : <Plus size={17} />}
            </button>
          </div>

          {/* Bottom-Left Pill Slide Indicators */}
          {slides.length > 1 && (
            <div className="flex items-center gap-2">
              {slides.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`Go to slide ${idx + 1}`}
                  className={`h-1 rounded-full transition-all cursor-pointer ${
                    idx === safeIndex ? 'w-7 bg-white' : 'w-3 bg-white/30 hover:bg-white/60'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default HeroBanner;