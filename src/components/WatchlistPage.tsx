import React, { useState, useMemo, useEffect } from 'react';
import { Trash2, Bookmark } from 'lucide-react';
import { useStore } from '../store/useStore';
import { getBackdropUrl } from '../lib/tmdb';
import MediaCard from './MediaCard';
import ContinueWatchingCard from './ContinueWatchingCard';

type ListFilter = 'all' | 'movie' | 'tv';

const WatchlistPage: React.FC = () => {
  const {
    watchlist,
    removeFromWatchlist,
    continueWatching,
    setActiveTab,
  } = useStore();

  const [filter, setFilter] = useState<ListFilter>('all');

  const filteredWatchlist = useMemo(() => {
    return watchlist.filter((item) => {
      const isTV =
        item.media_type === 'tv' ||
        (!item.media_type && ('first_air_date' in item || 'name' in item));
      if (filter === 'movie') return !isTV;
      if (filter === 'tv') return isTV;
      return true;
    });
  }, [watchlist, filter]);

  useEffect(() => {
    const featured =
      watchlist.find((w) => Boolean(w.backdrop_path)) ||
      continueWatching.map((c: any) => c.movie || c).find((m: any) => Boolean(m?.backdrop_path));
    if (featured?.backdrop_path) {
      window.dispatchEvent(
        new CustomEvent('metime:ambient', {
          detail: getBackdropUrl(featured.backdrop_path, 'w780'),
        })
      );
    }
  }, [watchlist, continueWatching]);

  return (
    <div className="min-h-screen text-white pt-28 pb-16">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-14">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">My List</h1>
            <p className="text-[13px] text-white/60 mt-1 tabular-nums">
              {watchlist.length} saved {watchlist.length === 1 ? 'title' : 'titles'}
            </p>
          </div>

          <div className="liquid-glass-dock inline-flex items-center p-1 rounded-full self-start">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'movie', label: 'Movies' },
                { id: 'tv', label: 'Series' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-4 py-1.5 rounded-full text-[13px] cursor-pointer transition-all ${
                  filter === tab.id
                    ? 'liquid-glass-prominent font-semibold'
                    : 'text-white/75 hover:text-white font-medium'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {continueWatching.length > 0 && (
          <div className="mb-10">
            <h2 className="font-display text-[18px] font-semibold text-white mb-4">
              Continue Watching
            </h2>
            <div className="flex items-start gap-4 overflow-x-auto scrollbar-hide pb-2">
              {continueWatching.map((entry: any, idx: number) => (
                <ContinueWatchingCard
                  key={`cw-${entry?.id || entry?.movie?.id || idx}-${entry?.season || 0}-${entry?.episode || 0}`}
                  entry={entry}
                />
              ))}
            </div>
          </div>
        )}

        {filteredWatchlist.length === 0 ? (
          <div className="liquid-glass-surface rounded-[28px] py-16 px-6 text-center max-w-lg mx-auto">
            <div className="liquid-glass w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4 text-white/80">
              <Bookmark size={20} />
            </div>
            <h2 className="text-[17px] font-semibold text-white mb-1.5">Your List Is Empty</h2>
            <p className="text-[13px] text-white/60 mb-6">
              Save movies and series while browsing to build your personal queue.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('genres')}
              className="liquid-glass-prominent px-6 py-2.5 rounded-full text-[13px] cursor-pointer"
            >
              Browse Catalog
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-7">
            {filteredWatchlist.map((item) => (
              <div key={item.id} className="relative group/saved">
                <MediaCard movie={item} fluid />
                <button
                  type="button"
                  onClick={() => removeFromWatchlist(item.id)}
                  aria-label="Remove from list"
                  title="Remove from list"
                  className="liquid-glass absolute top-2.5 left-2.5 z-30 w-9 h-9 rounded-full text-white/85 hover:text-red-400 opacity-0 group-hover/saved:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default WatchlistPage;