import React, { useState } from 'react';
import { isValidSafeUrl } from '../utils/translations';

interface Coc86CrestProps {
  logoUrl?: string;
  size?: number;
  className?: string;
  glow?: boolean;
}

export const Coc86Crest: React.FC<Coc86CrestProps> = ({
  logoUrl,
  size = 56,
  className = '',
  glow = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const allowImg =
    logoUrl &&
    (logoUrl.startsWith('data:image/') || isValidSafeUrl(logoUrl)) &&
    !imgFailed;

  const frameClass = glow
    ? 'ring-2 ring-white shadow-[0_0_24px_rgba(255,255,255,0.32)]'
    : 'border border-slate-200 shadow-xs';

  if (allowImg) {
    return (
      <img
        src={logoUrl}
        alt="COC 86"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        style={{ width: size, height: size }}
        className={`rounded-full object-cover bg-white shrink-0 ${frameClass} ${className}`}
      />
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 260 260"
      width={size}
      height={size}
      role="img"
      aria-label="COC 86 — Club of Chittagong Collegiates 86, Rhythm of Friendship, ESTD. 2011"
      className={`shrink-0 rounded-full bg-white ${frameClass} ${className}`}
    >
      <defs>
        <path id="cocWhiteTopArc" d="M 28 134 A 102 102 0 1 1 232 134" fill="none" />
        <path id="cocWhiteBottomArc" d="M 32 132 A 98 98 0 0 0 228 132" fill="none" />
      </defs>

      {/* Crisp white circular background with concentric heritage rings */}
      <circle cx="130" cy="130" r="127" fill="#FFFFFF" />
      <circle cx="130" cy="130" r="123" fill="none" stroke="#116530" strokeWidth="4.5" />
      <circle cx="130" cy="130" r="115" fill="none" stroke="#D95D24" strokeWidth="1.8" />
      <circle cx="130" cy="130" r="82" fill="#FFFFFF" stroke="#116530" strokeWidth="1.6" strokeOpacity="0.35" />

      {/* Top curved organization name */}
      <text
        fontSize="10.4"
        fontWeight="700"
        fill="#116530"
        letterSpacing="1.05"
        fontFamily="Plus Jakarta Sans, sans-serif"
      >
        <textPath href="#cocWhiteTopArc" startOffset="50%" textAnchor="middle">
          CLUB OF CHITTAGONG COLLEGIATES 86
        </textPath>
      </text>

      {/* Side accent dots */}
      <circle cx="31" cy="130" r="3" fill="#D95D24" />
      <circle cx="229" cy="130" r="3" fill="#D95D24" />

      {/* Bottom curved slogan */}
      <text
        fontSize="11.5"
        fontWeight="600"
        fill="#7A1C24"
        letterSpacing="1.1"
        fontStyle="italic"
        fontFamily="Playfair Display, Georgia, serif"
      >
        <textPath href="#cocWhiteBottomArc" startOffset="50%" textAnchor="middle">
          Rhythm of Friendship
        </textPath>
      </text>

      {/* Subtle horizontal rule above central wordmark */}
      <line x1="88" y1="88" x2="172" y2="88" stroke="#D95D24" strokeWidth="2" strokeLinecap="round" />

      {/* Clean modern COC 86 center typography (no shield/crest) */}
      <text
        x="130"
        y="124"
        textAnchor="middle"
        fontFamily="Plus Jakarta Sans, sans-serif"
        fontWeight="800"
        fontSize="38"
        fill="#116530"
        letterSpacing="3.5"
      >
        COC
      </text>
      <text
        x="130"
        y="164"
        textAnchor="middle"
        fontFamily="Playfair Display, Georgia, serif"
        fontWeight="700"
        fontSize="44"
        fill="#D95D24"
        letterSpacing="2"
      >
        86
      </text>

      {/* Subtle ESTD. 2011 footer line inside inner ring */}
      <line x1="94" y1="175" x2="166" y2="175" stroke="#116530" strokeWidth="1.2" strokeOpacity="0.4" />
      <text
        x="130"
        y="191"
        textAnchor="middle"
        fontFamily="Plus Jakarta Sans, sans-serif"
        fontWeight="700"
        fontSize="11"
        fill="#7A1C24"
        letterSpacing="2"
      >
        ESTD. 2011
      </text>
    </svg>
  );
};
