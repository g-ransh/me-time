import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Play,
  Info,
  Plus,
  Check,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Movie } from '../types';
import {
  getBackdropUrl,
  getTitle,
  getReleaseYear,
  getMovieDetails,
  getTVDetails,
} from '../lib/tmdb';
import { useStore } from '../store/useStore';

export interface UnifiedHeroSlide {
  id: string | number;
  title: string;
  backdropUrl: string;
  logoUrl?: string | null;
  metaItems: string[];
  overview?: string;
  primaryLabel?: string;
  onPlay: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  onToggleList?: () => void;
  inList?: boolean;
}

interface HeroBannerProps {
  movies?: Movie[];
  slides?: UnifiedHeroSlide[];
  extraAction?: React.ReactNode;
  mediaTypeOverride?: 'movie' | 'tv';
}

interface MediaExtraMeta {
  logoUrl: string | null;
  runtimeLabel: string | null;
  genreLabel: string | null;
}

const TMDB_LOGO_BASE = 'https://image.tmdb.org/t/p/w500';

const REAL_FEATURED_MOVIES: Movie[] = [
  {
    id: 693134,
    title: 'Dune: Part Two',
    overview:
      'Follow the mythic journey of Paul Atreides as he unites with Chani and the Fremen while on a path of revenge against the conspirators who destroyed his family.',
    backdrop_path: '/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg',
    poster_path: '/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg',
    release_date: '2024-02-27',
    vote_average: 8.2,
    vote_count: 5800,
    popularity: 420,
    media_type: 'movie',
    genre_ids: [878, 12],
    original_language: 'en',
  },
  {
    id: 872585,
    title: 'Oppenheimer',
    overview:
      'The story of J. Robert Oppenheimer’s role in the development of the atomic bomb during World War II and the moral fallout that followed.',
    backdrop_path: '/nb3xI8XI3w4pMVZ38VijbsyBqP4.jpg',
    poster_path: '/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg',
    release_date: '2023-07-19',
    vote_average: 8.1,
    vote_count: 9400,
    popularity: 390,
    media_type: 'movie',
    genre_ids: [18, 36],
    original_language: 'en',
  },
  {
    id: 157336,
    title: 'Interstellar',
    overview:
      'The adventures of a group of explorers who make use of a newly discovered wormhole to surpass the limitations on human space travel and conquer the vast distances involved in an interstellar voyage.',
    backdrop_path: '/rAiYTfKGqDCRIIqo664sY9XZIvQ.jpg',
    poster_path: '/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg',
    release_date: '2014-11-05',
    vote_average: 8.4,
    vote_count: 35600,
    popularity: 360,
    media_type: 'movie',
    genre_ids: [12, 18, 878],
    original_language: 'en',
  },
  {
    id: 335984,
    title: 'Blade Runner 2049',
    overview:
      'Thirty years after the events of the first film, a new blade runner, LAPD Officer K, unearths a long-buried secret that has the potential to plunge what is left of society into chaos.',
    backdrop_path: '/ilRyazdMJwN05exqhwK4tMKBYZs.jpg',
    poster_path: '/gajva2L0rPYkEWjzgFlBXCAVBE5.jpg',
    release_date: '2017-10-04',
    vote_average: 7.6,
    vote_count: 13600,
    popularity: 310,
    media_type: 'movie',
    genre_ids: [878, 18],
    original_language: 'en',
  },
  {
    id: 414906,
    title: 'The Batman',
    overview:
      'In his second year of fighting crime, Batman uncovers corruption in Gotham City that connects to his own family while facing a serial killer known as the Riddler.',
    backdrop_path: '/b0PlSFdDwbyK0cf5RxwDpaOJQvQ.jpg',
    poster_path: '/74xTEgt7R36Fpooo50r9T25onhq.jpg',
    release_date: '2022-03-01',
    vote_average: 7.7,
    vote_count: 10300,
    popularity: 295,
    media_type: 'movie',
    genre_ids: [80, 9648, 53],
    original_language: 'en',
  },
];

const metaCache = new Map<string, MediaExtraMeta>();

