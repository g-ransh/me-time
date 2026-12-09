import React, { useEffect, useMemo, useState } from 'react';
import { Movie, Genre } from '../types';
import { discoverByGenre, getMovieGenres, getTVGenres } from '../lib/tmdb';
import MediaCard, { MediaCardSkeleton } from './MediaCard';

type FormatFilter = 'all' | 'movie' | 'tv';
type RatingFilter = 0 | 7 | 8;
type SortOption = 'Most Popular' | 'Top Rated' | 'Newest Releases';

const SORT_OPTIONS: SortOption[] = ['Most Popular', 'Top Rated', 'Newest Releases'];
const RATING_OPTIONS: { label: string; value: RatingFilter }[] = [
  { label: 'All Ratings', value: 0 },
  { label: '7+ Rating', value: 7 },
  { label: '8+ Rating', value: 8 },
];

const GenresPage: React.FC = () => {
  const [genres, setGenres] = useState<Genre[]>([]);
  const [selectedGenre, setSelectedGenre] = useState<Genre | null>(null);
  const [rawItems, setRawItems] = useState<Movie[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const [formatFilter, setFormatFilter] = useState<FormatFilter>('all');
  const [minRating, setMinRating] = useState<RatingFilter>(0);
  const [selectedSort, setSelectedSort] = useState<SortOption>('Most Popular');

  useEffect(() => {
    let active = true;
    Promise.all([getMovieGenres(), getTVGenres()])
      .then(([movieGenres, tvGenres]) => {
        if (!active) return;
        const merged = [...movieGenres.genres];
        tvGenres.genres.forEach((g) => {
          if (!merged.some((m) => m.name === g.name)) merged.push(g);
        });
        const sliced = merged.slice(0, 16);
        setGenres(sliced);
        if (sliced.length > 0) setSelectedGenre(sliced[0]);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedGenre) return;
    let active = true;
    setLoading(true);

    const loadCatalog = async () => {
      try {
        if (formatFilter === 'all') {
          const [movieData, tvData] = await Promise.all([
            discoverByGenre(selectedGenre.id, 'movie'),
            discoverByGenre(selectedGenre.id, 'tv'),
          ]);
          if (!active) return;
          const moviesTagged = (movieData.results || []).map((m: Movie) => ({
            ...m,
            media_type: 'movie',
          }));
          const tvTagged = (tvData.results || []).map((t: Movie) => ({
            ...t,
            media_type: 'tv',
          }));
          setRawItems([...moviesTagged, ...tvTagged]);
        } else {
          const data = await discoverByGenre(selectedGenre.id, formatFilter);
          if (!active) return;
          setRawItems(
            (data.results || []).map((item: Movie) => ({
              ...item,
              media_type: formatFilter,
            }))
          );
        }
      } catch {
        if (active) setRawItems([]);
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadCatalog();
    return () => {
      active = false;
    };
  }, [selectedGenre, formatFilter]);

  const filteredItems = useMemo(() => {
    const ratingFiltered = rawItems.filter(
      (item) => (item.vote_average || 0) >= minRating
    );

    if (selectedSort === 'Top Rated') {
      return [...ratingFiltered].sort((a, b) => b.vote_average - a.vote_average);
    }
    if (selectedSort === 'Newest Releases') {
      return [...ratingFiltered].sort((a, b) => {
        const dateA = new Date(a.release_date || a.first_air_date || '1970-01-01').getTime();
        const dateB = new Date(b.release_date || b.first_air_date || '1970-01-01').getTime();
        return dateB - dateA;
      });
    }
    return [...ratingFiltered].sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
  }, [rawItems, minRating, selectedSort]);

  return (
    <div className="min-h-screen w-full bg-transparent text-white pt-28 pb-20">
      <div className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 space-y-8">
        {/* Header & Primary Filter Bar */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight">
              Discover
            </h1>
            <p className="text-[14px] sm:text-[15px] text-white/70 mt-2">
              Filter across movies and series by genre, audience rating, and release order.
            </p>
          </div>

          <div className="flex items-center flex-wrap gap-2.5">
            {/* Format Filter: All | Movies | Series */}
            <div className="liquid-glass-dock p-1 rounded-full inline-flex items-center">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'movie', label: 'Movies' },
                  { id: 'tv', label: 'Series' },
                ] as const
              ).map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => setFormatFilter(fmt.id)}
                  className={`h-8 px-4 rounded-full text-[12px] cursor-pointer transition-all ${
                    formatFilter === fmt.id
                      ? 'liquid-glass-prominent font-semibold'
                      : 'font-medium text-white/75 hover:text-white'
                  }`}
                >
                  {fmt.label}
                </button>
              ))}
            </div>

            {/* Minimum Rating Filter: All | 7+ | 8+ */}
            <div className="liquid-glass-dock p-1 rounded-full inline-flex items-center">
              {RATING_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setMinRating(opt.value)}
                  className={`h-8 px-3.5 rounded-full text-[12px] cursor-pointer transition-all tabular-nums ${
                    minRating === opt.value
                      ? 'liquid-glass-prominent font-semibold'
                      : 'font-medium text-white/75 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Sort Pills */}
            <div className="flex items-center gap-2 flex-wrap">
              {SORT_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setSelectedSort(opt)}
                  className={`h-9 px-4 rounded-full text-[12px] cursor-pointer ${
                    selectedSort === opt
                      ? 'liquid-glass-prominent font-semibold'
                      : 'liquid-glass font-medium text-white/80'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Genre Capsules */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide py-1">
          {genres.map((genre) => {
            const active = selectedGenre?.id === genre.id;
            return (
              <button
                key={genre.id}
                type="button"
                onClick={() => setSelectedGenre(genre)}
                className={`h-10 px-5 rounded-full text-[13px] whitespace-nowrap cursor-pointer ${
                  active
                    ? 'liquid-glass-prominent font-semibold'
                    : 'liquid-glass font-medium text-white/85'
                }`}
              >
                {genre.name}
              </button>
            );
          })}
        </div>

        {/* Filtered Results Grid */}
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-5">
            {Array.from({ length: 12 }).map((_, i) => (
              <MediaCardSkeleton key={i} fluid />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="liquid-glass rounded-[24px] py-16 px-6 text-center max-w-md mx-auto">
            <h2 className="text-[16px] font-semibold">No matching titles</h2>
            <p className="text-[13px] text-white/60 mt-1 mb-5">
              Lower the minimum rating filter or select another genre.
            </p>
            <button
              type="button"
              onClick={() => {
                setFormatFilter('all');
                setMinRating(0);
              }}
              className="liquid-glass-prominent h-10 px-6 rounded-full text-[13px] font-semibold cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-5">
            {filteredItems.map((item) => (
              <MediaCard
                key={`${item.media_type || 'movie'}-${item.id}`}
                movie={item}
                fluid
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default GenresPage;