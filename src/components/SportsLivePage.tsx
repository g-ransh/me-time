import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Play,
  Radio,
  Calendar,
  Film,
  Sparkles,
  Tv,
  Shield,
  ShieldOff,
  Star,
  Search,
  RefreshCw,
  Loader2,
  Clock,
  Users,
} from 'lucide-react';
import {
  fetchPublicSportsDirect,
  fetchSportsReplays,
  resolveEventStreamsOnDemand,
  resolveReplaySegmentsOnDemand,
} from '../lib/sportsClient';
import { fetchLiveTvChannels } from '../lib/liveTv';
import { LiveTvChannel, SportEvent, SportReplayItem } from '../types';
import { useStore } from '../store/useStore';

type SportsMode = 'live' | 'upcoming' | 'full-replays' | 'highlights' | 'live-tv';

const SPORT_PILLS = [
  'All',
  'Football',
  'Basketball',
  'MMA',
  'Wrestling',
  'Motorsport',
  'American Football',
  'Cricket',
  'Hockey',
] as const;

const LEAGUE_PRESETS: Record<string, string[]> = {
  Football: [
    'All Leagues',
    'Premier League',
    'UEFA Champions League',
    'La Liga',
    'Serie A',
    'Bundesliga',
    'Ligue 1',
    'FA Cup',
  ],
  Basketball: ['All Leagues', 'NBA', 'EuroLeague', 'NCAA'],
  MMA: ['All Leagues', 'UFC', 'Boxing', 'PFL', 'ONE Championship'],
  Wrestling: ['All Leagues', 'WWE', 'AEW'],
  Motorsport: ['All Leagues', 'Formula 1', 'MotoGP', 'NASCAR'],
  'American Football': ['All Leagues', 'NFL'],
  Cricket: ['All Leagues', 'IPL', 'T20', 'ODI'],
  Hockey: ['All Leagues', 'NHL'],
};

const TV_CATEGORIES = [
  'All',
  'Sports',
  'News',
  'Movies',
  'Entertainment',
  'Animation',
  'Music',
] as const;

function hashNumericId(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) || 1;
}

function formatLocalKickoff(isoDate: string, nowMs: number): {
  label: string;
  countdown: string;
  hasStarted: boolean;
} {
  const date = new Date(isoDate);
  const ts = date.getTime();
  if (Number.isNaN(ts)) {
    return { label: 'Scheduled', countdown: '', hasStarted: false };
  }

  const diffMs = ts - nowMs;
  const hasStarted = diffMs <= 0;

  const today = new Date(nowMs);
  const isToday =
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear();

  const tomorrow = new Date(nowMs + 24 * 60 * 60 * 1000);
  const isTomorrow =
    date.getDate() === tomorrow.getDate() &&
    date.getMonth() === tomorrow.getMonth() &&
    date.getFullYear() === tomorrow.getFullYear();

  const timeStr = date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
  const dayPrefix = isToday
    ? 'Today'
    : isTomorrow
      ? 'Tomorrow'
      : date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });

  let countdown = '';
  if (hasStarted) {
    countdown = 'Starting now';
  } else {
    const mins = Math.floor(diffMs / 60_000);
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    if (hrs < 1) countdown = `In ${Math.max(1, mins)}m`;
    else if (hrs < 24) countdown = `In ${hrs}h ${remMins}m`;
    else countdown = `In ${Math.floor(hrs / 24)}d`;
  }

  return {
    label: `${dayPrefix} · ${timeStr}`,
    countdown,
    hasStarted,
  };
}

