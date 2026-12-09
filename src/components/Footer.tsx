import React from 'react';

const Footer: React.FC = () => {
  return (
    <footer className="py-8 px-4 sm:px-8 lg:px-12 mt-14">
      <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[12px] text-white/45">
        <p className="leading-relaxed">
          metime does not host any files on its servers. All content is provided by non-affiliated
          third parties via TMDB &amp; public streams.
        </p>
        <span className="shrink-0 tabular-nums text-white/60">
          © {new Date().getFullYear()} metime
        </span>
      </div>
    </footer>
  );
};

export default Footer;