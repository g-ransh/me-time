export interface Movie {
  id: number;
  title?: string;
  name?: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average: number;
  vote_count: number;
  release_date?: string;
  first_air_date?: string;
  genre_ids: number[];
  popularity: number;
  media_type?: string;
  adult?: boolean;
  original_language: string;
  original_title?: string;
  original_name?: string;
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

// ── Live Sports Types ──

export type SportProviderId = 'offside' | 'streamfree' | 'aurasports' | 'daddylive';

export interface SportStreamSource {
  id: string;
  provider: SportProviderId;
  name: string;
  quality: string;
  embedUrl: string;
  isLive: boolean;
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
  sources: SportStreamSource[];
}

export interface SportsSnapshot {
  events: SportEvent[];
  liveEvents: SportEvent[];
  categories: string[];
  updatedAt: string;
}