import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Search,
  X,
  Film,
  Tv,
  Sparkles,
  Radio,
  Play,
  Clock,
} from 'lucide-react';
import { useStore } from '../store/useStore';
import { searchMulti } from '../lib/tmdb';
import { searchAnime } from '../lib/anime';
import {
  fetchPublicSportsDirect,
  fetchSportsReplays,
  resolveReplaySegmentsOnDemand,
} from '../lib/sportsClient';
import { fetchLiveTvChannels } from '../lib/liveTv';
import { AnimeItem, LiveTvChannel, Movie, SportEvent, SportReplayItem } from '../types';

interface PaletteEntry {
  id: string;
  category: 'Movies & Series' | 'Anime' | 'Live Sports' | 'Full Replays' | 'Live TV';
  title: string;
  subtitle: string;
  imageUrl?: string;
  onSelect: () => void;
}

function hashId(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (h << 5) - h + str.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h) || 1;
}

const CommandPalette: React.FC = () => {
  const {
    isCommandPaletteOpen,
    setIsCommandPaletteOpen,
    setSelectedMedia,
    setPlayerMedia,
    setIsPlayerOpen,
    recentSearches,
    addRecentSearch,
    clearRecentSearches,
  } = useStore();

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Global Ctrl+K / Cmd+K / '/' shortcut listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen(!isCommandPaletteOpen);
        return;
      }

      if (!isInput && e.key === '/') {
        e.preventDefault();
        setIsCommandPaletteOpen(true);
        return;
      }

      if (e.key === 'Escape' && isCommandPaletteOpen) {
        setIsCommandPaletteOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCommandPaletteOpen, setIsCommandPaletteOpen]);

  useEffect(() => {
    if (isCommandPaletteOpen) {
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery('');
      setDebouncedQuery('');
    }
  }, [isCommandPaletteOpen]);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(query.trim()), 260);
    return () => window.clearTimeout(t);
  }, [query]);

  const { data: tmdbResults = [] } = useQuery({
    queryKey: ['palette', 'tmdb', debouncedQuery],
    queryFn: async () => {
      const res = await searchMulti(debouncedQuery, 1);
      return (res.results || [])
        .filter((r) => r.media_type === 'movie' || r.media_type === 'tv')
        .slice(0, 6);
    },
    enabled: isCommandPaletteOpen && debouncedQuery.length >= 2,
  });

  const { data: animeResults = [] } = useQuery({
    queryKey: ['palette', 'anime', debouncedQuery],
    queryFn: async () => {
      const list = await searchAnime(debouncedQuery);
      return list.slice(0, 5);
    },
    enabled: isCommandPaletteOpen && debouncedQuery.length >= 2,
  });

  const { data: sportsSnapshot } = useQuery({
    queryKey: ['sports', 'live-and-upcoming'],
    queryFn: fetchPublicSportsDirect,
    enabled: isCommandPaletteOpen,
    staleTime: 60_000,
  });

  const { data: fullReplays = [] } = useQuery({
    queryKey: ['sports', 'replays', 'full-match'],
    queryFn: () => fetchSportsReplays('all', 'full-match'),
    enabled: isCommandPaletteOpen,
    staleTime: 5 * 60_000,
  });

  const { data: tvChannels = [] } = useQuery({
    queryKey: ['sports', 'live-tv'],
    queryFn: fetchLiveTvChannels,
    enabled: isCommandPaletteOpen && debouncedQuery.length >= 2,
    staleTime: 15 * 60_000,
  });

  const entries: PaletteEntry[] = useMemo(() => {
    const q = debouncedQuery.toLowerCase();
    if (!q) return [];

    const list: PaletteEntry[] = [];

    tmdbResults.forEach((item: Movie) => {
      const title = item.title || item.name || 'Untitled';
      const year = (item.release_date || item.first_air_date || '').slice(0, 4);
      list.push({
        id: `tmdb-${item.media_type}-${item.id}`,
        category: 'Movies & Series',
        title,
        subtitle: `${item.media_type === 'tv' ? 'Series' : 'Movie'}${year ? ` · ${year}` : ''}`,
        imageUrl: item.poster_path
          ? `https://image.tmdb.org/t/p/w92${item.poster_path}`
          : undefined,
        onSelect: () => {
          addRecentSearch(title);
          setSelectedMedia(item);
          setIsCommandPaletteOpen(false);
        },
      });
    });

    animeResults.forEach((anime: AnimeItem) => {
      list.push({
        id: `anime-${anime.id}`,
        category: 'Anime',
        title: anime.title,
        subtitle: `${anime.format}${anime.seasonYear ? ` · ${anime.seasonYear}` : ''}${
          anime.episodes ? ` · ${anime.episodes} Ep` : ''
        }`,
        imageUrl: anime.coverImage,
        onSelect: () => {
          addRecentSearch(anime.title);
          setPlayerMedia({
            id: anime.id,
            type: 'anime',
            title: anime.title,
            anilistId: anime.id,
            malId: anime.idMal,
            episode: 1,
            episodesCount: anime.episodes,
            isAnimeMovie: anime.format === 'MOVIE',
            audioType: 'sub',
            posterUrl: anime.coverImage,
          });
          setIsPlayerOpen(true);
          setIsCommandPaletteOpen(false);
        },
      });
    });

    (sportsSnapshot?.events || [])
      .filter(
        (ev: SportEvent) =>
          ev.title.toLowerCase().includes(q) || ev.league.toLowerCase().includes(q)
      )
      .slice(0, 5)
      .forEach((ev: SportEvent) => {
        list.push({
          id: `sport-${ev.id}`,
          category: 'Live Sports',
          title: ev.title,
          subtitle: `${ev.isLive ? 'LIVE NOW' : 'Upcoming'} · ${ev.sport} · ${ev.league}`,
          imageUrl: ev.homeLogo || ev.posterUrl,
          onSelect: () => {
            addRecentSearch(ev.title);
            setPlayerMedia({
              id: hashId(ev.id),
              type: 'sports',
              title: ev.title,
              sportEvent: ev,
            });
            setIsPlayerOpen(true);
            setIsCommandPaletteOpen(false);
          },
        });
      });

    fullReplays
      .filter(
        (rep: SportReplayItem) =>
          rep.title.toLowerCase().includes(q) || rep.league.toLowerCase().includes(q)
      )
      .slice(0, 5)
      .forEach((rep: SportReplayItem) => {
        list.push({
          id: `replay-${rep.id}`,
          category: 'Full Replays',
          title: rep.title,
          subtitle: `Full Match · ${rep.sport} · ${rep.league}`,
          imageUrl: rep.thumbnailUrl,
          onSelect: async () => {
            addRecentSearch(rep.title);
            setIsCommandPaletteOpen(false);
            const resolved = await resolveReplaySegmentsOnDemand(rep);
            const flatSources = resolved.segments.flatMap((s) => s.sources);
            setPlayerMedia({
              id: hashId(rep.id),
              type: 'sports',
              title: rep.title,
              replayItem: rep,
              replaySegments: resolved.segments,
              replayFallbackUrl: resolved.fallbackPageUrl,
              sportEvent: {
                id: rep.id,
                matchKey: rep.id,
                title: rep.title,
                sport: rep.sport,
                league: rep.league,
                startsAt: rep.publishedAt,
                isLive: false,
                sources: flatSources,
              },
            });
            setIsPlayerOpen(true);
          },
        });
      });

    tvChannels
      .filter((ch: LiveTvChannel) => ch.name.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((ch: LiveTvChannel) => {
        list.push({
          id: `tv-${ch.id}`,
          category: 'Live TV',
          title: `${ch.name} (${ch.country})`,
          subtitle: `24/7 Live TV · ${ch.categories.join(', ')}`,
          imageUrl: ch.logo,
          onSelect: () => {
            addRecentSearch(ch.name);
            setPlayerMedia({
              id: hashId(ch.id),
              type: 'sports',
              title: ch.name,
              liveTvChannel: ch,
              sportEvent: {
                id: ch.id,
                matchKey: ch.id,
                title: ch.name,
                sport: 'Live TV',
                league: ch.categories[0] || 'Live TV',
                startsAt: new Date().toISOString(),
                isLive: true,
                sources: [
                  {
                    id: `${ch.id}-hls`,
                    provider: 'replay',
                    name: `${ch.name} · HLS`,
                    quality: 'HD',
                    embedUrl: ch.streamUrl,
                    isLive: true,
                  },
                ],
              },
            });
            setIsPlayerOpen(true);
            setIsCommandPaletteOpen(false);
          },
        });
      });

    return list;
  }, [
    debouncedQuery,
    tmdbResults,
    animeResults,
    sportsSnapshot?.events,
    fullReplays,
    tvChannels,
    addRecentSearch,
    setSelectedMedia,
    setPlayerMedia,
    setIsPlayerOpen,
    setIsCommandPaletteOpen,
  ]);

  const handleKeyNavigation = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (entries.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % entries.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + entries.length) % entries.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = entries[activeIndex];
      if (target) target.onSelect();
    }
  };

  if (!isCommandPaletteOpen) return null;

  return (
    <div
      onClick={() => setIsCommandPaletteOpen(false)}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-start justify-center pt-20 sm:pt-28 px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl liquid-glass-surface rounded-[26px] border border-white/15 overflow-hidden shadow-2xl"
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-white/10">
          <Search size={18} className="text-white/60 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyNavigation}
            placeholder="Search Movies, Series, Anime, Live Matches, Full Replays, Live TV..."
            className="bg-transparent text-[15px] text-white placeholder:text-white/45 focus:outline-none w-full"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-white/50 hover:text-white cursor-pointer"
            >
              <X size={16} />
            </button>
          )}
          <kbd className="hidden sm:inline-block px-2 py-0.5 rounded bg-white/10 text-[11px] text-white/60 font-mono">
            ESC
          </kbd>
        </div>

        {/* Results / Recent Searches */}
        <div className="max-h-[62vh] overflow-y-auto p-3 space-y-1">
          {!debouncedQuery ? (
            <div className="p-3 space-y-3">
              {recentSearches.length > 0 ? (
                <div>
                  <div className="flex items-center justify-between text-[11px] text-white/50 uppercase tracking-wider mb-2 px-1">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock size={12} />
                      Recent Searches
                    </span>
                    <button
                      type="button"
                      onClick={clearRecentSearches}
                      className="hover:text-white cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recentSearches.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setQuery(item)}
                        className="liquid-glass px-3.5 py-1.5 rounded-full text-[12px] text-white/85 hover:text-white cursor-pointer"
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-center text-[13px] text-white/50 py-6">
                  Type to search across all movies, series, anime, live sports, full replays, and TV channels.
                </p>
              )}
            </div>
          ) : entries.length === 0 ? (
            <p className="text-center text-[13px] text-white/55 py-10">
              No results found for &ldquo;{debouncedQuery}&rdquo;.
            </p>
          ) : (
            entries.map((entry, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={entry.onSelect}
                  className={`w-full px-3.5 py-2.5 rounded-[16px] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors ${
                    selected ? 'bg-white/12' : 'hover:bg-white/[0.07]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {entry.imageUrl ? (
                      <img
                        src={entry.imageUrl}
                        alt={entry.title}
                        className="w-10 h-12 rounded-[10px] object-cover shrink-0 bg-white/5"
                      />
                    ) : (
                      <div className="w-10 h-12 rounded-[10px] bg-white/10 flex items-center justify-center shrink-0 text-white/70">
                        {entry.category === 'Live Sports' ? (
                          <Radio size={16} />
                        ) : entry.category === 'Anime' ? (
                          <Sparkles size={16} />
                        ) : entry.category === 'Live TV' ? (
                          <Tv size={16} />
                        ) : (
                          <Film size={16} />
                        )}
                      </div>
                    )}

                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-white truncate">
                        {entry.title}
                      </p>
                      <p className="text-[12px] text-white/60 truncate mt-0.5">
                        {entry.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="liquid-glass px-2.5 py-0.5 rounded-full text-[10px] font-semibold text-white/80">
                      {entry.category}
                    </span>
                    <Play size={13} className="text-white/60" />
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default CommandPalette;