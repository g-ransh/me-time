import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Play } from 'lucide-react';
import {
  discoverByGenre,
  getBackdropUrl,
  getMovieGenres,
  getPopularMovies,
  getPopularTV,
  getTVGenres,
} from '../lib/tmdb';
import { ANIME_GENRES, getAnimeByGenre } from '../lib/anime';
import { AnimeItem, Genre, Movie } from '../types';
import { useStore } from '../store/useStore';
import MediaCard, { MediaCardSkeleton } from './MediaCard';

type DiscoverFormat = 'all' | 'movie' | 'tv' | 'anime';
type DiscoverSort = 'popular' | 'rating' | 'newest';
type RatingThreshold = 0 | 7 | 8;

const FORMAT_TABS: Array<{ id: DiscoverFormat; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'movie', label: 'Movies' },
  { id: 'tv', label: 'Series' },
  { id: 'anime', label: 'Anime' },
];

const SORT_TABS: Array<{ id: DiscoverSort; label: string }> = [
  { id: 'popular', label: 'Popular' },
  { id: 'rating', label: 'Top Rated' },
  { id: 'newest', label: 'Newest' },
];

const RATING_TABS: Array<{ value: RatingThreshold; label: string }> = [
  { value: 0, label: 'Any Rating' },
  { value: 7, label: '7.0+' },
  { value: 8, label: '8.0+' },
];