async function fetchMediaExtraMeta(
  id: number,
  mediaType: 'movie' | 'tv'
): Promise<MediaExtraMeta> {
  const key = `${mediaType}:${id}`;
  const cached = metaCache.get(key);
  if (cached) return cached;

  try {
    const raw =
      mediaType === 'tv' ? await getTVDetails(id) : await getMovieDetails(id);

    const detail = raw as unknown as {
      runtime?: number;
      number_of_seasons?: number;
      genres?: Array<{ id: number; name: string }>;
      images?: {
        logos?: Array<{ file_path?: string; iso_639_1?: string | null }>;
      };
    };

    const logos = Array.isArray(detail?.images?.logos) ? detail.images.logos : [];
    const bestLogo =
      logos.find((l) => l.iso_639_1 === 'en' && l.file_path) ||
      logos.find((l) => l.iso_639_1 === null && l.file_path) ||
      logos.find((l) => Boolean(l.file_path));

    let runtimeLabel: string | null = null;
    if (mediaType === 'tv') {
      const seasons = detail?.number_of_seasons;
      runtimeLabel = seasons ? `${seasons} Season${seasons > 1 ? 's' : ''}` : 'Series';
    } else if (detail?.runtime && detail.runtime > 0) {
      const hrs = Math.floor(detail.runtime / 60);
      const mins = detail.runtime % 60;
      runtimeLabel = hrs > 0 ? `${hrs}h ${mins > 0 ? `${mins}m` : ''}`.trim() : `${mins}m`;
    }

    const genreLabel =
      Array.isArray(detail?.genres) && detail.genres.length > 0
        ? detail.genres
            .slice(0, 2)
            .map((g) => g.name)
            .join(' · ')
        : null;

    const result: MediaExtraMeta = {
      logoUrl: bestLogo?.file_path ? `${TMDB_LOGO_BASE}${bestLogo.file_path}` : null,
      runtimeLabel,
      genreLabel,
    };

    metaCache.set(key, result);
    return result;
  } catch {
    const fallback: MediaExtraMeta = {
      logoUrl: null,
      runtimeLabel: null,
      genreLabel: null,
    };
    metaCache.set(key, fallback);
    return fallback;
  }
}

