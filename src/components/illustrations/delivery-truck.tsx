function DeliveryTruckIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 420 260" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      {/* Road — diagonal */}
      <path d="M440 255 L60 175 L40 192 L420 270Z" fill="#D1D5DB" />
      <path d="M430 262 L70 182" stroke="#FCD34D" strokeWidth="1.5" strokeDasharray="8 6" opacity="0.5" />

      {/* Background trees */}
      <g transform="translate(80, 115)">
        <polygon points="0,-28 -12,10 12,10" fill="#3D8B40" />
        <polygon points="0,-40 -9,0 9,0" fill="#4CAF50" />
        <rect x="-2" y="10" width="4" height="7" rx="1" fill="#8B6F47" />
      </g>
      <g transform="translate(150, 95)">
        <polygon points="0,-22 -10,7 10,7" fill="#3D8B40" />
        <polygon points="0,-32 -7,0 7,0" fill="#4CAF50" />
        <rect x="-1.5" y="7" width="3" height="5" rx="1" fill="#8B6F47" />
      </g>
      <g transform="translate(280, 90)">
        <polygon points="0,-26 -11,9 11,9" fill="#3D8B40" />
        <polygon points="0,-38 -8,0 8,0" fill="#4CAF50" />
        <rect x="-1.5" y="9" width="3" height="6" rx="1" fill="#8B6F47" />
      </g>
      <g transform="translate(360, 105)">
        <polygon points="0,-20 -9,6 9,6" fill="#3D8B40" />
        <polygon points="0,-28 -7,0 7,0" fill="#4CAF50" />
        <rect x="-1.5" y="6" width="3" height="5" rx="1" fill="#8B6F47" />
      </g>

      {/* Foreground packages — left side, stacked on grass */}
      <g transform="translate(90, 195)">
        {/* Bottom box large */}
        <rect x="0" y="0" width="34" height="24" rx="2" fill="#D4A76A" />
        <line x1="0" y1="7" x2="34" y2="7" stroke="#C49656" strokeWidth="0.8" />
        <line x1="17" y1="0" x2="17" y2="24" stroke="#C49656" strokeWidth="0.8" />
        {/* Middle box */}
        <rect x="5" y="-20" width="28" height="20" rx="2" fill="#E0B97A" />
        <line x1="5" y1="-13" x2="33" y2="-13" stroke="#CFA96A" strokeWidth="0.8" />
        <line x1="19" y1="-20" x2="19" y2="0" stroke="#CFA96A" strokeWidth="0.8" />
        {/* Top small box */}
        <rect x="10" y="-36" width="20" height="16" rx="2" fill="#ECCFA0" />
        <line x1="10" y1="-30" x2="30" y2="-30" stroke="#D4B888" strokeWidth="0.8" />
        <line x1="20" y1="-36" x2="20" y2="-20" stroke="#D4B888" strokeWidth="0.8" />
      </g>

      {/* Extra packages — right foreground near road */}
      <g transform="translate(320, 205)">
        <rect x="0" y="0" width="26" height="18" rx="2" fill="#D4A76A" />
        <line x1="0" y1="5" x2="26" y2="5" stroke="#C49656" strokeWidth="0.8" />
        <line x1="13" y1="0" x2="13" y2="18" stroke="#C49656" strokeWidth="0.8" />
        <rect x="4" y="-16" width="22" height="16" rx="2" fill="#E0B97A" />
        <line x1="4" y1="-10" x2="26" y2="-10" stroke="#CFA96A" strokeWidth="0.8" />
      </g>

      {/* Delivery Truck */}
      <g transform="translate(190, 165)">
        {/* Truck cab — warm orange */}
        <path d="M0,32 L0,10 Q0,4 6,4 L52,4 L52,32Z" fill="#F59E0B" />
        <path d="M0,32 L0,10 Q0,4 6,4 L52,4 L52,32Z" fill="url(#cabShine)" opacity="0.3" />

        {/* Windshield */}
        <path d="M7,6 L22,6 L22,22 L7,22Z" fill="#7DD3FC" opacity="0.8" />
        <path d="M7,6 L22,6 L22,22 L7,22Z" fill="url(#glassShine)" opacity="0.5" />

        {/* Truck bed boxes */}
        <rect x="26" y="-22" width="38" height="26" rx="2" fill="#E8CFA0" />
        <line x1="26" y1="-15" x2="64" y2="-15" stroke="#D4B888" strokeWidth="0.8" />
        <line x1="45" y1="-22" x2="45" y2="4" stroke="#D4B888" strokeWidth="0.8" />
        {/* Small box on top of truck bed */}
        <rect x="32" y="-36" width="24" height="14" rx="2" fill="#F0D89A" />
        <line x1="32" y1="-30" x2="56" y2="-30" stroke="#DCC088" strokeWidth="0.8" />

        {/* Wheels */}
        <circle cx="13" cy="34" r="5.5" fill="#374151" />
        <circle cx="13" cy="34" r="2.8" fill="#6B7280" />
        <circle cx="46" cy="34" r="5.5" fill="#374151" />
        <circle cx="46" cy="34" r="2.8" fill="#6B7280" />

        {/* Headlight */}
        <rect x="0" y="24" width="4" height="4" rx="1" fill="#FEF3C7" />
      </g>

      <defs>
        <linearGradient id="cabShine" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.1" />
        </linearGradient>
        <linearGradient id="glassShine" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export { DeliveryTruckIllustration }
