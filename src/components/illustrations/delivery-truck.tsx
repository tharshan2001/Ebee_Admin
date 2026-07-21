function DeliveryTruckIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 500 300" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <defs>
        {/* Cardboard 3D faces */}
        <linearGradient id="boxTop" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#F5DDA0" />
          <stop offset="100%" stopColor="#ECCF90" />
        </linearGradient>
        <linearGradient id="boxLeft" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#D4B87A" />
          <stop offset="100%" stopColor="#C8A868" />
        </linearGradient>
        <linearGradient id="boxRight" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#BE9A58" />
          <stop offset="100%" stopColor="#B08E4C" />
        </linearGradient>
        {/* Truck cab */}
        <linearGradient id="cabTop" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FCC94C" />
          <stop offset="100%" stopColor="#F8BA43" />
        </linearGradient>
        <linearGradient id="cabLeft" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E8A030" />
          <stop offset="100%" stopColor="#D89020" />
        </linearGradient>
        <linearGradient id="cabRight" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E0A028" />
          <stop offset="100%" stopColor="#CC8818" />
        </linearGradient>
        {/* Glass */}
        <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#C0E8FF" />
          <stop offset="100%" stopColor="#88C8F0" />
        </linearGradient>
        {/* Flatbed */}
        <linearGradient id="bedTop" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#58585E" />
          <stop offset="100%" stopColor="#4C4C52" />
        </linearGradient>
        <linearGradient id="bedSide" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#38383E" />
          <stop offset="100%" stopColor="#2C2C32" />
        </linearGradient>
        {/* Ground shadow */}
        <radialGradient id="gShadow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#000" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* ============ GROUND ============ */}
      <ellipse cx="280" cy="275" rx="240" ry="30" fill="#6BAF6E" opacity="0.4" />

      {/* ============ ROAD (diagonal, bottom-right to mid-left) ============ */}
      <path d="M520 290 L60 210 L40 228 L500 308Z" fill="#D4D4D8" />
      <path d="M510 296 L70 216" stroke="#EAB308" strokeWidth="1.5" strokeDasharray="10 8" opacity="0.35" />

      {/* ============ GROUND SHADOWS ============ */}
      <ellipse cx="285" cy="275" rx="80" ry="12" fill="url(#gShadow)" />
      <ellipse cx="175" cy="255" rx="30" ry="6" fill="url(#gShadow)" />

      {/* ============ BACKGROUND TREES ============ */}
      <g opacity="0.75">
        <g transform="translate(90, 105)">
          <polygon points="0,-28 -12,10 12,10" fill="#3D8B40" />
          <polygon points="0,-40 -8,0 8,0" fill="#4CAF50" />
          <rect x="-1.5" y="10" width="3" height="7" rx="1" fill="#8B6F47" />
        </g>
        <g transform="translate(155, 88)">
          <polygon points="0,-22 -10,7 10,7" fill="#3D8B40" />
          <polygon points="0,-32 -7,0 7,0" fill="#4CAF50" />
          <rect x="-1.5" y="7" width="3" height="5" rx="1" fill="#8B6F47" />
        </g>
        <g transform="translate(320, 82)">
          <polygon points="0,-26 -11,9 11,9" fill="#3D8B40" />
          <polygon points="0,-38 -8,0 8,0" fill="#4CAF50" />
          <rect x="-1.5" y="9" width="3" height="6" rx="1" fill="#8B6F47" />
        </g>
        <g transform="translate(400, 98)">
          <polygon points="0,-20 -9,6 9,6" fill="#3D8B40" />
          <polygon points="0,-28 -6,0 6,0" fill="#4CAF50" />
          <rect x="-1" y="6" width="2" height="5" rx="1" fill="#8B6F47" />
        </g>
        <g transform="translate(50, 125)">
          <polygon points="0,-24 -10,8 10,8" fill="#3D8B40" />
          <polygon points="0,-34 -7,0 7,0" fill="#4CAF50" />
          <rect x="-1.5" y="8" width="3" height="6" rx="1" fill="#8B6F47" />
        </g>
      </g>

      {/* ======================================================
           DELIVERY TRUCK — proper isometric (30° grid)
           Facing bottom-left. Cab on left, flatbed on right.
           ====================================================== */}
      <g transform="translate(210, 155)">

        {/* --- FLATBED (dark grey open cargo area) --- */}
        {/* Top face */}
        <polygon points="20,-20 85,-20 95,-14 30,-14" fill="url(#bedTop)" />
        {/* Left face */}
        <polygon points="20,-20 30,-14 30,8 20,2" fill="url(#bedSide)" />
        {/* Right face */}
        <polygon points="85,-20 95,-14 95,8 85,2" fill="#28282E" />

        {/* --- CAB (mustard yellow, compact rounded) --- */}
        {/* Top face */}
        <polygon points="0,-34 24,-34 24,-22 0,-22" fill="url(#cabTop)" />
        {/* Left face (driver side) */}
        <polygon points="0,-34 0,-4 12,2 12,-28" fill="url(#cabLeft)" />
        {/* Right face (front/windshield side) */}
        <polygon points="24,-34 24,-4 12,2 12,-28" fill="url(#cabRight)" />

        {/* Windshield (pale-tinted) */}
        <polygon points="14,-30 22,-30 22,-14 14,-14" fill="url(#glass)" opacity="0.85" />
        {/* Glass highlight */}
        <polygon points="15,-29 18,-29 18,-20 15,-20" fill="white" opacity="0.2" />

        {/* Side window (left face) */}
        <polygon points="3,-30 10,-30 10,-16 3,-16" fill="url(#glass)" opacity="0.7" />

        {/* Front grille / bumper */}
        <polygon points="24,-8 28,-6 28,0 24,-2" fill="#9CA3AF" />
        <polygon points="24,-6 28,-4 28,-1 24,-3" fill="#6B7280" />

        {/* Headlight */}
        <rect x="24" y="-10" width="3" height="3" rx="1" fill="#FEF3C7" />

        {/* --- WHEELS (dark charcoal, hubcaps) --- */}
        <ellipse cx="6" cy="4" rx="6.5" ry="5" fill="#374151" />
        <ellipse cx="6" cy="4" rx="3.5" ry="2.8" fill="#6B7280" />
        <ellipse cx="6" cy="4" rx="1.5" ry="1.2" fill="#9CA3AF" />

        <ellipse cx="72" cy="4" rx="6.5" ry="5" fill="#374151" />
        <ellipse cx="72" cy="4" rx="3.5" ry="2.8" fill="#6B7280" />
        <ellipse cx="72" cy="4" rx="1.5" ry="1.2" fill="#9CA3AF" />
      </g>

      {/* ======================================================
           MAIN PARCEL ON TRUCK — large cubic box, 3-face shading
           ====================================================== */}
      <g transform="translate(248, 118)">
        {/* Top face (lightest — overhead light) */}
        <polygon points="0,-22 32,-22 42,-16 10,-16" fill="url(#boxTop)" />
        {/* Left face (mid-tone shadow) */}
        <polygon points="0,-22 10,-16 10,6 0,0" fill="url(#boxLeft)" />
        {/* Right face (darkest) */}
        <polygon points="32,-22 42,-16 42,6 32,0" fill="url(#boxRight)" />
        {/* Tape seam across top */}
        <line x1="16" y1="-19" x2="26" y2="-19" stroke="#C8A868" strokeWidth="0.7" opacity="0.5" />
        <line x1="21" y1="-22" x2="31" y2="-16" stroke="#C8A868" strokeWidth="0.5" opacity="0.35" />
      </g>

      {/* ======================================================
           GROUND PARCELS — two boxes on grass, foreground
           ====================================================== */}
      {/* Box A — upright */}
      <g transform="translate(155, 235)">
        <polygon points="0,-18 24,-18 32,-13 8,-13" fill="url(#boxTop)" />
        <polygon points="0,-18 8,-13 8,4 0,-1" fill="url(#boxLeft)" />
        <polygon points="24,-18 32,-13 32,4 24,-1" fill="url(#boxRight)" />
        {/* Tape line */}
        <line x1="12" y1="-16" x2="20" y2="-16" stroke="#C8A868" strokeWidth="0.5" opacity="0.45" />
      </g>

      {/* Box B — slightly offset behind */}
      <g transform="translate(172, 226)">
        <polygon points="0,-15 20,-15 26,-11 6,-11" fill="url(#boxTop)" />
        <polygon points="0,-15 6,-11 6,3 0,-1" fill="url(#boxLeft)" />
        <polygon points="20,-15 26,-11 26,3 20,-1" fill="url(#boxRight)" />
      </g>
    </svg>
  )
}

export { DeliveryTruckIllustration }
