import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Search, Film, Home, Compass, Settings, User, Tv, Radio } from 'lucide-react';
import { useStore, ActiveTabType } from '../store/useStore';

const Navbar: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    isSearchOpen,
  } = useStore();

  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isSearchOpen && searchRef.current) searchRef.current.focus();
  }, [isSearchOpen]);

  const navItems: { id: ActiveTabType; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'movies', label: 'Movies' },
    { id: 'series', label: 'Series' },
    { id: 'sports', label: 'Sports Live' },
    { id: 'genres', label: 'Discover' },
    { id: 'watchlist', label: 'My List' },
  ];

  const thinWaterStyle: React.CSSProperties = {
    backgroundColor: 'rgba(13, 17, 23, 0.15)',
    backdropFilter: 'blur(5px) saturate(180%) brightness(100%)',
    WebkitBackdropFilter: 'blur(5px) saturate(180%) brightness(100%)',
    fontFamily: '"Inter", sans-serif',
  };

  return (
    <>
      {/* ── Top Custom Fluid Navigation Dock ── */}
      <motion.header
        className="fixed top-6 left-1/2 -translate-x-1/2 z-50 flex justify-center w-auto max-w-[95vw]"
        initial={{ y: -80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        style={{ fontFamily: '"Inter", sans-serif' }}
      >
        <div
          className="flex items-center gap-[32px] p-[6px_10px] rounded-full select-none"
          style={{
            ...thinWaterStyle,
            border: 'none',
            boxShadow: '0 0px 1px rgba(0, 0, 0, 0.1), inset 0 1px 1px rgba(255, 255, 255, 0.05)',
          }}
        >
          {/* Brand Emblem */}
          <motion.button
            className="flex items-center justify-center w-[34px] h-[34px] rounded-full shrink-0 text-white/80 hover:text-white cursor-pointer"
            onClick={() => setActiveTab('home')}
            whileHover={{ scale: 1.15 }}
            whileTap={{ scale: 1.05 }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="w-[19px] h-[19px]">
              <circle cx="12" cy="12" r="10" />
              <circle cx="12" cy="12" r="3" />
              <circle cx="12" cy="7" r="1" fill="currentColor" />
              <circle cx="12" cy="17" r="1" fill="currentColor" />
              <circle cx="7" cy="12" r="1" fill="currentColor" />
              <circle cx="17" cy="12" r="1" fill="currentColor" />
            </svg>
          </motion.button>

          {/* Main Navigation Row */}
          <nav className="hidden md:flex items-center gap-[24px]">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className="text-[14px] tracking-wide transition-all duration-200 relative py-0.5 cursor-pointer antialiased flex items-center gap-1.5 whitespace-nowrap"
                  style={{
                    color: isActive ? '#ffffff' : 'rgba(255, 255, 255, 0.7)',
                    fontWeight: isActive ? 700 : 600,
                  }}
                  onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.color = 'rgba(255, 255, 255, 0.95)'; }}
                  onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.color = 'rgba(255, 255, 255, 0.7)'; }}
                >
                  {item.id === 'sports' && (
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                  )}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Compact Utilities */}
          <div className="flex items-center gap-[10px] text-white/35">
            <motion.button
              key="icon"
              onClick={() => setActiveTab('search')}
              className={`w-[34px] h-[34px] rounded-full flex items-center justify-center transition-colors border border-transparent hover:border-white/5 cursor-pointer ${
                activeTab === 'search' ? 'text-white bg-white/10' : 'text-white/40 hover:text-white'
              }`}
              whileHover={{ scale: 1.10 }}
              whileTap={{ scale: 1.00 }}
            >
              <Search size={15} />
            </motion.button>

            <motion.button
              className="w-[34px] h-[34px] rounded-full flex items-center justify-center hidden md:flex hover:text-white transition-colors border border-transparent hover:border-white/5 cursor-pointer text-white/40"
              whileHover={{ scale: 1.10 }}
              whileTap={{ scale: 1.00 }}
              title="Profile"
            >
              <User size={15} />
            </motion.button>

            <motion.button
              className="w-[34px] h-[34px] rounded-full flex items-center justify-center hidden md:flex hover:text-white transition-colors border border-transparent hover:border-white/5 cursor-pointer text-white/40"
              whileHover={{ scale: 1.10 }}
              whileTap={{ scale: 1.00 }}
              title="Settings"
            >
              <Settings size={15} />
            </motion.button>
          </div>
        </div>
      </motion.header>

      {/* ── Compact Mobile Bottom Tab Bar ── */}
      <div className="md:hidden fixed bottom-4 left-4 right-4 z-40">
        <div
          className="flex items-center justify-around py-2 rounded-xl"
          style={{
            ...thinWaterStyle,
            boxShadow: '0 1px 1000px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.25)',
          }}
        >
          {(
            [
              { id: 'home', label: 'Home', icon: Home },
              { id: 'movies', label: 'Movies', icon: Film },
              { id: 'series', label: 'Series', icon: Tv },
              { id: 'sports', label: 'Live', icon: Radio },
              { id: 'genres', label: 'Discover', icon: Compass },
              { id: 'watchlist', label: 'My List', icon: User },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className="flex flex-col items-center gap-0.5 px-2.5 py-0.5 rounded-lg transition-all cursor-pointer antialiased"
                style={{ color: isActive ? '#fff' : 'rgba(255,255,255,0.35)' }}
              >
                <Icon size={15} className={id === 'sports' && isActive ? 'text-red-500' : ''} />
                <span className="text-[10px] font-medium tracking-wide">{label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
};

export default Navbar;