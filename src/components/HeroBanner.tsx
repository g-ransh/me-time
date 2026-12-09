import React, { useEffect, useState } from 'react';
import { Play, Info, Plus, Check } from 'lucide-react';
import { Movie } from '../types';
import {
  getBackdropUrl,
  getMediaLogo,
  getTitle,
  formatMediaRatings,
} from '../lib/tmdb';
import { useStore } from '../store/useStore';

interface HeroBannerProps {
  movies: Movie[];
  mediaTypeOverride?: 'movie' | 'tv';
}

const HeroBanner: React.FC<HeroBannerProps> = ({ movies, mediaTypeOverride }) => {
  const featured = movies.slice(0, 6);
  const [activeIndex, setActiveIndex] = useState(0);
  const [logos, setLogos] = useState<Record<number, string | null>>({});

  const {
    setPlayerMedia,
    setIsPlayerOpen,
    setSelectedMedia,
    setIsModalOpen,
    addToWatchlist,
    removeFromWatchlist,
    isInWatchlist,
    addToast,
  } = useStore();

  const current = featured[activeIndex] || featured[0];
  const resolvedType: 'movie' | 'tv' =
    mediaTypeOverride || (current?.media_type === 'tv' ? 'tv' : 'movie');

  useEffect(() => {
    if (featured.length <= 1) return;
    const interval = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % featured.length);
    }, 8000);
    return () => clearInterval(interval);
  }, [featured.length]);

  useEffect(() => {
    if (!current) return;
    const bg = getBackdropUrl(current.backdrop_path, 'original');
    if (bg) {
      window.dispatchEvent(new CustomEvent('metime:ambient', { detail: bg }));
    }

    if (logos[current.id] !== undefined) return;
    let cancelled = false;
    getMediaLogo(resolvedType, current.id)
      .then((logoPath) => {
        if (!cancelled) {
          setLogos((prev) => ({
            ...prev,
            [current.id]: logoPath ? getBackdropUrl(logoPath, 'w500') : null,
          }));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLogos((prev) => ({ ...prev, [current.id]: null }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [current, resolvedType, logos]);

  if (!current) {
    return <section className="min-h-[82vh] w-full bg-transparent" />;
  }

  const backdrop = getBackdropUrl(current.backdrop_path, 'original');
  const title = getTitle(current);
  const logoUrl = logos[current.id];
  const year = (current.release_date || current.first_air_date || '').slice(0, 4);
  const ratings = formatMediaRatings(current.vote_average, current.id);
  const inList = isInWatchlist(current.id);

  const handlePlay = () => {
    setPlayerMedia({
      id: current.id,
      type: resolvedType,
      season: resolvedType === 'tv' ? 1 : undefined,
      episode: resolvedType === 'tv' ? 1 : undefined,
      movie: { ...current, media_type: resolvedType },
    });
    setIsPlayerOpen(true);
  };

  const handleInfo = () => {
    setSelectedMedia({ ...current, media_type: resolvedType });
    setIsModalOpen(true);
  };

  const handleToggleList = () => {
    if (inList) {
      removeFromWatchlist(current.id);
      addToast('Removed from My List', 'info');
    } else {
      addToWatchlist({ ...current, media_type: resolvedType });
      addToast('Added to My List', 'success');
    }
  };

  return (
    <section className="relative min-h-[82vh] w-full flex items-end overflow-hidden">
      {backdrop && (
        <img
          key={backdrop}
          src={backdrop}
          alt={title}
          className="absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-700"
        />
      )}

      {/* Balanced 3-Way Vignette: Top Navbar Scrim + Left Text Scrim + Cosine Bottom Dissolve */}
      <div className="absolute inset-0 hero-top-scrim pointer-events-none" />
      <div className="absolute inset-0 hero-left-scrim pointer-events-none" />
      <div className="absolute inset-0 hero-bottom-dissolve pointer-events-none" />

      {/* Centered Symmetric Container */}
      <div className="relative z-10 w-full max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 pb-20 pt-32 flex flex-col justify-end">
        <div className="max-w-xl">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={title}
              className="max-h-24 sm:max-h-28 w-auto object-contain mb-5 drop-shadow-[0_6px_24px_rgba(0,0,0,0.75)]"
            />
          ) : (
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white mb-4 leading-[1.06]">
              {title}
            </h1>
          )}

          {/* Clean Inline Metadata & Compact Rectangular Badges (Not Bloated Pills) */}
          <div className="flex items-center flex-wrap gap-2.5 text-[13px] font-medium text-white/85 mb-4 tabular-nums">
            <span className="px-2 py-0.5 rounded-[6px] bg-white/15 backdrop-blur-md text-[11px] font-semibold uppercase tracking-wider text-white">
              {resolvedType === 'tv' ? 'Series' : 'Movie'}
            </span>
            {year && <span>{year}</span>}
            {ratings?.tmdb && (
              <>
                <span className="text-white/35">·</span>
                <span className="text-sky-300 font-semibold">TMDB {ratings.tmdb}</span>
              </>
            )}
            {ratings?.imdb && (
              <>
                <span className="text-white/35">·</span>
                <span className="text-[#f5c518] font-semibold">IMDb {ratings.imdb}</span>
              </>
            )}
          </div>

          <p className="text-[15px] sm:text-[16px] text-white/80 leading-relaxed line-clamp-3 mb-7">
            {current.overview}
          </p>

          {/* Action Controls */}
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handlePlay}
                className="liquid-glass-prominent h-11 px-7 rounded-full text-[14px] font-semibold inline-flex items-center gap-2.5 cursor-pointer"
              >
                <Play size={16} className="fill-current" />
                <span>{resolvedType === 'tv' ? 'Play S1 E1' : 'Play'}</span>
              </button>

              <button
                type="button"
                onClick={handleInfo}
                aria-label="More Info"
                className="liquid-glass w-11 h-11 rounded-full inline-flex items-center justify-center cursor-pointer"
              >
                <Info size={18} />
              </button>

              <button
                type="button"
                onClick={handleToggleList}
                aria-label={inList ? 'Remove from My List' : 'Add to My List'}
                className="liquid-glass w-11 h-11 rounded-full inline-flex items-center justify-center cursor-pointer"
              >
                {inList ? <Check size={18} /> : <Plus size={18} />}
              </button>
            </div>

            {featured.length > 1 && (
              <div className="liquid-glass-dock px-3 py-2 rounded-full flex items-center gap-2">
                {featured.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={`Slide ${idx + 1}`}
                    onClick={() => setActiveIndex(idx)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === activeIndex ? 'w-6 bg-white' : 'w-1.5 bg-white/35 hover:bg-white/60'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroBanner;