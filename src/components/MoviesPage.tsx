import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  getPopularMovies,
  getTopRatedMovies,
  getNowPlaying,
  getTrending,
} from '../lib/tmdb';
import HeroBanner from './HeroBanner';
import MediaCard, { MediaCardSkeleton } from './MediaCard';

const MOVIE_TABS = [
  { id: 'popular', label: 'Popular' },
  { id: 'trending', label: 'Trending' },
  { id: 'top_rated', label: 'Top Rated' },
  { id: 'now_playing', label: 'In Theaters' },
] as const;

const MoviesPage: React.FC = () => {
  const [activeCategory, setActiveCategory] = useState<string>('popular');

  const { data: popular, isLoading: l1 } = useQuery({
    queryKey: ['movies', 'popular'],
    queryFn: () => getPopularMovies(1),
  });
  const { data: trending, isLoading: l2 } = useQuery({
    queryKey: ['trending', 'movie', 'week'],
    queryFn: () => getTrending('movie', 'week'),
    enabled: activeCategory === 'trending',
  });
  const { data: topRated, isLoading: l3 } = useQuery({
    queryKey: ['movies', 'top_rated'],
    queryFn: () => getTopRatedMovies(1),
    enabled: activeCategory === 'top_rated',
  });
  const { data: nowPlaying, isLoading: l4 } = useQuery({
    queryKey: ['movies', 'now_playing'],
    queryFn: () => getNowPlaying(1),
    enabled: activeCategory === 'now_playing',
  });

  const dataMap: Record<string, typeof popular> = {
    popular,
    trending,
    top_rated: topRated,
    now_playing: nowPlaying,
  };
  const loadingMap: Record<string, boolean> = {
    popular: l1,
    trending: l2,
    top_rated: l3,
    now_playing: l4,
  };

  const isLoading = loadingMap[activeCategory];
  const movies = (dataMap[activeCategory]?.results || []).map((m) => ({
    ...m,
    media_type: 'movie',
  }));
  const heroMovies = (popular?.results || []).map((m) => ({
    ...m,
    media_type: 'movie',
  }));

  return (
    <div className="w-full bg-transparent text-white pb-16">
      <HeroBanner movies={heroMovies} />

      <div className="relative z-20 -mt-6 pt-6 hero-seam-blend">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-14 space-y-6">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <h2 className="font-display text-[20px] sm:text-[22px] font-semibold text-white">
              Movies
            </h2>

            <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide">
              {MOVIE_TABS.map((tab) => {
                const active = activeCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveCategory(tab.id)}
                    className={`h-9 px-4 rounded-full text-[13px] whitespace-nowrap cursor-pointer transition-all ${
                      active
                        ? 'liquid-glass-active font-semibold'
                        : 'liquid-glass text-white/80 hover:text-white font-medium'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-7">
              {Array.from({ length: 12 }).map((_, i) => (
                <MediaCardSkeleton key={i} fluid />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-7">
              {movies.map((movie, idx) => (
                <MediaCard key={movie.id} movie={movie} index={idx} fluid />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MoviesPage;