import React, { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import {
  getBackdropUrl,
  getPosterUrl,
  getMovieDetails,
  getTVDetails,
  getTitle,
  getReleaseYear,
} from '../lib/tmdb';
import { ContinueWatchingItem, useStore } from '../store/useStore';
import { Movie } from '../types';

interface ContinueWatchingCardProps {
  entry: ContinueWatchingItem;
}

const ContinueWatchingCard: React.FC<ContinueWatchingCardProps> = ({ entry }) => {
  const { setPlayerMedia, setIsPlayerOpen } = useStore();

  const isAnime = entry.type === 'anime';
  const isTV =
    entry.type === 'tv' ||
    entry.movie?.media_type === 'tv' ||
    Boolean(entry.season);

  const [hydrated, setHydrated] = useState<Partial<Movie>>(entry.movie || {});

  useEffect(() => {
    setHydrated(entry.movie || {});
  }, [entry]);

  useEffect(() => {
    if (isAnime || !entry.id) return;
    const hasImage = Boolean(
      hydrated?.backdrop_path ||
        hydrated?.poster_path ||
        entry.backdrop_path ||
        entry.poster_path
    );
    const hasName = Boolean(hydrated?.title || hydrated?.name || entry.title);
    if (hasImage && hasName) return;

    let cancelled = false;
    (isTV ? getTVDetails(entry.id) : getMovieDetails(entry.id))
      .then((detail) => {
        if (!cancelled && detail) {
          setHydrated((prev) => ({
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
  }, [
    isAnime,
    entry.id,
    isTV,
    hydrated?.backdrop_path,
    hydrated?.poster_path,
    entry.backdrop_path,
    entry.poster_path,
    hydrated?.title,
    hydrated?.name,
    entry.title,
  ]);

  const displayTitle =
    entry.title || getTitle(hydrated as Movie) || 'Untitled';
  const year = getReleaseYear(hydrated as Movie);

  const rawThumb =
    hydrated?.backdrop_path ||
    entry.backdrop_path ||
    hydrated?.poster_path ||
    entry.poster_path ||
    '';
  const thumb = rawThumb.startsWith('http')
    ? rawThumb
    : getBackdropUrl(rawThumb, 'w780') || getPosterUrl(rawThumb, 'w500');

  const season = entry.season || 1;
  const episode = entry.episode || 1;

  const handleResume = () => {
    if (isAnime) {
      setPlayerMedia({
        id: entry.id,
        type: 'anime',
        title: displayTitle,
        anilistId: entry.id,
        episode,
        posterUrl: thumb || undefined,
        startAt: entry.watchedSeconds,
      });
      setIsPlayerOpen(true);
      return;
    }

    setPlayerMedia({
      id: entry.id,
      type: isTV ? 'tv' : 'movie',
      title: displayTitle,
      season: isTV ? season : undefined,
      episode: isTV ? episode : undefined,
      startAt: entry.watchedSeconds,
      movie: {
        ...(hydrated as Movie),
        id: entry.id,
        title: displayTitle,
        name: displayTitle,
        media_type: isTV ? 'tv' : 'movie',
      },
    });
    setIsPlayerOpen(true);
  };

  return (
    <div
      onClick={handleResume}
      className="w-[268px] sm:w-[300px] shrink-0 group cursor-pointer active:scale-[0.98] transition-transform select-none"
    >
      <div className="apple-concentric-frame relative aspect-video overflow-hidden">
        {thumb ? (
          <img
            src={thumb}
            alt={displayTitle}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-white/[0.04] text-white/40 text-[13px] font-medium px-4 text-center">
            {displayTitle}
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />

        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          <div className="liquid-glass-prominent w-11 h-11 rounded-full flex items-center justify-center">
            <Play size={16} className="fill-current translate-x-[1px]" />
          </div>
        </div>

        <span className="liquid-glass absolute bottom-3 left-3 px-3 py-0.5 rounded-full text-[11px] font-medium text-white tabular-nums">
          {isAnime
            ? `Ep ${episode}`
            : isTV
              ? `S${season} · E${episode}`
              : 'Resume'}
        </span>

        {typeof entry.progressPercent === 'number' && entry.progressPercent > 0 && (
          <div className="absolute bottom-0 inset-x-0 h-[3px] bg-white/20">
            <div
              className="h-full bg-white rounded-full"
              style={{ width: `${entry.progressPercent}%` }}
            />
          </div>
        )}
      </div>

      <h3 className="text-[14px] font-semibold text-white/95 truncate mt-2.5 px-0.5 group-hover:text-white">
        {displayTitle}
      </h3>
      <p className="text-[12px] text-white/50 truncate mt-0.5 px-0.5 tabular-nums">
        {isAnime
          ? `Anime · Episode ${episode}`
          : isTV
            ? `Season ${season} · Episode ${episode}${year ? ` · ${year}` : ''}`
            : year
              ? `${year} · Movie`
              : 'Movie'}
      </p>
    </div>
  );
};

export default ContinueWatchingCard;