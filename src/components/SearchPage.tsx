import React, { useState, useEffect, useMemo } from 'react';
import { Search, X, Radio, Play, TrendingUp, Film, Tv, LayoutGrid } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { searchMulti, getTrending, getBackdropUrl } from '../lib/tmdb';
import { fetchPublicSportsDirect } from '../lib/sportsClient';
import { Movie, SportEvent } from '../types';
import { useStore } from '../store/useStore';
import MediaCard, { MediaCardSkeleton } from './MediaCard';

type SearchScope = 'all' | 'movie' | 'tv' | 'sports';

const SearchPage: React.FC = () => {
  const [query, setQuery] = useState<string>(() => sessionStorage.getItem('metime_search_q') || '');
  const [debouncedQuery, setDebouncedQuery] = useState<string>(query);
  const [scope, setScope] = useState<SearchScope>('all');
  const [sportsEvents, setSportsEvents] = useState<SportEvent[]>([]);

  const { setPlayerMedia, setIsPlayerOpen } = useStore();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 280);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let active = true;
    fetchPublicSportsDirect()
      .then((snap) => {
        if (active) setSportsEvents(snap.events || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const { data: searchRes, isLoading: searching } = useQuery({
    queryKey: ['search', 'multi', debouncedQuery],
    queryFn: () => searchMulti(debouncedQuery, 1),
    enabled: debouncedQuery.length >= 2,
  });

  const { data: fallbackTrending, isLoading: loadingTrending } = useQuery({
    queryKey: ['trending', 'all', 'week'],
    queryFn: () => getTrending('all', 'week'),
    enabled: debouncedQuery.length < 2,
  });

  const mediaResults: Movie[] = useMemo(() => {
    const raw =
      debouncedQuery.length >= 2
        ? searchRes?.results || []
        : fallbackTrending?.results || [];

    return raw
      .filter((item) => {
        if (item.media_type !== 'movie' && item.media_type !== 'tv') return false;
        if (scope === 'movie') return item.media_type === 'movie';
        if (scope === 'tv') return item.media_type === 'tv';
        if (scope === 'sports') return false;
        return true;
      })
      .slice(0, 18);
  }, [debouncedQuery, searchRes, fallbackTrending, scope]);

  const matchedSports: SportEvent[] = useMemo(() => {
    if (scope === 'movie' || scope === 'tv') return [];
    if (debouncedQuery.length < 2) return scope === 'sports' ? sportsEvents.slice(0, 12) : [];
    const q = debouncedQuery.toLowerCase();
    return sportsEvents.filter(
      (ev) =>
        ev.title.toLowerCase().includes(q) ||
        ev.sport.toLowerCase().includes(q) ||
        ev.league.toLowerCase().includes(q)
    );
  }, [debouncedQuery, sportsEvents, scope]);

  const isLoading = debouncedQuery.length >= 2 ? searching : loadingTrending;

  return (
    <div className="min-h-screen text-white pt-28 pb-16">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-14">
        {/* Centered Symmetric Search Header matching screenshot */}
        <div className="max-w-2xl mx-auto text-center mb-12">
          <h1 className="font-display text-3xl sm:text-[38px] font-bold text-white tracking-tight mb-5">
            What would you like to watch?
          </h1>

          {/* Centered Borderless Liquid Glass Scope Pills */}
          <div className="flex items-center justify-center gap-2.5 flex-wrap mb-6">
            {(
              [
                { id: 'all', label: 'Titles', icon: LayoutGrid },
                { id: 'movie', label: 'Movies', icon: Film },
                { id: 'tv', label: 'Series', icon: Tv },
                { id: 'sports', label: 'Sports', icon: Radio },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = scope === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setScope(id)}
                  className={`h-9 px-4 rounded-full text-[13px] inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                    active
                      ? 'liquid-glass-prominent font-semibold'
                      : 'liquid-glass text-white/80 hover:text-white font-medium'
                  }`}
                >
                  <Icon size={13} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* Centered Symmetric Borderless Liquid Glass Search Bar */}
          <div className="relative flex items-center max-w-xl mx-auto">
            <Search size={17} className="absolute left-5 text-white/55 pointer-events-none z-10" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                sessionStorage.setItem('metime_search_q', e.target.value);
              }}
              placeholder="Search for movies & TV shows..."
              className="liquid-glass w-full h-12 pl-12 pr-12 rounded-full text-[15px] text-white placeholder:text-white/45 outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  sessionStorage.setItem('metime_search_q', '');
                }}
                aria-label="Clear search"
                className="liquid-glass absolute right-2 w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Matched Live Sports Strip */}
        {matchedSports.length > 0 && (
          <div className="mb-10">
            <h2 className="font-display text-[17px] font-semibold text-white/90 mb-4 flex items-center gap-2">
              <Radio size={16} className="text-red-400" />
              <span>Sports Matches</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {matchedSports.map((ev) => (
                <div
                  key={ev.id}
                  onClick={() => {
                    setPlayerMedia({
                      id: Date.now(),
                      type: 'sports',
                      sportEvent: ev,
                      initialSourceIndex: 0,
                    });
                    setIsPlayerOpen(true);
                  }}
                  className="group cursor-pointer active:scale-[0.98] transition-transform"
                >
                  <div className="apple-concentric-frame relative aspect-video overflow-hidden">
                    {ev.posterUrl ? (
                      <img
                        src={getBackdropUrl(ev.posterUrl, 'w780')}
                        alt={ev.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white/40">
                        <Radio size={26} />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30" />
                    {ev.isLive && (
                      <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold tracking-wider uppercase">
                        LIVE
                      </span>
                    )}
                    <span className="liquid-glass absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[11px] text-white">
                      {ev.sport}
                    </span>
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="liquid-glass-prominent w-11 h-11 rounded-full flex items-center justify-center">
                        <Play size={16} className="fill-current translate-x-[0.5px]" />
                      </div>
                    </div>
                  </div>
                  <h3 className="text-[14px] font-medium text-white/95 truncate mt-2 px-0.5">
                    {ev.title}
                  </h3>
                  <p className="text-[12px] text-white/55 truncate mt-0.5 px-0.5">{ev.league}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Symmetric 6-Column Poster Grid */}
        {scope !== 'sports' && (
          <>
            <div className="flex items-center gap-2 text-[15px] font-medium text-white/85 mb-4">
              <TrendingUp size={16} className="text-white/70" />
              <span>
                {debouncedQuery.length >= 2
                  ? `Results for "${debouncedQuery}"`
                  : 'Trending this week'}
              </span>
            </div>

            {isLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-4 gap-y-7">
                {Array.from({ length: 12 }).map((_, i) => (
                  <MediaCardSkeleton key={i} fluid />
                ))}
              </div>
            ) : mediaResults.length === 0 ? (
              <div className="liquid-glass-surface rounded-[28px] py-14 px-6 text-center max-w-md mx-auto">
                <p className="text-[15px] font-medium text-white mb-1">No Titles Found</p>
                <p className="text-[13px] text-white/60">
                  Try searching with a different title, keyword, or sport.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-4 gap-y-7">
                {mediaResults.map((item) => (
                  <MediaCard key={`${item.media_type}-${item.id}`} movie={item} fluid showQuickAdd />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default SearchPage;