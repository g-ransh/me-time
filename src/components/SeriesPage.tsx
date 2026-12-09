import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  getPopularTV,
  getTrending,
  getTopRatedTV,
  getAiringTodayTV,
  getOnTheAirTV,
  getBackdropUrl,
} from '../lib/tmdb';
import MediaCard, { MediaCardSkeleton } from './MediaCard';

const SERIES_FILTERS = [
  { id: 'popular', label: 'Popular' },
  { id: 'trending', label: 'Trending' },
  { id: 'top_rated', label: 'Top Rated' },
  { id: 'airing_today', label: 'Airing Today' },
  { id: 'on_the_air', label: 'On The Air' },
] as const;

const SeriesPage: React.FC = () => {
  const [filter, setFilter] = useState<string>('popular');

  const { data: popular, isLoading: l1 } = useQuery({
    queryKey: ['tv', 'popular'],
    queryFn: () => getPopularTV(1),
    enabled: filter === 'popular',
  });
  const { data: trending, isLoading: l2 } = useQuery({
    queryKey: ['trending', 'tv', 'week'],
    queryFn: () => getTrending('tv', 'week'),
    enabled: filter === 'trending',
  });
  const { data: topRated, isLoading: l3 } = useQuery({
    queryKey: ['tv', 'top_rated'],
    queryFn: () => getTopRatedTV(1),
    enabled: filter === 'top_rated',
  });
  const { data: airingToday, isLoading: l4 } = useQuery({
    queryKey: ['tv', 'airing_today'],
    queryFn: () => getAiringTodayTV(1),
    enabled: filter === 'airing_today',
  });
  const { data: onTheAir, isLoading: l5 } = useQuery({
    queryKey: ['tv', 'on_the_air'],
    queryFn: () => getOnTheAirTV(1),
    enabled: filter === 'on_the_air',
  });

  const dataMap: Record<string, typeof popular> = {
    popular,
    trending,
    top_rated: topRated,
    airing_today: airingToday,
    on_the_air: onTheAir,
  };

  const loadingMap: Record<string, boolean> = {
    popular: l1,
    trending: l2,
    top_rated: l3,
    airing_today: l4,
    on_the_air: l5,
  };

  const isLoading = loadingMap[filter];
  const series = (dataMap[filter]?.results || []).map((s) => ({
    ...s,
    media_type: 'tv',
  }));

  useEffect(() => {
    const featured = series.find((s) => Boolean(s.backdrop_path));
    if (featured?.backdrop_path) {
      window.dispatchEvent(
        new CustomEvent('metime:ambient', {
          detail: getBackdropUrl(featured.backdrop_path, 'w780'),
        })
      );
    }
  }, [filter, series.length]);

  return (
    <div className="min-h-screen text-white pt-28 pb-16">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-14">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Series</h1>
            <p className="text-[13px] text-white/60 mt-1">
              Stream full seasons, daily broadcasts, and trending television series.
            </p>
          </div>

          <div className="liquid-glass-dock p-1 rounded-full inline-flex items-center gap-1 flex-wrap self-start">
            {SERIES_FILTERS.map((tab) => {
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
            : series.map((show) => <MediaCard key={show.id} movie={show} fluid />)}
        </div>
      </div>
    </div>
  );
};

export default SeriesPage;