function formatReplayDate(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return 'Recent';
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

function stripScoreFromTitle(title: string): string {
  return title.replace(/\b\d{1,2}\s*[-:]\s*\d{1,2}\b/g, 'vs');
}

const SportsLivePage: React.FC = () => {
  const {
    setPlayerMedia,
    setIsPlayerOpen,
    spoilerFreeMode,
    toggleSpoilerFreeMode,
    favoriteTeams,
    toggleFavoriteTeam,
    addToast,
  } = useStore();

  const [mode, setMode] = useState<SportsMode>('live');
  const [selectedSport, setSelectedSport] = useState<string>('All');
  const [selectedLeague, setSelectedLeague] = useState<string>('All Leagues');
  const [selectedTvCategory, setSelectedTvCategory] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Tick every 30s so upcoming matches automatically promote to Live Now when kickoff arrives
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Reset league chip when sport changes
  useEffect(() => {
    setSelectedLeague('All Leagues');
  }, [selectedSport]);

  const {
    data: sportsSnapshot,
    isLoading: liveLoading,
    refetch: refetchLive,
    isFetching: liveFetching,
  } = useQuery({
    queryKey: ['sports', 'live-and-upcoming'],
    queryFn: fetchPublicSportsDirect,
    refetchInterval: 60_000,
  });

  const {
    data: fullReplays = [],
    isLoading: fullReplaysLoading,
    refetch: refetchFullReplays,
    isFetching: fullReplaysFetching,
  } = useQuery({
    queryKey: ['sports', 'replays', 'full-match'],
    queryFn: () => fetchSportsReplays('all', 'full-match'),
    staleTime: 5 * 60 * 1000,
  });

  const {
    data: highlightsList = [],
    isLoading: highlightsLoading,
  } = useQuery({
    queryKey: ['sports', 'replays', 'highlights'],
    queryFn: () => fetchSportsReplays('all', 'highlights'),
    enabled: mode === 'highlights',
    staleTime: 5 * 60 * 1000,
  });

  const {
    data: tvChannels = [],
    isLoading: tvLoading,
  } = useQuery({
    queryKey: ['sports', 'live-tv'],
    queryFn: fetchLiveTvChannels,
    enabled: mode === 'live-tv',
    staleTime: 15 * 60 * 1000,
  });

  // Partition Live vs Upcoming with automatic kickoff promotion
  const { liveEvents, upcomingEvents } = useMemo(() => {
    const all = sportsSnapshot?.events || [];
    const live: SportEvent[] = [];
    const upcoming: SportEvent[] = [];

    for (const ev of all) {
      const startTs = new Date(ev.startsAt).getTime();
      const promotedLive =
        ev.isLive ||
        (!Number.isNaN(startTs) && startTs <= nowMs && nowMs - startTs < 3 * 60 * 60 * 1000);

      if (promotedLive) {
        live.push({ ...ev, isLive: true });
      } else if (!Number.isNaN(startTs) && startTs > nowMs) {
        upcoming.push(ev);
      }
    }

    return { liveEvents: live, upcomingEvents: upcoming };
  }, [sportsSnapshot?.events, nowMs]);

  // Dynamic league chips for the selected sport
  const availableLeagues = useMemo(() => {
    if (selectedSport === 'All') return [];
    const preset = LEAGUE_PRESETS[selectedSport] || ['All Leagues'];
    const dynamic = new Set<string>(preset);

    const pool =
      mode === 'full-replays'
        ? fullReplays
        : mode === 'highlights'
          ? highlightsList
          : mode === 'upcoming'
            ? upcomingEvents
            : liveEvents;

    pool.forEach((item) => {
      if (item.sport === selectedSport && item.league) {
        dynamic.add(item.league);
      }
    });

    return Array.from(dynamic);
  }, [selectedSport, mode, fullReplays, highlightsList, upcomingEvents, liveEvents]);

  const matchesFavorite = (title: string, league?: string): boolean => {
    if (favoriteTeams.length === 0) return false;
    const hay = `${title} ${league || ''}`.toLowerCase();
    return favoriteTeams.some((fav) => hay.includes(fav.toLowerCase()));
  };

  // Filtered Live / Upcoming Events
  const filteredEvents = useMemo(() => {
    const base = mode === 'upcoming' ? upcomingEvents : liveEvents;
    const q = searchTerm.trim().toLowerCase();

    const filtered = base.filter((ev) => {
      if (selectedSport !== 'All' && ev.sport !== selectedSport) return false;
      if (
        selectedLeague !== 'All Leagues' &&
        !ev.league.toLowerCase().includes(selectedLeague.toLowerCase()) &&
        !ev.title.toLowerCase().includes(selectedLeague.toLowerCase())
      ) {
        return false;
      }
      if (q) {
        const hay = `${ev.title} ${ev.league} ${ev.sport}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // Pin favorite teams/leagues to top
    return [...filtered].sort((a, b) => {
      const aFav = matchesFavorite(a.title, a.league) ? 1 : 0;
      const bFav = matchesFavorite(b.title, b.league) ? 1 : 0;
      return bFav - aFav;
    });
  }, [
    mode,
    upcomingEvents,
    liveEvents,
    selectedSport,
    selectedLeague,
    searchTerm,
    favoriteTeams,
  ]);

  // Filtered Full Replays / Highlights
  const filteredReplays = useMemo(() => {
    const base = mode === 'highlights' ? highlightsList : fullReplays;
    const q = searchTerm.trim().toLowerCase();

    const filtered = base.filter((rep) => {
      if (selectedSport !== 'All' && rep.sport !== selectedSport) return false;
      if (
        selectedLeague !== 'All Leagues' &&
        !rep.league.toLowerCase().includes(selectedLeague.toLowerCase()) &&
        !rep.title.toLowerCase().includes(selectedLeague.toLowerCase())
      ) {
        return false;
      }
      if (q) {
        const hay = `${rep.title} ${rep.league} ${rep.sport} ${rep.sourceSite}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      const aFav = matchesFavorite(a.title, a.league) ? 1 : 0;
      const bFav = matchesFavorite(b.title, b.league) ? 1 : 0;
      return bFav - aFav;
    });
  }, [
    mode,
    highlightsList,
    fullReplays,
    selectedSport,
    selectedLeague,
    searchTerm,
    favoriteTeams,
  ]);

  // Filtered Live TV Channels
  const filteredChannels = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return tvChannels.filter((ch) => {
      if (selectedTvCategory !== 'All' && !ch.categories.includes(selectedTvCategory)) {
        return false;
      }
      if (q) {
        const hay = `${ch.name} ${ch.country} ${ch.categories.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tvChannels, selectedTvCategory, searchTerm]);

  // Launch Live / Upcoming Match
  const handleWatchLiveEvent = async (ev: SportEvent) => {
    setResolvingId(ev.id);
    try {
      const sources =
        ev.sources.length > 0 ? ev.sources : await resolveEventStreamsOnDemand(ev);

      if (sources.length === 0) {
        addToast('Streams for this match open closer to kickoff.', 'info');
      }

      setPlayerMedia({
        id: hashNumericId(ev.id),
        type: 'sports',
        title: spoilerFreeMode ? stripScoreFromTitle(ev.title) : ev.title,
        sportEvent: {
          ...ev,
          sources,
        },
        posterUrl: ev.posterUrl,
      });
      setIsPlayerOpen(true);
    } finally {
      setResolvingId(null);
    }
  };

  // Launch Two-Step Full-Match Replay or Highlights
  const handleWatchReplay = async (item: SportReplayItem) => {
    setResolvingId(item.id);
    try {
      const resolved = await resolveReplaySegmentsOnDemand(item);
      const segments = resolved.segments;
      const flatSources = segments.flatMap((seg) => seg.sources);

      if (flatSources.length === 0) {
        addToast('No direct iframe found — opening source fallback option in player.', 'info');
      }

      const syntheticEvent: SportEvent = {
        id: item.id,
        matchKey: item.id,
        title: spoilerFreeMode ? stripScoreFromTitle(item.title) : item.title,
        sport: item.sport,
        league: item.league || item.sourceSite,
        posterUrl: item.thumbnailUrl,
        startsAt: item.publishedAt,
        isLive: false,
        sources: flatSources,
      };

      setPlayerMedia({
        id: hashNumericId(item.id),
        type: 'sports',
        title: spoilerFreeMode ? stripScoreFromTitle(item.title) : item.title,
        sportEvent: syntheticEvent,
        replayItem: item,
        replaySegments: segments,
        replayFallbackUrl: resolved.fallbackPageUrl || item.detailUrl,
        posterUrl: item.thumbnailUrl,
      });
      setIsPlayerOpen(true);
    } finally {
      setResolvingId(null);
    }
  };

  // Launch 24/7 Live TV Channel (.m3u8)
  const handleWatchLiveTv = (channel: LiveTvChannel) => {
    setPlayerMedia({
      id: hashNumericId(channel.id),
      type: 'sports',
      title: `${channel.name} (${channel.country})`,
      liveTvChannel: channel,
      sportEvent: {
        id: channel.id,
        matchKey: channel.id,
        title: channel.name,
        sport: 'Live TV',
        league: channel.categories[0] || '24/7 TV',
        posterUrl: channel.logo,
        startsAt: new Date().toISOString(),
        isLive: true,
        sources: [
          {
            id: `${channel.id}-hls`,
            provider: 'replay',
            name: `${channel.name} · HLS Live`,
            quality: 'HD',
            embedUrl: channel.streamUrl,
            isLive: true,
          },
        ],
      },
    });
    setIsPlayerOpen(true);
  };

  const isRefreshing = liveFetching || fullReplaysFetching;

  return (
    <div className="min-h-screen w-full text-white pt-28 pb-20">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-14 space-y-6">
        {/* Top Header + Spoiler-Free Toggle + Refresh */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Sports Hub
            </h1>
            <p className="text-[14px] text-white/65 mt-1">
              Live matches, 90-minute full replays, highlights, and 24/7 sports channels.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={toggleSpoilerFreeMode}
              className={`h-10 px-4 rounded-full text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer transition-all ${
                spoilerFreeMode
                  ? 'liquid-glass-prominent text-emerald-300'
                  : 'liquid-glass text-white/80 hover:text-white'
              }`}
              title="Blur scores and hide spoiler results"
            >
              {spoilerFreeMode ? <Shield size={15} /> : <ShieldOff size={15} />}
              <span>Spoiler-Free: {spoilerFreeMode ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                refetchLive();
                refetchFullReplays();
              }}
              aria-label="Refresh sports feeds"
              className="liquid-glass w-10 h-10 rounded-full inline-flex items-center justify-center cursor-pointer text-white/80 hover:text-white"
            >
              <RefreshCw size={15} className={isRefreshing ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Clean 5-Mode Segmented Control + Search Input */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <div className="liquid-glass-dock p-1 rounded-full inline-flex items-center gap-1 overflow-x-auto scrollbar-hide max-w-full">
            <button
              type="button"
              onClick={() => setMode('live')}
              className={`h-9 px-4 rounded-full text-[13px] whitespace-nowrap inline-flex items-center gap-2 cursor-pointer transition-all ${
                mode === 'live'
                  ? 'liquid-glass-prominent font-semibold'
                  : 'text-white/75 hover:text-white font-medium'
              }`}
            >
              <Radio size={14} className="text-rose-400" />
              <span>Live Now</span>
              <span className="text-[11px] px-1.5 py-0.2 rounded-full bg-white/10 tabular-nums">
                {liveEvents.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMode('upcoming')}
              className={`h-9 px-4 rounded-full text-[13px] whitespace-nowrap inline-flex items-center gap-2 cursor-pointer transition-all ${
                mode === 'upcoming'
                  ? 'liquid-glass-prominent font-semibold'
                  : 'text-white/75 hover:text-white font-medium'
              }`}
            >
              <Calendar size={14} />
              <span>Upcoming</span>
              <span className="text-[11px] px-1.5 py-0.2 rounded-full bg-white/10 tabular-nums">
                {upcomingEvents.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMode('full-replays')}
              className={`h-9 px-4 rounded-full text-[13px] whitespace-nowrap inline-flex items-center gap-2 cursor-pointer transition-all ${
                mode === 'full-replays'
                  ? 'liquid-glass-prominent font-semibold'
                  : 'text-white/75 hover:text-white font-medium'
              }`}
            >
              <Film size={14} className="text-emerald-400" />
              <span>Full Replays (90m+)</span>
              {fullReplays.length > 0 && (
                <span className="text-[11px] px-1.5 py-0.2 rounded-full bg-white/10 tabular-nums">
                  {fullReplays.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMode('highlights')}
              className={`h-9 px-4 rounded-full text-[13px] whitespace-nowrap inline-flex items-center gap-2 cursor-pointer transition-all ${
                mode === 'highlights'
                  ? 'liquid-glass-prominent font-semibold'
                  : 'text-white/75 hover:text-white font-medium'
              }`}
            >
              <Sparkles size={14} className="text-amber-400" />
              <span>Highlights</span>
            </button>

            <button
              type="button"
              onClick={() => setMode('live-tv')}
              className={`h-9 px-4 rounded-full text-[13px] whitespace-nowrap inline-flex items-center gap-2 cursor-pointer transition-all ${
                mode === 'live-tv'
                  ? 'liquid-glass-prominent font-semibold'
                  : 'text-white/75 hover:text-white font-medium'
              }`}
            >
              <Tv size={14} className="text-sky-400" />
              <span>Live TV</span>
            </button>
          </div>

          {/* Instant Filter Search Box */}
          <div className="liquid-glass h-10 px-4 rounded-full flex items-center gap-2.5 w-full lg:w-80">
            <Search size={15} className="text-white/50 shrink-0" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={
                mode === 'live-tv'
                  ? 'Search TV channels or countries...'
                  : 'Filter by team, fighter, league, or race...'
              }
              className="bg-transparent text-[13px] text-white placeholder:text-white/45 focus:outline-none w-full"
            />
          </div>
        </div>

        {/* Pinned Favorite Teams / Leagues Bar */}
        {favoriteTeams.length > 0 && mode !== 'live-tv' && (
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide">
            <span className="text-[12px] text-white/50 font-medium inline-flex items-center gap-1 shrink-0">
              <Star size={12} className="text-amber-400 fill-amber-400" />
              Pinned:
            </span>
            {favoriteTeams.map((team) => (
              <button
                key={team}
                type="button"
                onClick={() => setSearchTerm((prev) => (prev === team ? '' : team))}
                className={`h-7 px-3 rounded-full text-[12px] inline-flex items-center gap-1.5 cursor-pointer transition-all shrink-0 ${
                  searchTerm.toLowerCase() === team.toLowerCase()
                    ? 'liquid-glass-prominent font-semibold'
                    : 'liquid-glass text-white/80 hover:text-white'
                }`}
              >
                <span>{team}</span>
              </button>
            ))}
          </div>
        )}

        {/* 2-Level Drilldown: Sport Pills + Dynamic League Chips (or TV Categories) */}
        {mode === 'live-tv' ? (
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1">
            {TV_CATEGORIES.map((cat) => {
              const active = selectedTvCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedTvCategory(cat)}
                  className={`h-9 px-4 rounded-full text-[13px] whitespace-nowrap cursor-pointer transition-all ${
                    active
                      ? 'liquid-glass-prominent font-semibold'
                      : 'liquid-glass text-white/75 hover:text-white font-medium'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2.5">
            {/* Level 1: Sport Pills */}
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1">
              {SPORT_PILLS.map((sport) => {
                const active = selectedSport === sport;
                return (
                  <button
                    key={sport}
                    type="button"
                    onClick={() => setSelectedSport(sport)}
                    className={`h-9 px-4 rounded-full text-[13px] whitespace-nowrap cursor-pointer transition-all ${
                      active
                        ? 'liquid-glass-prominent font-semibold'
                        : 'liquid-glass text-white/75 hover:text-white font-medium'
                    }`}
                  >
                    {sport}
                  </button>
                );
              })}
            </div>

            {/* Level 2: Dynamic League Chips */}
            {selectedSport !== 'All' && availableLeagues.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-1">
                {availableLeagues.map((league) => {
                  const active = selectedLeague === league;
                  return (
                    <button
                      key={league}
                      type="button"
                      onClick={() => setSelectedLeague(league)}
                      className={`h-8 px-3.5 rounded-full text-[12px] whitespace-nowrap cursor-pointer transition-all ${
                        active
                          ? 'liquid-glass-prominent font-semibold'
                          : 'liquid-glass-surface text-white/70 hover:text-white'
                      }`}
                    >
                      {league}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* CONTENT AREA */}
        {(mode === 'live' || mode === 'upcoming') && (
          <>
            {liveLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-44 rounded-[22px] bg-white/[0.04] animate-pulse"
                  />
                ))}
              </div>
            ) : filteredEvents.length === 0 ? (
              <div className="liquid-glass-surface rounded-[24px] p-12 text-center">
                <p className="text-[15px] font-medium text-white/80">
                  No {mode === 'live' ? 'live' : 'upcoming'} matches found for this filter.
                </p>
                <p className="text-[13px] text-white/50 mt-1">
                  Try switching sports or clearing your search query.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredEvents.map((ev) => {
                  const kickoff = formatLocalKickoff(ev.startsAt, nowMs);
                  const isPinned = matchesFavorite(ev.title, ev.league);
                  const pinTarget = ev.homeTeam || ev.league;
                  const displayTitle = spoilerFreeMode
                    ? stripScoreFromTitle(ev.title)
                    : ev.title;
                  const streamCount = ev.sources.length + (ev.streamedRefs?.length || 0);
                  const isBusy = resolvingId === ev.id;

                  return (
                    <div
                      key={ev.id}
                      onClick={() => handleWatchLiveEvent(ev)}
                      className="liquid-glass-surface rounded-[22px] p-4 flex flex-col justify-between gap-4 cursor-pointer hover:bg-white/[0.07] transition-all group"
                    >
                      {/* Top Meta Row */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {ev.isLive ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[11px] font-bold uppercase tracking-wider shrink-0">
                              {ev.matchClock || 'LIVE'}
                            </span>
                          ) : (
                            <span className="liquid-glass px-2.5 py-0.5 rounded-full text-[11px] font-medium text-white/80 shrink-0">
                              {kickoff.countdown}
                            </span>
                          )}
                          <span className="text-[12px] text-white/60 truncate">
                            {ev.sport} · {ev.league}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavoriteTeam(pinTarget);
                          }}
                          aria-label="Pin favorite team or league"
                          className="w-8 h-8 rounded-full inline-flex items-center justify-center hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
                        >
                          <Star
                            size={14}
                            className={
                              isPinned
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-white/40 hover:text-white/80'
                            }
                          />
                        </button>
                      </div>

                      {/* Teams / Match Title + ESPN Score Overlay */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          {ev.homeTeam && ev.awayTeam ? (
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-2">
                                {ev.homeLogo && (
                                  <img
                                    src={ev.homeLogo}
                                    alt={ev.homeTeam}
                                    className="w-5 h-5 object-contain shrink-0"
                                  />
                                )}
                                <span className="text-[14px] font-semibold text-white truncate">
                                  {ev.homeTeam}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                {ev.awayLogo && (
                                  <img
                                    src={ev.awayLogo}
                                    alt={ev.awayTeam}
                                    className="w-5 h-5 object-contain shrink-0"
                                  />
                                )}
                                <span className="text-[14px] font-semibold text-white truncate">
                                  {ev.awayTeam}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <h3 className="text-[15px] font-semibold text-white line-clamp-2 leading-snug">
                              {displayTitle}
                            </h3>
                          )}
                        </div>

                        {ev.liveScore && (
                          <div
                            className={`liquid-glass px-3 py-1.5 rounded-[14px] text-[15px] font-bold tabular-nums shrink-0 transition-all ${
                              spoilerFreeMode ? 'blur-sm select-none opacity-60' : ''
                            }`}
                          >
                            {ev.liveScore}
                          </div>
                        )}
                      </div>

                      {/* Bottom Footer Row */}
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                        <div className="flex items-center gap-3 text-[12px] text-white/55 tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Clock size={12} />
                            {kickoff.label}
                          </span>
                          {typeof ev.viewers === 'number' && ev.viewers > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <Users size={12} />
                              {ev.viewers.toLocaleString()}
                            </span>
                          )}
                        </div>

                        <span className="liquid-glass-prominent h-8 px-3.5 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5">
                          {isBusy ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <Play size={12} className="fill-current" />
                          )}
                          <span>
                            {streamCount > 0 ? `Watch (${streamCount})` : 'Open'}
                          </span>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {(mode === 'full-replays' || mode === 'highlights') && (
          <>
            {(mode === 'full-replays' ? fullReplaysLoading : highlightsLoading) ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="aspect-[16/11] rounded-[20px] bg-white/[0.04] animate-pulse"
                  />
                ))}
              </div>
            ) : filteredReplays.length === 0 ? (
              <div className="liquid-glass-surface rounded-[24px] p-12 text-center">
                <p className="text-[15px] font-medium text-white/80">
                  No {mode === 'full-replays' ? 'full-match replays' : 'highlights'} matched your filter.
                </p>
                <p className="text-[13px] text-white/50 mt-1">
                  Select &ldquo;All&rdquo; sports or click Refresh to fetch the latest uploads.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {filteredReplays.map((item) => {
                  const isBusy = resolvingId === item.id;
                  const isPinned = matchesFavorite(item.title, item.league);
                  const displayTitle = spoilerFreeMode
                    ? stripScoreFromTitle(item.title)
                    : item.title;

                  return (
                    <div
                      key={item.id}
                      onClick={() => handleWatchReplay(item)}
                      className="liquid-glass-surface rounded-[20px] overflow-hidden flex flex-col justify-between cursor-pointer group hover:bg-white/[0.07] transition-all"
                    >
                      {/* 16:9 Thumbnail */}
                      <div className="relative aspect-video w-full bg-gradient-to-br from-slate-800/80 to-zinc-950 overflow-hidden">
                        {item.thumbnailUrl ? (
                          <img
                            src={item.thumbnailUrl}
                            alt={displayTitle}
                            loading="lazy"
                            className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ${
                              spoilerFreeMode ? 'blur-md scale-105' : ''
                            }`}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-white/25 text-[12px] font-semibold uppercase tracking-widest">
                            {item.sport}
                          </div>
                        )}

                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                        {/* Format Pill (FULL MATCH vs HIGHLIGHTS) */}
                        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                          {item.format === 'full-match' ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/25 backdrop-blur-md text-emerald-200 text-[10px] font-bold uppercase tracking-wider">
                              Full Match
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/25 backdrop-blur-md text-amber-200 text-[10px] font-bold uppercase tracking-wider">
                              Highlights
                            </span>
                          )}
                        </div>

                        {/* Pin Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavoriteTeam(item.league || item.sport);
                          }}
                          aria-label="Pin league"
                          className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/45 backdrop-blur-md inline-flex items-center justify-center cursor-pointer"
                        >
                          <Star
                            size={13}
                            className={
                              isPinned
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-white/65 hover:text-white'
                            }
                          />
                        </button>

                        {/* Center Play / Resolving Indicator */}
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div
                            className={`liquid-glass-prominent w-11 h-11 rounded-full flex items-center justify-center transition-opacity ${
                              isBusy ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                            }`}
                          >
                            {isBusy ? (
                              <Loader2 size={18} className="animate-spin" />
                            ) : (
                              <Play size={17} className="fill-current ml-0.5" />
                            )}
                          </div>
                        </div>

                        {/* Bottom League Overlay */}
                        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-white/90 truncate">
                            {item.sport} · {item.league}
                          </span>
                          <span className="text-[10px] text-white/65 shrink-0">
                            {item.sourceSite}
                          </span>
                        </div>
                      </div>

                      {/* Card Body */}
                      <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                        <h3 className="text-[14px] font-semibold text-white line-clamp-2 leading-snug">
                          {displayTitle}
                        </h3>

                        <div className="flex items-center justify-between text-[11px] text-white/55 tabular-nums pt-1">
                          <span>{formatReplayDate(item.publishedAt)}</span>
                          <span className="text-white/75 font-medium">
                            {isBusy ? 'Resolving segments...' : 'Watch Replay'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {mode === 'live-tv' && (
          <>
            {tvLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {Array.from({ length: 10 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-32 rounded-[20px] bg-white/[0.04] animate-pulse"
                  />
                ))}
              </div>
            ) : filteredChannels.length === 0 ? (
              <div className="liquid-glass-surface rounded-[24px] p-12 text-center">
                <p className="text-[15px] font-medium text-white/80">
                  No Live TV channels matched your filter.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {filteredChannels.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => handleWatchLiveTv(ch)}
                    className="liquid-glass-surface rounded-[20px] p-4 flex flex-col justify-between gap-3 text-left cursor-pointer hover:bg-white/[0.07] transition-all group"
                  >
                    <div className="flex items-center justify-between gap-2">
                      {ch.logo ? (
                        <img
                          src={ch.logo}
                          alt={ch.name}
                          loading="lazy"
                          className="h-9 max-w-[110px] object-contain"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-[12px] font-bold">
                          TV
                        </div>
                      )}
                      <span className="liquid-glass px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase">
                        {ch.country}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-[14px] font-semibold text-white truncate group-hover:text-sky-300 transition-colors">
                        {ch.name}
                      </h3>
                      <p className="text-[11px] text-white/55 truncate mt-0.5">
                        {ch.categories.join(' · ')} · HLS 24/7
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default SportsLivePage;