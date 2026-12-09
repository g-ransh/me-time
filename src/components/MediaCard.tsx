import React, { useState } from 'react';
import { Play, Plus, Check } from 'lucide-react';
import { Movie } from '../types';
import { getPosterUrl, getTitle, getReleaseYear } from '../lib/tmdb';
import { useStore } from '../store/useStore';

export interface MediaCardProps {
  movie: Movie;
  rank?: number;
  index?: number;
  showRank?: boolean;
  fluid?: boolean;
  showQuickAdd?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_WIDTHS: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-[148px] sm:w-[165px]',
  md: 'w-[164px] sm:w-[188px] md:w-[202px]',
  lg: 'w-full',
};

export const MediaCardSkeleton: React.FC<{
  fluid?: boolean;
  size?: 'sm' | 'md' | 'lg';
}> = ({ fluid = false, size = 'md' }) => {
  const widthClass = fluid || size === 'lg' ? 'w-full' : `${SIZE_WIDTHS[size]} shrink-0`;

  return (
    <div className={widthClass}>
      <div className="aspect-[2/3] w-full rounded-[20px] bg-white/[0.045] animate-pulse" />
      <div className="h-3.5 w-4/5 rounded-full bg-white/[0.05] mt-2.5 animate-pulse" />
      <div className="h-3 w-1/2 rounded-full bg-white/[0.04] mt-1.5 animate-pulse" />
    </div>
  );
};

export const MediaCard: React.FC<MediaCardProps> = ({
  movie,
  rank,
  index,
  showRank = false,
  fluid = false,
  showQuickAdd = false,
  size = 'md',
}) => {
  const [imgError, setImgError] = useState(false);

  const {
    setSelectedMedia,
    setIsModalOpen,
    setPlayerMedia,
    setIsPlayerOpen,
    addToWatchlist,
    removeFromWatchlist,
    isInWatchlist,
  } = useStore();

  const title = getTitle(movie);
  const year = getReleaseYear(movie);
  const isTV =
    movie.media_type === 'tv' ||
    (!movie.media_type && ('first_air_date' in movie || Boolean(movie.name)));
  const mediaType: 'movie' | 'tv' = isTV ? 'tv' : 'movie';
  const typeLabel = isTV ? 'Series' : 'Movie';
  const posterSrc = getPosterUrl(movie.poster_path, 'w500');
  const saved = isInWatchlist(movie.id);

  const resolvedRank =
    typeof rank === 'number'
      ? rank
      : showRank && typeof index === 'number'
        ? index + 1
        : undefined;

  const widthClass =
    fluid || size === 'lg' ? 'w-full' : `${SIZE_WIDTHS[size]} shrink-0`;

  const handleOpenDetails = () => {
    setSelectedMedia({ ...movie, media_type: mediaType });
    setIsModalOpen(true);
  };

  const handleDirectPlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPlayerMedia({
      id: movie.id,
      type: mediaType,
      title,
      season: isTV ? 1 : undefined,
      episode: isTV ? 1 : undefined,
      movie: { ...movie, media_type: mediaType },
    });
    setIsPlayerOpen(true);
  };

  const handleToggleList = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (saved) {
      removeFromWatchlist(movie.id);
    } else {
      addToWatchlist({ ...movie, media_type: mediaType });
    }
  };

  const cardBody = (
    <div
      role="button"
      tabIndex={0}
      onClick={handleOpenDetails}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleOpenDetails();
        }
      }}
      className={`group cursor-pointer select-none focus:outline-none ${widthClass}`}
    >
      {/* Concentric 2:3 Poster Frame (Zero Clutter Inside Artwork) */}
      <div className="apple-concentric-frame relative aspect-[2/3] w-full overflow-hidden">
        {!imgError && posterSrc ? (
          <img
            src={posterSrc}
            alt={title}
            loading="lazy"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center p-4 text-center bg-white/[0.03]">
            <span className="text-[13px] font-medium text-white/45 line-clamp-3">
              {title}
            </span>
          </div>
        )}

        {/* Always-Visible Quick-Add Chip (for Grid / Search Views) */}
        {showQuickAdd && (
          <button
            type="button"
            onClick={handleToggleList}
            aria-label={saved ? 'Remove from My List' : 'Add to My List'}
            className={`absolute top-2.5 right-2.5 z-20 w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
              saved ? 'liquid-glass-prominent' : 'liquid-glass'
            }`}
          >
            {saved ? <Check size={14} /> : <Plus size={14} />}
          </button>
        )}

        {/* Hover Scrim with Centered Direct-Play & List Controls */}
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 flex items-center justify-center">
          <button
            type="button"
            onClick={handleDirectPlay}
            aria-label={`Play ${title}`}
            className="liquid-glass-prominent w-12 h-12 rounded-full flex items-center justify-center transition-transform duration-200 scale-90 group-hover:scale-100 cursor-pointer"
          >
            <Play size={18} className="fill-current translate-x-[1px]" />
          </button>

          {!showQuickAdd && (
            <button
              type="button"
              onClick={handleToggleList}
              aria-label={saved ? 'Remove from My List' : 'Add to My List'}
              className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
                saved ? 'liquid-glass-prominent' : 'liquid-glass'
              }`}
            >
              {saved ? <Check size={14} /> : <Plus size={14} />}
            </button>
          )}
        </div>
      </div>

      {/* Below-Poster Editorial Typography */}
      <h3 className="text-[14px] font-semibold text-white/95 truncate mt-2.5 px-0.5 group-hover:text-white transition-colors">
        {title}
      </h3>
      <p className="text-[12px] text-white/50 mt-0.5 px-0.5 tabular-nums">
        {year ? `${year} · ${typeLabel}` : typeLabel}
        {movie.vote_average > 0 ? ` · ${movie.vote_average.toFixed(1)}` : ''}
      </p>
    </div>
  );

  if (typeof resolvedRank === 'number') {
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
            fill="rgba(255, 255, 255, 0.06)"
            stroke="rgba(255, 255, 255, 0.34)"
            strokeWidth="2.5"
            fontFamily="-apple-system, BlinkMacSystemFont, Inter, sans-serif"
            fontWeight="900"
            fontSize="132"
            letterSpacing="-6"
          >
            {resolvedRank}
          </text>
        </svg>
        <div className="relative z-20">{cardBody}</div>
      </div>
    );
  }

  return cardBody;
};

export default MediaCard;