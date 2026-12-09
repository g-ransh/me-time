import {
  AnimeAudioType,
  AnimeEpisodeInfo,
  AnimeItem,
  AnimeRelationItem,
  AnimeStreamServer,
} from '../types';
import { searchMulti } from './tmdb';

const ANILIST_ENDPOINT = 'https://graphql.anilist.co';
const ANIZIP_ENDPOINT = 'https://api.ani.zip/mappings';
const JIKAN_ENDPOINT = 'https://api.jikan.moe/v4';
const CACHE_TTL_MS = 5 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 8500;

export const ANIME_GENRES = [
  'All',
  'Action',
  'Adventure',
  'Comedy',
  'Drama',
  'Fantasy',
  'Horror',
  'Mecha',
  'Mystery',
  'Psychological',
  'Romance',
  'Sci-Fi',
  'Slice of Life',
  'Sports',
  'Supernatural',
  'Thriller',
] as const;

export type AnimeGenreFilter = (typeof ANIME_GENRES)[number];

interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    memoryCache.delete(key);
    return null;
  }
  return entry.value as T;
}

function setCached<T>(key: string, value: T, ttlMs = CACHE_TTL_MS): T {
  memoryCache.set(key, {
    expiresAt: Date.now() + ttlMs,
    value,
  });
  return value;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

interface AniListMediaNode {
  id: number;
  idMal: number | null;
  title?: {
    english?: string | null;
    romaji?: string | null;
    native?: string | null;
  };
  description?: string | null;
  coverImage?: {
    extraLarge?: string | null;
    large?: string | null;
  };
  bannerImage?: string | null;
  averageScore?: number | null;
  episodes?: number | null;
  duration?: number | null;
  status?: string | null;
  format?: string | null;
  season?: string | null;
  seasonYear?: number | null;
  genres?: string[] | null;
  studios?: {
    nodes?: Array<{ name?: string | null }>;
  };
  nextAiringEpisode?: {
    episode: number;
    airingAt: number;
  } | null;
}

function cleanDescription(raw?: string | null): string {
  if (!raw) return '';
  return raw
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function mapAniListMedia(node: AniListMediaNode): AnimeItem {
  const english = node.title?.english?.trim();
  const romaji = node.title?.romaji?.trim() || 'Untitled Anime';
  const cover =
    node.coverImage?.extraLarge ||
    node.coverImage?.large ||
    '';

  return {
    id: node.id,
    idMal: node.idMal ?? null,
    title: english || romaji,
    romajiTitle: romaji,
    nativeTitle: node.title?.native || undefined,
    description: cleanDescription(node.description),
    coverImage: cover,
    bannerImage: node.bannerImage || null,
    averageScore: node.averageScore ?? null,
    episodes: node.episodes ?? null,
    duration: node.duration ?? null,
    status: node.status || 'UNKNOWN',
    format: node.format || 'TV',
    season: node.season || undefined,
    seasonYear: node.seasonYear || undefined,
    genres: Array.isArray(node.genres) ? node.genres : [],
    studios: (node.studios?.nodes || [])
      .map((s) => s.name || '')
      .filter(Boolean),
    nextAiringEpisode: node.nextAiringEpisode ?? null,
  };
}

const MEDIA_FIELDS_FRAGMENT = `
  id
  idMal
  title {
    english
    romaji
    native
  }
  description(asHtml: false)
  coverImage {
    extraLarge
    large
  }
  bannerImage
  averageScore
  episodes
  duration
  status
  format
  season
  seasonYear
  genres
  studios(isMain: true) {
    nodes {
      name
    }
  }
  nextAiringEpisode {
    episode
    airingAt
  }
`;

async function queryAniList<T>(
  query: string,
  variables: Record<string, unknown> = {}
): Promise<T | null> {
  try {
    const res = await fetchWithTimeout(ANILIST_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ query, variables }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: T };
    return json.data ?? null;
  } catch {
    return null;
  }
}

export interface AnimeHomeBundle {
  trending: AnimeItem[];
  popularSeason: AnimeItem[];
  topRated: AnimeItem[];
  movies: AnimeItem[];
}

export async function getAnimeHomeBundle(): Promise<AnimeHomeBundle> {
  const cacheKey = 'anilist:home-bundle';
  const cached = getCached<AnimeHomeBundle>(cacheKey);
  if (cached) return cached;

  const query = `
    query AnimeHomeBundle {
      trending: Page(page: 1, perPage: 18) {
        media(type: ANIME, sort: TRENDING_DESC, isAdult: false) {
          ${MEDIA_FIELDS_FRAGMENT}
        }
      }
      popularSeason: Page(page: 1, perPage: 24) {
        media(type: ANIME, status: RELEASING, sort: POPULARITY_DESC, isAdult: false) {
          ${MEDIA_FIELDS_FRAGMENT}
        }
      }
      topRated: Page(page: 1, perPage: 10) {
        media(type: ANIME, sort: SCORE_DESC, isAdult: false) {
          ${MEDIA_FIELDS_FRAGMENT}
        }
      }
      movies: Page(page: 1, perPage: 18) {
        media(type: ANIME, format: MOVIE, sort: POPULARITY_DESC, isAdult: false) {
          ${MEDIA_FIELDS_FRAGMENT}
        }
      }
    }
  `;

  const data = await queryAniList<{
    trending?: { media?: AniListMediaNode[] };
    popularSeason?: { media?: AniListMediaNode[] };
    topRated?: { media?: AniListMediaNode[] };
    movies?: { media?: AniListMediaNode[] };
  }>(query);

  const bundle: AnimeHomeBundle = {
    trending: (data?.trending?.media || []).map(mapAniListMedia),
    popularSeason: (data?.popularSeason?.media || []).map(mapAniListMedia),
    topRated: (data?.topRated?.media || []).map(mapAniListMedia),
    movies: (data?.movies?.media || []).map(mapAniListMedia),
  };

  if (bundle.trending.length > 0) {
    setCached(cacheKey, bundle);
  }
  return bundle;
}

export async function getAnimeByGenre(
  genre: string,
  page = 1
): Promise<AnimeItem[]> {
  const normalizedGenre = genre.trim();
  const cacheKey = `anilist:genre:${normalizedGenre}:${page}`;
  const cached = getCached<AnimeItem[]>(cacheKey);
  if (cached) return cached;

  const hasGenreFilter = normalizedGenre && normalizedGenre.toLowerCase() !== 'all';

  const query = `
    query AnimeByGenre($page: Int, $genre: String) {
      Page(page: $page, perPage: 24) {
        media(
          type: ANIME
          genre: $genre
          sort: POPULARITY_DESC
          isAdult: false
        ) {
          ${MEDIA_FIELDS_FRAGMENT}
        }
      }
    }
  `;

  const data = await queryAniList<{
    Page?: { media?: AniListMediaNode[] };
  }>(query, {
    page,
    genre: hasGenreFilter ? normalizedGenre : undefined,
  });

  const items = (data?.Page?.media || []).map(mapAniListMedia);
  if (items.length > 0) {
    setCached(cacheKey, items);
  }
  return items;
}

export async function searchAnime(searchTerm: string): Promise<AnimeItem[]> {
  const trimmed = searchTerm.trim();
  if (!trimmed) return [];

  const cacheKey = `anilist:search:${trimmed.toLowerCase()}`;
  const cached = getCached<AnimeItem[]>(cacheKey);
  if (cached) return cached;

  const query = `
    query SearchAnime($search: String) {
      Page(page: 1, perPage: 24) {
        media(
          type: ANIME
          search: $search
          sort: SEARCH_MATCH
          isAdult: false
        ) {
          ${MEDIA_FIELDS_FRAGMENT}
        }
      }
    }
  `;

  const data = await queryAniList<{
    Page?: { media?: AniListMediaNode[] };
  }>(query, { search: trimmed });

  const items = (data?.Page?.media || []).map(mapAniListMedia);
  if (items.length > 0) {
    setCached(cacheKey, items);
  }
  return items;
}

// ── Ani.zip Deterministic Cross-ID Mapper ──

export interface AniZipCrossMapping {
  anilistId: number;
  malId: number | null;
  tmdbId: number | null;
  imdbId: string | null;
  tvdbId: number | null;
}

interface AniZipResponse {
  mappings?: {
    anilist_id?: number;
    mal_id?: number;
    themoviedb_id?: number;
    imdb_id?: string;
    thetvdb_id?: number;
  };
}

export async function resolveAniZipMappings(
  anilistId: number
): Promise<AniZipCrossMapping | null> {
  if (!anilistId) return null;
  const cacheKey = `anizip:${anilistId}`;
  const cached = getCached<AniZipCrossMapping>(cacheKey);
  if (cached) return cached;

  try {
    const res = await fetchWithTimeout(
      `${ANIZIP_ENDPOINT}?anilist_id=${encodeURIComponent(String(anilistId))}`
    );
    if (!res.ok) return null;
    const data = (await res.json()) as AniZipResponse;
    if (!data?.mappings) return null;

    const mapped: AniZipCrossMapping = {
      anilistId,
      malId:
        typeof data.mappings.mal_id === 'number' ? data.mappings.mal_id : null,
      tmdbId:
        typeof data.mappings.themoviedb_id === 'number'
          ? data.mappings.themoviedb_id
          : null,
      imdbId:
        typeof data.mappings.imdb_id === 'string' ? data.mappings.imdb_id : null,
      tvdbId:
        typeof data.mappings.thetvdb_id === 'number'
          ? data.mappings.thetvdb_id
          : null,
    };

    return setCached(cacheKey, mapped, 30 * 60 * 1000);
  } catch {
    return null;
  }
}

export async function resolveAnimeTmdbId(
  title: string,
  isMovie: boolean,
  anilistId?: number
): Promise<number | null> {
  if (anilistId) {
    const cross = await resolveAniZipMappings(anilistId);
    if (cross?.tmdbId) return cross.tmdbId;
  }

  const cleanTitle = title.trim();
  if (!cleanTitle) return null;

  const cacheKey = `anime-tmdb-fallback:${cleanTitle.toLowerCase()}:${isMovie ? 'm' : 'tv'}`;
  const cached = getCached<number | null>(cacheKey);
  if (cached !== null) return cached;

  try {
    const res = await searchMulti(cleanTitle);
    const results = res.results || [];
    const expectedMediaType = isMovie ? 'movie' : 'tv';

    const animationMatch = results.find(
      (item) =>
        item.media_type === expectedMediaType &&
        Array.isArray(item.genre_ids) &&
        item.genre_ids.includes(16)
    );

    const anyAnimationMatch = results.find(
      (item) => Array.isArray(item.genre_ids) && item.genre_ids.includes(16)
    );

    const resolvedId = animationMatch?.id ?? anyAnimationMatch?.id ?? null;
    if (resolvedId) {
      setCached(cacheKey, resolvedId, 30 * 60 * 1000);
    }
    return resolvedId;
  } catch {
    return null;
  }
}

// ── Jikan v4 Episode Titles, Filler/Recap Badges & Franchise Relations ──

interface JikanEpisodeRaw {
  mal_id: number;
  title?: string | null;
  filler?: boolean;
  recap?: boolean;
  aired?: string | null;
}

interface JikanEpisodesResponse {
  data?: JikanEpisodeRaw[];
  pagination?: {
    has_next_page?: boolean;
  };
}

export async function fetchJikanAnimeEpisodes(
  malId: number | null | undefined,
  maxPages = 2
): Promise<AnimeEpisodeInfo[]> {
  if (!malId) return [];
  const cacheKey = `jikan:episodes:${malId}`;
  const cached = getCached<AnimeEpisodeInfo[]>(cacheKey);
  if (cached) return cached;

  const episodes: AnimeEpisodeInfo[] = [];

  for (let page = 1; page <= maxPages; page += 1) {
    try {
      const res = await fetchWithTimeout(
        `${JIKAN_ENDPOINT}/anime/${malId}/episodes?page=${page}`
      );
      if (!res.ok) break;
      const json = (await res.json()) as JikanEpisodesResponse;
      const list = Array.isArray(json.data) ? json.data : [];

      for (const ep of list) {
        episodes.push({
          number: ep.mal_id,
          title: ep.title?.trim() || `Episode ${ep.mal_id}`,
          filler: Boolean(ep.filler),
          recap: Boolean(ep.recap),
          aired: ep.aired || null,
        });
      }

      if (!json.pagination?.has_next_page) break;
    } catch {
      break;
    }
  }

  if (episodes.length > 0) {
    setCached(cacheKey, episodes, 30 * 60 * 1000);
  }
  return episodes;
}

interface JikanRelationEntry {
  mal_id: number;
  type: string;
  name: string;
}

interface JikanRelationGroup {
  relation: string;
  entry: JikanRelationEntry[];
}

export async function fetchJikanAnimeRelations(
  malId: number | null | undefined
): Promise<AnimeRelationItem[]> {
  if (!malId) return [];
  const cacheKey = `jikan:relations:${malId}`;
  const cached = getCached<AnimeRelationItem[]>(cacheKey);
  if (cached) return cached;

  try {
    const res = await fetchWithTimeout(`${JIKAN_ENDPOINT}/anime/${malId}/relations`);
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: JikanRelationGroup[] };
    const groups = Array.isArray(json.data) ? json.data : [];
    const relations: AnimeRelationItem[] = [];

    for (const group of groups) {
      for (const entry of group.entry || []) {
        if (entry.type !== 'anime') continue;
        relations.push({
          id: entry.mal_id,
          relationType: group.relation,
          title: entry.name,
          format: 'ANIME',
          status: 'RELEASED',
        });
      }
    }

    return setCached(cacheKey, relations, 30 * 60 * 1000);
  } catch {
    return [];
  }
}

