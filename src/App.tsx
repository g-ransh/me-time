import React, { Component, ErrorInfo, ReactNode, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from './store/useStore';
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
    console.error('MeTime UI Error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#050508] text-white flex flex-col items-center justify-center p-6 text-center">
          <h1 className="text-xl font-bold mb-2">Something went wrong loading MeTime</h1>
          <p className="text-sm text-red-400 bg-red-950/40 border border-red-500/30 rounded-md px-4 py-2 mb-4 max-w-lg font-mono">
            {this.state.errorMessage}
          </p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-md bg-red-600 hover:bg-red-500 text-xs font-semibold cursor-pointer"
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

  useEffect(() => {
    const domains = [
      'https://vidsrc.to',
      'https://vidsrc.me',
      'https://offside.st',
      'https://streamfree.top',
      'https://aurasports.xyz',
    ];

    domains.forEach((domain) => {
      if (!document.querySelector(`link[href="${domain}"][rel="preconnect"]`)) {
        const preconnect = document.createElement('link');
        preconnect.rel = 'preconnect';
        preconnect.href = domain;
        preconnect.crossOrigin = 'anonymous';
        document.head.appendChild(preconnect);
      }

      if (!document.querySelector(`link[href="${domain}"][rel="dns-prefetch"]`)) {
        const prefetch = document.createElement('link');
        prefetch.rel = 'dns-prefetch';
        prefetch.href = domain;
        document.head.appendChild(prefetch);
      }
    });
  }, []);

  const pages: Record<string, React.ReactElement> = {
    home: <HomePage />,
    movies: <MoviesPage />,
    series: <SeriesPage />,
    sports: <SportsLivePage />,
    search: <SearchPage />,
    genres: <GenresPage />,
    watchlist: <WatchlistPage />,
  };

  return (
    <div className="relative min-h-screen bg-[#050508] text-white" style={{ fontFamily: 'Outfit, Inter, sans-serif' }}>
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -left-40 w-[700px] h-[700px] bg-red-600/10 rounded-full blur-[140px] animate-float" style={{ animationDuration: '12s' }} />
        <div className="absolute top-1/3 -right-40 w-[600px] h-[600px] bg-rose-600/8 rounded-full blur-[120px] animate-float" style={{ animationDuration: '15s' }} />
        <div className="absolute -bottom-40 left-1/3 w-[600px] h-[600px] bg-red-900/10 rounded-full blur-[140px] animate-float" style={{ animationDuration: '18s' }} />
      </div>

      <Navbar />

      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
        >
          {pages[activeTab] || <HomePage />}
        </motion.div>
      </AnimatePresence>

      <Footer />

      <MediaModal />
      <VideoPlayer />
      <Toast />
      <BackToTop />

      <div className="fixed bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-red-600 via-rose-500 to-red-400 opacity-40" />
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