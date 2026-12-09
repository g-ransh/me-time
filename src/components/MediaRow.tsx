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
  const scrollRef = useRef<HTMLDivElement>(null);

  const handleScroll = (direction: 'left' | 'right') => {
    if (!scrollRef.current) return;
    const distance = scrollRef.current.clientWidth * 0.78;
    scrollRef.current.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  const items = showRank ? movies.slice(0, 10) : movies;

  if (!isLoading && items.length === 0) return null;

  return (
    <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-5">
      <div className="flex items-center justify-between gap-4 mb-4">
        <h2 className="font-display text-[19px] sm:text-[21px] font-semibold text-white">
          {title}
        </h2>

        <div className="flex items-center gap-2">
          {onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="liquid-glass h-8 px-3.5 rounded-full text-[12px] font-medium text-zinc-200 hover:text-white cursor-pointer mr-1"
            >
              View All
            </button>
          )}

          <button
            type="button"
            onClick={() => handleScroll('left')}
            aria-label={`Scroll ${title} left`}
            className="liquid-glass w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft size={16} />
          </button>

          <button
            type="button"
            onClick={() => handleScroll('right')}
            aria-label={`Scroll ${title} right`}
            className="liquid-glass w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className={`flex items-start overflow-x-auto scrollbar-hide pb-2 ${
          showRank ? 'gap-5' : 'gap-4'
        }`}
      >
        {isLoading
          ? Array.from({ length: 8 }).map((_, i) => <MediaCardSkeleton key={i} />)
          : items.map((movie, index) => (
              <MediaCard
                key={`${movie.id}-${index}`}
                movie={movie}
                rank={showRank ? index + 1 : undefined}
              />
            ))}
      </div>
    </section>
  );
};

export default MediaRow;