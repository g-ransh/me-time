import React, { useEffect } from 'react';
import {
  Play,
  Plus,
  Check,
  Info,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Movie } from '../../types';
import { useStore } from '../../store/useStore';

export interface HeroSlideData {
  id: string | number;
  title: string;
  logoUrl?: string | null;
  backdropUrl: string;
  metaItems: string[];
  overview?: string;
  primaryLabel?: string;
  onPlay: () => void;
  onDetails?: () => void;
  onToggleList?: () => void;
  inList?: boolean;
}

interface HeroStageProps {
  slides: HeroSlideData[];
  activeIndex: number;
  onSelectIndex: (index: number) => void;
  extraControl?: React.ReactNode;
}

export const HeroStage: React.FC<HeroStageProps> = ({
  slides,
  activeIndex,
  onSelectIndex,
  extraControl,
}) => {
  const safeIndex = slides.length > 0 ? activeIndex % slides.length : 0;
  const active = slides[safeIndex];

  useEffect(() => {
    if (!active?.backdropUrl) return;
    window.dispatchEvent(
      new CustomEvent('metime:ambient', { detail: active.backdropUrl })
    );
  }, [active?.backdropUrl]);

  if (!active) {
    return <div className="min-h-[82vh] w-full bg-transparent" />;
  }

  const handlePrev = () => {
    onSelectIndex((safeIndex - 1 + slides.length) % slides.length);
  };

  const handleNext = () => {
    onSelectIndex((safeIndex + 1) % slides.length);
  };

  return (
    <section className="relative min-h-[82vh] w-full flex items-end overflow-hidden select-none">
      {/* Full-Bleed Widescreen Artwork */}
      <img
        key={active.backdropUrl}
        src={active.backdropUrl}
        alt={active.title}
        className="absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-700"
      />

      {/* Soft Bottom Dissolve into Canvas (No Heavy Triple Dark Veil) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(to top, #07090d 0%, rgba(7, 9, 13, 0.52) 26%, transparent 58%)',
        }}
      />

      {/* Localized Legibility Scrim Behind Left Text Block Only */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 22% 70%, rgba(7, 9, 13, 0.64) 0%, rgba(7, 9, 13, 0.24) 38%, transparent 64%)',
        }}
      />

      {/* Side Carousel Navigation Arrows */}
      {slides.length > 1 && (
        <>
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous slide"
            className="hidden md:inline-flex liquid-glass w-11 h-11 rounded-full items-center justify-center absolute left-6 top-1/2 -translate-y-1/2 z-20 cursor-pointer text-white/85 hover:text-white"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next slide"
            className="hidden md:inline-flex liquid-glass w-11 h-11 rounded-full items-center justify-center absolute right-6 top-1/2 -translate-y-1/2 z-20 cursor-pointer text-white/85 hover:text-white"
          >
            <ChevronRight size={20} />
          </button>
        </>
      )}

      {/* Uniform Centered Container */}
      <div className="relative z-10 w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-14 pb-14 pt-36 flex flex-col md:flex-row md:items-end justify-between gap-8">
        <div className="max-w-xl space-y-4">
          {/* Official Transparent Title Logo or Clean Display Title */}
          {active.logoUrl ? (
            <img
              src={active.logoUrl}
              alt={active.title}
              className="max-h-[84px] sm:max-h-[112px] w-auto object-contain drop-shadow-[0_6px_24px_rgba(0,0,0,0.55)]"
            />
          ) : (
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-tight text-white leading-[1.06]">
              {active.title}
            </h1>
          )}

          {/* Clean Tabular Metadata Line */}
          {active.metaItems.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-white/80 tabular-nums">
              {active.metaItems.map((meta, idx) => (
                <React.Fragment key={`${meta}-${idx}`}>
                  {idx > 0 && <span className="text-white/35">·</span>}
                  <span>{meta}</span>
                </React.Fragment>
              ))}
            </div>
          )}

          {/* Synopsis */}
          {active.overview && (
            <p className="text-[14px] sm:text-[15px] text-white/80 leading-relaxed line-clamp-3">
              {active.overview}
            </p>
          )}

          {/* Uniform h-11 Action Capsules */}
          <div className="flex items-center gap-3 pt-1 flex-wrap">
            <button
              type="button"
              onClick={active.onPlay}
              className="liquid-glass-prominent h-11 px-6 rounded-full text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Play size={16} className="fill-current" />
              <span>{active.primaryLabel || 'Watch Now'}</span>
            </button>

            {extraControl}

            {active.onDetails && (
              <button
                type="button"
                onClick={active.onDetails}
                aria-label="Details"
                title="Details"
                className="liquid-glass w-11 h-11 rounded-full inline-flex items-center justify-center text-white cursor-pointer"
              >
                <Info size={18} />
              </button>
            )}

            {active.onToggleList && (
              <button
                type="button"
                onClick={active.onToggleList}
                aria-label={active.inList ? 'Remove from My List' : 'Add to My List'}
                title={active.inList ? 'In My List' : 'Add to My List'}
                className="liquid-glass w-11 h-11 rounded-full inline-flex items-center justify-center text-white cursor-pointer"
              >
                {active.inList ? <Check size={18} /> : <Plus size={18} />}
              </button>
            )}
          </div>
        </div>

        {/* Minimal Slide Pagination Pills */}
        {slides.length > 1 && (
          <div className="flex items-center gap-1.5 self-start md:self-end">
            {slides.map((s, idx) => {
              const isCurrent = idx === safeIndex;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectIndex(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    isCurrent
                      ? 'w-7 bg-white'
                      : 'w-1.5 bg-white/35 hover:bg-white/60'
                  }`}
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  onViewAll?: () => void;
  onScrollLeft?: () => void;
  onScrollRight?: () => void;
  rightSlot?: React.ReactNode;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  onViewAll,
  onScrollLeft,
  onScrollRight,
  rightSlot,
}) => {
  return (
    <div className="flex items-end justify-between gap-4 mb-5">
      <div>
        <h2 className="font-display text-[20px] sm:text-[23px] font-bold tracking-tight text-white">
          {title}
        </h2>
        {subtitle && (
          <p className="text-[13px] text-white/55 mt-0.5">{subtitle}</p>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {rightSlot}

        {onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="liquid-glass h-9 px-4 rounded-full text-[12px] font-semibold text-white/85 hover:text-white cursor-pointer"
          >
            See All
          </button>
        )}

        {onScrollLeft && onScrollRight && (
          <div className="hidden sm:flex items-center gap-1.5">
            <button
              type="button"
              onClick={onScrollLeft}
              aria-label="Scroll left"
              className="liquid-glass w-9 h-9 rounded-full inline-flex items-center justify-center text-white/80 hover:text-white cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={onScrollRight}
              aria-label="Scroll right"
              className="liquid-glass w-9 h-9 rounded-full inline-flex items-center justify-center text-white/80 hover:text-white cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

interface PosterCardProps {
  movie: Movie;
  rank?: number;
}

export const PosterCard: React.FC<PosterCardProps> = ({ movie, rank }) => {
  const {
    setSelectedMedia,
    setPlayerMedia,
    setIsPlayerOpen,
    addToWatchlist,
    removeFromWatchlist,
    isInWatchlist,
  } = useStore();

  const title = movie.title || movie.name || 'Untitled';
  const rawDate = movie.release_date || movie.first_air_date || '';
  const year = rawDate ? rawDate.slice(0, 4) : '';
  const isTv = movie.media_type === 'tv' || (!movie.title && Boolean(movie.name));
  const saved = isInWatchlist(movie.id);

  const posterUrl = movie.poster_path
    ? movie.poster_path.startsWith('http')
      ? movie.poster_path
      : `https://image.tmdb.org/t/p/w500${movie.poster_path}`
    : '';

  const handlePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPlayerMedia({
      id: movie.id,
      type: isTv ? 'tv' : 'movie',
      title,
      season: isTv ? 1 : undefined,
      episode: isTv ? 1 : undefined,
      movie,
    });
    setIsPlayerOpen(true);
  };

  const handleToggleWatchlist = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (saved) removeFromWatchlist(movie.id);
    else addToWatchlist(movie);
  };

  return (
    <div
      onClick={() => setSelectedMedia(movie)}
      className="group cursor-pointer select-none flex flex-col"
    >
      {/* Clean 2:3 Concentric Poster */}
      <div className="relative aspect-[2/3] w-full rounded-[18px] overflow-hidden bg-white/[0.04] shadow-[0_8px_28px_rgba(0,0,0,0.42)]">
        {posterUrl ? (
          <img
            src={posterUrl}
            alt={title}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center p-4 text-center text-[13px] font-medium text-white/40">
            {title}
          </div>
        )}

        {/* Rank Pill (Top-Left, if ranked) */}
        {typeof rank === 'number' && (
          <span className="absolute top-2.5 left-2.5 liquid-glass-dock px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums text-white">
            #{rank}
          </span>
        )}

        {/* Hover Overlay with Circular Liquid Glass Actions */}
        <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={handlePlay}
            aria-label={`Play ${title}`}
            className="liquid-glass-prominent w-11 h-11 rounded-full inline-flex items-center justify-center cursor-pointer"
          >
            <Play size={17} className="fill-current ml-0.5" />
          </button>

          <button
            type="button"
            onClick={handleToggleWatchlist}
            aria-label={saved ? 'Remove from My List' : 'Add to My List'}
            className="liquid-glass w-10 h-10 rounded-full inline-flex items-center justify-center text-white cursor-pointer"
          >
            {saved ? <Check size={16} /> : <Plus size={16} />}
          </button>
        </div>
      </div>

      {/* Clean Below-Poster Typography (Zero Clutter Inside Image) */}
      <h3 className="text-[14px] font-semibold text-white/95 truncate mt-2.5 group-hover:text-white transition-colors">
        {title}
      </h3>
      <p className="text-[12px] text-white/50 tabular-nums mt-0.5">
        {year ? `${year} · ` : ''}
        {isTv ? 'Series' : 'Movie'}
        {movie.vote_average > 0 ? ` · ${movie.vote_average.toFixed(1)}` : ''}
      </p>
    </div>
  );
};