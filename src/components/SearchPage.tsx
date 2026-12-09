import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Play, Radio, Search, Sparkles, Star, X } from 'lucide-react';
import { useStore } from '../store/useStore';
import { searchAnime } from '../lib/anime';
import { fetchPublicSportsDirect } from '../lib/sportsClient';
import {
  getPosterUrl,
  getReleaseYear,
  getTitle,
  getTrending,
  searchMulti,
} from '../lib/tmdb';
import { AnimeItem, Movie, SportEvent } from '../types';

const SEARCH_SCOPES = ['All', 'Movies', 'Series', 'Anime', 'Sports'] as const;
type SearchScope = (typeof SEARCH_SCOPES)[number];

const SearchPage: React.FC = () => {
  const {
    searchQuery,
    setSearchQuery,
    setSelectedMedia,
    setIsModalOpen,
    setPlayerMedia,
    setIsPlayerOpen,
  } = useStore();

  const [inputValue, setInputValue] = useState(searchQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(searchQuery.trim());
  const [scope, setScope] = useState<SearchScope>('All');

  useEffect(() => {
    setInputValue(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const trimmed = inputValue.trim();
      setDebouncedQuery(trimmed);
      setSearchQuery(inputValue);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [inputValue, setSearchQuery]);

  const hasQuery = debouncedQuery.length >= 2;

  // TMDB Movies & Series Search
  const { data: tmdbData, isLoading: tmdbLoading } = useQuery({
    queryKey: ['search', 'tmdb', debouncedQuery],
    queryFn: () => searchMulti(debouncedQuery, 1),
    enabled:
      hasQuery && (scope === 'All' || scope === 'Movies' || scope === 'Series'),
  });

  // AniList Anime Search
  const { data: animeResults = [], isLoading: animeLoading } = useQuery({
    queryKey: ['search', 'anime', debouncedQuery],
    queryFn: () => searchAnime(debouncedQuery),
    enabled: hasQuery && (scope === 'All' || scope === 'Anime'),
  });

  // Live Sports Feed Filter
  const { data: sportsSnapshot, isLoading: sportsLoading } = useQuery({
    queryKey: ['search', 'sports'],
    queryFn: fetchPublicSportsDirect,
    enabled: hasQuery && (scope === 'All' || scope === 'Sports'),
    staleTime: 60 * 1000,
  });

  // Trending fallback when search input is empty
  const { data: trendingData } = useQuery({
    queryKey: ['search', 'trending-fallback'],
    queryFn: () => getTrending('all', 'week'),
    enabled: !hasQuery,
  });

  const { movieResults, seriesResults } = useMemo(() => {
    const raw = (tmdbData?.results || []).filter(
      (item) =>
        (item.media_type === 'movie' || item.media_type === 'tv') &&
        Boolean(item.poster_path)
    );
    return {
      movieResults: raw.filter((item) => item.media_type === 'movie'),
      seriesResults: raw.filter((item) => item.media_type === 'tv'),
    };
  }, [tmdbData?.results]);

  const matchedSports = useMemo(() => {
    if (!hasQuery || !sportsSnapshot?.events) return [];
    const q = debouncedQuery.toLowerCase();
    return sportsSnapshot.events
      .filter(
        (ev) =>
          ev.title.toLowerCase().includes(q) ||
          ev.sport.toLowerCase().includes(q) ||
          ev.league.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [hasQuery, debouncedQuery, sportsSnapshot?.events]);

  const handleOpenTmdb = (item: Movie) => {
    setSelectedMedia(item);
    setIsModalOpen(true);
  };

  const handlePlayAnime = (anime: AnimeItem) => {
    setPlayerMedia({
      id: anime.id,
      type: 'anime',
      title: anime.title,
      season: 1,
      episode: 1,
      anilistId: anime.id,
      malId: anime.idMal,
      episodesCount: anime.episodes,
      isAnimeMovie: anime.format === 'MOVIE',
      audioType: 'sub',
      movie: {
        id: anime.id,
        title: anime.title,
        name: anime.title,
        overview: anime.description,
        poster_path: anime.coverImage,
        backdrop_path: anime.bannerImage || anime.coverImage,
        vote_average: anime.averageScore ? anime.averageScore / 10 : 8.0,
        vote_count: 1000,
        release_date: anime.seasonYear ? `${anime.seasonYear}-01-01` : '',
        genre_ids: [16],
        popularity: 100,
        original_language: 'ja',
      },
    });
    setIsPlayerOpen(true);
  };

  const handlePlaySport = (ev: SportEvent) => {
    const numericId = Number(ev.id.replace(/\D/g, '')) || Date.now();
    setPlayerMedia({
      id: numericId,
      type: 'sports',
      title: ev.title,
      sportEvent: ev,
      initialSourceIndex: 0,
    });
    setIsPlayerOpen(true);
  };

  const showMovies = (scope === 'All' || scope === 'Movies') && movieResults.length > 0;
  const showSeries = (scope === 'All' || scope === 'Series') && seriesResults.length > 0;
  const showAnime = (scope === 'All' || scope === 'Anime') && animeResults.length > 0;
  const showSports = (scope === 'All' || scope === 'Sports') && matchedSports.length > 0;

  const isSearching =
    hasQuery && (tmdbLoading || animeLoading || sportsLoading);
  const noResultsFound =
    hasQuery &&
    !isSearching &&
    !showMovies &&
    !showSeries &&
    !showAnime &&
    !showSports;

  const renderTmdbCard = (item: Movie) => {
    const title = getTitle(item);
    const year = getReleaseYear(item);
    const score = item.vote_average > 0 ? item.vote_average.toFixed(1) : null;
    const isSeries = item.media_type === 'tv' || Boolean(item.first_air_date);

    return (
      <div
        key={`${item.media_type || 'media'}-${item.id}`}
        onClick={() => handleOpenTmdb(item)}
        className="group cursor-pointer select-none transition-transform duration-200 active:scale-95"
      >
        <div className="relative aspect-[2/3] rounded-[18px] overflow-hidden bg-white/[0.04] border border-white/[0.08]">
          {item.poster_path && (
            <img
              src={getPosterUrl(item.poster_path, 'w500')}
              alt={title}
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          )}

          <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1.5">
            <span className="liquid-glass px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide">
              {isSeries ? 'Series' : 'Movie'}
            </span>
            {score && (
              <span className="liquid-glass px-2.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums flex items-center gap-1">
                <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                {score}
              </span>
            )}
          </div>
        </div>

        <h3 className="text-[14px] font-semibold text-white truncate mt-2.5 group-hover:text-white/90">
          {title}
        </h3>
        <p className="text-[12px] text-white/60 truncate mt-0.5 tabular-nums">
          {year || (isSeries ? 'Series' : 'Movie')}
        </p>
      </div>
    );
  };

  const renderAnimeCard = (anime: AnimeItem) => {
    const score = anime.averageScore ? (anime.averageScore / 10).toFixed(1) : null;
    return (
      <div
        key={`anime-${anime.id}`}
        onClick={() => handlePlayAnime(anime)}
        className="group cursor-pointer select-none transition-transform duration-200 active:scale-95"
      >
        <div className="relative aspect-[2/3] rounded-[18px] overflow-hidden bg-white/[0.04] border border-white/[0.08]">
          {anime.coverImage && (
            <img
              src={anime.coverImage}
              alt={anime.title}
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          )}

          <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1.5">
            <span className="liquid-glass px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide">
              {anime.format}
            </span>
            {score && (
              <span className="liquid-glass px-2.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums flex items-center gap-1">
                <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                {score}
              </span>
            )}
          </div>

          <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            <div className="liquid-glass-prominent w-11 h-11 rounded-full flex items-center justify-center">
              <Play className="w-5 h-5 fill-current ml-0.5" />
            </div>
          </div>
        </div>

        <h3 className="text-[14px] font-semibold text-white truncate mt-2.5 group-hover:text-white/90">
          {anime.title}
        </h3>
        <p className="text-[12px] text-white/60 truncate mt-0.5 tabular-nums">
          {anime.seasonYear || 'Anime'}
          {anime.episodes ? ` • ${anime.episodes} Eps` : ''}
        </p>
      </div>
    );
  };

  return (
    <div className="min-h-screen text-white pt-28 pb-16 px-4 sm:px-8 lg:px-14">
      <div className="max-w-[1440px] mx-auto space-y-10">
        {/* Centered Apple Liquid Glass Search Input & Scope Pills */}
        <div className="max-w-2xl mx-auto space-y-4">
          <div className="liquid-glass-surface h-13 px-5 rounded-full flex items-center gap-3">
            <Search className="w-5 h-5 text-white/60 shrink-0" />
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Search movies, series, anime, or live sports..."
              autoFocus
              className="w-full bg-transparent text-[15px] text-white placeholder:text-white/45 focus:outline-none"
            />
            {inputValue && (
              <button
                type="button"
                onClick={() => {
                  setInputValue('');
                  setDebouncedQuery('');
                  setSearchQuery('');
                }}
                aria-label="Clear search"
                className="liquid-glass w-7 h-7 rounded-full flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Centered Borderless Liquid Glass Scope Pills */}
          <div className="flex justify-center">
            <div className="liquid-glass-dock p-1 rounded-full inline-flex items-center gap-1 overflow-x-auto scrollbar-hide">
              {SEARCH_SCOPES.map((item) => {
                const active = scope === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setScope(item)}
                    className={`px-4 py-1.5 rounded-full text-[13px] whitespace-nowrap cursor-pointer transition-all ${
                      active
                        ? 'liquid-glass-prominent font-semibold text-white'
                        : 'text-white/70 hover:text-white font-medium'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Loading Placeholder Grid */}
        {isSearching && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-4 gap-y-7">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="aspect-[2/3] rounded-[18px] bg-white/[0.05]" />
            ))}
          </div>
        )}

        {/* Empty State */}
        {noResultsFound && (
          <div className="liquid-glass-surface max-w-md mx-auto rounded-[24px] p-8 text-center">
            <p className="text-[15px] font-semibold text-white">
              No results for "{debouncedQuery}"
            </p>
            <p className="text-[13px] text-white/60 mt-1">
              Try a different title or switch your search filter pill above.
            </p>
          </div>
        )}

        {/* Anime Results */}
        {showAnime && (
          <section>
            <div className="flex items-center gap-2 mb-5">
              <Sparkles className="w-5 h-5 text-white/80" />
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                Anime
              </h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-4 gap-y-7">
              {animeResults.slice(0, 18).map((anime) => renderAnimeCard(anime))}
            </div>
          </section>
        )}

        {/* Movies Results */}
        {showMovies && (
          <section>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white mb-5">
              Movies
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-4 gap-y-7">
              {movieResults.slice(0, 18).map((movie) => renderTmdbCard(movie))}
            </div>
          </section>
        )}

        {/* Series Results */}
        {showSeries && (
          <section>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white mb-5">
              Series
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-4 gap-y-7">
              {seriesResults.slice(0, 18).map((show) => renderTmdbCard(show))}
            </div>
          </section>
        )}

        {/* Sports Results */}
        {showSports && (
          <section>
            <div className="flex items-center gap-2 mb-5">
              <Radio className="w-5 h-5 text-white/80" />
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                Sports
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {matchedSports.map((ev) => (
                <div
                  key={ev.id}
                  onClick={() => handlePlaySport(ev)}
                  className="liquid-glass-surface rounded-[20px] p-4 cursor-pointer transition-transform duration-200 active:scale-[0.98]"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="liquid-glass px-2.5 py-0.5 rounded-full text-[11px] font-medium">
                      {ev.sport}
                    </span>
                    {ev.isLive && (
                      <span className="liquid-glass-prominent px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider">
                        Live
                      </span>
                    )}
                  </div>
                  <h3 className="text-[14px] font-semibold text-white line-clamp-1">
                    {ev.title}
                  </h3>
                  <p className="text-[12px] text-white/60 truncate mt-1">
                    {ev.league}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Trending Suggestions Before Typing */}
        {!hasQuery && (trendingData?.results || []).length > 0 && (
          <section>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white mb-5">
              Trending Searches
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-4 gap-y-7">
              {(trendingData?.results || [])
                .filter((m) => Boolean(m.poster_path))
                .slice(0, 12)
                .map((item) => renderTmdbCard(item))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

export default SearchPage;