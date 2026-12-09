import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  getPopularMovies,
  getTrending,
  getTopRatedMovies,
  getNowPlaying,
  getUpcomingMovies,
  getBackdropUrl,
} from '../lib/tmdb';
import MediaCard, { MediaCardSkeleton } from './MediaCard';

const MOVIE_FILTERS = [
  { id: 'popular', label: 'Popular' },
  { id: 'trending', label: 'Trending' },
  { id: 'top_rated', label: 'Top Rated' },
  { id: 'now_playing', label: 'In Theaters' },
  { id: 'upcoming', label: 'Upcoming' },
] as const;

const MoviesPage: React.FC = () => {
  const [filter, setFilter] = useState<string>('popular');

  const { data: popular, isLoading: l1 } = useQuery({
    queryKey: ['movies', 'popular'],
    queryFn: () => getPopularMovies(1),
    enabled: filter === 'popular',
  });
  const { data: trending, isLoading: l2 } = useQuery({
    queryKey: ['trending', 'movie', 'week'],
    queryFn: () => getTrending('movie', 'week'),
    enabled: filter === 'trending',
  });
  const { data: topRated, isLoading: l3 } = useQuery({
    queryKey: ['movies', 'top_rated'],
    queryFn: () => getTopRatedMovies(1),
    enabled: filter === 'top_rated',
  });
  const { data: nowPlaying, isLoading: l4 } = useQuery({
    queryKey: ['movies', 'now_playing'],
    queryFn: () => getNowPlaying(1),
    enabled: filter === 'now_playing',
  });
  const { data: upcoming, isLoading: l5 } = useQuery({
    queryKey: ['movies', 'upcoming'],
    queryFn: () => getUpcomingMovies(1),
    enabled: filter === 'upcoming',
  });

  const dataMap: Record<string, typeof popular> = {
    popular,
    trending,
    top_rated: topRated,
    now_playing: nowPlaying,
    upcoming,
  };

  const loadingMap: Record<string, boolean> = {
    popular: l1,
    trending: l2,
    top_rated: l3,
    now_playing: l4,
    upcoming: l5,
  };

  const isLoading = loadingMap[filter];
  const movies = (dataMap[filter]?.results || []).map((m) => ({
    ...m,
    media_type: 'movie',
  }));

  useEffect(() => {
    const featured = movies.find((m) => Boolean(m.backdrop_path));
    if (featured?.backdrop_path) {
      window.dispatchEvent(
        new CustomEvent('metime:ambient', {
          detail: getBackdropUrl(featured.backdrop_path, 'w780'),
        })
      );
    }
  }, [filter, movies.length]);

  return (
    <div className="min-h-screen text-white pt-28 pb-16">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-14">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Movies</h1>
            <p className="text-[13px] text-white/60 mt-1">
              Browse blockbusters, critically acclaimed cinema, and new theatrical releases.
            </p>
          </div>

          <div className="liquid-glass-dock p-1 rounded-full inline-flex items-center gap-1 flex-wrap self-start">
            {MOVIE_FILTERS.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-4 py-1.5 rounded-full text-[13px] cursor-pointer transition-all ${
                    active
                      ? 'liquid-glass-prominent font-semibold'
                      : 'text-white/75 hover:text-white font-medium'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-7">
          {isLoading
            ? Array.from({ length: 18 }).map((_, i) => <MediaCardSkeleton key={i} fluid />)
            : movies.map((movie) => <MediaCard key={movie.id} movie={movie} fluid />)}
        </div>
      </div>
    </div>
  );
};

export default MoviesPage;