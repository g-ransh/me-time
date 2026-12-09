export interface MediaProvider {
  id: string;
  name: string;
  quality: string;
  getMovieUrl: (tmdbId: number | string, startAt?: number) => string;
  getTVUrl: (
    tmdbId: number | string,
    season: number,
    episode: number,
    startAt?: number
  ) => string;
  // Backwards-compatible aliases
  movieUrl: (tmdbId: number | string, startAt?: number) => string;
  tvUrl: (
    tmdbId: number | string,
    season: number,
    episode: number,
    startAt?: number
  ) => string;
}

export interface MovieTVServerOption {
  id: string;
  name: string;
  quality: string;
  embedUrl: string;
}

const buildVidLinkMovieUrl = (tmdbId: number | string, startAt?: number): string => {
  const params = new URLSearchParams({
    primaryColor: 'ffffff',
    secondaryColor: 'a1a1aa',
    autoplay: 'true',
  });
  if (startAt && startAt > 5) {
    params.set('startAt', String(Math.floor(startAt)));
  }
  return `https://vidlink.pro/movie/${tmdbId}?${params.toString()}`;
};

const buildVidLinkTVUrl = (
  tmdbId: number | string,
  season: number,
  episode: number,
  startAt?: number
): string => {
  const params = new URLSearchParams({
    primaryColor: 'ffffff',
    secondaryColor: 'a1a1aa',
    autoplay: 'true',
    nextbutton: 'true',
  });
  if (startAt && startAt > 5) {
    params.set('startAt', String(Math.floor(startAt)));
  }
  return `https://vidlink.pro/tv/${tmdbId}/${season}/${episode}?${params.toString()}`;
};

const buildVidNestMovieUrl = (tmdbId: number | string, startAt?: number): string => {
  if (startAt && startAt > 5) {
    return `https://vidnest.fun/movie/${tmdbId}?progress=${Math.floor(startAt)}`;
  }
  return `https://vidnest.fun/movie/${tmdbId}`;
};

const buildVidNestTVUrl = (
  tmdbId: number | string,
  season: number,
  episode: number,
  startAt?: number
): string => {
  if (startAt && startAt > 5) {
    return `https://vidnest.fun/tv/${tmdbId}/${season}/${episode}?progress=${Math.floor(startAt)}`;
  }
  return `https://vidnest.fun/tv/${tmdbId}/${season}/${episode}`;
};

const buildVidSrcMovieUrl = (tmdbId: number | string, startAt?: number): string => {
  const params = new URLSearchParams({
    autoplay: '1',
    ds_lang: 'en',
  });
  if (startAt && startAt > 5) {
    params.set('startAt', String(Math.floor(startAt)));
  }
  return `https://vidsrcme.ru/embed/movie/${tmdbId}?${params.toString()}`;
};

const buildVidSrcTVUrl = (
  tmdbId: number | string,
  season: number,
  episode: number,
  startAt?: number
): string => {
  const params = new URLSearchParams({
    autoplay: '1',
    autonext: '1',
    ds_lang: 'en',
  });
  if (startAt && startAt > 5) {
    params.set('startAt', String(Math.floor(startAt)));
  }
  return `https://vidsrcme.ru/embed/tv/${tmdbId}/${season}/${episode}?${params.toString()}`;
};

const buildVidFastMovieUrl = (tmdbId: number | string, startAt?: number): string => {
  if (startAt && startAt > 5) {
    return `https://vidfast.pro/movie/${tmdbId}?startAt=${Math.floor(startAt)}`;
  }
  return `https://vidfast.pro/movie/${tmdbId}`;
};

const buildVidFastTVUrl = (
  tmdbId: number | string,
  season: number,
  episode: number,
  startAt?: number
): string => {
  if (startAt && startAt > 5) {
    return `https://vidfast.pro/tv/${tmdbId}/${season}/${episode}?startAt=${Math.floor(startAt)}`;
  }
  return `https://vidfast.pro/tv/${tmdbId}/${season}/${episode}`;
};

const buildVidSrcCcMovieUrl = (tmdbId: number | string): string =>
  `https://vidsrc.cc/v2/embed/movie/${tmdbId}?autoPlay=true`;

const buildVidSrcCcTVUrl = (
  tmdbId: number | string,
  season: number,
  episode: number
): string => `https://vidsrc.cc/v2/embed/tv/${tmdbId}/${season}/${episode}?autoPlay=true`;

