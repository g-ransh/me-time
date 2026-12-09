import React, { useState, useEffect, useMemo } from 'react';
import { Radio, Play, RefreshCw, Tv } from 'lucide-react';
import { fetchPublicSportsDirect } from '../lib/sportsClient';
import { SportEvent } from '../types';
import { useStore } from '../store/useStore';

const SportsLivePage: React.FC = () => {
  const [events, setEvents] = useState<SportEvent[]>([]);
  const [selectedSport, setSelectedSport] = useState<string>('All');
  const [liveOnly, setLiveOnly] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  const { setPlayerMedia, setIsPlayerOpen } = useStore();

  const loadSports = async () => {
    setLoading(true);
    try {
      const snapshot = await fetchPublicSportsDirect();
      setEvents(snapshot.events || []);
    } catch {
      setEvents([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSports();
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    events.forEach((ev) => {
      if (ev.sport) set.add(ev.sport);
    });
    return Array.from(set);
  }, [events]);

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (liveOnly && !ev.isLive) return false;
      if (selectedSport !== 'All' && ev.sport.toLowerCase() !== selectedSport.toLowerCase()) {
        return false;
      }
      return true;
    });
  }, [events, selectedSport, liveOnly]);

  const formatKickoff = (iso: string) => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return 'Scheduled';
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-white pt-24 pb-12">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                Sports
              </h1>
              <span className="liquid-glass inline-flex items-center px-3 py-0.5 rounded-full text-[11px] font-semibold text-red-400 tabular-nums">
                {events.filter((e) => e.isLive).length} LIVE
              </span>
            </div>
            <p className="text-[13px] text-zinc-400 mt-1">
              Live football, basketball, wrestling, MMA, cricket, and global sports feeds.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLiveOnly((v) => !v)}
              className={`px-4 py-1.5 rounded-full text-[13px] cursor-pointer transition-all ${
                liveOnly
                  ? 'liquid-glass-prominent font-semibold'
                  : 'liquid-glass text-zinc-200 font-medium'
              }`}
            >
              Live Now Only
            </button>

            <button
              type="button"
              onClick={loadSports}
              aria-label="Refresh streams"
              className="liquid-glass w-9 h-9 rounded-full flex items-center justify-center cursor-pointer"
            >
              <RefreshCw size={15} />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-6">
          {categories.map((sport) => {
            const active = selectedSport === sport;
            return (
              <button
                key={sport}
                type="button"
                onClick={() => setSelectedSport(sport)}
                className={`px-4 py-1.5 rounded-full text-[13px] whitespace-nowrap cursor-pointer transition-all ${
                  active
                    ? 'liquid-glass-prominent font-semibold'
                    : 'liquid-glass text-zinc-300 hover:text-white font-medium'
                }`}
              >
                {sport}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-7">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i}>
                <div className="aspect-video rounded-[22px] bg-[#141418] border border-white/[0.08]" />
                <div className="h-4 w-3/4 bg-[#141418] rounded-full mt-2.5" />
                <div className="h-3 w-1/2 bg-[#141418] rounded-full mt-1.5" />
              </div>
            ))}
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="liquid-glass-surface rounded-[28px] py-16 px-6 text-center max-w-md mx-auto">
            <Radio size={24} className="mx-auto mb-3 text-zinc-400" />
            <h2 className="text-[16px] font-semibold text-white mb-1">No Matches Scheduled</h2>
            <p className="text-[13px] text-zinc-400">
              Switch categories or disable Live Now Only to view all upcoming broadcasts.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-7">
            {filteredEvents.map((event) => {
              const hasSources = event.sources && event.sources.length > 0;
              return (
                <div
                  key={event.id}
                  onClick={() => {
                    if (!hasSources) return;
                    setPlayerMedia({
                      id: Date.now(),
                      type: 'sports',
                      sportEvent: event,
                      initialSourceIndex: 0,
                    });
                    setIsPlayerOpen(true);
                  }}
                  className={`group select-none transition-transform ${
                    hasSources ? 'cursor-pointer active:scale-[0.98]' : 'opacity-70 cursor-not-allowed'
                  }`}
                >
                  <div className="apple-concentric-frame relative aspect-video overflow-hidden">
                    {event.posterUrl ? (
                      <img
                        src={event.posterUrl}
                        alt={event.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#141418] to-[#09090b] p-4">
                        {event.homeLogo || event.awayLogo ? (
                          <div className="flex items-center gap-4">
                            {event.homeLogo && (
                              <img
                                src={event.homeLogo}
                                alt={event.homeTeam || ''}
                                className="w-11 h-11 object-contain"
                              />
                            )}
                            <span className="text-xs font-bold text-zinc-500">VS</span>
                            {event.awayLogo && (
                              <img
                                src={event.awayLogo}
                                alt={event.awayTeam || ''}
                                className="w-11 h-11 object-contain"
                              />
                            )}
                          </div>
                        ) : (
                          <Tv size={26} className="text-zinc-600" />
                        )}
                      </div>
                    )}

                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30" />

                    {event.isLive ? (
                      <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-red-600 text-white text-[11px] font-bold tracking-wide uppercase">
                        LIVE
                      </span>
                    ) : (
                      <span className="liquid-glass absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-zinc-100 text-[11px] font-medium tabular-nums">
                        {formatKickoff(event.startsAt)}
                      </span>
                    )}

                    <span className="liquid-glass absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium text-zinc-100">
                      {event.sport}
                    </span>

                    <span className="liquid-glass absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] text-zinc-200 tabular-nums">
                      {hasSources
                        ? `${event.sources.length} Stream${event.sources.length > 1 ? 's' : ''}`
                        : 'Stream Soon'}
                    </span>

                    {hasSources && (
                      <div className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <div className="liquid-glass-prominent w-12 h-12 rounded-full flex items-center justify-center">
                          <Play size={18} className="fill-current translate-x-[1px]" />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-2.5 px-0.5">
                    <h3 className="text-[14px] font-medium text-zinc-100 truncate group-hover:text-white">
                      {event.title}
                    </h3>
                    <span className="liquid-glass shrink-0 px-2.5 py-0.5 rounded-full text-[11px] text-zinc-300 max-w-[115px] truncate">
                      {event.league}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default SportsLivePage;