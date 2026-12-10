import React, { Component, ErrorInfo, ReactNode, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useStore } from './store/useStore';
import { getBackdropUrl, getTrending } from './lib/tmdb';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import HomePage from './components/HomePage';
import MoviesPage from './components/MoviesPage';
import SeriesPage from './components/SeriesPage';
import AnimePage from './components/AnimePage';
import GenresPage from './components/GenresPage';
import WatchlistPage from './components/WatchlistPage';
import SportsLivePage from './components/SportsLivePage';
import SearchPage from './components/SearchPage';
import CommandPalette from './components/CommandPalette';
import MediaModal from './components/MediaModal';
import VideoPlayer from './components/VideoPlayer';
import Toast from './components/Toast';
import BackToTop from './components/BackToTop';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class AppErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Unexpected rendering error',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('metime UI Error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#07090d] text-white flex flex-col items-center justify-center p-6 text-center">
          <h1 className="text-xl font-semibold mb-2">Something went wrong loading metime</h1>
          <p className="text-sm text-white/75 liquid-glass-surface rounded-2xl px-5 py-3 mb-5 max-w-lg">
            {this.state.errorMessage}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="liquid-glass-active px-6 py-2.5 rounded-full text-sm cursor-pointer"
          >
            Reload App
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
      retry: 2,
      refetchOnWindowFocus: false,
    },
  },
});

const AppContent: React.FC = () => {
  const { activeTab } = useStore();
  const [ambientUrl, setAmbientUrl] = useState<string | null>(null);

  useEffect(() => {
    const handleAmbient = (event: Event) => {
      const custom = event as CustomEvent<string | null>;
      if (typeof custom.detail === 'string' && custom.detail.length > 0) {
        setAmbientUrl(custom.detail);
      }
    };
    window.addEventListener('metime:ambient', handleAmbient);
    return () => window.removeEventListener('metime:ambient', handleAmbient);
  }, []);

  useEffect(() => {
    if (ambientUrl) return;
    let active = true;
    getTrending('all', 'week')
      .then((res) => {
        if (!active) return;
        const first = (res.results || []).find((m) => Boolean(m.backdrop_path));
        if (first?.backdrop_path) {
          setAmbientUrl(getBackdropUrl(first.backdrop_path, 'w780'));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [ambientUrl]);

  const pages: Record<string, React.ReactElement> = {
    home: <HomePage />,
    movies: <MoviesPage />,
    series: <SeriesPage />,
    anime: <AnimePage />,
    genres: <GenresPage />,
    watchlist: <WatchlistPage />,
    sports: <SportsLivePage />,
    search: <SearchPage />,
  };

  const isDiscover = activeTab === 'genres';

  return (
    <div className="relative min-h-screen bg-[#07090d] text-white selection:bg-white/25 selection:text-white">
      {/* Ambient Color Field for Glass Refraction */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
      >
        {ambientUrl && (
          <img
            src={ambientUrl}
            alt=""
            className={`w-full h-full object-cover scale-110 blur-[72px] transition-all duration-700 ${
              isDiscover
                ? 'opacity-20 saturate-[130%]'
                : 'opacity-30 saturate-[180%]'
            }`}
          />
        )}
        {isDiscover ? (
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 85% 58% at 50% 8%, rgba(29, 98, 216, 0.32) 0%, rgba(14, 116, 178, 0.16) 40%, rgba(7, 9, 13, 0.92) 78%, #07090d 100%)',
            }}
          />
        ) : (
          <div className="absolute inset-0 bg-[#07090d]/55" />
        )}
      </div>

      <div className="relative z-10 flex flex-col min-h-screen bg-transparent">
        <Navbar />
        <main className="flex-1 bg-transparent">
          {pages[activeTab] || <HomePage />}
        </main>
        <Footer />
      </div>

      <CommandPalette />
      <MediaModal />
      <VideoPlayer />
      <Toast />
      <BackToTop />
    </div>
  );
};

const App: React.FC = () => {
  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AppContent />
      </QueryClientProvider>
    </AppErrorBoundary>
  );
};

export default App;