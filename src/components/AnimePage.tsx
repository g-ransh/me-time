import React, { useEffect, useMemo, useState } from 'react';
import { Play, Sparkles, Clock } from 'lucide-react';
import {
  ANIME_GENRES,
  getAnimeHomeBundle,
  getAnimeByGenre,
  formatAiringCountdown,
} from '../lib/anime';
import { AnimeAudioType, AnimeItem } from '../types';
import { useStore } from '../store/useStore';

const DAYS = ['All', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const AnimePage: React.FC = () => {
  const { setPlayerMedia, setIsPlayerOpen } = useStore();

  const [trending, setTrending] = useState<AnimeItem[]>([]);
  const [simulcasts, setSimulcasts] = useState<AnimeItem[]>([]);
  const [topRated, setTopRated] = useState<AnimeItem[]>([]);
  const [movies, setMovies] = useState<AnimeItem[]>([]);
  const [genreItems, setGenreItems] = useState<AnimeItem[]>([]);

  const [selectedGenre, setSelectedGenre] = useState<string>('All');
  const [selectedDay, setSelectedDay] = useState<string>('All');
  const [preferredAudio, setPreferredAudio] = useState<AnimeAudioType>('sub');
  const [heroIndex, setHeroIndex] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    getAnimeHomeBundle()
      .then((bundle) => {
        if (!active) return;
        setTrending(bundle.trending || []);
        setSimulcasts(bundle.popularSeason || []);
        setTopRated(bundle.topRated || []);
        setMovies(bundle.movies || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (selectedGenre === 'All') {
      setGenreItems([]);
      return;
    }
    let active = true;
    setLoading(true);
    getAnimeByGenre(selectedGenre, 1)
      .then((items) => {
        if (active) setGenreItems(items || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedGenre]);

  const heroSlides = useMemo(() => trending.slice(0, 5), [trending]);
  const currentHero = heroSlides[heroIndex] || heroSlides[0];

  useEffect(() => {
    if (!currentHero) return;
    const bg = currentHero.bannerImage || currentHero.coverImage;
    if (bg) {
      window.dispatchEvent(new CustomEvent('metime:ambient', { detail: bg }));
    }
  }, [currentHero]);

  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const timer = setInterval(() => {
      setHeroIndex((i) => (i + 1) % heroSlides.length);
    }, 8000);
    return () => clearInterval(timer);
  }, [heroSlides.length]);

  const filteredSimulcasts = useMemo(() => {
    if (selectedDay === 'All') return simulcasts;
    return simulcasts.filter((item) => {
      if (!item.nextAiringEpisode?.airingAt) return false;
      const dayIndex = new Date(item.nextAiringEpisode.airingAt * 1000).getDay();
      return DAYS[dayIndex + 1] === selectedDay;
    });
  }, [simulcasts, selectedDay]);

  const launchAnime = (item: AnimeItem) => {
    const isMovie = item.format === 'MOVIE';
    setPlayerMedia({
      id: item.id,
      type: 'anime',
      title: item.title,
      anilistId: item.id,
      malId: item.idMal,
      episode: 1,
      episodesCount: item.episodes,
      isAnimeMovie: isMovie,
      audioType: preferredAudio,
      posterUrl: item.coverImage,
    });
    setIsPlayerOpen(true);
  };

  return (
    <div className="min-h-screen w-full bg-transparent text-white pb-20">
      {/* Uniform Full-Bleed Hero Showcase */}
      <section className="relative min-h-[82vh] w-full flex items-end overflow-hidden">
        {currentHero && (
          <img
            key={currentHero.id}
            src={currentHero.bannerImage || currentHero.coverImage}
            alt={currentHero.title}
            className="absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-700"
          />
        )}

        <div className="absolute inset-0 hero-top-scrim pointer-events-none" />
        <div className="absolute inset-0 hero-left-scrim pointer-events-none" />
        <div className="absolute inset-0 hero-bottom-dissolve pointer-events-none" />

        <div className="relative z-10 w-full max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 pb-20 pt-32 flex flex-col justify-end">
          {currentHero && (
            <div className="max-w-xl">
              <div className="flex items-center gap-2.5 text-[13px] font-medium text-white/85 mb-4 tabular-nums">
                <span className="px-2 py-0.5 rounded-[6px] bg-white/15 backdrop-blur-md text-[11px] font-semibold uppercase tracking-wider text-white">
                  {currentHero.format || 'Anime'}
                </span>
                {currentHero.averageScore && (
                  <>
                    <span className="text-sky-300 font-semibold">
                      {currentHero.averageScore}% Score
                    </span>
                  </>
                )}
                {currentHero.episodes && (
                  <>
                    <span className="text-white/35">·</span>
                    <span>{currentHero.episodes} Episodes</span>
                  </>
                )}
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white mb-4 leading-[1.06]">
                {currentHero.title}
              </h1>

              <p className="text-[15px] sm:text-[16px] text-white/80 leading-relaxed line-clamp-3 mb-7">
                {currentHero.description}
              </p>

              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => launchAnime(currentHero)}
                    className="liquid-glass-prominent h-11 px-7 rounded-full text-[14px] font-semibold inline-flex items-center gap-2.5 cursor-pointer"
                  >
                    <Play size={16} className="fill-current" />
                    <span>Watch {preferredAudio.toUpperCase()}</span>
                  </button>

                  <div className="liquid-glass-dock h-11 p-1 rounded-full inline-flex items-center">
                    {(['sub', 'dub'] as AnimeAudioType[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setPreferredAudio(mode)}
                        className={`h-9 px-4 rounded-full text-[12px] font-semibold uppercase cursor-pointer transition-all ${
                          preferredAudio === mode
                            ? 'liquid-glass-prominent text-[#07090d]'
                            : 'text-white/75 hover:text-white'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                {heroSlides.length > 1 && (
                  <div className="liquid-glass-dock px-3 py-2 rounded-full flex items-center gap-2">
                    {heroSlides.map((slide, idx) => (
                      <button
                        key={slide.id}
                        type="button"
                        aria-label={`Slide ${idx + 1}`}
                        onClick={() => setHeroIndex(idx)}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          idx === heroIndex ? 'w-6 bg-white' : 'w-1.5 bg-white/35 hover:bg-white/60'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Seamless Overlap Content Container */}
      <div className="relative z-20 -mt-10 max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 space-y-14">
        {/* Genre Filter Capsules */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide py-1">
          {ANIME_GENRES.map((genre) => {
            const active = selectedGenre === genre;
            return (
              <button
                key={genre}
                type="button"
                onClick={() => setSelectedGenre(genre)}
                className={`h-10 px-5 rounded-full text-[13px] whitespace-nowrap cursor-pointer ${
                  active
                    ? 'liquid-glass-prominent font-semibold'
                    : 'liquid-glass font-medium text-white/85'
                }`}
              >
                {genre}
              </button>
            );
          })}
        </div>

        {selectedGenre !== 'All' ? (
          <section>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight mb-6">
              {selectedGenre} Anime
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-5">
              {genreItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => launchAnime(item)}
                  className="group text-left cursor-pointer"
                >
                  <div className="relative aspect-[2/3] rounded-[18px] overflow-hidden bg-white/[0.04]">
                    <img
                      src={item.coverImage}
                      alt={item.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <span className="liquid-glass-prominent w-11 h-11 rounded-full flex items-center justify-center">
                        <Play size={16} className="fill-current translate-x-[1px]" />
                      </span>
                    </div>
                  </div>
                  <h3 className="text-[14px] font-semibold text-white truncate mt-2.5">
                    {item.title}
                  </h3>
                  <p className="text-[12px] text-white/60 tabular-nums mt-0.5">
                    {item.seasonYear || 'Series'} · {item.episodes ? `${item.episodes} Ep` : 'Ongoing'}
                  </p>
                </button>
              ))}
            </div>
          </section>
        ) : (
          <>
            {/* Simulcast Schedule */}
            <section>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div className="flex items-center gap-2.5">
                  <Sparkles size={18} className="text-sky-400" />
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                    Simulcast Schedule
                  </h2>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide">
                  {DAYS.map((day) => (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setSelectedDay(day)}
                      className={`h-9 px-4 rounded-full text-[12px] cursor-pointer ${
                        selectedDay === day
                          ? 'liquid-glass-prominent font-semibold'
                          : 'liquid-glass font-medium text-white/80'
                      }`}
                    >
                      {day}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {filteredSimulcasts.slice(0, 8).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => launchAnime(item)}
                    className="liquid-glass-surface rounded-[18px] p-3.5 flex items-center gap-3.5 text-left cursor-pointer hover:bg-white/[0.08] transition-colors"
                  >
                    <img
                      src={item.coverImage}
                      alt={item.title}
                      className="w-14 h-20 rounded-[12px] object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[14px] font-semibold text-white truncate">
                        {item.title}
                      </h3>
                      {item.nextAiringEpisode && (
                        <p className="text-[12px] text-sky-300 font-medium mt-1 tabular-nums flex items-center gap-1.5">
                          <Clock size={12} />
                          <span>
                            Ep {item.nextAiringEpisode.episode} ·{' '}
                            {formatAiringCountdown(item.nextAiringEpisode.airingAt)}
                          </span>
                        </p>
                      )}
                      <p className="text-[11px] text-white/55 mt-1 uppercase">
                        {preferredAudio} Ready
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Trending Anime */}
            <section>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight mb-6">
                Trending Anime
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-5">
                {(loading ? [] : trending.slice(0, 12)).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => launchAnime(item)}
                    className="group text-left cursor-pointer"
                  >
                    <div className="relative aspect-[2/3] rounded-[18px] overflow-hidden bg-white/[0.04]">
                      <img
                        src={item.coverImage}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <span className="liquid-glass-prominent w-11 h-11 rounded-full flex items-center justify-center">
                          <Play size={16} className="fill-current translate-x-[1px]" />
                        </span>
                      </div>
                    </div>
                    <h3 className="text-[14px] font-semibold text-white truncate mt-2.5">
                      {item.title}
                    </h3>
                    <p className="text-[12px] text-white/60 tabular-nums mt-0.5">
                      {item.seasonYear || 'Anime'} · {item.episodes ? `${item.episodes} Ep` : 'Simulcast'} · SUB/DUB
                    </p>
                  </button>
                ))}
              </div>
            </section>

            {/* Top 10 Highest Rated Anime */}
            <section>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight mb-6">
                Top 10 Highest Rated Anime
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-5">
                {topRated.slice(0, 10).map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => launchAnime(item)}
                    className="group text-left cursor-pointer"
                  >
                    <div className="relative aspect-[2/3] rounded-[18px] overflow-hidden bg-white/[0.04]">
                      <img
                        src={item.coverImage}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-[6px] bg-black/75 backdrop-blur-md text-[12px] font-bold tabular-nums">
                        #{idx + 1}
                      </span>
                    </div>
                    <h3 className="text-[14px] font-semibold text-white truncate mt-2.5">
                      {item.title}
                    </h3>
                    <p className="text-[12px] text-white/60 tabular-nums mt-0.5">
                      {item.averageScore ? `${item.averageScore}% Rating` : 'Acclaimed'}
                    </p>
                  </button>
                ))}
              </div>
            </section>

            {/* Anime Movies */}
            <section>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight mb-6">
                Anime Movies
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-5">
                {movies.slice(0, 12).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => launchAnime(item)}
                    className="group text-left cursor-pointer"
                  >
                    <div className="relative aspect-[2/3] rounded-[18px] overflow-hidden bg-white/[0.04]">
                      <img
                        src={item.coverImage}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <h3 className="text-[14px] font-semibold text-white truncate mt-2.5">
                      {item.title}
                    </h3>
                    <p className="text-[12px] text-white/60 tabular-nums mt-0.5">
                      {item.seasonYear || 'Feature'} · {item.duration ? `${item.duration}m` : 'Movie'}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
};

export default AnimePage;