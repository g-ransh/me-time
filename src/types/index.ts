// ── TMDB Movies & Series Types ──

export interface Genre {
  id: number;
  name: string;
}

export interface ProductionCompany {
  id: number;
  name: string;
  logo_path: string | null;
  origin_country: string;
}

export interface SpokenLanguage {
  iso_639_1: string;
  name: string;
}

export interface Video {
  id: string;
  key: string;
  name: string;
  site: string;
  type: string;
  official: boolean;
}

export interface Cast {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
  order: number;
}

export interface Crew {
  id: number;
  name: string;
  job: string;
  department: string;
  profile_path: string | null;
}

export interface Movie {
  id: number;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average: number;
  vote_count: number;
  release_date?: string;
  first_air_date?: string;
  genre_ids?: number[];
  popularity: number;
  media_type?: 'movie' | 'tv' | string;
  adult?: boolean;
  original_language?: string;
}

export interface MovieDetails extends Movie {
  genres: Genre[];
  runtime?: number;
  number_of_seasons?: number;
  number_of_episodes?: number;
  status: string;
  tagline?: string;
  homepage?: string;
  imdb_id?: string;
  production_companies: ProductionCompany[];
  spoken_languages: SpokenLanguage[];
  budget?: number;
  revenue?: number;
  videos?: { results: Video[] };
  credits?: { cast: Cast[]; crew: Crew[] };
  similar?: { results: Movie[] };
  recommendations?: { results: Movie[] };
  external_ids?: { imdb_id?: string };
}

export interface TMDBResponse<T> {
  page: number;
  results: T[];
  total_pages: number;
  total_results: number;
}

export type MediaType = 'movie' | 'tv' | 'all';

export interface SearchResult extends Movie {
  media_type: string;
}

// ── Anime Types ──

export type AnimeAudioType = 'sub' | 'dub';

export interface AnimeItem {
  id: number;
  idMal: number | null;
  title: string;
  romajiTitle: string;
  nativeTitle?: string;
  description: string;
  coverImage: string;
  bannerImage: string | null;
  averageScore: number | null;
  episodes: number | null;
  duration: number | null;
  status: string;
  format: 'TV' | 'MOVIE' | 'OVA' | 'ONA' | 'SPECIAL' | string;
  season?: string;
  seasonYear?: number;
  genres: string[];
  studios: string[];
  nextAiringEpisode?: {
    episode: number;
    airingAt: number;
  } | null;
}

export interface AnimeStreamServer {
  id: string;
  name: string;
  embedUrl: string;
}

export interface AnimeEpisodeInfo {
  number: number;
  title: string;
  filler: boolean;
  recap: boolean;
  aired?: string | null;
}

export interface AnimeRelationItem {
  id: number;
  relationType: string;
  title: string;
  format: string;
  status: string;
  coverImage?: string;
}

// ── Live Sports, Full-Match Replays & Live TV Types ──

export type SportProviderId =
  | 'offside'
  | 'streamfree'
  | 'aurasports'
  | 'daddylive'
  | 'streamed'
  | 'ppvwtf'
  | 'sportsrc'
  | 'watchfooty'
  | 'replay';

export interface SportStreamSource {
  id: string;
  provider: SportProviderId;
  name: string;
  quality: string;
  embedUrl: string;
  isLive: boolean;
}

export interface StreamedSourceRef {
  source: string;
  id: string;
}

export interface SportEvent {
  id: string;
  matchKey: string;
  title: string;
  sport: string;
  league: string;
  homeTeam?: string;
  awayTeam?: string;
  homeLogo?: string;
  awayLogo?: string;
  posterUrl?: string;
  startsAt: string;
  liveUntil?: string;
  isLive: boolean;
  viewers?: number;
  liveScore?: string;
  matchClock?: string;
  sources: SportStreamSource[];
  streamedRefs?: StreamedSourceRef[];
  sportsrcMatchId?: string;
}

export interface SportsSnapshot {
  events: SportEvent[];
  liveEvents: SportEvent[];
  categories: string[];
  updatedAt: string;
}

export type ReplaySport =
  | 'Football'
  | 'Basketball'
  | 'American Football'
  | 'MMA'
  | 'Wrestling'
  | 'Motorsport'
  | 'Cricket'
  | 'Hockey'
  | 'Other';

export interface ReplaySegment {
  id: string;
  label: string;
  sources: SportStreamSource[];
}

export interface SportReplayItem {
  id: string;
  title: string;
  sport: ReplaySport;
  league: string;
  format: 'full-match' | 'highlights';
  thumbnailUrl: string;
  detailUrl: string;
  sourceSite: string;
  publishedAt: string;
  score?: string;
  segments?: ReplaySegment[];
  competition?: string;
  embedUrl?: string;
  sources?: SportStreamSource[];
  provider?: string;
}

export interface LiveTvChannel {
  id: string;
  name: string;
  logo?: string;
  country: string;
  categories: string[];
  streamUrl: string;
}