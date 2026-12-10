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
        {/* Left: Rocket / Spaceship Logo + Wordmark */}
        <div className="justify-self-start pointer-events-auto">
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            aria-label="metime Home"
            className="h-11 inline-flex items-center gap-2.5 text-white cursor-pointer select-none group drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)]"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="w-[22px] h-[22px] text-white transition-transform duration-300 ease-out group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              aria-hidden="true"
            >
              {/* Spaceship / Rocket Body */}
              <path
                d="M14.5 3.2C17.8 3.2 20.8 4.2 20.8 4.2C20.8 4.2 21.8 7.2 21.8 10.5C21.8 14.3 18.8 17.3 15.2 18.4L11.8 19.4L5.6 13.2L6.6 9.8C7.7 6.2 10.7 3.2 14.5 3.2Z"
                fill="currentColor"
                fillOpacity="0.92"
              />
              {/* Left & Bottom Stabilizer Fins */}
              <path
                d="M6.4 10.4L3.2 11.4C2.6 11.6 2.4 12.3 2.9 12.8L5.6 15.5"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M14.6 18.6L13.6 21.8C13.4 22.4 12.7 22.6 12.2 22.1L9.5 19.4"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Thruster Flame */}
              <path
                d="M5.4 16.6C4.1 17.9 3.5 19.8 3.5 21.5C5.2 21.5 7.1 20.9 8.4 19.6"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
              {/* Cockpit Porthole */}
              <circle cx="15.3" cy="9.7" r="1.9" fill="#07090d" />
            </svg>
            <span className="font-display text-[20px] font-bold tracking-[-0.03em] text-white">
              metime
            </span>
          </button>
        </div>

        {/* Center: Translucent 6-Item Liquid Glass Navigation Pill */}
        <nav
          aria-label="Primary navigation"
          className="justify-self-center pointer-events-auto hidden md:inline-flex items-center gap-1 h-11 p-1 rounded-full liquid-glass-nav"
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
                    ? 'liquid-glass-active'
                    : 'text-white/80 hover:text-white font-medium'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Right: Matching Translucent Search & Bookmark Icon Buttons */}
        <div className="justify-self-end pointer-events-auto flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsCommandPaletteOpen(true)}
            aria-label="Search"
            title="Search"
            className="liquid-glass-nav w-10 h-10 md:w-11 md:h-11 rounded-full inline-flex items-center justify-center text-white/85 hover:text-white cursor-pointer"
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
                ? 'liquid-glass-active text-white'
                : 'liquid-glass-nav text-white/85 hover:text-white'
            }`}
          >
            <Bookmark size={17} className={activeTab === 'watchlist' ? 'fill-current' : ''} />
            {watchlist.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold tabular-nums inline-flex items-center justify-center bg-white/90 text-[#07090d]">
                {watchlist.length}
              </span>
            )}
          </button>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle Menu"
            className="liquid-glass-nav md:hidden w-10 h-10 rounded-full inline-flex items-center justify-center text-white/85 hover:text-white cursor-pointer"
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
                    ? 'liquid-glass-active'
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