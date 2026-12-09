import React, { useEffect, useState } from 'react';
import { Play, Tv, Film } from 'lucide-react';
import {
  getBackdropUrl,
  getPosterUrl,
  getMovieDetails,
  getTVDetails,
  getTitle,
  getReleaseYear,
} from '../lib/tmdb';
import { useStore } from '../store/useStore';

interface ContinueWatchingCardProps {
  entry: any;
}

const ContinueWatchingCard: React.FC<ContinueWatchingCardProps> = ({ entry }) => {
  const { setPlayerMedia, setIsPlayerOpen } = useStore();

  const rawMovie = entry?.movie || entry || {};
  const mediaId: number = Number(entry?.id || rawMovie?.id);
  const isTV: boolean =
    entry?.type === 'tv' ||
    rawMovie?.media_type === 'tv' ||
    Boolean(entry?.season) ||
    Boolean(rawMovie?.first_air_date || rawMovie?.name);

  const [hydrated, setHydrated] = useState<any>(rawMovie);

  useEffect(() => {
    setHydrated(entry?.movie || entry || {});
  }, [entry]);

  useEffect(() => {
    if (!mediaId) return;
    const hasImage = Boolean(hydrated?.backdrop_path || hydrated?.poster_path);
    const hasName = Boolean(hydrated?.title || hydrated?.name);
    if (hasImage && hasName) return;

    let cancelled = false;
    (isTV ? getTVDetails(mediaId) : getMovieDetails(mediaId))
      .then((detail) => {
        if (!cancelled && detail) {
          setHydrated((prev: any) => ({
            ...prev,
            ...detail,
            media_type: isTV ? 'tv' : 'movie',
          }));
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [mediaId, isTV, hydrated?.backdrop_path, hydrated?.poster_path, hydrated?.title, hydrated?.name]);

  const title = getTitle(hydrated);
  const year = getReleaseYear(hydrated);
  const thumb =
    getBackdropUrl(hydrated?.backdrop_path, 'w780') ||
    getPosterUrl(hydrated?.poster_path, 'w500');

  const season = entry?.season || 1;
  const episode = entry?.episode || 1;

  const handleResume = () => {
    setPlayerMedia({
      id: mediaId,
      type: isTV ? 'tv' : 'movie',
      season,
      episode,
      movie: {
        ...hydrated,
        id: mediaId,
        media_type: isTV ? 'tv' : 'movie',
      },
    });
    setIsPlayerOpen(true);
  };

  return (
    <div
      onClick={handleResume}
      className="w-[265px] sm:w-[300px] shrink-0 group cursor-pointer active:scale-[0.98] transition-transform select-none"
    >
      <div className="apple-concentric-frame relative aspect-video overflow-hidden">
        {thumb ? (
          <img
            src={thumb}
            alt={title}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-white/[0.04] text-white/40">
            {isTV ? <Tv size={24} /> : <Film size={24} />}
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />

        {/* Hover Play Pill */}
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          <div className="liquid-glass-prominent w-11 h-11 rounded-full flex items-center justify-center">
            <Play size={16} className="fill-current translate-x-[1px]" />
          </div>
        </div>

        {/* Bottom-Left Progress / Episode Pill */}
        <span className="liquid-glass absolute bottom-2.5 left-2.5 px-3 py-0.5 rounded-full text-[11px] font-medium text-white tabular-nums">
          {isTV ? `S${season} · E${episode}` : 'Continue Movie'}
        </span>
      </div>

      <h3 className="text-[14px] font-medium text-white/95 truncate mt-2.5 px-0.5 group-hover:text-white">
        {title}
      </h3>
      <p className="text-[12px] text-white/55 truncate mt-0.5 px-0.5 tabular-nums">
        {isTV
          ? `Season ${season}, Episode ${episode}${year ? ` • ${year}` : ''}`
          : year
            ? `${year} • movie`
            : 'movie'}
      </p>
    </div>
  );
};

export default ContinueWatchingCard;