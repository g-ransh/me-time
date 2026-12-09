import React, { useState, useEffect, useMemo } from 'react';
import { Genre, Movie } from '../types';
import { getMovieGenres, getTVGenres, discoverMedia, getBackdropUrl } from '../lib/tmdb';
import MediaCard, { MediaCardSkeleton } from './MediaCard';

type ScopeType = 'all' | 'movie' | 'tv';
type SortOption = 'popularity.desc' | 'vote_average.desc' | 'primary_release_date.desc';

const SORT_LABELS: { id: SortOption; label: string }[] = [
  { id: 'popularity.desc', label: 'Popularity' },
  { id: 'vote_average.desc', label: 'Top Rated' },
  { id: 'primary_release_date.desc', label: 'Newest' },
];

const GenresPage: React.FC = () => {
  const [scope, setScope] = useState<ScopeType>('all');
  const [genres, setGenres] = useState<Genre[]>([]);
  const [selectedGenreId, setSelectedGenreId] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>('popularity.desc');
  const [items, setItems] = useState<Movie[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    Promise.all([getMovieGenres(), getTVGenres()])
      .then(([mRes, tvRes]) => {
        if (!active) return;
        const map = new Map<number, Genre>();
        [...(mRes.genres || []), ...(tvRes.genres || [])].forEach((g) => {
          if (!map.has(g.id)) map.set(g.id, g);
        });
        setGenres(Array.from(map.values()));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);

    const commonParams: Record<string, string | number> = {
      sort_by: sortBy,
      'vote_count.gte': sortBy === 'vote_average.desc' ? 150 : 20,
    };
    if (selectedGenreId) {
      commonParams.with_genres = selectedGenreId;
    }

    const fetchCatalog = async () => {
      try {
        let nextItems: Movie[] = [];
        if (scope === 'movie') {
          const res = await discoverMedia('movie', commonParams);
          if (!active) return;
          nextItems = (res.results || []).map((m) => ({ ...m, media_type: 'movie' }));
        } else if (scope === 'tv') {
          const tvSort =
            sortBy === 'primary_release_date.desc' ? 'first_air_date.desc' : sortBy;
          const res = await discoverMedia('tv', { ...commonParams, sort_by: tvSort });
          if (!active) return;
          nextItems = (res.results || []).map((s) => ({ ...s, media_type: 'tv' }));
        } else {
          const tvSort =
            sortBy === 'primary_release_date.desc' ? 'first_air_date.desc' : sortBy;
          const [mRes, tvRes] = await Promise.all([
            discoverMedia('movie', commonParams),
            discoverMedia('tv', { ...commonParams, sort_by: tvSort }),
          ]);
          if (!active) return;
          const merged: Movie[] = [];
          const mList = (mRes.results || []).map((m) => ({ ...m, media_type: 'movie' }));
          const tList = (tvRes.results || []).map((s) => ({ ...s, media_type: 'tv' }));
          const maxLen = Math.max(mList.length, tList.length);
          for (let i = 0; i < maxLen; i += 1) {
            if (mList[i]) merged.push(mList[i]);
            if (tList[i]) merged.push(tList[i]);
          }
          nextItems = merged.slice(0, 24);
        }

        setItems(nextItems);
        const featured = nextItems.find((item) => Boolean(item.backdrop_path));
        if (featured?.backdrop_path) {
          window.dispatchEvent(
            new CustomEvent('metime:ambient', {
              detail: getBackdropUrl(featured.backdrop_path, 'w780'),
            })
          );
        }
      } catch {
        if (active) setItems([]);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchCatalog();
    return () => {
      active = false;
    };
  }, [scope, selectedGenreId, sortBy]);

  const visibleGenres = useMemo(() => genres.slice(0, 18), [genres]);

  return (
    <div className="min-h-screen text-white pt-28 pb-16">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-14">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Discover</h1>
            <p className="text-[13px] text-white/60 mt-1">
              Filter movies and series by genre, popularity, and release date.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <div className="liquid-glass-dock inline-flex items-center p-1 rounded-full">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'movie', label: 'Movies' },
                  { id: 'tv', label: 'Series' },
                ] as const
              ).map((seg) => (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => setScope(seg.id)}
                  className={`px-4 py-1.5 rounded-full text-[13px] cursor-pointer transition-all ${
                    scope === seg.id
                      ? 'liquid-glass-prominent font-semibold'
                      : 'text-white/75 hover:text-white font-medium'
                  }`}
                >
                  {seg.label}
                </button>
              ))}
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort catalog"
              className="liquid-glass h-10 px-4 rounded-full text-[13px] font-medium text-white outline-none cursor-pointer"
            >
              {SORT_LABELS.map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-[#12151c] text-white">
                  Sort: {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-6">
          <button
            type="button"
            onClick={() => setSelectedGenreId(null)}
            className={`px-4 py-1.5 rounded-full text-[13px] whitespace-nowrap cursor-pointer transition-all ${
              selectedGenreId === null
                ? 'liquid-glass-prominent font-semibold'
                : 'liquid-glass text-white/80 hover:text-white font-medium'
            }`}
          >
            All Genres
          </button>

          {visibleGenres.map((genre) => {
            const active = selectedGenreId === genre.id;
            return (
              <button
                key={genre.id}
                type="button"
                onClick={() => setSelectedGenreId(genre.id)}
                className={`px-4 py-1.5 rounded-full text-[13px] whitespace-nowrap cursor-pointer transition-all ${
                  active
                    ? 'liquid-glass-prominent font-semibold'
                    : 'liquid-glass text-white/80 hover:text-white font-medium'
                }`}
              >
                {genre.name}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-7">
          {loading
            ? Array.from({ length: 18 }).map((_, i) => <MediaCardSkeleton key={i} fluid />)
            : items.map((item) => (
                <MediaCard key={`${item.media_type}-${item.id}`} movie={item} fluid />
              ))}
        </div>
      </div>
    </div>
  );
};

export default GenresPage;