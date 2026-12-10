import React, { useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Play, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  ANIME_GENRES,
  formatAiringCountdown,
  getAnimeByGenre,
  getAnimeHomeBundle,
} from '../lib/anime';
import { AnimeAudioType, AnimeItem } from '../types';
import { useStore } from '../store/useStore';
import HeroBanner, { UnifiedHeroSlide } from './HeroBanner';

const DAY_FILTERS = ['All', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function getWeekdayShort(unixSeconds: number): string {
  return new Date(unixSeconds * 1000).toLocaleDateString('en-US', {
    weekday: 'short',
  });
}

const AnimePosterCard: React.FC<{
  item: AnimeItem;
  rank?: number;
  onPlay: (item: AnimeItem) => void;
}> = ({ item, rank, onPlay }) => {
  const metaParts: string[] = [];
  if (item.seasonYear) metaParts.push(String(item.seasonYear));
  if (item.episodes) metaParts.push(`${item.episodes} Ep`);
  else metaParts.push(item.format);
  if (item.averageScore) {
    metaParts.push(`${(item.averageScore / 10).toFixed(1)}`);
  }

  return (
    <div
      onClick={() => onPlay(item)}
      className="group cursor-pointer select-none flex flex-col"
    >
      <div className="apple-concentric-frame relative aspect-[2/3] w-full overflow-hidden">
        {item.coverImage ? (
          <img
            src={item.coverImage}
            alt={item.title}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center p-4 text-center text-[13px] text-white/40">
            {item.title}
          </div>
        )}

        {typeof rank === 'number' && (
          <span className="liquid-glass-dock absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums text-white">
            #{rank}
          </span>
        )}

        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center">
          <div className="liquid-glass-active w-12 h-12 rounded-full flex items-center justify-center">
            <Play size={18} className="fill-current translate-x-[1px]" />
          </div>
        </div>
      </div>

      <h3 className="text-[14px] font-semibold text-white/95 truncate mt-2.5 px-0.5 group-hover:text-white">
        {item.title}
      </h3>
      <p className="text-[12px] text-white/50 truncate mt-0.5 px-0.5 tabular-nums">
        {metaParts.join(' · ')}
      </p>
    </div>
  );
};

const AnimePage: React.FC = () => {
  const { setPlayerMedia, setIsPlayerOpen } = useStore();

  const [audio, setAudio] = useState<AnimeAudioType>('sub');
  const [selectedGenre, setSelectedGenre] = useState<string>('All');
  const [selectedDay, setSelectedDay] = useState<string>('All');
  const scheduleRef = useRef<HTMLDivElement | null>(null);

  const { data: bundle, isLoading: bundleLoading } = useQuery({
    queryKey: ['anime', 'home-bundle'],
    queryFn: getAnimeHomeBundle,
  });

  const { data: genreResults = [], isLoading: genreLoading } = useQuery({
    queryKey: ['anime', 'genre', selectedGenre],
    queryFn: () => getAnimeByGenre(selectedGenre, 1),
    enabled: selectedGenre !== 'All',
  });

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
      audioType: audio,
      posterUrl: item.coverImage,
    });
    setIsPlayerOpen(true);
  };

  const heroSlides: UnifiedHeroSlide[] = useMemo(() => {
    const list = (bundle?.trending || [])
      .filter((a) => Boolean(a.bannerImage || a.coverImage))
      .slice(0, 6);

    return list.map((anime) => {
      const metaItems: string[] = [];
      if (anime.averageScore) {
        metaItems.push(`Score ${(anime.averageScore / 10).toFixed(1)}/10`);
      }
      if (anime.seasonYear) metaItems.push(String(anime.seasonYear));
      if (anime.episodes) metaItems.push(`${anime.episodes} Episodes`);
      if (anime.genres.length > 0) {
        metaItems.push(anime.genres.slice(0, 3).join(', '));
      }

      return {
        id: `anime-${anime.id}`,
        title: anime.title,
        backdropUrl: anime.bannerImage || anime.coverImage,
        logoUrl: null,
        metaItems,
        overview: anime.description,
        primaryLabel: anime.format === 'MOVIE' ? 'Watch Movie' : 'Watch Ep 1',
        onPlay: () => handlePlayAnime(anime),
      };
    });
  }, [bundle?.trending, audio]);

  const simulcastItems = useMemo(() => {
    const list = (bundle?.popularSeason || []).filter((a) =>
      Boolean(a.nextAiringEpisode)
    );
    if (selectedDay === 'All') return list;
    return list.filter(
      (a) =>
        a.nextAiringEpisode &&
        getWeekdayShort(a.nextAiringEpisode.airingAt) === selectedDay
    );
  }, [bundle?.popularSeason, selectedDay]);

  const scrollSchedule = (dir: 'left' | 'right') => {
    if (!scheduleRef.current) return;
    const offset = scheduleRef.current.clientWidth * 0.75;
    scheduleRef.current.scrollBy({
      left: dir === 'left' ? -offset : offset,
      behavior: 'smooth',
    });
  };

  return (
    <div className="w-full bg-transparent text-white pb-16">
      <HeroBanner
        slides={heroSlides}
        extraAction={
          <div className="liquid-glass-dock h-11 p-1 rounded-full inline-flex items-center">
            {(['sub', 'dub'] as AnimeAudioType[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setAudio(mode)}
                className={`h-9 px-4 rounded-full text-[12px] font-semibold uppercase cursor-pointer transition-all ${
                  audio === mode
                    ? 'liquid-glass-active'
                    : 'text-white/75 hover:text-white'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        }
      />

      <div className="relative z-20 -mt-6 pt-6 hero-seam-blend">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-14 space-y-10">
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1">
            {ANIME_GENRES.map((genre) => {
              const active = selectedGenre === genre;
              return (
                <button
                  key={genre}
                  type="button"
                  onClick={() => setSelectedGenre(genre)}
                  className={`h-9 px-4 rounded-full text-[13px] whitespace-nowrap cursor-pointer transition-all ${
                    active
                      ? 'liquid-glass-active font-semibold'
                      : 'liquid-glass text-white/80 hover:text-white font-medium'
                  }`}
                >
                  {genre}
                </button>
              );
            })}
          </div>

          {selectedGenre !== 'All' ? (
            <section className="space-y-5">
              <h2 className="font-display text-[20px] sm:text-[22px] font-semibold text-white">
                {selectedGenre} Anime
              </h2>

              {genreLoading ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-7">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <div key={i}>
                      <div className="aspect-[2/3] rounded-[20px] bg-white/[0.04]" />
                      <div className="h-3.5 w-4/5 rounded-full bg-white/[0.04] mt-2.5" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-7">
                  {genreResults.map((anime) => (
                    <AnimePosterCard
                      key={anime.id}
                      item={anime}
                      onPlay={handlePlayAnime}
                    />
                  ))}
                </div>
              )}
            </section>
          ) : (
            <>
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h2 className="font-display text-[20px] sm:text-[22px] font-semibold text-white">
                    Simulcast Schedule
                  </h2>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => scrollSchedule('left')}
                      aria-label="Scroll left"
                      className="liquid-glass w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollSchedule('right')}
                      aria-label="Scroll right"
                      className="liquid-glass w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1">
                  {DAY_FILTERS.map((day) => {
                    const active = selectedDay === day;
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => setSelectedDay(day)}
                        className={`h-8 px-4 rounded-full text-[13px] whitespace-nowrap cursor-pointer transition-all ${
                          active
                            ? 'liquid-glass-active font-semibold'
                            : 'liquid-glass text-white/80 hover:text-white font-medium'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>

                <div
                  ref={scheduleRef}
                  className="flex items-start gap-4 overflow-x-auto scrollbar-hide pb-2"
                >
                  {bundleLoading
                    ? Array.from({ length: 5 }).map((_, i) => (
                        <div key={i} className="w-[270px] sm:w-[300px] shrink-0">
                          <div className="aspect-video rounded-[20px] bg-white/[0.04]" />
                          <div className="h-4 w-3/4 rounded-full bg-white/[0.04] mt-2.5" />
                        </div>
                      ))
                    : simulcastItems.map((anime) => {
                        const nextEp = anime.nextAiringEpisode;
                        const thumb = anime.bannerImage || anime.coverImage;
                        return (
                          <div
                            key={anime.id}
                            onClick={() => handlePlayAnime(anime)}
                            className="w-[270px] sm:w-[300px] shrink-0 group cursor-pointer active:scale-[0.98] transition-transform"
                          >
                            <div className="apple-concentric-frame relative aspect-video overflow-hidden">
                              {thumb && (
                                <img
                                  src={thumb}
                                  alt={anime.title}
                                  loading="lazy"
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                              )}
                              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25" />

                              {nextEp && (
                                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 tabular-nums">
                                  <span className="liquid-glass-active px-2.5 py-0.5 rounded-full text-[11px]">
                                    Ep {nextEp.episode}
                                  </span>
                                  <span className="liquid-glass px-2.5 py-0.5 rounded-full text-[11px] font-medium">
                                    {formatAiringCountdown(nextEp.airingAt)}
                                  </span>
                                </div>
                              )}
                            </div>

                            <h3 className="text-[14px] font-semibold text-white/95 truncate mt-2.5 px-0.5 group-hover:text-white">
                              {anime.title}
                            </h3>
                            <p className="text-[12px] text-white/50 truncate mt-0.5 px-0.5">
                              {anime.studios[0] || anime.format}
                            </p>
                          </div>
                        );
                      })}
                </div>
              </section>

              <section className="space-y-5">
                <h2 className="font-display text-[20px] sm:text-[22px] font-semibold text-white">
                  Trending Anime
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-7">
                  {(bundle?.trending || []).slice(0, 12).map((anime) => (
                    <AnimePosterCard
                      key={anime.id}
                      item={anime}
                      onPlay={handlePlayAnime}
                    />
                  ))}
                </div>
              </section>

              <section className="space-y-5">
                <h2 className="font-display text-[20px] sm:text-[22px] font-semibold text-white">
                  Top 10 Highest Rated
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-4 gap-y-7">
                  {(bundle?.topRated || []).slice(0, 10).map((anime, idx) => (
                    <AnimePosterCard
                      key={anime.id}
                      item={anime}
                      rank={idx + 1}
                      onPlay={handlePlayAnime}
                    />
                  ))}
                </div>
              </section>

              <section className="space-y-5">
                <h2 className="font-display text-[20px] sm:text-[22px] font-semibold text-white">
                  Anime Movies
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-7">
                  {(bundle?.movies || []).slice(0, 12).map((anime) => (
                    <AnimePosterCard
                      key={anime.id}
                      item={anime}
                      onPlay={handlePlayAnime}
                    />
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default AnimePage;