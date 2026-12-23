import React from 'react';

interface Coc86CrestProps {
  logoUrl?: string;
  size?: number;
  className?: string;
  glow?: boolean;
}

export const Coc86Crest: React.FC<Coc86CrestProps> = ({
  size = 56,
  className = '',
  glow = false,
}) => {
  if (glow) {
    const borderClass =
      size >= 100
        ? 'border-[6px] border-[#D97706]'
        : 'border-2 border-[#D97706]';

    return (
      <div
        style={{ width: size, height: size }}
        className={`rounded-full overflow-hidden bg-white p-0 shadow-none shrink-0 ${borderClass} ${className}`}
      >
        <img
          src="/logo.png"
          alt="COC 86 Logo"
          className="w-full h-full object-cover rounded-full select-none"
          draggable={false}
        />
      </div>
    );
  }

  return (
    <div
      style={{ width: size, height: size }}
      className={`rounded-full bg-white flex items-center justify-center overflow-hidden p-0 shrink-0 border border-slate-200/90 shadow-xs ${className}`}
    >
      <img
        src="/logo.png"
        alt="COC 86 Logo"
        className="w-full h-full object-cover rounded-full select-none"
        draggable={false}
      />
    </div>
  );
};
