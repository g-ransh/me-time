import React from 'react';
import { Play, Plus, Check } from 'lucide-react';
import { Movie } from '../types';
import { getPosterUrl, getTitle, getReleaseYear } from '../lib/tmdb';
import { useStore } from '../store/useStore';

interface MediaCardProps {
  movie: Movie;
  rank?: number;
  fluid?: boolean;
  showQuickAdd?: boolean;
}

export const MediaCardSkeleton: React.FC<{ fluid?: boolean }> = ({ fluid = false }) => (
  <div className={fluid ? 'w-full' : 'w-[160px] sm:w-[185px] md:w-[200px] shrink-0'}>
    <div className="aspect-[2/3] w-full rounded-[20px] bg-white/[0.05]" />
    <div className="h-3.5 w-4/5 bg-white/[0.05] rounded-full mt-2.5" />
    <div className="h-3 w-1/2 bg-white/[0.05] rounded-full mt-1.5" />
  </div>
);

const MediaCard: React.FC<MediaCardProps> = ({
  movie,
  rank,
  fluid = false,
  showQuickAdd = false,
}) => {
  const {
    setSelectedMedia,
    setIsModalOpen,
    addToWatchlist,
    removeFromWatchlist,
    isInWatchlist,
  } = useStore();

  const title = getTitle(movie);
  const year = getReleaseYear(movie);
  const isTV =
    movie.media_type === 'tv' ||
    (!movie.media_type && ('first_air_date' in movie || 'name' in movie));
  const typeLabel = isTV ? 'series' : 'movie';
  const posterSrc = getPosterUrl(movie.poster_path, 'w500');
  const saved = isInWatchlist(movie.id);

  const openDetails = () => {
    setSelectedMedia({ ...movie, media_type: typeLabel === 'series' ? 'tv' : 'movie' });
    setIsModalOpen(true);
  };

  const handleToggleList = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (saved) {
      removeFromWatchlist(movie.id);
    } else {
      addToWatchlist({ ...movie, media_type: typeLabel === 'series' ? 'tv' : 'movie' });
    }
  };

  const cardInner = (
    <div
      onClick={openDetails}
      className={`group cursor-pointer select-none transition-transform duration-200 active:scale-[0.97] ${
        fluid ? 'w-full' : 'w-[160px] sm:w-[185px] md:w-[200px] shrink-0'
      }`}
    >
      <div className="apple-concentric-frame relative aspect-[2/3] w-full overflow-hidden">
        {posterSrc ? (
          <img
            src={posterSrc}
            alt={title}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center p-4 text-center text-xs text-white/50">
            {title}
          </div>
        )}

        {/* Always-Visible Top-Right Circular + Glass Button on Search/Grid Cards */}
        {showQuickAdd && (
          <button
            type="button"
            onClick={handleToggleList}
            aria-label={saved ? 'Remove from list' : 'Add to list'}
            className={`absolute top-2.5 right-2.5 z-20 w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
              saved ? 'liquid-glass-prominent' : 'liquid-glass'
            }`}
          >
            {saved ? <Check size={14} /> : <Plus size={14} />}
          </button>
        )}

        {/* Hover Vignette with Circular Liquid Glass Play */}
        <div className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center">
          <div className="liquid-glass-prominent w-12 h-12 rounded-full flex items-center justify-center transition-transform duration-200 scale-90 group-hover:scale-100">
            <Play size={18} className="fill-current translate-x-[1px]" />
          </div>

          {!showQuickAdd && (
            <button
              type="button"
              onClick={handleToggleList}
              aria-label={saved ? 'Remove from list' : 'Add to list'}
              className={`absolute top-2.5 right-2.5 w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
                saved ? 'liquid-glass-prominent' : 'liquid-glass'
              }`}
            >
              {saved ? <Check size={15} /> : <Plus size={15} />}
            </button>
          )}
        </div>
      </div>

      <h3 className="text-[14px] font-medium text-white/95 truncate mt-2.5 px-0.5 group-hover:text-white">
        {title}
      </h3>
      <p className="text-[12px] text-white/55 mt-0.5 px-0.5 tabular-nums">
        {year ? `${year} • ${typeLabel}` : typeLabel}
      </p>
    </div>
  );

  if (typeof rank === 'number') {
    return (
      <div className="relative flex items-end shrink-0 pl-10 sm:pl-12">
        <svg
          viewBox="0 0 110 150"
          className="w-[74px] sm:w-[88px] h-[112px] sm:h-[132px] absolute left-0 bottom-11 z-10 pointer-events-none select-none overflow-visible"
          aria-hidden="true"
        >
          <text
            x="4"
            y="134"
            fill="rgba(255, 255, 255, 0.08)"
            stroke="rgba(255, 255, 255, 0.36)"
            strokeWidth="2.5"
            fontFamily="-apple-system, BlinkMacSystemFont, Inter, sans-serif"
            fontWeight="900"
            fontSize="132"
            letterSpacing="-6"
          >
            {rank}
          </text>
        </svg>
        <div className="relative z-20">{cardInner}</div>
      </div>
    );
  }

  return cardInner;
};

export default MediaCard;