import React, { useState, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Tv, CalendarClock } from 'lucide-react';
import {
  getTrending,
  getPopularMovies,
  getTopRatedMovies,
  getPopularTV,
  getTopRatedTV,
  getUpcomingTVSchedule,
  getBackdropUrl,
  getPosterUrl,
} from '../lib/tmdb';
import { useStore } from '../store/useStore';
import HeroBanner from './HeroBanner';
import MediaRow from './MediaRow';
import ContinueWatchingCard from './ContinueWatchingCard';

const HomePage: React.FC = () => {
  const {
    continueWatching,
    setActiveTab,
    setSelectedMedia,
    setIsModalOpen,
  } = useStore();

  const [selectedDay, setSelectedDay] = useState<string>('All');
  const [scheduleScope, setScheduleScope] = useState<'all' | 'shows'>('all');
  const scheduleScrollRef = useRef<HTMLDivElement>(null);
  const upcomingScrollRef = useRef<HTMLDivElement>(null);

  const { data: trendingAll, isLoading: loadingTrending } = useQuery({
    queryKey: ['trending', 'all', 'week'],
    queryFn: () => getTrending('all', 'week'),
  });

  const { data: popularMovies, isLoading: loadingPopularMovies } = useQuery({
    queryKey: ['movies', 'popular'],
    queryFn: () => getPopularMovies(1),
  });

  const { data: topRatedMovies, isLoading: loadingTopMovies } = useQuery({
    queryKey: ['movies', 'top_rated'],
    queryFn: () => getTopRatedMovies(1),
  });

  const { data: popularTV, isLoading: loadingPopularTV } = useQuery({
    queryKey: ['tv', 'popular'],
    queryFn: () => getPopularTV(1),
  });

  const { data: topRatedTV, isLoading: loadingTopTV } = useQuery({
    queryKey: ['tv', 'top_rated'],
    queryFn: () => getTopRatedTV(1),
  });

  const { data: tvSchedule, isLoading: loadingSchedule } = useQuery({
    queryKey: ['tv', 'upcoming-schedule'],
    queryFn: getUpcomingTVSchedule,
  });

  const heroItems =
    trendingAll?.results && trendingAll.results.length > 0
      ? trendingAll.results
      : popularMovies?.results || [];

  const trendingMoviesList = (trendingAll?.results || [])
    .filter((item) => item.media_type === 'movie')
    .concat(popularMovies?.results || [])
    .filter((v, i, arr) => arr.findIndex((x) => x.id === v.id) === i)
    .slice(0, 18)
    .map((m) => ({ ...m, media_type: 'movie' }));

  const trendingSeriesList = (trendingAll?.results || [])
    .filter((item) => item.media_type === 'tv')
    .concat(popularTV?.results || [])
    .filter((v, i, arr) => arr.findIndex((x) => x.id === v.id) === i)
    .slice(0, 18)
    .map((s) => ({ ...s, media_type: 'tv' }));

  const dayTabs = tvSchedule?.dayTabs || [
    'All',
    'Today',
    'Tomorrow',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
    'Monday',
  ];

  const allAiring = tvSchedule?.airingThisWeek || [];
  const filteredAiring = allAiring.filter((item) => {
    if (selectedDay === 'All') return true;
    return item.dayLabel === selectedDay || item.dayKey === selectedDay;
  });
  const displayedAiring = filteredAiring.length > 0 ? filteredAiring : allAiring;

  const upcomingSeasons = tvSchedule?.upcomingSeasons || [];

  const scrollContainer = (ref: React.RefObject<HTMLDivElement | null>, dir: 'left' | 'right') => {
    if (!ref.current) return;
    const offset = ref.current.clientWidth * 0.75;
    ref.current.scrollBy({
      left: dir === 'left' ? -offset : offset,
      behavior: 'smooth',
    });
  };

  return (
    <div className="w-full text-white">
      {/* Full-Bleed Hero Showcase */}
      <HeroBanner movies={heroItems} />

      {/* Seamless Dissolve Container Overlapping Hero Bottom */}
      <div className="relative z-20 -mt-6">
        {/* Continue Watching Rail */}
        {continueWatching.length > 0 && (
          <section className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-14 py-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-[19px] sm:text-[21px] font-semibold text-white">
                Continue Watching
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('watchlist')}
                className="liquid-glass h-8 px-4 rounded-full text-[12px] font-medium cursor-pointer"
              >
                View All
              </button>
            </div>

            <div className="flex items-start gap-4 overflow-x-auto scrollbar-hide pb-2">
              {continueWatching.map((entry: any, idx: number) => (
                <ContinueWatchingCard
                  key={`cw-${entry?.id || entry?.movie?.id || idx}-${entry?.season || 0}-${entry?.episode || 0}`}
                  entry={entry}
                />
              ))}
            </div>
          </section>
        )}

        {/* Curated Spotlight Row */}
        <MediaRow
          title="Popular & Seasonal Picks"
          movies={(popularMovies?.results || []).map((m) => ({ ...m, media_type: 'movie' }))}
          isLoading={loadingPopularMovies}
          onViewAll={() => setActiveTab('movies')}
        />

        {/* Airing This Week Schedule */}
        <section className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-14 py-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-3.5">
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="font-display text-[19px] sm:text-[21px] font-semibold text-white">
                Airing This Week
              </h2>

              <div className="liquid-glass-dock p-1 rounded-full inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setScheduleScope('all')}
                  className={`px-3.5 py-1 rounded-full text-[12px] cursor-pointer transition-all ${
                    scheduleScope === 'all'
                      ? 'liquid-glass-prominent font-semibold'
                      : 'text-white/75 hover:text-white font-medium'
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setScheduleScope('shows')}
                  className={`px-3.5 py-1 rounded-full text-[12px] cursor-pointer transition-all ${
                    scheduleScope === 'shows'
                      ? 'liquid-glass-prominent font-semibold'
                      : 'text-white/75 hover:text-white font-medium'
                  }`}
                >
                  All Shows
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('series')}
                className="liquid-glass h-8 px-4 rounded-full text-[12px] font-medium cursor-pointer mr-1"
              >
                View All
              </button>
              <button
                type="button"
                onClick={() => scrollContainer(scheduleScrollRef, 'left')}
                aria-label="Scroll schedule left"
                className="liquid-glass w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                onClick={() => scrollContainer(scheduleScrollRef, 'right')}
                aria-label="Scroll schedule right"
                className="liquid-glass w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          {/* Day-of-Week Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-4">
            {dayTabs.map((day) => {
              const isActive = selectedDay === day;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className={`px-4 py-1.5 rounded-full text-[13px] whitespace-nowrap cursor-pointer transition-all ${
                    isActive
                      ? 'liquid-glass-prominent font-semibold'
                      : 'liquid-glass text-white/80 hover:text-white font-medium'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          {/* 16:9 Broadcast Episode Cards */}
          <div
            ref={scheduleScrollRef}
            className="flex items-start gap-4 overflow-x-auto scrollbar-hide pb-2"
          >
            {loadingSchedule
              ? Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="w-[270px] sm:w-[300px] shrink-0">
                    <div className="aspect-video rounded-[20px] bg-white/[0.05]" />
                    <div className="h-4 w-3/4 bg-white/[0.05] rounded-full mt-2.5" />
                    <div className="h-3 w-1/2 bg-white/[0.05] rounded-full mt-1.5" />
                  </div>
                ))
              : displayedAiring.map((item) => {
                  const thumb = getBackdropUrl(item.backdropPath, 'w780');
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        setSelectedMedia({ ...item.show, media_type: 'tv' });
                        setIsModalOpen(true);
                      }}
                      className="w-[270px] sm:w-[300px] shrink-0 group cursor-pointer active:scale-[0.98] transition-transform"
                    >
                      <div className="apple-concentric-frame relative aspect-video overflow-hidden">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={item.showTitle}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-white/40">
                            <Tv size={24} />
                          </div>
                        )}

                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25" />

                        <span
                          className={`absolute top-2.5 left-2.5 px-3 py-0.5 rounded-full text-[11px] font-semibold ${
                            item.dayLabel === 'Today' ? 'liquid-glass-prominent' : 'liquid-glass'
                          }`}
                        >
                          {item.dayLabel}
                        </span>

                        {item.statusTag && (
                          <span className="liquid-glass absolute bottom-2.5 left-2.5 px-3 py-0.5 rounded-full text-[11px] font-medium text-sky-300">
                            {item.statusTag}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-2.5 px-0.5">
                        <h3 className="text-[14px] font-medium text-white/95 truncate group-hover:text-white">
                          {item.showTitle}
                        </h3>
                        <span className="liquid-glass shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-medium text-white/80">
                          {item.network}
                        </span>
                      </div>

                      <p className="text-[12px] text-white/55 truncate mt-1 px-0.5 tabular-nums">
                        S{item.seasonNumber} · E{item.episodeNumber} · {item.episodeName}
                      </p>
                    </div>
                  );
                })}
          </div>
        </section>

        {/* Upcoming Seasons Countdown Rail */}
        <section className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-14 py-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="font-display text-[19px] sm:text-[21px] font-semibold text-white">
              Upcoming Seasons
            </h2>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('series')}
                className="liquid-glass h-8 px-4 rounded-full text-[12px] font-medium cursor-pointer mr-1"
              >
                View All
              </button>
              <button
                type="button"
                onClick={() => scrollContainer(upcomingScrollRef, 'left')}
                aria-label="Scroll upcoming seasons left"
                className="liquid-glass w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                onClick={() => scrollContainer(upcomingScrollRef, 'right')}
                aria-label="Scroll upcoming seasons right"
                className="liquid-glass w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div
            ref={upcomingScrollRef}
            className="flex items-start gap-4 overflow-x-auto scrollbar-hide pb-2"
          >
            {loadingSchedule
              ? Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="w-[270px] sm:w-[300px] shrink-0">
                    <div className="aspect-video rounded-[20px] bg-white/[0.05]" />
                    <div className="h-4 w-3/4 bg-white/[0.05] rounded-full mt-2.5" />
                    <div className="h-3 w-1/2 bg-white/[0.05] rounded-full mt-1.5" />
                  </div>
                ))
              : upcomingSeasons.map((season) => {
                  const thumb =
                    getBackdropUrl(season.backdropPath, 'w780') ||
                    getPosterUrl(season.posterPath, 'w500');
                  return (
                    <div
                      key={season.id}
                      onClick={() => {
                        setSelectedMedia({ ...season.show, media_type: 'tv' });
                        setIsModalOpen(true);
                      }}
                      className="w-[270px] sm:w-[300px] shrink-0 group cursor-pointer active:scale-[0.98] transition-transform"
                    >
                      <div className="apple-concentric-frame relative aspect-video overflow-hidden">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={season.showTitle}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-white/40">
                            <CalendarClock size={24} />
                          </div>
                        )}

                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25" />

                        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 tabular-nums">
                          <span className="liquid-glass-prominent px-3 py-0.5 rounded-full text-[11px]">
                            {season.countdownLabel}
                          </span>
                          <span className="liquid-glass px-3 py-0.5 rounded-full text-[11px] font-medium">
                            Season {season.seasonNumber}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-2.5 px-0.5">
                        <h3 className="text-[14px] font-medium text-white/95 truncate group-hover:text-white">
                          {season.showTitle}
                        </h3>
                        <span className="liquid-glass shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-medium text-white/80">
                          {season.network}
                        </span>
                      </div>

                      <p className="text-[12px] text-white/55 truncate mt-1 px-0.5 tabular-nums">
                        {season.premiereLabel}
                      </p>
                    </div>
                  );
                })}
          </div>
        </section>

        {/* Trending Movies */}
        <MediaRow
          title="Trending Movies This Week"
          movies={trendingMoviesList}
          isLoading={loadingTrending && loadingPopularMovies}
          onViewAll={() => setActiveTab('movies')}
        />

        {/* Top 10 Movies */}
        <MediaRow
          title="Top 10 Movies on metime"
          movies={(topRatedMovies?.results || []).map((m) => ({ ...m, media_type: 'movie' }))}
          isLoading={loadingTopMovies}
          showRank
        />

        {/* Trending Series */}
        <MediaRow
          title="Trending Series This Week"
          movies={trendingSeriesList}
          isLoading={loadingTrending && loadingPopularTV}
          onViewAll={() => setActiveTab('series')}
        />

        {/* Top 10 Series */}
        <MediaRow
          title="Top 10 Series on metime"
          movies={(topRatedTV?.results || []).map((m) => ({ ...m, media_type: 'tv' }))}
          isLoading={loadingTopTV}
          showRank
        />
      </div>
    </div>
  );
};

export default HomePage;