const buildTwoEmbedMovieUrl = (tmdbId: number | string): string =>
  `https://www.2embed.cc/embed/${tmdbId}`;

const buildTwoEmbedTVUrl = (
  tmdbId: number | string,
  season: number,
  episode: number
): string => `https://www.2embed.cc/embedtv/${tmdbId}&s=${season}&e=${episode}`;

const buildNonTonGoMovieUrl = (tmdbId: number | string): string =>
  `https://www.nontongo.win/embed/movie/${tmdbId}`;

const buildNonTonGoTVUrl = (
  tmdbId: number | string,
  season: number,
  episode: number
): string => `https://www.nontongo.win/embed/tv/${tmdbId}/${season}/${episode}`;

export const MEDIA_PROVIDERS: MediaProvider[] = [
  {
    id: 'vidlink',
    name: 'VidLink',
    quality: '1080p',
    getMovieUrl: buildVidLinkMovieUrl,
    getTVUrl: buildVidLinkTVUrl,
    movieUrl: buildVidLinkMovieUrl,
    tvUrl: buildVidLinkTVUrl,
  },
  {
    id: 'vidnest',
    name: 'VidNest',
    quality: '1080p',
    getMovieUrl: buildVidNestMovieUrl,
    getTVUrl: buildVidNestTVUrl,
    movieUrl: buildVidNestMovieUrl,
    tvUrl: buildVidNestTVUrl,
  },
  {
    id: 'vidsrc',
    name: 'VidSrc',
    quality: '1080p',
    getMovieUrl: buildVidSrcMovieUrl,
    getTVUrl: buildVidSrcTVUrl,
    movieUrl: buildVidSrcMovieUrl,
    tvUrl: buildVidSrcTVUrl,
  },
  {
    id: 'vidfast',
    name: 'VidFast',
    quality: 'HD',
    getMovieUrl: buildVidFastMovieUrl,
    getTVUrl: buildVidFastTVUrl,
    movieUrl: buildVidFastMovieUrl,
    tvUrl: buildVidFastTVUrl,
  },
  {
    id: 'vidsrccc',
    name: 'VidSrc.cc',
    quality: 'HD',
    getMovieUrl: buildVidSrcCcMovieUrl,
    getTVUrl: buildVidSrcCcTVUrl,
    movieUrl: buildVidSrcCcMovieUrl,
    tvUrl: buildVidSrcCcTVUrl,
  },
  {
    id: '2embed',
    name: '2Embed',
    quality: 'HD',
    getMovieUrl: buildTwoEmbedMovieUrl,
    getTVUrl: buildTwoEmbedTVUrl,
    movieUrl: buildTwoEmbedMovieUrl,
    tvUrl: buildTwoEmbedTVUrl,
  },
  {
    id: 'nontongo',
    name: 'NonTonGo',
    quality: 'HD · Multi-Sub',
    getMovieUrl: buildNonTonGoMovieUrl,
    getTVUrl: buildNonTonGoTVUrl,
    movieUrl: buildNonTonGoMovieUrl,
    tvUrl: buildNonTonGoTVUrl,
  },
];

const ASIAN_LANGUAGES = new Set(['ko', 'ja', 'zh', 'th', 'tl']);

export function buildMovieTVServers(params: {
  tmdbId: number | string;
  type: 'movie' | 'tv';
  season?: number;
  episode?: number;
  startAt?: number;
  originalLanguage?: string;
}): MovieTVServerOption[] {
  const {
    tmdbId,
    type,
    season = 1,
    episode = 1,
    startAt,
    originalLanguage,
  } = params;

  const isAsianDrama =
    Boolean(originalLanguage) &&
    ASIAN_LANGUAGES.has((originalLanguage || '').toLowerCase());

  const orderedProviders = [...MEDIA_PROVIDERS];
  if (isAsianDrama) {
    const nonTonGoIndex = orderedProviders.findIndex((p) => p.id === 'nontongo');
    if (nonTonGoIndex > 1) {
      const [nonTonGo] = orderedProviders.splice(nonTonGoIndex, 1);
      orderedProviders.splice(1, 0, nonTonGo);
    }
  }

  return orderedProviders.map((provider) => ({
    id: provider.id,
    name: provider.name,
    quality: provider.quality,
    embedUrl:
      type === 'movie'
        ? provider.getMovieUrl(tmdbId, startAt)
        : provider.getTVUrl(tmdbId, season, episode, startAt),
  }));
}