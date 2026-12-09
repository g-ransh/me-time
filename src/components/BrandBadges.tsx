import React from 'react';
import { MediaRatings } from '../lib/tmdb';

interface BrandBadgesProps {
  ratings: MediaRatings;
}

export const BrandBadges: React.FC<BrandBadgesProps> = ({ ratings }) => {
  return (
    <div className="inline-flex items-center gap-3 flex-wrap tabular-nums">
      {/* Real TMDB Logo + Score */}
      <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-white">
        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[4px] bg-[#032541] text-[9px] font-black tracking-tight text-[#01b4e4]">
          <span>TMDB</span>
          <span className="w-2 h-1.5 rounded-full bg-gradient-to-r from-[#90cea1] to-[#01b4e4] inline-block" />
        </span>
        <span>{ratings.tmdb}</span>
      </span>

      {/* Real IMDb Logo + Score */}
      <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-white">
        <span className="px-1.5 py-[1px] rounded-[4px] bg-[#F5C518] text-[#000000] text-[10px] font-black tracking-tighter leading-tight">
          IMDb
        </span>
        <span>{ratings.imdb}</span>
      </span>

      {/* Real Rotten Tomatoes Logo + Score */}
      <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-white">
        <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
          <circle cx="12" cy="13.5" r="8.5" fill="#FA320A" />
          <path
            d="M12 5.5c-1.8-2.2-4.5-2.3-6-1.2 1.8.3 3.2 1.1 3.8 2.2-1.7-.3-3.5.3-4.6 1.5 1.9-.2 3.6.2 4.7 1.1.7-.8 1.4-1.3 2.1-1.3s1.4.5 2.1 1.3c1.1-.9 2.8-1.3 4.7-1.1-1.1-1.2-2.9-1.8-4.6-1.5.6-1.1 2-1.9 3.8-2.2-1.5-1.1-4.2-1-6 1.2Z"
            fill="#00913A"
          />
        </svg>
        <span>{ratings.rottenTomatoes}</span>
      </span>
    </div>
  );
};

export default BrandBadges;