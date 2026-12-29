import React, { useState } from 'react';
import arcLogo from '../../assets/arc_logo.jpg';

/**
 * Logo officiel ARC Recouvrement issu de https://arc-recouvrement.tn/images/Logo.jpg,
 * encapsulé sur fond blanc net pour garantir un contraste fidèle sur les bandeaux #003366 et #0A4B63.
 */
export const ArcLogo: React.FC<{
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ size = 'md', className = '' }) => {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'h-9 px-2 py-1 rounded-md'
      : size === 'lg'
        ? 'h-16 px-4 py-2 rounded-xl'
        : 'h-11 px-2.5 py-1.5 rounded-lg';

  const imgClass =
    size === 'sm'
      ? 'h-7 w-auto'
      : size === 'lg'
        ? 'h-12 w-auto'
        : 'h-8 w-auto';

  if (failed) {
    return (
      <div
        className={`inline-flex items-center justify-center bg-white shadow-xs select-none ${dims} ${className}`}
        aria-label="ARC Recouvrement"
      >
        <span className="font-display font-bold tracking-tight text-[#141C24] text-sm">
          ARC
          <span className="ml-1 font-semibold text-[#149ED3]">Recouvrement</span>
        </span>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center justify-center bg-white shadow-xs ${dims} ${className}`}>
      <img
        src={arcLogo}
        alt="ARC Recouvrement"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${imgClass} object-contain`}
      />
    </div>
  );
};
