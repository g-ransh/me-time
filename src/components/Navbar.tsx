import React, { useState } from 'react';
import { Search, Bookmark, Menu, X } from 'lucide-react';
import { ActiveTabType, useStore } from '../store/useStore';

const NAV_ITEMS: Array<{ id: ActiveTabType; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'movies', label: 'Movies' },
  { id: 'series', label: 'Series' },
  { id: 'anime', label: 'Anime' },
  { id: 'sports', label: 'Sports' },
  { id: 'genres', label: 'Discover' },
];

const Navbar: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    watchlist,
    setIsCommandPaletteOpen,
  } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (tab: ActiveTabType) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="fixed top-0 inset-x-0 z-40 px-4 sm:px-8 lg:px-14 pt-4 pointer-events-none">
      <div className="max-w-[1440px] mx-auto flex items-center justify-between md:grid md:grid-cols-[1fr_auto_1fr] gap-4">
        {/* Left: Space Logo + Wordmark */}
        <div className="justify-self-start pointer-events-auto">
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            aria-label="metime Home"
            className="h-11 inline-flex items-center gap-2.5 text-white cursor-pointer select-none group drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)]"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-[22px] h-[22px] text-white transition-transform duration-300 group-hover:rotate-12"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="5.5" />
              <path d="M3.6 15.8c-1.1-.9-1.2-2.7.2-4.6 1.9-2.5 6.4-4.7 10.7-5 2.7-.2 4.7.3 5.5 1.3.9 1.1.4 3.1-1.5 5.1-2.2 2.4-6.6 4.4-10.6 4.5-1.9.1-3.4-.3-4.3-1.3Z" />
              <circle cx="18.5" cy="4.5" r="0.9" fill="currentColor" stroke="none" />
            </svg>
            <span className="font-display text-[20px] font-bold tracking-[-0.03em] text-white">
              metime
            </span>
          </button>
        </div>

        {/* Center: Symmetrical 6-Item Liquid Glass Navigation Pill */}
        <nav
          aria-label="Primary navigation"
          className="justify-self-center pointer-events-auto hidden md:inline-flex items-center gap-1 h-11 p-1 rounded-full liquid-glass-dock"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`h-9 px-4 rounded-full text-[13px] cursor-pointer transition-all ${
                  active
                    ? 'liquid-glass-prominent font-semibold'
                    : 'text-white/75 hover:text-white font-medium'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Right: Twin Circular Search & Bookmark Icon Buttons */}
        <div className="justify-self-end pointer-events-auto flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsCommandPaletteOpen(true)}
            aria-label="Search"
            title="Search (Ctrl+K)"
            className="liquid-glass w-10 h-10 md:w-11 md:h-11 rounded-full inline-flex items-center justify-center text-white/85 hover:text-white cursor-pointer"
          >
            <Search size={17} />
          </button>

          <button
            type="button"
            onClick={() => handleNavClick('watchlist')}
            aria-label="My List"
            title="My List"
            className={`relative w-10 h-10 md:w-11 md:h-11 rounded-full inline-flex items-center justify-center cursor-pointer transition-all ${
              activeTab === 'watchlist'
                ? 'liquid-glass-prominent'
                : 'liquid-glass text-white/85 hover:text-white'
            }`}
          >
            <Bookmark size={17} className={activeTab === 'watchlist' ? 'fill-current' : ''} />
            {watchlist.length > 0 && (
              <span
                className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold tabular-nums inline-flex items-center justify-center ${
                  activeTab === 'watchlist'
                    ? 'bg-[#07090d] text-white'
                    : 'bg-white text-[#07090d]'
                }`}
              >
                {watchlist.length}
              </span>
            )}
          </button>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle Menu"
            className="liquid-glass md:hidden w-10 h-10 rounded-full inline-flex items-center justify-center text-white/85 hover:text-white cursor-pointer"
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="pointer-events-auto md:hidden mt-3 liquid-glass-surface rounded-[28px] p-3 flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full px-4 py-2.5 rounded-full text-left text-[14px] cursor-pointer transition-all ${
                  active
                    ? 'liquid-glass-prominent font-semibold'
                    : 'text-white/80 hover:bg-white/10 font-medium'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
};

export default Navbar;