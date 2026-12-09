import React from 'react';

const Footer: React.FC = () => {
  return (
    <footer className="bg-transparent py-10 px-5 sm:px-8 lg:px-14 mt-16">
      <div className="max-w-[1440px] mx-auto pt-6 border-t border-white/[0.06] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[12px] text-white/45">
        <p className="leading-relaxed">
          metime indexes third-party public streams and metadata via TMDB, AniList, and open sports feeds.
        </p>
        <span className="shrink-0 tabular-nums text-white/55">
          © {new Date().getFullYear()} metime
        </span>
      </div>
    </footer>
  );
};

export default Footer;