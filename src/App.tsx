import React, { Component, ErrorInfo, ReactNode, useState, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useStore } from './store/useStore';
import { getTrending, getBackdropUrl } from './lib/tmdb';
import Navbar from './components/Navbar';
import HomePage from './components/HomePage';
import MoviesPage from './components/MoviesPage';
import SeriesPage from './components/SeriesPage';
import SportsLivePage from './components/SportsLivePage';
import SearchPage from './components/SearchPage';
import GenresPage from './components/GenresPage';
import WatchlistPage from './components/WatchlistPage';
import MediaModal from './components/MediaModal';
import VideoPlayer from './components/VideoPlayer';
import Toast from './components/Toast';
import Footer from './components/Footer';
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
    return { hasError: true, errorMessage: error.message || 'Unexpected rendering error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('metime UI Error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#07090d] text-white flex flex-col items-center justify-center p-6 text-center">
          <h1 className="text-xl font-semibold mb-2">Something went wrong loading metime</h1>
          <p className="text-sm text-zinc-300 liquid-glass-surface rounded-2xl px-5 py-3 mb-5 max-w-lg">
            {this.state.errorMessage}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="liquid-glass-prominent px-6 py-2.5 rounded-full text-sm cursor-pointer"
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
  const [ambientBackdrop, setAmbientBackdrop] = useState<string>('');

  useEffect(() => {
    const onAmbientChange = (e: Event) => {
      const custom = e as CustomEvent<string>;
      if (custom.detail) {
        setAmbientBackdrop(custom.detail);
      }
    };
    window.addEventListener('metime:ambient', onAmbientChange);
    return () => window.removeEventListener('metime:ambient', onAmbientChange);
  }, []);

  useEffect(() => {
    if (ambientBackdrop) return;
    let active = true;
    getTrending('all', 'week')
      .then((res) => {
        if (!active) return;
        const firstWithBackdrop = (res.results || []).find((m) => Boolean(m.backdrop_path));
        if (firstWithBackdrop?.backdrop_path) {
          setAmbientBackdrop(getBackdropUrl(firstWithBackdrop.backdrop_path, 'w780'));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [ambientBackdrop]);

  const pages: Record<string, React.ReactElement> = {
    home: <HomePage />,
    movies: <MoviesPage />,
    series: <SeriesPage />,
    genres: <GenresPage />,
    watchlist: <WatchlistPage />,
    sports: <SportsLivePage />,
    search: <SearchPage />,
  };

  return (
    <div className="relative min-h-screen bg-[#07090d] text-white flex flex-col overflow-x-hidden">
      {/* Atmospheric Blurred Image Layer across all tabs */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        {ambientBackdrop && (
          <img
            src={ambientBackdrop}
            alt=""
            aria-hidden="true"
            className="w-full h-full object-cover scale-125 blur-[72px] saturate-[165%] opacity-35 transition-opacity duration-700"
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 18%, rgba(16, 44, 56, 0.42) 0%, rgba(7, 9, 13, 0.88) 65%, rgba(7, 9, 13, 0.96) 100%)',
          }}
        />
      </div>

      <Navbar />
      <main className="relative z-10 flex-1">{pages[activeTab] || <HomePage />}</main>
      <div className="relative z-10">
        <Footer />
      </div>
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