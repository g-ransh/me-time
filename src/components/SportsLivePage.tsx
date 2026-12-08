import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Radio, Play, Search, Trophy, Clock, Tv, Users } from 'lucide-react';
import { SportEvent, SportsSnapshot } from '../types';
import { useStore } from '../store/useStore';
import { GlassButton } from './ui/GlassButton';
import { fetchPublicSportsDirect } from '../lib/sportsClient';

const SportsLivePage: React.FC = () => {
  const { setPlayerMedia, setIsPlayerOpen, addToast } = useStore();

  const [snapshot, setSnapshot] = useState<SportsSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'live' | 'upcoming'>('all');
  const [query, setQuery] = useState<string>('');

  useEffect(() => {
    let active = true;
    let eventSource: EventSource | null = null;

    const loadSports = async () => {
      try {
        const res = await fetch('/api/sports');
        if (res.ok) {
          const data = (await res.json()) as SportsSnapshot;
          if (active && data && Array.isArray(data.events)) {
            setSnapshot(data);
            setIsLoading(false);

            eventSource = new EventSource('/api/sports/events');
            eventSource.addEventListener('sports_update', (event: MessageEvent) => {
              if (!active) return;
              try {
                const updated = JSON.parse(event.data) as SportsSnapshot;
                setSnapshot(updated);
              } catch {
                // Ignore malformed SSE frame
              }
            });
            return;
          }
        }
      } catch {
        // Express backend unreachable; fall through to direct public aggregator
      }

      const directSnapshot = await fetchPublicSportsDirect();
      if (active) {
        setSnapshot(directSnapshot);
        setIsLoading(false);
      }
    };

    void loadSports();

    return () => {
      active = false;
      if (eventSource) eventSource.close();
    };
  }, []);

  const categories = useMemo(() => {
    const base = ['All', 'Football', 'Basketball', 'Wrestling', 'Combat Sports', 'Motorsport', 'Cricket'];
    const dynamic = snapshot?.categories || [];
    return Array.from(new Set([...base, ...dynamic]));
  }, [snapshot]);

  const filteredEvents = useMemo(() => {
    const events = snapshot?.events || [];
    return events.filter((ev) => {
      if (selectedCategory !== 'All' && ev.sport.toLowerCase() !== selectedCategory.toLowerCase()) {
        return false;
      }
      if (statusFilter === 'live' && !ev.isLive) return false;
      if (statusFilter === 'upcoming' && ev.isLive) return false;
      if (query.trim().length > 0) {
        const q = query.toLowerCase();
        const matchTitle = ev.title.toLowerCase().includes(q);
        const matchLeague = ev.league.toLowerCase().includes(q);
        const matchSport = ev.sport.toLowerCase().includes(q);
        if (!matchTitle && !matchLeague && !matchSport) return false;
      }
      return true;
    });
  }, [snapshot, selectedCategory, statusFilter, query]);

  const liveCount = snapshot?.liveEvents.length ?? 0;

  const handleWatchEvent = (ev: SportEvent) => {
    if (!ev.sources || ev.sources.length === 0) {
      addToast('Stream starting soon. Check back near kickoff.', 'info');
      return;
    }
    setPlayerMedia({
      id: Date.now(),
      type: 'sports',
      sportEvent: ev,
      initialSourceIndex: 0,
    });
    setIsPlayerOpen(true);
  };

  const formatStartTime = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return 'Scheduled';
    }
  };

  return (
    <div className="min-h-screen bg-[#070708] text-[#FAFAFA] pt-28 pb-24 px-6 md:px-16 max-w-[1400px] mx-auto antialiased">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-red-600/15 border border-red-500/30 text-red-400 text-xs font-semibold tracking-wide uppercase mb-3">
            <Radio size={14} className="animate-pulse" />
            <span>{liveCount} Live Broadcast{liveCount === 1 ? '' : 's'} Active</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white">
            Sports Live
          </h1>
          <p className="text-sm text-[#A1A1AA] mt-1">
            Real-time match feeds across Football, Basketball, Wrestling, Combat Sports, and Motorsport.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A1A1AA]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search team or league..."
              aria-label="Search live sports"
              className="pl-9 pr-4 py-2 rounded-md bg-[#18181B] border border-[#27272A] text-sm text-white placeholder-[#71717A] focus:outline-none focus:border-red-500 w-60"
            />
          </div>

          <div className="flex items-center bg-[#18181B] border border-[#27272A] rounded-md p-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'live', label: 'Live Now' },
                { id: 'upcoming', label: 'Upcoming' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-red-600 text-white'
                    : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-8 border-b border-[#27272A] scrollbar-none">
        {categories.map((cat) => {
          const isSelected = selectedCategory.toLowerCase() === cat.toLowerCase();
          return (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-md text-xs font-semibold tracking-wide whitespace-nowrap transition-colors cursor-pointer border ${
                isSelected
                  ? 'bg-white text-[#09090B] border-white'
                  : 'bg-[#18181B] text-[#A1A1AA] border-[#27272A] hover:text-white hover:border-[#3F3F46]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-56 rounded-lg bg-[#18181B] border border-[#27272A] animate-pulse p-5 flex flex-col justify-between"
            >
              <div className="flex justify-between">
                <div className="h-4 w-24 bg-[#27272A] rounded" />
                <div className="h-4 w-16 bg-[#27272A] rounded" />
              </div>
              <div className="h-6 w-3/4 bg-[#27272A] rounded" />
              <div className="h-9 w-full bg-[#27272A] rounded-md" />
            </div>
          ))}
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="rounded-lg bg-[#18181B] border border-[#27272A] p-12 text-center">
          <Trophy size={32} className="mx-auto text-[#71717A] mb-3" />
          <h2 className="text-lg font-semibold text-white mb-1">No matches found</h2>
          <p className="text-sm text-[#A1A1AA] mb-4">
            There are no streams matching your active sport or status filter right now.
          </p>
          <button
            onClick={() => {
              setSelectedCategory('All');
              setStatusFilter('all');
              setQuery('');
            }}
            className="px-4 py-2 rounded-md bg-red-600 hover:bg-red-500 text-white text-xs font-semibold cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredEvents.map((ev) => {
            const hasStream = ev.sources.length > 0;
            return (
              <motion.article
                key={ev.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-lg bg-[#18181B] border border-[#27272A] hover:border-[#3F3F46] overflow-hidden flex flex-col justify-between transition-colors"
              >
                <div className="relative p-5">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                      <Trophy size={13} className="text-red-500" />
                      {ev.sport} · {ev.league}
                    </span>

                    {ev.isLive ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-red-600/20 text-red-400 text-[11px] font-bold uppercase">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping" />
                        LIVE
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#27272A] text-[#A1A1AA] text-[11px] font-medium">
                        <Clock size={11} />
                        {formatStartTime(ev.startsAt)}
                      </span>
                    )}
                  </div>

                  {(ev.homeLogo || ev.awayLogo) && (
                    <div className="flex items-center gap-4 mb-3">
                      {ev.homeLogo && (
                        <img
                          src={ev.homeLogo}
                          alt={ev.homeTeam || 'Home team'}
                          className="w-10 h-10 object-contain rounded-md bg-black/30 p-1"
                        />
                      )}
                      {ev.awayLogo && (
                        <img
                          src={ev.awayLogo}
                          alt={ev.awayTeam || 'Away team'}
                          className="w-10 h-10 object-contain rounded-md bg-black/30 p-1"
                        />
                      )}
                    </div>
                  )}

                  <h3 className="text-base font-bold text-white leading-snug line-clamp-2">
                    {ev.title}
                  </h3>

                  <div className="flex items-center gap-4 mt-3 text-xs text-[#A1A1AA]">
                    <span className="inline-flex items-center gap-1">
                      <Tv size={13} />
                      {ev.sources.length} {ev.sources.length === 1 ? 'Server' : 'Servers'}
                    </span>
                    {typeof ev.viewers === 'number' && ev.viewers > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Users size={13} />
                        {ev.viewers.toLocaleString()} watching
                      </span>
                    )}
                  </div>
                </div>

                <div className="px-5 pb-5 pt-2">
                  <GlassButton
                    variant="text"
                    onClick={() => handleWatchEvent(ev)}
                    className={`w-full !h-10 !rounded-md text-xs font-semibold justify-center ${
                      hasStream
                        ? '!bg-red-600 hover:!bg-red-500 text-white'
                        : '!bg-[#27272A] text-[#A1A1AA]'
                    }`}
                  >
                    <Play size={14} className="fill-current mr-2" />
                    <span>{hasStream ? 'Watch Stream' : 'Starting Soon'}</span>
                  </GlassButton>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default SportsLivePage;