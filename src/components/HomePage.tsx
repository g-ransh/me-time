import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  getTrending,
  getPopularMovies,
  getTopRatedMovies,
  getPopularTV,
  getTopRatedTV,
  getNowPlaying,
} from '../lib/tmdb';
import { Movie } from '../types';
import { useStore } from '../store/useStore';
import HeroBanner from './HeroBanner';
import MediaRow from './MediaRow';

const HomePage: React.FC = () => {
  const { continueWatching, setActiveTab } = useStore();

  const { data: trending } = useQuery({
    queryKey: ['trending', 'all', 'week'],
    queryFn: () => getTrending('all', 'week'),
  });
  const { data: popularMovies } = useQuery({
    queryKey: ['movies', 'popular'],
    queryFn: () => getPopularMovies(1),
  });
  const { data: topRatedMovies } = useQuery({
    queryKey: ['movies', 'top_rated'],
    queryFn: () => getTopRatedMovies(1),
  });
  const { data: nowPlaying } = useQuery({
    queryKey: ['movies', 'now_playing'],
    queryFn: () => getNowPlaying(1),
  });
  const { data: popularTV } = useQuery({
    queryKey: ['tv', 'popular'],
    queryFn: () => getPopularTV(1),
  });
  const { data: topRatedTV } = useQuery({
    queryKey: ['tv', 'top_rated'],
    queryFn: () => getTopRatedTV(1),
  });

  const continueMovies: Movie[] = continueWatching
    .map((c) => c.movie)
    .filter((m): m is Movie => Boolean(m));

  return (
    <div className="w-full bg-transparent pb-20">
      <HeroBanner movies={trending?.results || []} />

      {/* Seamless Overlap into Cosine-Dissolved Hero Base */}
      <div className="relative z-20 -mt-10 space-y-10">
        {/* ShuttleTV-Style Announcement Strip */}
        <div className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14">
          <div className="liquid-glass-surface rounded-[18px] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-[13px] text-white/85">
              <span className="px-2 py-0.5 rounded-[6px] bg-white text-[#07090d] font-bold text-[11px] tracking-tight">
                metime
              </span>
              <span>
                Instant HD Movies, Series, Anime &amp; Live Sports with multi-server playback.
              </span>
            </div>
            <div className="flex items-center gap-4 text-[12px] font-medium text-white/70">
              <button
                type="button"
                onClick={() => setActiveTab('anime')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Explore Anime →
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('sports')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Watch Live Sports →
              </button>
            </div>
          </div>
        </div>

        {continueMovies.length > 0 && (
          <MediaRow title="Continue Watching" movies={continueMovies} />
        )}

        <MediaRow
          title="Trending Now"
          movies={trending?.results || []}
          showRank
        />

        <MediaRow
          title="Popular Movies"
          movies={(popularMovies?.results || []).map((m: Movie) => ({
            ...m,
            media_type: 'movie',
          }))}
        />

        <MediaRow
          title="In Theaters"
          movies={(nowPlaying?.results || []).map((m: Movie) => ({
            ...m,
            media_type: 'movie',
          }))}
        />

        <MediaRow
          title="Popular Series"
          movies={(popularTV?.results || []).map((s: Movie) => ({
            ...s,
            media_type: 'tv',
          }))}
        />

        <MediaRow
          title="Top Rated Movies"
          movies={(topRatedMovies?.results || []).map((m: Movie) => ({
            ...m,
            media_type: 'movie',
          }))}
        />

        <MediaRow
          title="Critically Acclaimed Series"
          movies={(topRatedTV?.results || []).map((s: Movie) => ({
            ...s,
            media_type: 'tv',
          }))}
        />
      </div>
    </div>
  );
};

export default HomePage;