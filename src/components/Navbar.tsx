import React, { useState } from 'react';
import { Search, Menu, X } from 'lucide-react';
import { useStore, ActiveTabType } from '../store/useStore';

const NAV_ITEMS: { id: ActiveTabType; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'movies', label: 'Movies' },
  { id: 'series', label: 'Series' },
  { id: 'genres', label: 'Discover' },
  { id: 'watchlist', label: 'List' },
  { id: 'sports', label: 'Sports' },
];

const Navbar: React.FC = () => {
  const { activeTab, setActiveTab, watchlist } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavigate = (tab: ActiveTabType) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <header className="fixed top-0 inset-x-0 z-50 h-20 px-4 sm:px-8 lg:px-12 flex items-center justify-between pointer-events-none">
        {/* Left: Plain Brand Logo & Wordmark (NOT inside a pill) */}
        <button
          type="button"
          onClick={() => handleNavigate('home')}
          aria-label="metime Home"
          className="pointer-events-auto flex items-center gap-2.5 text-white cursor-pointer select-none group drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]"
        >
          <svg
            viewBox="0 0 24 24"
            fill="currentColor"
            className="w-6 h-6 text-white transition-transform duration-200 group-hover:scale-105"
          >
            <path d="M5.5 4.2a1 1 0 0 1 1.53-.85l12.4 7.8a1 1 0 0 1 0 1.7l-12.4 7.8A1 1 0 0 1 5.5 19.8V4.2Z" />
          </svg>
          <span className="font-display text-[20px] font-bold tracking-[-0.03em] text-white">
            metime
          </span>
        </button>

        {/* Center: Borderless Real Liquid Glass Navigation Pill Dock */}
        <nav
          aria-label="Primary Navigation"
          className="pointer-events-auto hidden md:flex items-center gap-1 h-11 px-1.5 rounded-full liquid-glass-dock"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`h-8 px-4 rounded-full text-[13px] transition-all cursor-pointer flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-white/22 text-white font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.32)]'
                    : 'text-white/75 hover:text-white hover:bg-white/[0.08] font-medium'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'watchlist' && watchlist.length > 0 && (
                  <span className="px-1.5 py-0.2 text-[10px] rounded-full bg-white/15 text-white tabular-nums">
                    {watchlist.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Circular Liquid Glass Search Icon + Mobile Menu Icon */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleNavigate('search')}
            aria-label="Search"
            title="Search"
            className={`w-11 h-11 rounded-full flex items-center justify-center cursor-pointer ${
              activeTab === 'search' ? 'liquid-glass-prominent' : 'liquid-glass'
            }`}
          >
            <Search size={17} />
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle Menu"
            className="md:hidden liquid-glass w-11 h-11 rounded-full flex items-center justify-center cursor-pointer"
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </header>

      {/* Mobile Borderless Liquid Glass Sheet */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-x-4 top-22 z-40 rounded-[28px] liquid-glass-surface p-4 flex flex-col gap-1.5">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center justify-between px-5 py-3 rounded-full text-[15px] cursor-pointer transition-all ${
                  isActive
                    ? 'liquid-glass-prominent font-semibold'
                    : 'text-white/85 hover:bg-white/10 font-medium'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'watchlist' && watchlist.length > 0 && (
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-white/15 tabular-nums">
                    {watchlist.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
};

export default Navbar;