const GenresPage: React.FC = () => {
  const { setPlayerMedia, setIsPlayerOpen } = useStore();

  const [format, setFormat] = useState<DiscoverFormat>('all');
  const [selectedGenreId, setSelectedGenreId] = useState<number | null>(null);
  const [selectedAnimeGenre, setSelectedAnimeGenre] = useState<string>('All');
  const [sortBy, setSortBy] = useState<DiscoverSort>('popular');
  const [minRating, setMinRating] = useState<RatingThreshold>(0);
  const [page, setPage] = useState<number>(1);

  useEffect(() => {
    setPage(1);
  }, [format, selectedGenreId, selectedAnimeGenre, sortBy, minRating]);

  const { data: tmdbGenres = [] } = useQuery<Genre[]>({
    queryKey: ['discover', 'tmdb-genres'],
    queryFn: async () => {
      const [movieRes, tvRes] = await Promise.all([
        getMovieGenres(),
        getTVGenres(),
      ]);
      const merged: Genre[] = [...(movieRes.genres || [])];
      (tvRes.genres || []).forEach((g) => {
        if (!merged.some((m) => m.name.toLowerCase() === g.name.toLowerCase())) {
          merged.push(g);
        }
      });
      return merged;
    },
    staleTime: 30 * 60 * 1000,
  });

  const { data: tmdbItems = [], isLoading: tmdbLoading } = useQuery<Movie[]>({
    queryKey: ['discover', 'tmdb-results', format, selectedGenreId, page],
    queryFn: async () => {
      if (format === 'anime') return [];

      if (selectedGenreId !== null) {
        if (format === 'all') {
          const [mRes, tvRes] = await Promise.all([
            discoverByGenre(selectedGenreId, 'movie', page),
            discoverByGenre(selectedGenreId, 'tv', page),
          ]);
          const movies = (mRes.results || []).map((m) => ({
            ...m,
            media_type: 'movie',
          }));
          const series = (tvRes.results || []).map((s) => ({
            ...s,
            media_type: 'tv',
          }));
          const interleaved: Movie[] = [];
          const maxLen = Math.max(movies.length, series.length);
          for (let i = 0; i < maxLen; i += 1) {
            if (movies[i]) interleaved.push(movies[i]);
            if (series[i]) interleaved.push(series[i]);
          }
          return interleaved;
        }

        const res = await discoverByGenre(selectedGenreId, format, page);
        return (res.results || []).map((item) => ({
          ...item,
          media_type: format,
        }));
      }

      if (format === 'movie') {
        const res = await getPopularMovies(page);
        return (res.results || []).map((m) => ({ ...m, media_type: 'movie' }));
      }
      if (format === 'tv') {
        const res = await getPopularTV(page);
        return (res.results || []).map((s) => ({ ...s, media_type: 'tv' }));
      }

      const [mRes, tvRes] = await Promise.all([
        getPopularMovies(page),
        getPopularTV(page),
      ]);
      const movies = (mRes.results || []).map((m) => ({
        ...m,
        media_type: 'movie',
      }));
      const series = (tvRes.results || []).map((s) => ({
        ...s,
        media_type: 'tv',
      }));
      const combined: Movie[] = [];
      const maxLen = Math.max(movies.length, series.length);
      for (let i = 0; i < maxLen; i += 1) {
        if (movies[i]) combined.push(movies[i]);
        if (series[i]) combined.push(series[i]);
      }
      return combined;
    },
    enabled: format !== 'anime',
  });

  const { data: animeItems = [], isLoading: animeLoading } = useQuery<AnimeItem[]>({
    queryKey: ['discover', 'anime-results', selectedAnimeGenre, page],
    queryFn: () => getAnimeByGenre(selectedAnimeGenre, page),
    enabled: format === 'anime',
  });

  const filteredTmdb = useMemo(() => {
    const list = tmdbItems.filter((item) => {
      if (minRating > 0 && (item.vote_average || 0) < minRating) return false;
      return true;
    });

    if (sortBy === 'rating') {
      return [...list].sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));
    }
    if (sortBy === 'newest') {
      return [...list].sort((a, b) => {
        const tA = new Date(a.release_date || a.first_air_date || '1970-01-01').getTime();
        const tB = new Date(b.release_date || b.first_air_date || '1970-01-01').getTime();
        return tB - tA;
      });
    }
    return list;
  }, [tmdbItems, minRating, sortBy]);

  const filteredAnime = useMemo(() => {
    const list = animeItems.filter((item) => {
      const score10 = item.averageScore ? item.averageScore / 10 : 0;
      if (minRating > 0 && score10 < minRating) return false;
      return true;
    });

    if (sortBy === 'rating') {
      return [...list].sort((a, b) => (b.averageScore || 0) - (a.averageScore || 0));
    }
    if (sortBy === 'newest') {
      return [...list].sort((a, b) => (b.seasonYear || 0) - (a.seasonYear || 0));
    }
    return list;
  }, [animeItems, minRating, sortBy]);

  // Sync ambient backdrop with top filtered result
  useEffect(() => {
    if (format === 'anime') {
      const first = filteredAnime.find((a) => Boolean(a.bannerImage || a.coverImage));
      const bg = first?.bannerImage || first?.coverImage;
      if (bg) {
        window.dispatchEvent(new CustomEvent('metime:ambient', { detail: bg }));
      }
      return;
    }

    const first = filteredTmdb.find((m) => Boolean(m.backdrop_path));
    if (first?.backdrop_path) {
      window.dispatchEvent(
        new CustomEvent('metime:ambient', {
          detail: getBackdropUrl(first.backdrop_path, 'w780'),
        })
      );
    }
  }, [format, filteredTmdb, filteredAnime]);

  const hasActiveFilters =
    format !== 'all' ||
    selectedGenreId !== null ||
    selectedAnimeGenre !== 'All' ||
    minRating !== 0 ||
    sortBy !== 'popular';

  const handleReset = () => {
    setFormat('all');
    setSelectedGenreId(null);
    setSelectedAnimeGenre('All');
    setMinRating(0);
    setSortBy('popular');
    setPage(1);
  };

  const handlePlayAnime = (item: AnimeItem) => {
    setPlayerMedia({
      id: item.id,
      type: 'anime',
      title: item.title,
      anilistId: item.id,
      malId: item.idMal,
      episode: 1,
      episodesCount: item.episodes,
      isAnimeMovie: item.format === 'MOVIE',
      audioType: 'sub',
      posterUrl: item.coverImage,
    });
    setIsPlayerOpen(true);
  };

  const isLoading = format === 'anime' ? animeLoading : tmdbLoading;
  const resultCount =
    format === 'anime' ? filteredAnime.length : filteredTmdb.length;

  return (
    <div className="min-h-screen w-full bg-transparent text-white pt-28 pb-20">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-14 space-y-6">
        {/* Top Header + Format / Sort / Rating Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-baseline gap-3">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Discover
            </h1>
            {!isLoading && (
              <span className="text-[13px] text-white/50 tabular-nums">
                {resultCount} titles
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Format Dock */}
            <div className="liquid-glass-dock p-1 rounded-full inline-flex items-center gap-1">
              {FORMAT_TABS.map((tab) => {
                const active = format === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFormat(tab.id)}
                    className={`h-8 px-3.5 rounded-full text-[13px] cursor-pointer transition-all ${
                      active
                        ? 'liquid-glass-active'
                        : 'text-white/75 hover:text-white font-medium'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Sort Dock */}
            <div className="liquid-glass-dock p-1 rounded-full inline-flex items-center gap-1">
              {SORT_TABS.map((tab) => {
                const active = sortBy === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSortBy(tab.id)}
                    className={`h-8 px-3.5 rounded-full text-[13px] cursor-pointer transition-all ${
                      active
                        ? 'liquid-glass-active'
                        : 'text-white/75 hover:text-white font-medium'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Rating Filter Dock */}
            <div className="liquid-glass-dock p-1 rounded-full inline-flex items-center gap-1 tabular-nums">
              {RATING_TABS.map((tab) => {
                const active = minRating === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => setMinRating(tab.value)}
                    className={`h-8 px-3 rounded-full text-[12px] cursor-pointer transition-all ${
                      active
                        ? 'liquid-glass-active'
                        : 'text-white/75 hover:text-white font-medium'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleReset}
                className="liquid-glass-pill-dark h-10 px-4 rounded-full text-[12px] font-medium text-white/80 hover:text-white cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Genre Capsule Strip (Darker Smoked Pills Matching Upper Categories) */}
        {format === 'anime' ? (
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1">
            {ANIME_GENRES.map((genre) => {
              const active = selectedAnimeGenre === genre;
              return (
                <button
                  key={genre}
                  type="button"
                  onClick={() => setSelectedAnimeGenre(genre)}
                  className={`h-9 px-4 rounded-full text-[13px] whitespace-nowrap cursor-pointer transition-all ${
                    active
                      ? 'liquid-glass-active'
                      : 'liquid-glass-pill-dark font-medium'
                  }`}
                >
                  {genre}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1">
            <button
              type="button"
              onClick={() => setSelectedGenreId(null)}
              className={`h-9 px-4 rounded-full text-[13px] whitespace-nowrap cursor-pointer transition-all ${
                selectedGenreId === null
                  ? 'liquid-glass-active'
                  : 'liquid-glass-pill-dark font-medium'
              }`}
            >
              All Genres
            </button>

            {tmdbGenres.map((genre) => {
              const active = selectedGenreId === genre.id;
              return (
                <button
                  key={genre.id}
                  type="button"
                  onClick={() => setSelectedGenreId(genre.id)}
                  className={`h-9 px-4 rounded-full text-[13px] whitespace-nowrap cursor-pointer transition-all ${
                    active
                      ? 'liquid-glass-active'
                      : 'liquid-glass-pill-dark font-medium'
                  }`}
                >
                  {genre.name}
                </button>
              );
            })}
          </div>
        )}

        {/* Symmetric 6-Column Poster Grid */}
        {isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-7">
            {Array.from({ length: 18 }).map((_, i) => (
              <MediaCardSkeleton key={i} fluid />
            ))}
          </div>
        ) : resultCount === 0 ? (
          <div className="liquid-glass-surface rounded-[28px] p-14 text-center space-y-4">
            <p className="text-[16px] font-medium text-white/80">
              No titles match these filters.
            </p>
            <button
              type="button"
              onClick={handleReset}
              className="liquid-glass-active h-10 px-5 rounded-full text-[13px] cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : format === 'anime' ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-7">
            {filteredAnime.map((anime) => {
              const meta: string[] = [];
              if (anime.seasonYear) meta.push(String(anime.seasonYear));
              meta.push(anime.episodes ? `${anime.episodes} Ep` : anime.format);
              if (anime.averageScore) {
                meta.push((anime.averageScore / 10).toFixed(1));
              }

              return (
                <div
                  key={anime.id}
                  onClick={() => handlePlayAnime(anime)}
                  className="group cursor-pointer select-none flex flex-col"
                >
                  <div className="apple-concentric-frame relative aspect-[2/3] w-full overflow-hidden">
                    {anime.coverImage ? (
                      <img
                        src={anime.coverImage}
                        alt={anime.title}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center p-4 text-center text-[13px] text-white/40">
                        {anime.title}
                      </div>
                    )}

                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center">
                      <div className="liquid-glass-prominent w-12 h-12 rounded-full flex items-center justify-center">
                        <Play size={18} className="fill-current translate-x-[1px]" />
                      </div>
                    </div>
                  </div>

                  <h3 className="text-[14px] font-semibold text-white/95 truncate mt-2.5 px-0.5 group-hover:text-white">
                    {anime.title}
                  </h3>
                  <p className="text-[12px] text-white/50 truncate mt-0.5 px-0.5 tabular-nums">
                    {meta.join(' · ')}
                  </p>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-7">
            {filteredTmdb.map((item, idx) => (
              <MediaCard
                key={`${item.media_type || 'm'}-${item.id}`}
                movie={item}
                index={idx}
                fluid
              />
            ))}
          </div>
        )}

        {/* Clean Page Pagination */}
        {!isLoading && resultCount > 0 && (
          <div className="flex items-center justify-center gap-3 pt-6">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => {
                setPage((p) => Math.max(1, p - 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="liquid-glass-pill-dark h-10 px-5 rounded-full text-[13px] font-medium disabled:opacity-35 cursor-pointer"
            >
              Previous
            </button>
            <span className="text-[13px] text-white/60 tabular-nums px-2">
              Page {page}
            </span>
            <button
              type="button"
              onClick={() => {
                setPage((p) => p + 1);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="liquid-glass-pill-dark h-10 px-5 rounded-full text-[13px] font-medium cursor-pointer"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default GenresPage;