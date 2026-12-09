import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  AnimeAudioType,
  LiveTvChannel,
  Movie,
  ReplaySegment,
  SportEvent,
  SportReplayItem,
} from '../types';

export type ActiveTabType =
  | 'home'
  | 'movies'
  | 'series'
  | 'anime'
  | 'genres'
  | 'watchlist'
  | 'sports'
  | 'search';

export interface ContinueWatchingItem {
  id: number;
  type: 'movie' | 'tv' | 'anime';
  title: string;
  poster_path: string | null;
  backdrop_path: string | null;
  season?: number;
  episode?: number;
  watchedSeconds?: number;
  durationSeconds?: number;
  progressPercent?: number;
  updatedAt: number;
  movie?: Movie;
}

export interface PlayerMediaPayload {
  id: number;
  type: 'movie' | 'tv' | 'sports' | 'anime';
  title?: string;
  season?: number;
  episode?: number;
  movie?: Movie;
  sportEvent?: SportEvent;
  initialSourceIndex?: number;
  replayItem?: SportReplayItem;
  replaySegments?: ReplaySegment[];
  replayFallbackUrl?: string;
  liveTvChannel?: LiveTvChannel;
  anilistId?: number;
  malId?: number | null;
  episodesCount?: number | null;
  isAnimeMovie?: boolean;
  audioType?: AnimeAudioType;
  posterUrl?: string;
  startAt?: number;
}

export type PlayerMedia = PlayerMediaPayload;

export interface ToastItem {
  id: string;
  message: string;
  type?: 'success' | 'info' | 'error';
}

interface StoreState {
  activeTab: ActiveTabType;
  setActiveTab: (tab: ActiveTabType) => void;

  selectedMedia: Movie | null;
  setSelectedMedia: (media: Movie | null) => void;
  selectedMovie: Movie | null;
  setSelectedMovie: (movie: Movie | null) => void;

  isModalOpen: boolean;
  setIsModalOpen: (open: boolean) => void;

  searchQuery: string;
  setSearchQuery: (query: string) => void;

  watchlist: Movie[];
  addToWatchlist: (movie: Movie) => void;
  removeFromWatchlist: (id: number) => void;
  isInWatchlist: (id: number) => boolean;
  clearWatchlist: () => void;

  continueWatching: ContinueWatchingItem[];
  addToContinueWatching: (item: Omit<ContinueWatchingItem, 'updatedAt'>) => void;
  updateWatchProgress: (
    id: number,
    watchedSeconds: number,
    durationSeconds: number,
    season?: number,
    episode?: number
  ) => void;
  removeFromContinueWatching: (id: number) => void;

  playerMedia: PlayerMediaPayload | null;
  setPlayerMedia: (media: PlayerMediaPayload | null) => void;

  isPlayerOpen: boolean;
  setIsPlayerOpen: (open: boolean) => void;

  isMiniPlayer: boolean;
  setIsMiniPlayer: (mini: boolean) => void;

  isCommandPaletteOpen: boolean;
  setIsCommandPaletteOpen: (open: boolean) => void;

  spoilerFreeMode: boolean;
  toggleSpoilerFreeMode: () => void;

  favoriteTeams: string[];
  toggleFavoriteTeam: (team: string) => void;

  recentSearches: string[];
  addRecentSearch: (query: string) => void;
  clearRecentSearches: () => void;

  toasts: ToastItem[];
  addToast: (message: string, type?: 'success' | 'info' | 'error') => void;
  removeToast: (id: string) => void;
}

