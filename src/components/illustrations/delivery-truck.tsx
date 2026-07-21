function DeliveryTruckIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 260" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      {/* Grass ground */}
      <ellipse cx="200" cy="240" rx="200" ry="30" fill="#5E9E62" opacity="0.3" />

      {/* Road — diagonal from bottom-right to mid-left */}
      <path d="M420 250 L80 180 L60 195 L400 265Z" fill="#D1D5DB" />
      <path d="M420 250 L80 180 L60 195 L400 265Z" fill="url(#roadGrain)" opacity="0.3" />
      {/* Road center line */}
      <path d="M410 257 L90 187" stroke="#FCD34D" strokeWidth="1.5" strokeDasharray="8 6" opacity="0.6" />

      {/* Trees — background, scattered */}
      {/* Tree 1 */}
      <g transform="translate(100, 120)">
        <polygon points="0,-30 -14,10 14,10" fill="#3D8B40" />
        <polygon points="0,-42 -10,0 10,0" fill="#4CAF50" />
        <rect x="-2" y="10" width="4" height="8" rx="1" fill="#8B6F47" />
      </g>
      {/* Tree 2 */}
      <g transform="translate(160, 100)">
        <polygon points="0,-24 -11,8 11,8" fill="#3D8B40" />
        <polygon points="0,-34 -8,0 8,0" fill="#4CAF50" />
        <rect x="-1.5" y="8" width="3" height="6" rx="1" fill="#8B6F47" />
      </g>
      {/* Tree 3 */}
      <g transform="translate(260, 95)">
        <polygon points="0,-28 -13,10 13,10" fill="#3D8B40" />
        <polygon points="0,-40 -9,0 9,0" fill="#4CAF50" />
        <rect x="-2" y="10" width="4" height="7" rx="1" fill="#8B6F47" />
      </g>
      {/* Tree 4 — far right */}
      <g transform="translate(340, 110)">
        <polygon points="0,-20 -9,6 9,6" fill="#3D8B40" />
        <polygon points="0,-28 -7,0 7,0" fill="#4CAF50" />
        <rect x="-1.5" y="6" width="3" height="5" rx="1" fill="#8B6F47" />
      </g>
      {/* Tree 5 — far left */}
      <g transform="translate(40, 135)">
        <polygon points="0,-22 -10,7 10,7" fill="#3D8B40" />
        <polygon points="0,-32 -7,0 7,0" fill="#4CAF50" />
        <rect x="-1.5" y="7" width="3" height="6" rx="1" fill="#8B6F47" />
      </g>

      {/* Foreground boxes — two stacked on grass left of road */}
      <g transform="translate(120, 195)">
        {/* Bottom box */}
        <rect x="0" y="0" width="30" height="22" rx="2" fill="#D4A76A" />
        <rect x="0" y="0" width="30" height="22" rx="2" fill="url(#boxShadow)" opacity="0.15" />
        <line x1="0" y1="6" x2="30" y2="6" stroke="#C49656" strokeWidth="0.8" />
        <line x1="15" y1="0" x2="15" y2="22" stroke="#C49656" strokeWidth="0.8" />
        {/* Top box (slightly offset) */}
        <rect x="4" y="-18" width="26" height="18" rx="2" fill="#E0B97A" />
        <rect x="4" y="-18" width="26" height="18" rx="2" fill="url(#boxShadow)" opacity="0.1" />
        <line x1="4" y1="-12" x2="30" y2="-12" stroke="#CFA96A" strokeWidth="0.8" />
        <line x1="17" y1="-18" x2="17" y2="0" stroke="#CFA96A" strokeWidth="0.8" />
      </g>

      {/* Delivery Truck — isometric style, driving down-left */}
      <g transform="translate(230, 170)">
        {/* Truck body — orange/yellow cab */}
        <path d="M0,30 L0,10 Q0,4 6,4 L50,4 L50,30Z" fill="#F5A623" />
        <path d="M0,30 L0,10 Q0,4 6,4 L50,4 L50,30Z" fill="url(#truckCab)" opacity="0.3" />

        {/* Windshield */}
        <path d="M6,6 L20,6 L20,20 L6,20Z" fill="#87CEEB" opacity="0.7" />
        <path d="M6,6 L20,6 L20,20 L6,20Z" fill="url(#glassShine)" opacity="0.4" />

        {/* Truck bed — beige cardboard box on back */}
        <rect x="24" y="-20" width="36" height="24" rx="2" fill="#E8CFA0" />
        <rect x="24" y="-20" width="36" height="24" rx="2" fill="url(#boxShadow)" opacity="0.1" />
        <line x1="24" y1="-14" x2="60" y2="-14" stroke="#D4B888" strokeWidth="0.8" />
        <line x1="42" y1="-20" x2="42" y2="4" stroke="#D4B888" strokeWidth="0.8" />

        {/* Wheels */}
        <circle cx="12" cy="32" r="5" fill="#374151" />
        <circle cx="12" cy="32" r="2.5" fill="#6B7280" />
        <circle cx="44" cy="32" r="5" fill="#374151" />
        <circle cx="44" cy="32" r="2.5" fill="#6B7280" />

        {/* Headlight */}
        <rect x="0" y="22" width="4" height="4" rx="1" fill="#FDE68A" />

        {/* Side mirror */}
        <rect x="-4" y="8" width="4" height="3" rx="1" fill="#9CA3AF" />
      </g>

      {/* Gradient definitions */}
      <defs>
        <linearGradient id="roadGrain" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#9CA3AF" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#D1D5DB" stopOpacity="0.1" />
        </linearGradient>
        <linearGradient id="truckCab" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.15" />
        </linearGradient>
        <linearGradient id="boxShadow" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#000000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id="glassShine" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export { DeliveryTruckIllustration }
