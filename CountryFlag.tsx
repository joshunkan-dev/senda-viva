import React from 'react';
import {RegionId} from './dialogueData';

export type CountryKey = 'malabo' | 'antigua' | 'lapaz' | 'equatorial_guinea' | 'guatemala' | 'bolivia' | RegionId;

interface CountryFlagProps {
  country: CountryKey;
  className?: string;
  title?: string;
}

export const CountryFlag: React.FC<CountryFlagProps> = ({
  country,
  className = 'w-7 h-5',
  title,
}) => {
  const norm = country.toLowerCase();

  // 1. EQUATORIAL GUINEA (Malabo)
  // Tricolor: Green (top), White (middle), Red (bottom) with Blue isosceles hoist triangle
  // Central silk-cotton tree (Ceiba) shield with 6 gold stars above and ribbon below
  if (norm === 'malabo' || norm === 'equatorial_guinea' || norm.includes('guinea')) {
    return (
      <svg
        viewBox="0 0 60 40"
        className={`inline-block shrink-0 rounded-sm shadow-sm overflow-hidden border border-black/30 ${className}`}
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={title || 'Flag of Equatorial Guinea'}>
        <title>{title || 'Equatorial Guinea'}</title>
        {/* Top green band */}
        <rect x="0" y="0" width="60" height="13.33" fill="#00732f" />
        {/* Middle white band */}
        <rect x="0" y="13.33" width="60" height="13.34" fill="#ffffff" />
        {/* Bottom red band */}
        <rect x="0" y="26.67" width="60" height="13.33" fill="#ce1126" />
        {/* Hoist blue triangle */}
        <polygon points="0,0 20,20 0,40" fill="#0072ce" />
        {/* Central Ceiba / Silk-cotton tree emblem on white band */}
        <g transform="translate(35, 20) scale(0.68)">
          {/* Shield frame */}
          <path
            d="M-7,-7 L7,-7 C7,1 5,7 0,9.5 C-5,7 -7,1 -7,-7 Z"
            fill="#e2e8f0"
            stroke="#475569"
            strokeWidth="0.8"
          />
          {/* Ceiba trunk and branches */}
          <path
            d="M-1,5 L-1.2,-1 L-3,-4 L-1.5,-4 L0,-1.5 L1.5,-4 L3,-4 L1.2,-1 L1,5 Z"
            fill="#78350f"
          />
          {/* Foliage */}
          <circle cx="0" cy="-4.5" r="4.2" fill="#15803d" />
          <circle cx="-2.5" cy="-3.5" r="2.8" fill="#16a34a" />
          <circle cx="2.5" cy="-3.5" r="2.8" fill="#16a34a" />
          {/* 6 golden stars arched above shield */}
          <g fill="#eab308">
            <circle cx="-5.5" cy="-9.2" r="0.85" />
            <circle cx="-3.3" cy="-10.1" r="0.85" />
            <circle cx="-1.1" cy="-10.5" r="0.85" />
            <circle cx="1.1" cy="-10.5" r="0.85" />
            <circle cx="3.3" cy="-10.1" r="0.85" />
            <circle cx="5.5" cy="-9.2" r="0.85" />
          </g>
          {/* Motto ribbon: UNIDAD, PAZ, JUSTICIA */}
          <path
            d="M-7.5,10.5 Q0,12.5 7.5,10.5"
            fill="none"
            stroke="#94a3b8"
            strokeWidth="1.2"
          />
        </g>
      </svg>
    );
  }

  // 2. GUATEMALA (Antigua)
  // Vertical triband: Maya Sky-blue, White, Maya Sky-blue
  // Central Guatemalan coat of arms with Quetzal perched on scroll, crossed rifles & swords, and laurel wreath
  if (norm === 'antigua' || norm === 'guatemala') {
    return (
      <svg
        viewBox="0 0 60 40"
        className={`inline-block shrink-0 rounded-sm shadow-sm overflow-hidden border border-black/30 ${className}`}
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={title || 'Flag of Guatemala'}>
        <title>{title || 'Guatemala'}</title>
        {/* Left sky-blue stripe */}
        <rect x="0" y="0" width="20" height="40" fill="#4997d0" />
        {/* Center white stripe */}
        <rect x="20" y="0" width="20" height="40" fill="#ffffff" />
        {/* Right sky-blue stripe */}
        <rect x="40" y="0" width="20" height="40" fill="#4997d0" />
        {/* Central emblem */}
        <g transform="translate(30, 20) scale(0.72)">
          {/* Laurel wreath encircling center */}
          <circle
            cx="0"
            cy="0"
            r="9.5"
            fill="none"
            stroke="#16a34a"
            strokeWidth="1.5"
            strokeDasharray="1.8, 1.2"
          />
          {/* Crossed Remington rifles */}
          <line x1="-8" y1="-8" x2="8" y2="8" stroke="#334155" strokeWidth="1.1" />
          <line x1="8" y1="-8" x2="-8" y2="8" stroke="#334155" strokeWidth="1.1" />
          {/* Crossed golden swords */}
          <line x1="-7.5" y1="7.5" x2="7.5" y2="-7.5" stroke="#eab308" strokeWidth="0.9" />
          <line x1="7.5" y1="7.5" x2="-7.5" y2="-7.5" stroke="#eab308" strokeWidth="0.9" />
          {/* Parchment scroll */}
          <rect
            x="-4.5"
            y="-3.5"
            width="9"
            height="7.5"
            rx="0.8"
            fill="#fef9c3"
            stroke="#ca8a04"
            strokeWidth="0.6"
          />
          {/* Scroll lines */}
          <line x1="-3" y1="-1" x2="3" y2="-1" stroke="#a16207" strokeWidth="0.5" />
          <line x1="-3" y1="1" x2="3" y2="1" stroke="#a16207" strokeWidth="0.5" />
          {/* Resplendent Quetzal perched atop scroll */}
          {/* Emerald body & head */}
          <path
            d="M-1.5,-7 C-0.5,-8 1.5,-7.5 1.8,-4.5 C1.8,-2.5 0.5,-1.5 -1.2,-2.5 Z"
            fill="#059669"
          />
          {/* Crimson scarlet chest */}
          <circle cx="0.2" cy="-3.5" r="1.3" fill="#dc2626" />
          {/* Long cascading tail feathers */}
          <path
            d="M1,-2.5 C3.2,3 2.5,7.5 3.5,12"
            fill="none"
            stroke="#059669"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <path
            d="M0.5,-2 C2.2,2.5 1.8,6 2.5,10"
            fill="none"
            stroke="#10b981"
            strokeWidth="0.8"
            strokeLinecap="round"
          />
        </g>
      </svg>
    );
  }

  // 3. BOLIVIA (La Paz)
  // Horizontal tricolor: Red (top), Yellow (middle), Green (bottom)
  // Central coat of arms on yellow stripe: Condor, Cerro Rico, Llama, wheat, 10 stars, crossed flags
  return (
    <svg
      viewBox="0 0 60 40"
      className={`inline-block shrink-0 rounded-sm shadow-sm overflow-hidden border border-black/30 ${className}`}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={title || 'Flag of Bolivia'}>
      <title>{title || 'Bolivia'}</title>
      {/* Red top stripe */}
      <rect x="0" y="0" width="60" height="13.33" fill="#d52b1e" />
      {/* Yellow middle stripe */}
      <rect x="0" y="13.33" width="60" height="13.34" fill="#fcd116" />
      {/* Green bottom stripe */}
      <rect x="0" y="26.67" width="60" height="13.33" fill="#007934" />
      {/* Central Bolivian Coat of Arms */}
      <g transform="translate(30, 20) scale(0.7)">
        {/* Flanking mini tricolor flags */}
        <polygon points="-8,-4 -5,-6.5 -5,-1.5" fill="#d52b1e" />
        <polygon points="8,-4 5,-6.5 5,-1.5" fill="#007934" />
        {/* Andean condor perched atop */}
        <path
          d="M-5,-7 C-2,-10 2,-10 5,-7 C3,-6.2 -3,-6.2 -5,-7 Z"
          fill="#1e293b"
        />
        <path d="M-6.5,-6 C-8.5,-8.5 -5,-9.5 -2.5,-7.2" fill="none" stroke="#1e293b" strokeWidth="0.8" />
        <path d="M6.5,-6 C8.5,-8.5 5,-9.5 2.5,-7.2" fill="none" stroke="#1e293b" strokeWidth="0.8" />
        {/* Oval Cartouche with golden border */}
        <ellipse cx="0" cy="0.5" rx="6.5" ry="5.5" fill="#60a5fa" stroke="#eab308" strokeWidth="0.9" />
        {/* Rising sun */}
        <circle cx="2" cy="-1.8" r="1.8" fill="#f59e0b" />
        {/* Cerro Rico Mountain */}
        <polygon points="-5,3.5 -1.2,-0.8 3.5,3.5" fill="#b45309" />
        <polygon points="-1,3.5 1.5,0.5 4,3.5" fill="#78350f" />
        {/* Llama & palm/wheat */}
        <ellipse cx="-2.5" cy="2.2" rx="1.1" ry="1.4" fill="#ffffff" />
        <circle cx="-2.5" cy="0.8" r="0.65" fill="#ffffff" />
        <rect x="1.5" y="1.8" width="1.2" height="2" fill="#fef08a" />
        {/* 10 stars along bottom rim */}
        <g fill="#eab308">
          <circle cx="-4" cy="4.2" r="0.55" />
          <circle cx="-2" cy="4.9" r="0.55" />
          <circle cx="0" cy="5.2" r="0.55" />
          <circle cx="2" cy="4.9" r="0.55" />
          <circle cx="4" cy="4.2" r="0.55" />
        </g>
      </g>
    </svg>
  );
};
