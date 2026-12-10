import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Movie } from '../types';
import MediaCard, { MediaCardSkeleton } from './MediaCard';

interface MediaRowProps {
  title: string;
  movies: Movie[];
  isLoading?: boolean;
  showRank?: boolean;
  onViewAll?: () => void;
}

const MediaRow: React.FC<MediaRowProps> = ({
  title,
  movies,
  isLoading = false,
  showRank = false,
  onViewAll,
}) => {
  const rowRef = useRef<HTMLDivElement>(null);

  const scrollRow = (dir: 'left' | 'right') => {
    if (!rowRef.current) return;
    const offset = rowRef.current.clientWidth * 0.78;
    rowRef.current.scrollBy({
      left: dir === 'left' ? -offset : offset,
      behavior: 'smooth',
    });
  };

  if (!isLoading && movies.length === 0) return null;

  const displayList = showRank ? movies.slice(0, 10) : movies;

  return (
    <section className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-14 py-4">
      <div className="flex items-center justify-between gap-4 mb-4">
        <h2 className="font-display text-[20px] sm:text-[22px] font-semibold text-white">
          {title}
        </h2>

        <div className="flex items-center gap-2 shrink-0">
          {onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="liquid-glass h-8 px-4 rounded-full text-[12px] font-medium cursor-pointer mr-1"
            >
              View All
            </button>
          )}
          <button
            type="button"
            onClick={() => scrollRow('left')}
            aria-label={`Scroll ${title} left`}
            className="liquid-glass w-8 h-8 rounded-full hidden sm:flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            onClick={() => scrollRow('right')}
            aria-label={`Scroll ${title} right`}
            className="liquid-glass w-8 h-8 rounded-full hidden sm:flex items-center justify-center cursor-pointer"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div
        ref={rowRef}
        className="flex items-start gap-4 overflow-x-auto scrollbar-hide pb-2"
      >
        {isLoading
          ? Array.from({ length: 7 }).map((_, i) => <MediaCardSkeleton key={i} />)
          : displayList.map((movie, idx) => (
              <MediaCard
                key={`${movie.media_type || 'm'}-${movie.id}`}
                movie={movie}
                index={idx}
                showRank={showRank}
              />
            ))}
      </div>
    </section>
  );
};

export default MediaRow;