export const useStore = create<StoreState>()(
  persist(
    (set, get) => ({
      activeTab: 'home',
      setActiveTab: (tab) => set({ activeTab: tab }),

      selectedMedia: null,
      setSelectedMedia: (media) =>
        set({
          selectedMedia: media,
          selectedMovie: media,
          isModalOpen: Boolean(media),
        }),
      selectedMovie: null,
      setSelectedMovie: (movie) =>
        set({
          selectedMovie: movie,
          selectedMedia: movie,
          isModalOpen: Boolean(movie),
        }),

      isModalOpen: false,
      setIsModalOpen: (open) => set({ isModalOpen: open }),

      searchQuery: '',
      setSearchQuery: (query) => set({ searchQuery: query }),

      watchlist: [],
      addToWatchlist: (movie) => {
        const exists = get().watchlist.some((m) => m.id === movie.id);
        if (!exists) {
          set((state) => ({ watchlist: [movie, ...state.watchlist] }));
          get().addToast(
            `Added "${movie.title || movie.name || 'Title'}" to My List`,
            'success'
          );
        }
      },
      removeFromWatchlist: (id) => {
        set((state) => ({
          watchlist: state.watchlist.filter((m) => m.id !== id),
        }));
        get().addToast('Removed from My List', 'info');
      },
      isInWatchlist: (id) => get().watchlist.some((m) => m.id === id),
      clearWatchlist: () => {
        set({ watchlist: [] });
        get().addToast('Cleared My List', 'info');
      },

      continueWatching: [],
      addToContinueWatching: (item) => {
        set((state) => {
          const existing = state.continueWatching.find(
            (c) =>
              c.id === item.id &&
              c.type === item.type &&
              c.season === item.season &&
              c.episode === item.episode
          );
          const filtered = state.continueWatching.filter(
            (c) => !(c.id === item.id && c.type === item.type)
          );
          const merged: ContinueWatchingItem = {
            ...existing,
            ...item,
            watchedSeconds: item.watchedSeconds ?? existing?.watchedSeconds,
            durationSeconds: item.durationSeconds ?? existing?.durationSeconds,
            progressPercent: item.progressPercent ?? existing?.progressPercent,
            updatedAt: Date.now(),
          };
          return {
            continueWatching: [merged, ...filtered].slice(0, 20),
          };
        });
      },
      updateWatchProgress: (id, watchedSeconds, durationSeconds, season, episode) => {
        if (!watchedSeconds || watchedSeconds < 3) return;
        const pct =
          durationSeconds > 0
            ? Math.min(99, Math.max(1, Math.round((watchedSeconds / durationSeconds) * 100)))
            : undefined;
        set((state) => ({
          continueWatching: state.continueWatching.map((item) => {
            if (item.id !== id) return item;
            return {
              ...item,
              season: season ?? item.season,
              episode: episode ?? item.episode,
              watchedSeconds: Math.floor(watchedSeconds),
              durationSeconds:
                durationSeconds > 0 ? Math.floor(durationSeconds) : item.durationSeconds,
              progressPercent: pct ?? item.progressPercent,
              updatedAt: Date.now(),
            };
          }),
        }));
      },
      removeFromContinueWatching: (id) =>
        set((state) => ({
          continueWatching: state.continueWatching.filter((c) => c.id !== id),
        })),

      playerMedia: null,
      setPlayerMedia: (media) => set({ playerMedia: media }),

      isPlayerOpen: false,
      setIsPlayerOpen: (open) =>
        set((state) => ({
          isPlayerOpen: open,
          isMiniPlayer: open ? state.isMiniPlayer : false,
        })),

      isMiniPlayer: false,
      setIsMiniPlayer: (mini) => set({ isMiniPlayer: mini }),

      isCommandPaletteOpen: false,
      setIsCommandPaletteOpen: (open) => set({ isCommandPaletteOpen: open }),

      spoilerFreeMode: false,
      toggleSpoilerFreeMode: () =>
        set((state) => ({ spoilerFreeMode: !state.spoilerFreeMode })),

      favoriteTeams: [],
      toggleFavoriteTeam: (team) => {
        const clean = team.trim();
        if (!clean) return;
        set((state) => {
          const exists = state.favoriteTeams.some(
            (t) => t.toLowerCase() === clean.toLowerCase()
          );
          return {
            favoriteTeams: exists
              ? state.favoriteTeams.filter((t) => t.toLowerCase() !== clean.toLowerCase())
              : [clean, ...state.favoriteTeams].slice(0, 16),
          };
        });
      },

      recentSearches: [],
      addRecentSearch: (query) => {
        const clean = query.trim();
        if (clean.length < 2) return;
        set((state) => ({
          recentSearches: [
            clean,
            ...state.recentSearches.filter((q) => q.toLowerCase() !== clean.toLowerCase()),
          ].slice(0, 8),
        }));
      },
      clearRecentSearches: () => set({ recentSearches: [] }),

      toasts: [],
      addToast: (message, type = 'info') => {
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        set((state) => ({
          toasts: [...state.toasts.slice(-3), { id, message, type }],
        }));
        setTimeout(() => {
          get().removeToast(id);
        }, 3200);
      },
      removeToast: (id) =>
        set((state) => ({
          toasts: state.toasts.filter((t) => t.id !== id),
        })),
    }),
    {
      name: 'me-time-storage',
      partialize: (state) => ({
        watchlist: state.watchlist,
        continueWatching: state.continueWatching,
        spoilerFreeMode: state.spoilerFreeMode,
        favoriteTeams: state.favoriteTeams,
        recentSearches: state.recentSearches,
      }),
    }
  )
);