// ── Verified 2026 Keyless Anime Embed Chain ──

export function buildAnimeServers(params: {
  anilistId: number;
  malId?: number | null;
  tmdbId?: number | null;
  isMovie?: boolean;
  episode: number;
  audio: AnimeAudioType;
  startAt?: number;
}): AnimeStreamServer[] {
  const {
    anilistId,
    malId,
    tmdbId,
    isMovie = false,
    episode,
    audio,
    startAt,
  } = params;

  const ep = Math.max(1, episode);
  const servers: AnimeStreamServer[] = [];

  // 1. VidLink Anime (MAL ID + automatic Dub -> Sub fallback)
  if (malId) {
    const vidlinkParams = new URLSearchParams({
      fallback: 'true',
      nextbutton: 'true',
    });
    if (startAt && startAt > 5) {
      vidlinkParams.set('startAt', String(Math.floor(startAt)));
    }
    servers.push({
      id: 'vidlink-anime',
      name: `VidLink (${audio.toUpperCase()})`,
      embedUrl: `https://vidlink.pro/anime/${malId}/${ep}/${audio}?${vidlinkParams.toString()}`,
    });
  }

  // 2. VidNest Anime (AniList ID directly)
  const vidnestSuffix = startAt && startAt > 5 ? `?progress=${Math.floor(startAt)}` : '';
  servers.push({
    id: 'vidnest-anime',
    name: `VidNest (${audio.toUpperCase()})`,
    embedUrl: `https://vidnest.fun/anime/${anilistId}/${ep}/${audio}${vidnestSuffix}`,
  });

  // 3. VidNest AnimePahe Mirror (AniList ID)
  servers.push({
    id: 'vidnest-animepahe',
    name: `AnimePahe (${audio.toUpperCase()})`,
    embedUrl: `https://vidnest.fun/animepahe/${anilistId}/${ep}/${audio}`,
  });

  // 4. VidSrc.cc Anime (AniList ID)
  servers.push({
    id: 'vidsrccc-anime',
    name: `VidSrc.cc (${audio.toUpperCase()})`,
    embedUrl: `https://vidsrc.cc/v2/embed/anime/${anilistId}/${ep}/${audio}`,
  });

  // 5. TMDB-Mapped Fallbacks (via Ani.zip cross-ID mapping)
  if (tmdbId) {
    servers.push({
      id: 'vidsrc-tmdb-backup',
      name: 'VidSrc · Backup',
      embedUrl: isMovie
        ? `https://vidsrcme.ru/embed/movie/${tmdbId}?autoplay=1`
        : `https://vidsrcme.ru/embed/tv/${tmdbId}/1/${ep}?autoplay=1&autonext=1`,
    });

    servers.push({
      id: 'vidfast-tmdb-backup',
      name: 'VidFast · Backup',
      embedUrl: isMovie
        ? `https://vidfast.pro/movie/${tmdbId}`
        : `https://vidfast.pro/tv/${tmdbId}/1/${ep}`,
    });
  }

  return servers;
}

export function formatAiringCountdown(airingAtSeconds: number): string {
  const diffMs = airingAtSeconds * 1000 - Date.now();
  if (diffMs <= 0) return 'Aired';

  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `In ${days}d ${hours}h`;
  if (hours > 0) return `In ${hours}h ${minutes}m`;
  return `In ${Math.max(1, minutes)}m`;
}