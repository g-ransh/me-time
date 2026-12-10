import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  getPopularTV,
  getTopRatedTV,
  getAiringTodayTV,
  getOnTheAirTV,
} from '../lib/tmdb';
import HeroBanner from './HeroBanner';
import MediaCard, { MediaCardSkeleton } from './MediaCard';

const SERIES_TABS = [
  { id: 'popular', label: 'Popular' },
  { id: 'top_rated', label: 'Top Rated' },
  { id: 'airing_today', label: 'Airing Today' },
  { id: 'on_the_air', label: 'On The Air' },
] as const;

const SeriesPage: React.FC = () => {
  const [activeCategory, setActiveCategory] = useState<string>('popular');

  const { data: popular, isLoading: l1 } = useQuery({
    queryKey: ['tv', 'popular'],
    queryFn: () => getPopularTV(1),
  });
  const { data: topRated, isLoading: l2 } = useQuery({
    queryKey: ['tv', 'top_rated'],
    queryFn: () => getTopRatedTV(1),
    enabled: activeCategory === 'top_rated',
  });
  const { data: airingToday, isLoading: l3 } = useQuery({
    queryKey: ['tv', 'airing_today'],
    queryFn: () => getAiringTodayTV(1),
    enabled: activeCategory === 'airing_today',
  });
  const { data: onTheAir, isLoading: l4 } = useQuery({
    queryKey: ['tv', 'on_the_air'],
    queryFn: () => getOnTheAirTV(1),
    enabled: activeCategory === 'on_the_air',
  });

  const dataMap: Record<string, typeof popular> = {
    popular,
    top_rated: topRated,
    airing_today: airingToday,
    on_the_air: onTheAir,
  };
  const loadingMap: Record<string, boolean> = {
    popular: l1,
    top_rated: l2,
    airing_today: l3,
    on_the_air: l4,
  };

  const isLoading = loadingMap[activeCategory];
  const series = (dataMap[activeCategory]?.results || []).map((m) => ({
    ...m,
    media_type: 'tv',
  }));
  const heroSeries = (popular?.results || []).map((m) => ({
    ...m,
    media_type: 'tv',
  }));

  return (
    <div className="w-full bg-transparent text-white pb-16">
      <HeroBanner movies={heroSeries} />

      <div className="relative z-20 -mt-6 pt-6 hero-seam-blend">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-14 space-y-6">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <h2 className="font-display text-[20px] sm:text-[22px] font-semibold text-white">
              Series
            </h2>

            <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide">
              {SERIES_TABS.map((tab) => {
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
              {series.map((show, idx) => (
                <MediaCard key={show.id} movie={show} index={idx} fluid />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SeriesPage;