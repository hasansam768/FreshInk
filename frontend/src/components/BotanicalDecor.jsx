import React from 'react';

export function FreshInkLogo({ size = 'md', showTagline = false }) {
  const iconSize = size === 'lg' ? 'w-11 h-11' : size === 'sm' ? 'w-8 h-8' : 'w-9 h-9';
  const textSize = size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-lg' : 'text-xl';

  return (
    <div className="flex items-center space-x-2.5 select-none">
      <div className={`${iconSize} rounded-xl bg-gradient-to-br from-[#0f6b63] to-[#14b8a6] flex items-center justify-center shadow-sm text-white shrink-0`}>
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 6s1.5-2 5-2 5 2 5 2v14s-1.5-1-5-1-5 1-5 1V6z" />
          <path d="M12 6s1.5-2 5-2 5 2 5 2v14s-1.5-1-5-1-5 1-5 1V6z" />
          <path d="M12 6c0-2 1.8-3.5 3.5-4" />
        </svg>
      </div>
      <div className="flex flex-col">
        <span className={`${textSize} font-bold tracking-tight text-[#0f2926] leading-none`}>
          Fresh<span className="text-[#0f6b63]">Ink</span>
        </span>
        {showTagline && (
          <span className="text-[10px] font-medium tracking-wider uppercase text-[#5b7370] mt-1">
            Read · Write · Discover Fairly
          </span>
        )}
      </div>
    </div>
  );
}

export function BotanicalLeavesCorner({ className = '' }) {
  return (
    <svg
      viewBox="0 0 180 120"
      className={`pointer-events-none select-none ${className}`}
      fill="none"
    >
      <path
        d="M10 120 C20 75, 55 55, 85 45 C75 80, 50 110, 10 120 Z"
        fill="#a7dfd0"
        opacity="0.55"
      />
      <path
        d="M45 120 C60 85, 95 65, 130 65 C110 95, 80 115, 45 120 Z"
        fill="#5bc0ab"
        opacity="0.45"
      />
      <path
        d="M0 120 C5 60, 25 25, 48 12 C52 50, 35 90, 0 120 Z"
        fill="#0f6b63"
        opacity="0.22"
      />
    </svg>
  );
}

export function formatDaysAgo(publishDate, daysField) {
  let days = daysField;
  if (days === undefined || days === null) {
    if (!publishDate) return 'Recent';
    const diff = Date.now() - new Date(publishDate).getTime();
    days = Math.max(1, Math.floor(diff / (1000 * 60 * 60 * 24)));
  }
  if (days <= 1) return 'Today';
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  const years = Math.floor(days / 365);
  return `${years}y ago`;
}

export function formatCount(num) {
  const val = Number(num || 0);
  if (val >= 1000000) return `${(val / 1000000).toFixed(1)}M`;
  if (val >= 1000) return `${(val / 1000).toFixed(1)}K`;
  return String(val);
}