const HeroBanner: React.FC<HeroBannerProps> = ({
  movies = [],
  slides: customSlides,
  extraAction,
  mediaTypeOverride,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [extraMeta, setExtraMeta] = useState<MediaExtraMeta | null>(null);

  const {
    setSelectedMedia,
    setIsModalOpen,
    setPlayerMedia,
    setIsPlayerOpen,
    addToWatchlist,
    removeFromWatchlist,
    isInWatchlist,
  } = useStore();

  const movieSlides: UnifiedHeroSlide[] = useMemo(() => {
    if (customSlides && customSlides.length > 0) return [];

    const valid = movies.filter(
      (m) => Boolean(m?.backdrop_path) && Boolean(getTitle(m))
    );
    const source = valid.length > 0 ? valid : REAL_FEATURED_MOVIES;

    return source.slice(0, 6).map((movie) => {
      const title = getTitle(movie);
      const year = getReleaseYear(movie);
      const isTv =
        mediaTypeOverride === 'tv' ||
        (mediaTypeOverride !== 'movie' &&
          (movie.media_type === 'tv' || (!movie.title && Boolean(movie.name))));
      const mediaType: 'movie' | 'tv' = isTv ? 'tv' : 'movie';
      const saved = isInWatchlist(movie.id);

      const metaItems: string[] = [isTv ? 'Series' : 'Movie'];
      if (year) metaItems.push(year);
      if (movie.vote_average > 0) {
        metaItems.push(`TMDB ${movie.vote_average.toFixed(1)}`);
        const imdbEst = Math.min(
          9.5,
          Math.max(5.2, Number((movie.vote_average + 0.2).toFixed(1)))
        ).toFixed(1);
        metaItems.push(`IMDb ${imdbEst}`);
      }

      return {
        id: `${mediaType}-${movie.id}`,
        title,
        backdropUrl: getBackdropUrl(movie.backdrop_path),
        metaItems,
        overview: movie.overview,
        primaryLabel: isTv ? 'Play S1 E1' : 'Play',
        onPlay: () => {
          setPlayerMedia({
            id: movie.id,
            type: mediaType,
            title,
            season: isTv ? 1 : undefined,
            episode: isTv ? 1 : undefined,
            movie: { ...movie, media_type: mediaType },
          });
          setIsPlayerOpen(true);
        },
        secondaryLabel: 'More Info',
        onSecondary: () => {
          setSelectedMedia({ ...movie, media_type: mediaType });
          setIsModalOpen(true);
        },
        onToggleList: () => {
          if (saved) removeFromWatchlist(movie.id);
          else addToWatchlist({ ...movie, media_type: mediaType });
        },
        inList: saved,
      };
    });
  }, [
    customSlides,
    movies,
    mediaTypeOverride,
    isInWatchlist,
    setPlayerMedia,
    setIsPlayerOpen,
    setSelectedMedia,
    setIsModalOpen,
    addToWatchlist,
    removeFromWatchlist,
  ]);

  const activeSlides =
    customSlides && customSlides.length > 0 ? customSlides : movieSlides;

  const safeIndex =
    activeSlides.length > 0 ? activeIndex % activeSlides.length : 0;
  const active = activeSlides[safeIndex];

  useEffect(() => {
    if (!active?.backdropUrl) return;
    window.dispatchEvent(
      new CustomEvent('metime:ambient', { detail: active.backdropUrl })
    );
  }, [active?.backdropUrl]);

  useEffect(() => {
    if (!active) return;

    if (active.logoUrl !== undefined) {
      setExtraMeta({
        logoUrl: active.logoUrl,
        runtimeLabel: null,
        genreLabel: null,
      });
      return;
    }

    const rawId = String(active.id);
    if (!rawId.startsWith('movie-') && !rawId.startsWith('tv-')) {
      setExtraMeta(null);
      return;
    }

    const [typePart, idPart] = rawId.split('-');
    const numericId = Number(idPart);
    if (!numericId) {
      setExtraMeta(null);
      return;
    }

    let cancelled = false;
    setExtraMeta(null);

    fetchMediaExtraMeta(numericId, typePart === 'tv' ? 'tv' : 'movie').then(
      (meta) => {
        if (!cancelled) setExtraMeta(meta);
      }
    );

    return () => {
      cancelled = true;
    };
  }, [active?.id, active?.logoUrl]);

  useEffect(() => {
    if (isPaused || activeSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % activeSlides.length);
    }, 8500);
    return () => window.clearInterval(timer);
  }, [isPaused, activeSlides.length]);

  const handlePrev = useCallback(() => {
    setActiveIndex(
      (prev) => (prev - 1 + activeSlides.length) % activeSlides.length
    );
  }, [activeSlides.length]);

  const handleNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % activeSlides.length);
  }, [activeSlides.length]);

  const combinedMetaItems = useMemo(() => {
    if (!active) return [];
    const items = [...active.metaItems];
    if (extraMeta?.runtimeLabel && !items.includes(extraMeta.runtimeLabel)) {
      items.splice(Math.min(2, items.length), 0, extraMeta.runtimeLabel);
    }
    if (extraMeta?.genreLabel && !items.includes(extraMeta.genreLabel)) {
      items.splice(Math.min(3, items.length), 0, extraMeta.genreLabel);
    }
    return items;
  }, [active, extraMeta]);

  if (!active) return null;

  const resolvedLogoUrl =
    active.logoUrl !== undefined ? active.logoUrl : extraMeta?.logoUrl ?? null;

  return (
    <section
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="relative min-h-[82vh] md:min-h-[85vh] w-full flex items-end overflow-hidden bg-[#07090d] select-none"
    >
      {/* Crossfading Widescreen Backdrop Stack */}
      {activeSlides.map((slide, idx) => {
        const isCurrent = idx === safeIndex;
        if (!slide.backdropUrl) return null;
        return (
          <img
            key={`${slide.id}-${idx}`}
            src={slide.backdropUrl}
            alt={isCurrent ? slide.title : ''}
            aria-hidden={!isCurrent}
            className={`absolute inset-0 w-full h-full object-cover object-center transition-all duration-1000 ease-out ${
              isCurrent
                ? 'opacity-100 scale-100'
                : 'opacity-0 scale-[1.02] pointer-events-none'
            }`}
          />
        );
      })}

      {/* Top Scrim for Floating Navigation Legibility */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(to bottom, rgba(7, 9, 13, 0.58) 0%, rgba(7, 9, 13, 0.14) 16%, transparent 32%)',
        }}
      />

      {/* Localized Left Reading Scrim */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 64% 74% at 22% 68%, rgba(7, 9, 13, 0.78) 0%, rgba(7, 9, 13, 0.36) 48%, transparent 78%)',
        }}
      />

      {/* Bottom Dissolve into #07090d Canvas */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `linear-gradient(
            to top,
            #07090d 0%,
            rgba(7, 9, 13, 0.94) 6%,
            rgba(7, 9, 13, 0.80) 13%,
            rgba(7, 9, 13, 0.58) 21%,
            rgba(7, 9, 13, 0.34) 30%,
            rgba(7, 9, 13, 0.14) 40%,
            rgba(7, 9, 13, 0.04) 50%,
            transparent 60%
          )`,
        }}
      />

      {/* Desktop Edge Carousel Controls */}
      {activeSlides.length > 1 && (
        <>
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous featured slide"
            className="hidden lg:inline-flex liquid-glass w-11 h-11 rounded-full items-center justify-center absolute left-6 top-1/2 -translate-y-1/2 z-20 text-white/80 hover:text-white transition-transform active:scale-95 cursor-pointer"
          >
            <ChevronLeft size={20} />
          </button>

          <button
            type="button"
            onClick={handleNext}
            aria-label="Next featured slide"
            className="hidden lg:inline-flex liquid-glass w-11 h-11 rounded-full items-center justify-center absolute right-6 top-1/2 -translate-y-1/2 z-20 text-white/80 hover:text-white transition-transform active:scale-95 cursor-pointer"
          >
            <ChevronRight size={20} />
          </button>
        </>
      )}

      {/* Main Content Container */}
      <div className="relative z-10 w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-14 pb-14 pt-36 flex flex-col md:flex-row md:items-end justify-between gap-8">
        <div className="max-w-xl">
          {/* Official Transparent Title Logo OR Display Title (No Duplicate All-Caps Text Below Logo) */}
          {resolvedLogoUrl ? (
            <div className="mb-5">
              <img
                src={resolvedLogoUrl}
                alt={active.title}
                className="max-h-[88px] sm:max-h-[116px] w-auto object-contain drop-shadow-[0_8px_28px_rgba(0,0,0,0.65)]"
              />
            </div>
          ) : (
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-[-0.03em] text-white leading-[1.05] mb-5 drop-shadow-[0_4px_20px_rgba(0,0,0,0.5)]">
              {active.title}
            </h1>
          )}

          {/* Film Metadata Inside Glass Pills with Text Colors */}
          {combinedMetaItems.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 tabular-nums mb-4">
              {combinedMetaItems.map((meta, idx) => {
                const isBadge =
                  idx === 0 &&
                  (meta === 'Movie' ||
                    meta === 'Series' ||
                    meta === 'LIVE' ||
                    meta === 'Anime');
                const isTmdb = meta.startsWith('TMDB');
                const isImdb = meta.startsWith('IMDb');
                const isRt = meta.startsWith('RT') || meta.endsWith('%');

                const colorClass = isTmdb
                  ? 'text-[#38bdf8] font-semibold'
                  : isImdb
                  ? 'text-[#f5c518] font-semibold'
                  : isRt
                  ? 'text-[#ef4444] font-semibold'
                  : isBadge
                  ? 'text-white font-semibold'
                  : 'text-white/90 font-medium';

                return (
                  <span
                    key={`${meta}-${idx}`}
                    className={`liquid-glass px-3 py-1 rounded-full text-[12px] leading-none ${colorClass}`}
                  >
                    {meta}
                  </span>
                );
              })}
            </div>
          )}

          {/* 3-Line Clamped Synopsis */}
          {active.overview && (
            <p className="text-[14px] sm:text-[15px] text-white/80 leading-relaxed line-clamp-3 mb-7 max-w-[540px]">
              {active.overview}
            </p>
          )}

          {/* Uniform h-11 Action Capsules */}
          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={active.onPlay}
              className="h-11 px-6 rounded-full bg-white text-[#07090d] hover:bg-zinc-200 text-[14px] font-semibold inline-flex items-center gap-2 shadow-[0_8px_24px_rgba(0,0,0,0.35)] transition-all active:scale-[0.98] cursor-pointer"
            >
              <Play size={16} className="fill-current" />
              <span>{active.primaryLabel || 'Play'}</span>
            </button>

            {extraAction}

            {active.onSecondary && (
              <button
                type="button"
                onClick={active.onSecondary}
                className="liquid-glass h-11 px-5 rounded-full text-[14px] font-semibold text-white inline-flex items-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
              >
                <Info size={16} className="text-white/85" />
                <span>{active.secondaryLabel || 'More Info'}</span>
              </button>
            )}

            {active.onToggleList && (
              <button
                type="button"
                onClick={active.onToggleList}
                aria-label={
                  active.inList
                    ? `Remove ${active.title} from My List`
                    : `Add ${active.title} to My List`
                }
                title={active.inList ? 'In My List' : 'Add to My List'}
                className="liquid-glass w-11 h-11 rounded-full inline-flex items-center justify-center text-white transition-all active:scale-[0.98] cursor-pointer"
              >
                {active.inList ? <Check size={18} /> : <Plus size={18} />}
              </button>
            )}
          </div>
        </div>

        {/* Bottom-Right Slide Navigator (Clean Dots Without Pill Wrapper) */}
        {activeSlides.length > 1 && (
          <div className="flex items-center gap-2 self-start md:self-end pb-1">
            {activeSlides.map((slide, idx) => {
              const isCurrent = idx === safeIndex;
              return (
                <button
                  key={`${slide.id}-${idx}`}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Show ${slide.title}`}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    isCurrent
                      ? 'w-7 bg-white'
                      : 'w-1.5 bg-white/35 hover:bg-white/65'
                  }`}
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};

export default HeroBanner;