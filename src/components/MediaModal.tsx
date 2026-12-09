import React, { useEffect, useState } from 'react';
import { X, Play, Plus, Check, Film, Clock } from 'lucide-react';
import { useStore } from '../store/useStore';
import {
  getMovieDetails,
  getTVDetails,
  getTVSeasonDetails,
  getMediaLogo,
  getBackdropUrl,
  getPosterUrl,
  getTitle,
  getReleaseYear,
  formatMediaRatings,
  TVEpisodeItem,
} from '../lib/tmdb';
import { Movie, MovieDetails } from '../types';
import BrandBadges from './BrandBadges';

const LOGO_BASE = 'https://image.tmdb.org/t/p/w500';

const MediaModal: React.FC = () => {
  const {
    isModalOpen,
    setIsModalOpen,
    selectedMedia,
    setSelectedMedia,
    addToWatchlist,
    removeFromWatchlist,
    isInWatchlist,
    setPlayerMedia,
    setIsPlayerOpen,
  } = useStore();

  const [details, setDetails] = useState<MovieDetails | null>(null);
  const [logoPath, setLogoPath] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showTrailer, setShowTrailer] = useState(false);

  const [selectedSeason, setSelectedSeason] = useState<number>(1);
  const [episodes, setEpisodes] = useState<TVEpisodeItem[]>([]);
  const [loadingEpisodes, setLoadingEpisodes] = useState(false);

  const mediaType: 'tv' | 'movie' =
    selectedMedia?.media_type === 'tv' ||
    Boolean(
      selectedMedia &&
        ('first_air_date' in selectedMedia ||
          'name' in selectedMedia ||
          'number_of_seasons' in selectedMedia)
    )
      ? 'tv'
      : 'movie';

  useEffect(() => {
    if (!selectedMedia || !isModalOpen) return;
    let cancelled = false;
    setDetails(null);
    setLogoPath(null);
    setShowTrailer(false);
    setSelectedSeason(1);
    setEpisodes([]);
    setLoading(true);

    getMediaLogo(mediaType, selectedMedia.id).then((path) => {
      if (!cancelled) setLogoPath(path);
    });

    (mediaType === 'tv' ? getTVDetails(selectedMedia.id) : getMovieDetails(selectedMedia.id))
      .then((data) => {
        if (!cancelled) setDetails(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedMedia?.id, isModalOpen, mediaType]);

  useEffect(() => {
    if (!selectedMedia || !isModalOpen || mediaType !== 'tv') return;
    let cancelled = false;
    setLoadingEpisodes(true);

    getTVSeasonDetails(selectedMedia.id, selectedSeason)
      .then((seasonData) => {
        if (!cancelled) setEpisodes(seasonData.episodes || []);
      })
      .catch(() => {
        if (!cancelled) setEpisodes([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingEpisodes(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedMedia?.id, isModalOpen, mediaType, selectedSeason]);

  useEffect(() => {
    document.body.style.overflow = isModalOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isModalOpen]);

  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen, setIsModalOpen]);

  if (!selectedMedia || !isModalOpen) return null;

  const display = details || selectedMedia;
  const title = getTitle(display);
  const year = getReleaseYear(display);
  const ratings = formatMediaRatings(display.vote_average, selectedMedia.id);
  const saved = isInWatchlist(selectedMedia.id);
  const isTV = mediaType === 'tv';

  const runtimeText = details?.runtime
    ? `${Math.floor(details.runtime / 60)}h ${details.runtime % 60}m`
    : details?.number_of_seasons
      ? `${details.number_of_seasons} Season${details.number_of_seasons > 1 ? 's' : ''}`
      : '';

  const trailer = details?.videos?.results?.find(
    (v) => v.type === 'Trailer' && v.site === 'YouTube'
  );

  const cast = details?.credits?.cast?.slice(0, 10) || [];
  const seasonsCount = Math.max(1, details?.number_of_seasons || 1);
  const recommendations: Movie[] = (
    details?.recommendations?.results?.length
      ? details.recommendations.results
      : details?.similar?.results || []
  ).slice(0, 12);

  const startPlayback = (season = 1, episode = 1) => {
    setPlayerMedia({
      id: selectedMedia.id,
      type: mediaType,
      season,
      episode,
      movie: selectedMedia,
    });
    setIsPlayerOpen(true);
    setIsModalOpen(false);
  };

  return (
    <div className="fixed inset-0 z-[999] flex items-end md:items-center justify-center p-0 md:p-6 bg-black/75 backdrop-blur-xl">
      <div className="absolute inset-0" onClick={() => setIsModalOpen(false)} />

      <div className="liquid-glass-surface relative w-full max-w-[980px] max-h-[92vh] flex flex-col rounded-t-[28px] md:rounded-[28px] overflow-hidden">
        {/* Circular Liquid Glass Close Button */}
        <button
          type="button"
          onClick={() => setIsModalOpen(false)}
          aria-label="Close modal"
          className="liquid-glass absolute top-4 right-4 z-50 w-10 h-10 rounded-full flex items-center justify-center cursor-pointer"
        >
          <X size={17} />
        </button>

        <div className="overflow-y-auto flex-1 pb-10 scrollbar-hide">
          {/* Full-Bleed 16:9 Backdrop / Trailer Stage */}
          <div className="relative w-full aspect-video bg-[#07090d]">
            {showTrailer && trailer ? (
              <iframe
                src={`https://www.youtube.com/embed/${trailer.key}?autoplay=1&modestbranding=1&rel=0`}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                title={`${title} Trailer`}
              />
            ) : (
              <>
                <img
                  src={getBackdropUrl(display.backdrop_path || display.poster_path, 'w1280')}
                  alt={title}
                  className="w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      'linear-gradient(to top, rgba(13,15,20,0.98) 0%, rgba(13,15,20,0.48) 44%, transparent 100%)',
                  }}
                />
              </>
            )}

            {!showTrailer && (
              <div className="absolute inset-x-0 bottom-0 px-6 md:px-10 pb-4 z-10">
                {logoPath ? (
                  <img
                    src={`${LOGO_BASE}${logoPath}`}
                    alt={title}
                    className="max-h-[68px] md:max-h-[92px] w-auto object-contain mb-3.5 drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)]"
                  />
                ) : (
                  <h2 className="font-display text-2xl sm:text-4xl font-bold text-white mb-3.5">
                    {title}
                  </h2>
                )}

                {/* Real Brand Badges + Borderless Genre Pills */}
                <div className="flex items-center gap-3 flex-wrap tabular-nums">
                  <BrandBadges ratings={ratings} />

                  {year && (
                    <>
                      <span className="text-white/35">•</span>
                      <span className="text-[13px] text-white/90 font-medium">{year}</span>
                    </>
                  )}

                  {runtimeText && (
                    <>
                      <span className="text-white/35">•</span>
                      <span className="text-[13px] text-white/90 font-medium">{runtimeText}</span>
                    </>
                  )}

                  {details?.genres?.slice(0, 3).map((g) => (
                    <span
                      key={g.id}
                      className="liquid-glass px-3 py-0.5 rounded-full text-[12px] text-white/90"
                    >
                      {g.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Primary Play Pill + Circular List & Trailer Controls */}
          <div className="px-6 md:px-10 pt-3 pb-5 flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => startPlayback(1, 1)}
              className="liquid-glass-prominent h-11 px-6 rounded-full text-[14px] inline-flex items-center gap-2 cursor-pointer"
            >
              <Play size={16} className="fill-current" />
              <span>{isTV ? 'Play S1 E1' : 'Play'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                saved
                  ? removeFromWatchlist(selectedMedia.id)
                  : addToWatchlist({ ...selectedMedia, media_type: mediaType })
              }
              aria-label={saved ? 'Remove from list' : 'Add to list'}
              title={saved ? 'In List' : 'Add to List'}
              className={`w-11 h-11 rounded-full inline-flex items-center justify-center cursor-pointer ${
                saved ? 'liquid-glass-prominent' : 'liquid-glass'
              }`}
            >
              {saved ? <Check size={17} /> : <Plus size={17} />}
            </button>

            {trailer && (
              <button
                type="button"
                onClick={() => setShowTrailer((t) => !t)}
                className="liquid-glass h-11 px-5 rounded-full text-[14px] inline-flex items-center gap-2 cursor-pointer"
              >
                <Film size={15} />
                <span>{showTrailer ? 'Close Trailer' : 'Trailer'}</span>
              </button>
            )}
          </div>

          {/* Synopsis */}
          <div className="px-6 md:px-10 pb-6">
            <p className="text-[14px] sm:text-[15px] text-white/85 leading-relaxed max-w-3xl">
              {display.overview || 'No description available for this title.'}
            </p>
          </div>

          {/* Interactive Season & Episode Selector (Series Only) */}
          {isTV && (
            <div className="px-6 md:px-10 pt-6 pb-6 border-t border-white/[0.08]">
              <div className="flex items-center justify-between gap-4 flex-wrap mb-4">
                <h3 className="font-display text-[17px] font-semibold text-white">Episodes</h3>

                <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide">
                  {Array.from({ length: seasonsCount }).map((_, idx) => {
                    const sNum = idx + 1;
                    const active = selectedSeason === sNum;
                    return (
                      <button
                        key={sNum}
                        type="button"
                        onClick={() => setSelectedSeason(sNum)}
                        className={`px-3.5 py-1.5 rounded-full text-[12px] whitespace-nowrap cursor-pointer tabular-nums transition-all ${
                          active
                            ? 'liquid-glass-prominent font-semibold'
                            : 'liquid-glass text-white/80 hover:text-white font-medium'
                        }`}
                      >
                        Season {sNum}
                      </button>
                    );
                  })}
                </div>
              </div>

              {loadingEpisodes ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="h-24 rounded-[20px] bg-white/[0.05]" />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[360px] overflow-y-auto pr-1 scrollbar-hide">
                  {episodes.map((ep) => {
                    const still = getBackdropUrl(ep.still_path || display.backdrop_path, 'w500');
                    return (
                      <button
                        key={ep.id}
                        type="button"
                        onClick={() => startPlayback(selectedSeason, ep.episode_number)}
                        className="flex items-center gap-3.5 p-2.5 rounded-[20px] bg-white/[0.05] hover:bg-white/[0.11] text-left transition-all cursor-pointer group active:scale-[0.98]"
                      >
                        <div className="relative w-32 aspect-video rounded-[14px] overflow-hidden bg-black/40 shrink-0">
                          {still && (
                            <img
                              src={still}
                              alt={ep.name}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          )}
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <div className="liquid-glass-prominent w-8 h-8 rounded-full flex items-center justify-center">
                              <Play size={13} className="fill-current translate-x-[0.5px]" />
                            </div>
                          </div>
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-[11px] text-white/55 tabular-nums">
                            <span className="font-semibold text-white/90">
                              E{ep.episode_number}
                            </span>
                            {ep.runtime && (
                              <span className="inline-flex items-center gap-1">
                                <Clock size={10} />
                                {ep.runtime}m
                              </span>
                            )}
                          </div>
                          <p className="text-[13px] font-medium text-white truncate mt-0.5">
                            {ep.name}
                          </p>
                          <p className="text-[12px] text-white/60 line-clamp-2 mt-0.5">
                            {ep.overview || 'Stream episode in HD.'}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Cast Pills */}
          {!loading && cast.length > 0 && (
            <div className="px-6 md:px-10 pt-6 pb-6 border-t border-white/[0.08]">
              <h3 className="font-display text-[17px] font-semibold text-white mb-3.5">Cast</h3>
              <div className="flex items-center gap-2.5 overflow-x-auto scrollbar-hide pb-1">
                {cast.map((actor) => (
                  <div
                    key={actor.id}
                    className="liquid-glass flex items-center gap-2.5 pr-4 pl-1.5 py-1.5 rounded-full shrink-0"
                  >
                    <div className="w-8 h-8 rounded-full overflow-hidden bg-white/10 shrink-0">
                      {actor.profile_path ? (
                        <img
                          src={`https://image.tmdb.org/t/p/w185${actor.profile_path}`}
                          alt={actor.name}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] text-white/55">
                          {actor.name.slice(0, 1)}
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="text-[12px] font-medium text-white whitespace-nowrap">
                        {actor.name}
                      </p>
                      {actor.character && (
                        <p className="text-[11px] text-white/55 whitespace-nowrap max-w-[140px] truncate">
                          {actor.character}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* More Like This */}
          {!loading && recommendations.length > 0 && (
            <div className="px-6 md:px-10 pt-6 border-t border-white/[0.08]">
              <h3 className="font-display text-[17px] font-semibold text-white mb-4">
                More Like This
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3.5">
                {recommendations.slice(0, 6).map((rec) => {
                  const recPoster = getPosterUrl(rec.poster_path, 'w342');
                  const recTitle = getTitle(rec);
                  return (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() =>
                        setSelectedMedia({
                          ...rec,
                          media_type: rec.media_type || mediaType,
                        })
                      }
                      className="text-left group cursor-pointer active:scale-[0.97] transition-transform"
                    >
                      <div className="apple-concentric-frame aspect-[2/3] overflow-hidden">
                        {recPoster && (
                          <img
                            src={recPoster}
                            alt={recTitle}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        )}
                      </div>
                      <p className="text-[12px] font-medium text-white/90 truncate mt-2 px-0.5">
                        {recTitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MediaModal;