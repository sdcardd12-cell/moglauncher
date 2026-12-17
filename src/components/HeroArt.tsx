/**
 * Original code-drawn voxel vista for the Home hero. No Mojang art, no
 * remote images: a floating MogCraft island above a lit cavern, drawn from
 * rectilinear blocks so it stays crisp at every window size.
 */
export default function HeroArt({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 520 360"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      role="img"
      aria-label="A floating voxel island with an emerald ore block above a glowing cavern"
    >
      <defs>
        <linearGradient id="hero-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a0d18" />
          <stop offset="0.52" stopColor="#181426" />
          <stop offset="0.82" stopColor="#3b1d18" />
          <stop offset="1" stopColor="#1a0e0b" />
        </linearGradient>
        <radialGradient id="hero-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffb347" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#ff7a18" stopOpacity="0.16" />
          <stop offset="1" stopColor="#ff7a18" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="hero-lava" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffd08a" />
          <stop offset="0.45" stopColor="#ff8a1f" />
          <stop offset="1" stopColor="#a83a05" />
        </radialGradient>
        <linearGradient id="hero-grass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#58d68d" />
          <stop offset="1" stopColor="#1f8a5b" />
        </linearGradient>
        <linearGradient id="hero-dirt" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7b4a2a" />
          <stop offset="1" stopColor="#3c2214" />
        </linearGradient>
        <linearGradient id="hero-stone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#525b6b" />
          <stop offset="1" stopColor="#272c37" />
        </linearGradient>
        <linearGradient id="hero-fade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0d0f13" stopOpacity="1" />
          <stop offset="0.34" stopColor="#0d0f13" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="hero-fade-b" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d0f13" stopOpacity="0" />
          <stop offset="1" stopColor="#0d0f13" stopOpacity="0.85" />
        </linearGradient>
        <filter id="hero-blur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="16" />
        </filter>
        <filter id="hero-soft" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
        <pattern id="hero-stars" width="46" height="46" patternUnits="userSpaceOnUse">
          <rect x="6" y="10" width="2" height="2" fill="#fff" opacity="0.55" />
          <rect x="28" y="6" width="1.5" height="1.5" fill="#fff" opacity="0.3" />
          <rect x="38" y="30" width="2" height="2" fill="#ffd9a8" opacity="0.4" />
          <rect x="16" y="36" width="1.5" height="1.5" fill="#fff" opacity="0.25" />
        </pattern>
      </defs>

      {/* Sky */}
      <rect width="520" height="360" fill="url(#hero-sky)" />
      <rect width="520" height="260" fill="url(#hero-stars)" />
      <ellipse cx="392" cy="150" rx="170" ry="110" fill="url(#hero-sun)" />

      {/* Pixel moon */}
      <g transform="translate(408 38)">
        <rect x="-8" y="-8" width="52" height="52" fill="#ffb347" opacity="0.12" filter="url(#hero-blur)" />
        <rect width="36" height="36" fill="#ffe7c2" />
        <rect x="6" y="6" width="8" height="8" fill="#e7c496" />
        <rect x="20" y="12" width="8" height="10" fill="#e7c496" />
        <rect x="10" y="22" width="6" height="6" fill="#e7c496" />
        <rect x="24" y="26" width="5" height="4" fill="#d9b382" />
      </g>

      {/* Distant blocky ridge */}
      <g opacity="0.9">
        <path
          d="M0 238 H34 V218 H62 V202 H86 V226 H112 V190 H140 V170 H164 V196 H190 V214 H226 V238 Z"
          fill="#161b2c"
        />
        <path
          d="M280 238 V212 H304 V188 H330 V204 H352 V176 H380 V198 H404 V186 H430 V214 H462 V200 H488 V222 H520 V238 Z"
          fill="#151a29"
        />
        <path
          d="M140 170 H164 V196 H190 V214 H226 V238 H112 V226 H140 Z"
          fill="#1b2135"
          opacity="0.7"
        />
        <path d="M352 176 H380 V198 H404 V186 H430 V214 H352 Z" fill="#1c2237" opacity="0.55" />
        {/* Snow caps catching the ember light */}
        <rect x="140" y="170" width="24" height="5" fill="#ffb36b" opacity="0.35" />
        <rect x="352" y="176" width="28" height="5" fill="#ffb36b" opacity="0.3" />
      </g>

      {/* Floating island - shadow side blocks */}
      <g>
        <ellipse cx="268" cy="292" rx="150" ry="18" fill="#000" opacity="0.5" filter="url(#hero-blur)" />

        {/* Underside: stacked voxel columns tapering down */}
        <g>
          <rect x="152" y="208" width="222" height="22" fill="url(#hero-dirt)" />
          <rect x="168" y="230" width="190" height="16" fill="#4a2a18" />
          <rect x="184" y="246" width="158" height="14" fill="url(#hero-stone)" />
          <rect x="204" y="260" width="118" height="14" fill="#232833" />
          <rect x="228" y="274" width="70" height="12" fill="#1a1e27" />
          <rect x="252" y="286" width="24" height="10" fill="#12151c" />
          {/* Warm rim light from the cavern below */}
          <rect x="168" y="242" width="190" height="4" fill="#ff8a1f" opacity="0.28" />
          <rect x="184" y="256" width="158" height="3" fill="#ff8a1f" opacity="0.18" />
          {/* Embedded ore pixels in the underside */}
          <rect x="188" y="250" width="7" height="7" fill="#ff9d42" opacity="0.8" />
          <rect x="202" y="264" width="6" height="6" fill="#ff9d42" opacity="0.6" />
          <rect x="292" y="252" width="6" height="6" fill="#4ade80" opacity="0.65" />
          <rect x="246" y="266" width="5" height="5" fill="#4ade80" opacity="0.45" />
          <rect x="318" y="238" width="5" height="5" fill="#ff9d42" opacity="0.5" />
        </g>

        {/* Grass top lip */}
        <rect x="152" y="202" width="222" height="10" fill="url(#hero-grass)" />
        <rect x="152" y="202" width="222" height="3" fill="#8ef0b3" opacity="0.55" />
        <g fill="#2c9a63">
          <rect x="160" y="210" width="6" height="5" />
          <rect x="182" y="210" width="4" height="4" />
          <rect x="226" y="210" width="7" height="5" />
          <rect x="286" y="210" width="5" height="4" />
          <rect x="330" y="210" width="8" height="5" />
          <rect x="360" y="210" width="4" height="4" />
        </g>

        {/* Blocky trees on the island */}
        <g>
          <rect x="178" y="160" width="10" height="42" fill="#4a2d1b" />
          <rect x="164" y="146" width="38" height="16" fill="#226b4c" />
          <rect x="170" y="132" width="26" height="14" fill="#2b8060" />
          <rect x="178" y="122" width="12" height="12" fill="#36a077" />
          <rect x="164" y="146" width="38" height="4" fill="#8ef0b3" opacity="0.35" />
        </g>
        <g>
          <rect x="334" y="168" width="9" height="34" fill="#4a2d1b" />
          <rect x="322" y="156" width="32" height="14" fill="#1f6045" />
          <rect x="327" y="144" width="22" height="12" fill="#2a7a5b" />
          <rect x="334" y="136" width="8" height="10" fill="#36a077" />
        </g>

        {/* Small ruins / crafting plinth */}
        <rect x="252" y="184" width="28" height="18" fill="#3a4150" />
        <rect x="252" y="184" width="28" height="4" fill="#5b6679" />
        <rect x="260" y="176" width="12" height="8" fill="#ffb347" opacity="0.85" />
        <rect x="260" y="176" width="12" height="3" fill="#ffe3b3" opacity="0.6" />

        {/* Glowing emerald ore block sitting on the plinth edge */}
        <g>
          <rect x="262" y="150" width="22" height="22" fill="#2f6b55" />
          <rect x="262" y="150" width="22" height="7" fill="#58d68d" />
          <rect x="267" y="160" width="5" height="5" fill="#b9f6ca" />
          <rect x="276" y="163" width="4" height="4" fill="#86efac" />
          <rect x="268" y="168" width="3" height="3" fill="#22c55e" />
          <rect x="286" y="142" width="74" height="74" fill="#4ade80" opacity="0.08" filter="url(#hero-blur)" />
        </g>

        {/* Waterfall spilling off the left edge */}
        <g>
          <rect x="152" y="206" width="12" height="4" fill="#7dd3fc" opacity="0.85" />
          <rect x="150" y="210" width="10" height="44" fill="#38bdf8" opacity="0.42" />
          <rect x="148" y="252" width="8" height="30" fill="#38bdf8" opacity="0.22" />
          <rect x="146" y="280" width="6" height="16" fill="#38bdf8" opacity="0.12" />
          <rect x="153" y="212" width="2" height="38" fill="#e0f2fe" opacity="0.5" />
        </g>
      </g>

      {/* Lava-lit cavern along the bottom */}
      <g>
        <path d="M0 360 V330 H58 V312 H104 V334 H168 V322 H238 V342 H302 V318 H372 V334 H436 V308 H486 V326 H520 V360 Z" fill="#120c0a" />
        <path d="M104 334 H168 V322 H238 V342 H302 V318 H372 V334 H436 V318 H436 V360 H104 Z" fill="#1b100c" />
        <ellipse cx="268" cy="352" rx="140" ry="12" fill="#ff7a18" opacity="0.3" filter="url(#hero-blur)" />
        <path d="M190 348 H342 V356 H350 V360 H182 V356 H190 Z" fill="url(#hero-lava)" />
        <rect x="222" y="346" width="22" height="3" fill="#ffe3b3" opacity="0.7" />
        <rect x="280" y="350" width="30" height="3" fill="#ffe3b3" opacity="0.5" />
        <rect x="188" y="326" width="125" height="5" fill="#ff8a1f" opacity="0.18" />
      </g>

      {/* Floating debris cubes */}
      <g className="float-slow" style={{ transformOrigin: "120px 130px" }}>
        <rect x="104" y="112" width="18" height="18" fill="#3a2820" />
        <rect x="104" y="112" width="18" height="6" fill="#58d68d" />
        <rect x="110" y="123" width="4" height="4" fill="#ffb347" />
      </g>
      <g className="float-slow" style={{ transformOrigin: "440px 150px", animationDelay: "-3s" }}>
        <rect x="436" y="140" width="14" height="14" fill="#2a3140" />
        <rect x="436" y="140" width="14" height="4" fill="#4b566b" />
        <rect x="441" y="147" width="4" height="4" fill="#4ade80" />
      </g>
      <g className="float-slow" style={{ transformOrigin: "70px 60px", animationDelay: "-1.4s" }}>
        <rect x="62" y="56" width="12" height="12" fill="#342018" />
        <rect x="62" y="56" width="12" height="4" fill="#ff9d42" opacity="0.8" />
      </g>

      {/* Edge fades into the card */}
      <rect width="520" height="360" fill="url(#hero-fade)" />
      <rect y="230" width="520" height="130" fill="url(#hero-fade-b)" />
    </svg>
  );
}
