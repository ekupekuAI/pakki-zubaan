import { motion } from 'framer-motion'

/** Original flat illustration: sunrise over a building site, a mason and a woman carrying bricks. */
export function Scene({ animate = true }: { animate?: boolean }) {
  const rise = animate ? { initial: { y: 60, opacity: 0.4 }, animate: { y: 0, opacity: 1 }, transition: { duration: 1.4, ease: 'easeOut' as const } } : {}
  const pop = (delay: number) => (animate ? { initial: { y: 16, opacity: 0 }, animate: { y: 0, opacity: 1 }, transition: { delay, duration: 0.5 } } : {})
  return (
    <svg viewBox="0 0 360 300" className="h-full w-full" role="img" aria-label="Workers at a building site at sunrise" preserveAspectRatio="xMidYMax slice">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFE9B8" />
          <stop offset="1" stopColor="#FFF8EC" />
        </linearGradient>
      </defs>
      <rect width="360" height="300" fill="url(#sky)" />

      {/* sun */}
      <motion.g {...rise}>
        <circle cx="250" cy="120" r="46" fill="#F59E0B" />
        <circle cx="250" cy="120" r="62" fill="#F59E0B" opacity="0.18" />
      </motion.g>

      {/* far skyline */}
      <path d="M0 210 h40 v-30 h30 v18 h36 v-44 h28 v56 h226 v90 H0z" fill="#F6E7C8" />

      {/* building under construction with bamboo scaffolding */}
      <g>
        <rect x="40" y="96" width="120" height="164" fill="#D97B4F" />
        {[0, 1, 2, 3].map((r) =>
          [0, 1, 2].map((c) => <rect key={`${r}-${c}`} x={54 + c * 36} y={110 + r * 38} width="22" height="24" rx="2" fill="#FFF8EC" opacity="0.85" />),
        )}
        <g stroke="#8A5A2B" strokeWidth="3" strokeLinecap="round">
          <path d="M30 92 V262 M170 92 V262 M100 92 V262" />
          <path d="M26 132 H174 M26 172 H174 M26 212 H174" />
          <path d="M30 132 L100 172 M100 132 L170 172" opacity="0.5" />
        </g>
      </g>

      {/* ground */}
      <path d="M0 258 Q180 244 360 258 V300 H0z" fill="#E9C98A" />
      <g fill="#C2552D">
        <rect x="196" y="250" width="26" height="10" rx="1" />
        <rect x="210" y="240" width="26" height="10" rx="1" />
        <rect x="224" y="250" width="26" height="10" rx="1" />
      </g>

      {/* woman carrying bricks on her head */}
      <motion.g {...pop(0.5)}>
        <rect x="276" y="150" width="34" height="10" rx="2" fill="#C2552D" />
        <rect x="280" y="141" width="26" height="9" rx="2" fill="#D97B4F" />
        <circle cx="293" cy="172" r="11" fill="#B9774A" />
        <path d="M282 170 q11 -14 22 0 v6 h-22z" fill="#2B3A55" />
        <path d="M279 186 h28 l8 70 h-44z" fill="#2F8F5B" />
        <path d="M279 186 q22 12 30 58 l-8 2 q-8 -40 -22 -48z" fill="#F59E0B" />
        <path d="M307 190 l10 -30" stroke="#B9774A" strokeWidth="6" strokeLinecap="round" />
        <path d="M284 256 v12 M300 256 v12" stroke="#B9774A" strokeWidth="6" strokeLinecap="round" />
      </motion.g>

      {/* mason with helmet and trowel, raising a hand */}
      <motion.g {...pop(0.8)}>
        <circle cx="216" cy="180" r="11" fill="#C68A5B" />
        <path d="M204 178 q12 -18 24 0z" fill="#F59E0B" />
        <rect x="203" y="177" width="26" height="4" rx="2" fill="#D98A07" />
        <path d="M202 194 h28 l4 40 h-36z" fill="#1E3A5F" />
        <motion.path
          d="M230 198 l14 -22"
          stroke="#C68A5B"
          strokeWidth="6"
          strokeLinecap="round"
          {...(animate ? { animate: { rotate: [0, -10, 0, -10, 0] }, transition: { delay: 1.1, duration: 1.2 }, style: { originX: '230px', originY: '198px' } } : {})}
        />
        <path d="M202 198 l-10 22" stroke="#C68A5B" strokeWidth="6" strokeLinecap="round" />
        <path d="M186 218 l10 6 -4 6z" fill="#8A8F98" />
        <path d="M204 234 h24 l2 30 h-10 l-4 -22 -4 22 h-10z" fill="#6B4A2E" />
      </motion.g>

      {/* marigold toran along the top */}
      <g>
        <path d="M0 6 Q45 34 90 6 Q135 34 180 6 Q225 34 270 6 Q315 34 360 6" fill="none" stroke="#2F8F5B" strokeWidth="2" />
        {Array.from({ length: 17 }, (_, i) => {
          const x = 10 + i * 21.25
          const y = 6 + Math.abs(Math.sin((i / 4) * Math.PI)) * 20
          return <circle key={i} cx={x} cy={y} r="6" fill={i % 2 ? '#F59E0B' : '#E8590C'} />
        })}
      </g>
    </svg>
  )
}
