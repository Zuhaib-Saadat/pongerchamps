// The title plates: a picture as wide as a banner with the title written on it. What they cost is in wardrobe.ts.
import type { ReactNode } from 'react';
import { PARTS, nameOf, read } from '../wardrobe.ts';

type PlateId = (typeof PARTS.plate)[number];
/** bg: a background for CSS. edge: the frame. ink: the letters, and what lies around them. art: on a canvas of 200 by 44, the middle left calm for the title. */
interface Art {
  bg: string;
  edge: string;
  ink?: string;
  dark?: string;
  art: ReactNode;
}
const star = (x: number, y: number, r: number) =>
  `M${x} ${y - r}l${r * 0.28} ${r * 0.72} ${r * 0.72} ${r * 0.28}-${r * 0.72} ${r * 0.28}-${r * 0.28} ${r * 0.72}-${r * 0.28}-${r * 0.72}-${r * 0.72}-${r * 0.28} ${r * 0.72}-${r * 0.28}Z`;
const heart = (x: number, y: number, k: number) =>
  `M${x} ${y + 9 * k}C${x - 16 * k} ${y - 1 * k} ${x - 9 * k} ${y - 11 * k} ${x} ${y - 4 * k}C${x + 9 * k} ${y - 11 * k} ${x + 16 * k} ${y - 1 * k} ${x} ${y + 9 * k}Z`;
const blossom = (x: number, y: number, r: number, k: number) => (
  <g key={k} fill="#fff" fillOpacity=".92">
    {[0, 72, 144, 216, 288].map(a => (
      <ellipse key={a} cx={x} cy={y - r * 0.62} rx={r * 0.42} ry={r * 0.6} transform={`rotate(${a} ${x} ${y})`} />
    ))}
    <circle cx={x} cy={y} r={r * 0.26} fill="#ff5c8f" />
  </g>
);
const snow = (x: number, y: number, r: number, k: number) => (
  <g key={k} stroke="#fff" strokeWidth={r * 0.18} strokeLinecap="round">
    {[0, 60, 120].map(a => (
      <path
        key={a}
        d={`M${x - r} ${y}h${r * 2}M${x - r * 0.6} ${y - r * 0.3}l${r * 0.3} ${r * 0.3}-${r * 0.3} ${r * 0.3}M${x + r * 0.6} ${y - r * 0.3}l-${r * 0.3} ${r * 0.3} ${r * 0.3} ${r * 0.3}`}
        transform={`rotate(${a} ${x} ${y})`}
        fill="none"
      />
    ))}
  </g>
);
const ball = (x: number, y: number, r: number) => (
  <>
    <circle cx={x} cy={y} r={r} fill="#ff9440" />
    <path
      d={`M${x - r * 0.62} ${y - r * 0.3}a${r * 0.7} ${r * 0.7} 0 0 1 ${r * 0.5}-${r * 0.42}`}
      fill="none"
      stroke="#fff"
      strokeOpacity=".8"
      strokeWidth={r * 0.2}
      strokeLinecap="round"
    />
  </>
);
const bat = (x: number, y: number, k: number, turn: number, front: string, wood = '#e0a35c') => (
  <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${k})`}>
    <rect x="-3" y="10" width="6" height="15" rx="2" fill={wood} />
    <circle r="13" fill={wood} />
    <circle r="11.4" fill={front} />
  </g>
);

const ART: Record<PlateId, Art> = {
  rookie: {
    bg: 'linear-gradient(100deg,#2f7fd6,#1c56a8)',
    edge: '#8fc4ff',
    art: (
      <>
        {bat(19, 19, 0.8, -25, '#e2263c')}
        {ball(181, 20, 7)}
        <path
          d="M150 36q16-26 26-16"
          fill="none"
          stroke="#fff"
          strokeOpacity=".5"
          strokeWidth="2.4"
          strokeDasharray="1 6"
          strokeLinecap="round"
        />
      </>
    ),
  },
  luckybounce: {
    bg: 'linear-gradient(100deg,#1f9e58,#0f6a3d)',
    edge: '#a8f0b4',
    art: (
      <>
        <path
          d="M4 40Q17-14 32 40Q40 10 50 40"
          fill="none"
          stroke="#fff"
          strokeOpacity=".45"
          strokeWidth="2.4"
          strokeDasharray="1 6"
          strokeLinecap="round"
        />
        {ball(18, 14, 7)}
        <g fill="#b9f28c">
          {[0, 90, 180, 270].map(a => (
            <path key={a} d="M178 20c-12-4-11-15-4-15q4 0 4 5 0-5 4-5c7 0 8 11-4 15Z" transform={`rotate(${a} 178 20)`} />
          ))}
          <path d="M179 22q2 12 9 17" fill="none" stroke="#b9f28c" strokeWidth="2.6" strokeLinecap="round" />
        </g>
      </>
    ),
  },
  snackbreak: {
    bg: 'linear-gradient(100deg,#ffb13b,#f2702b)',
    edge: '#ffe7a8',
    dark: '#8a2f0a',
    art: (
      <>
        <path d="M6 10 40 4 27 40Z" fill="#ffd968" />
        <path d="M5 11 41 4.5" stroke="#c9742a" strokeWidth="6" strokeLinecap="round" />
        <circle cx="22" cy="17" r="4" fill="#d9372a" />
        <circle cx="30" cy="14" r="3" fill="#d9372a" />
        <circle cx="26" cy="27" r="3.2" fill="#d9372a" />
        <circle cx="178" cy="22" r="15" fill="#ff86c1" />
        <circle cx="178" cy="22" r="15" fill="none" stroke="#d99a54" strokeWidth="3" />
        <circle cx="178" cy="22" r="5" fill="#f58a30" />
        <path d="M168 15l3 3M186 13l-1 4M189 26l-4-1M172 32l2-3M183 33l1-3" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
      </>
    ),
  },
  nightowl: {
    bg: 'linear-gradient(100deg,#2b2169,#131a4a)',
    edge: '#a99cff',
    art: (
      <>
        <path d={`${star(56, 9, 4)}${star(148, 34, 4)}${star(140, 8, 3)}${star(60, 36, 3)}`} fill="#ffe9a0" />
        <path d="M9 13 13 21Q9 44 23 44T34 21L37 13 29 16H17Z" fill="#8f6bd6" />
        <circle cx="17.5" cy="23" r="6" fill="#fff" />
        <circle cx="28.5" cy="23" r="6" fill="#fff" />
        <circle cx="18.5" cy="23.5" r="2.8" fill="#1b1640" />
        <circle cx="27.5" cy="23.5" r="2.8" fill="#1b1640" />
        <path d="M20.5 29h5L23 34Z" fill="#ffb13b" />
        <path d="M186 8a14 14 0 1 0 6 23A12 12 0 0 1 186 8Z" fill="#ffe9a0" />
      </>
    ),
  },
  cherry: {
    bg: 'linear-gradient(100deg,#ff9dc0,#f26a9c)',
    edge: '#ffe0ec',
    dark: '#9c2456',
    art: (
      <>
        <path
          d="M-2 40Q20 34 34 14M12 35Q16 22 10 12M200 6Q184 12 168 8"
          fill="none"
          stroke="#8a4a35"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {blossom(34, 12, 9, 1)}
        {blossom(11, 11, 8, 2)}
        {blossom(23, 30, 7, 3)}
        {blossom(168, 11, 9, 4)}
        {blossom(187, 12, 7, 5)}
        <path d="M176 30q5-4 7 1-4 3-7-1ZM154 34q4-3 6 1-4 2-6-1Z" fill="#fff" />
      </>
    ),
  },
  neonheart: {
    bg: 'linear-gradient(100deg,#2a0f4d,#150a33)',
    edge: '#ff4fb0',
    art: (
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={`${heart(23, 22, 1.5)}${heart(177, 22, 1.5)}`} stroke="#ff2f9e" strokeWidth="7" strokeOpacity=".35" />
        <path d={`${heart(23, 22, 1.5)}${heart(177, 22, 1.5)}`} stroke="#ff7cc6" strokeWidth="3" />
        <path d={`${heart(23, 21, 0.8)}${heart(177, 21, 0.8)}`} stroke="#5ce8ff" strokeWidth="2.2" />
        <path d="M44 38h112M44 6h112" stroke="#5ce8ff" strokeOpacity=".5" strokeWidth="1.6" />
      </g>
    ),
  },
  deepspace: {
    bg: 'radial-gradient(circle at 30% 20%,#5b2f9e,#1a1450 55%,#090a26)',
    edge: '#8f8bff',
    art: (
      <>
        <path
          d={`${star(50, 10, 3)}${star(60, 35, 4)}${star(146, 9, 4)}${star(154, 36, 3)}${star(8, 8, 3)}${star(194, 40, 3)}`}
          fill="#fff"
        />
        <circle cx="25" cy="23" r="11" fill="#ff9f5c" />
        <path d="M15 19q10 4 20-1M15 27q10 3 20-1" stroke="#ffcf96" strokeWidth="2.4" fill="none" />
        <ellipse cx="25" cy="23" rx="20" ry="5" transform="rotate(-18 25 23)" fill="none" stroke="#ffe3b8" strokeWidth="2.4" />
        <g transform="rotate(38 177 22)">
          <path d="M177 3q9 9 7 24h-14q-2-15 7-24Z" fill="#f2f5ff" />
          <path d="M170 20l-5 10h6ZM184 20l5 10h-6Z" fill="#ff4d6a" />
          <circle cx="177" cy="15" r="3.2" fill="#4aa8ff" />
          <path d="M173 28h8l-4 12Z" fill="#ffb13b" />
        </g>
      </>
    ),
  },
  thunder: {
    bg: 'linear-gradient(100deg,#3c4a78,#1a2347)',
    edge: '#ffe14d',
    art: (
      <>
        <path d="M6 20a9 9 0 0 1 12-9 11 11 0 0 1 20 3 7 7 0 0 1 2 14H12A7 7 0 0 1 6 20Z" fill="#b9c6e8" />
        <path d="M24 22 15 34h7l-3 10 13-15h-7l4-7Z" fill="#ffe14d" />
        <path d="M182-2 168 20h10l-7 24 21-29h-11l8-17Z" fill="#ffe14d" stroke="#fff6bd" strokeWidth="1.5" />
        <path d="M152 4 146 15h5l-3 10 9-13h-5l3-8ZM52 30l-3 6h3l-2 6 6-8h-3l2-4Z" fill="#fff6bd" fillOpacity=".7" />
      </>
    ),
  },
  globetrotter: {
    bg: 'linear-gradient(100deg,#1f8fb8,#0f4f86)',
    edge: '#9df0e0',
    art: (
      <>
        <circle cx="24" cy="22" r="15" fill="#4ac0ff" />
        <path d="M14 12q8-4 12 0-1 6-6 6-1 5-7 3-3-5 1-9ZM27 21q8-1 10 4-3 8-8 9-4-5-2-13Z" fill="#6fdc7c" />
        <ellipse
          cx="24"
          cy="22"
          rx="21"
          ry="7"
          transform="rotate(-20 24 22)"
          fill="none"
          stroke="#fff"
          strokeWidth="1.8"
          strokeDasharray="4 3"
        />
        {ball(44, 14, 4)}
        <path d="M152 32q14-22 28-17" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="2" strokeDasharray="3 4" />
        <path d="M194 8 174 16l7 4 2 8 4-6Z" fill="#fff" />
      </>
    ),
  },
  snakecharmer: {
    bg: 'linear-gradient(100deg,#6a2fb5,#3b1a7a)',
    edge: '#8ff06a',
    art: (
      <>
        <path d="M4 40Q26 40 20 28T34 12" fill="none" stroke="#3aa84a" strokeWidth="9" strokeLinecap="round" />
        <path d="M4 40Q26 40 20 28T34 12" fill="none" stroke="#a5f06a" strokeWidth="3" strokeDasharray="4 6" strokeLinecap="round" />
        <ellipse cx="36" cy="11" rx="8" ry="6" fill="#3aa84a" />
        <circle cx="38" cy="9" r="1.8" fill="#fff" />
        <path d="M43 12h6l3-2M49 12l3 2" stroke="#ff4d6a" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        <path d="M160 30 190 8l4 5-30 22Z" fill="#d9a25f" />
        <path d="M157 27l9 11-6 3-8-9Z" fill="#a5682f" />
        <circle cx="174" cy="22.5" r="1.5" fill="#5a3718" />
        <circle cx="180" cy="18" r="1.5" fill="#5a3718" />
        <circle cx="186" cy="13.5" r="1.5" fill="#5a3718" />
      </>
    ),
  },
  stylebender: {
    bg: 'linear-gradient(100deg,#7b2ff0,#e0409a 60%,#ff9440)',
    edge: '#ffe066',
    art: (
      <>
        <path
          d="M-4 34C20 44 18 4 44 12M-4 26C16 34 16-2 42 4M-4 42C26 52 24 14 48 20"
          fill="none"
          stroke="#fff"
          strokeOpacity=".8"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M204 10C180 0 182 40 156 32M204 18C184 10 184 46 158 40M204 2C176-8 176 30 152 24"
          fill="none"
          stroke="#fff"
          strokeOpacity=".8"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path d={`${star(22, 10, 6)}${star(180, 35, 6)}`} fill="#ffe066" />
      </>
    ),
  },
  icecold: {
    bg: 'linear-gradient(100deg,#8fdcff,#3b8fe0)',
    edge: '#eafaff',
    dark: '#14508f',
    art: (
      <>
        {snow(21, 22, 14, 1)}
        {snow(181, 17, 10, 2)}
        {snow(160, 34, 6, 3)}
        <path d="M0 0H200V4L190 12 184 4 172 16 164 4 60 4 52 12 46 4 36 9 30 4H0Z" fill="#fff" fillOpacity=".75" />
      </>
    ),
  },
  demolition: {
    bg: 'repeating-linear-gradient(-55deg,#ffd023 0 9px,#2a2c38 9px 18px)',
    edge: '#ffd023',
    art: (
      <>
        <rect x="40" y="0" width="120" height="44" fill="#2a2c38" />
        <path d="M20-2V12" stroke="#1a1b24" strokeWidth="3" />
        <circle cx="20" cy="23" r="13" fill="#4a4f66" stroke="#fff" strokeWidth="2" />
        <path d="M13 18a9 9 0 0 1 6-5" stroke="#fff" strokeOpacity=".6" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <path d="M162 30a18 17 0 0 1 36 0Z" fill="#ff7a1a" stroke="#fff" strokeWidth="2" />
        <path d="M158 31h43v5h-43Z" fill="#ff7a1a" stroke="#fff" strokeWidth="2" />
      </>
    ),
  },
  airtime: {
    bg: 'linear-gradient(180deg,#3fa4ff,#a9dcff)',
    edge: '#ffffff',
    dark: '#1a5aa8',
    art: (
      <>
        <g fill="#fff">
          <path d="M0 44V34q8-8 15-2 7-9 17-2 10-3 13 6v8ZM152 44q2-10 12-9 6-9 16-4 8-7 20 1v12Z" />
        </g>
        {bat(26, 15, 0.62, 30, '#e2263c')}
        <path d="M14 30 20 22M8 26l5-8" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
        {ball(176, 12, 7)}
        <path d="M164 29l6-9M156 24l5-7" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      </>
    ),
  },
  dragonlord: {
    bg: 'linear-gradient(100deg,#7a1020,#2b0716 60%,#8a2408)',
    edge: '#ffc928',
    ink: '#ffe9a0',
    art: (
      <>
        <path d="M2 44Q2 22 16 16L10 4 22 11 29 2 31 12Q46 13 50 24L38 26 46 31 30 32Q22 32 22 44Z" fill="#2f9e5b" />
        <path d="M8 44Q8 27 20 21" stroke="#8ff0a0" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <path d="M29 17l7 3-6 2Z" fill="#ffe14d" />
        <path d="M200 44H156Q160 34 168 37 164 22 176 15 174 27 182 28 180 12 192 4 188 20 200 22Z" fill="#ff7a1a" />
        <path d="M200 44H170Q174 36 180 40 179 30 187 24 187 34 200 33Z" fill="#ffd23e" />
      </>
    ),
  },
  warmedup: {
    bg: 'linear-gradient(100deg,#ff8a3c,#e0482b)',
    edge: '#ffd2a0',
    art: (
      <>
        <path d="M12 42Q2 28 14 16q1 8 6 8Q14 10 28 2 26 16 34 20t-4 22Z" fill="#ffd23e" />
        <path d="M18 42q-5-9 4-15 0 5 4 6 4 3 0 9Z" fill="#fff3c2" />
        <path
          d="M166 12q10-10 20 0M163 20q13-13 26 0"
          stroke="#fff"
          strokeOpacity=".5"
          strokeWidth="2.4"
          fill="none"
          strokeLinecap="round"
        />
        <rect x="164" y="20" width="24" height="13" rx="6.5" fill="#fff" />
        <path d="M164 26h24" stroke="#e2263c" strokeWidth="3.6" />
      </>
    ),
  },
  tablehog: {
    bg: 'linear-gradient(100deg,#2f7fd6,#173f86)',
    edge: '#ffb3cf',
    art: (
      <>
        <path d="M11 12 14 4 21 9ZM35 12 32 4 25 9Z" fill="#f07aa8" />
        <circle cx="23" cy="23" r="15" fill="#ff9dc0" />
        <ellipse cx="23" cy="27" rx="7" ry="5" fill="#f07aa8" />
        <circle cx="20.5" cy="27" r="1.5" fill="#8a2f55" />
        <circle cx="25.5" cy="27" r="1.5" fill="#8a2f55" />
        <circle cx="17" cy="19" r="2" fill="#2a1a2e" />
        <circle cx="29" cy="19" r="2" fill="#2a1a2e" />
        <path d="M152 16h44l4 12h-52Z" fill="#2fb36b" stroke="#fff" strokeWidth="2" />
        <path d="M174 16v12M154 28v12M194 28v12" stroke="#fff" strokeWidth="2.2" />
      </>
    ),
  },
  spindoctor: {
    bg: 'linear-gradient(100deg,#12a594,#0b5f6b)',
    edge: '#b6fff0',
    art: (
      <>
        <path
          d="M23 22m0 0a3 3 0 1 1 3 3 7 7 0 1 1 4-8 11 11 0 1 1-13-7 15 15 0 1 1-8 20"
          fill="none"
          stroke="#fff"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path d="M172 6v12a8 8 0 0 0 16 0V6M180 26q0 12 10 11" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="191" cy="34" r="4.5" fill="#ff5c6c" stroke="#fff" strokeWidth="2" />
        <path d="M158 14h4v-4h4v4h4v4h-4v4h-4v-4h-4Z" fill="#ff5c6c" />
      </>
    ),
  },
  crowd: {
    bg: 'linear-gradient(180deg,#ff5c8f,#8b2fb5)',
    edge: '#ffd0e4',
    art: (
      <>
        <g fill="#3a1160">
          {[8, 24, 40, 160, 176, 192].map((x, i) => (
            <g key={x}>
              <circle cx={x} cy={i % 2 ? 31 : 34} r="6.5" />
              <path
                d={`M${x - 9} 46q9-14 18 0ZM${x - 7} 36l-4-12M${x + 7} 36l4-12`}
                stroke="#3a1160"
                strokeWidth="3.4"
                strokeLinecap="round"
              />
            </g>
          ))}
        </g>
        <path d={`${heart(17, 10, 0.7)}${heart(184, 9, 0.7)}`} fill="#fff" />
        <path d={`${star(46, 11, 5)}${star(154, 12, 5)}`} fill="#ffe066" />
      </>
    ),
  },
  machine: {
    bg: 'linear-gradient(100deg,#5a6785,#2c3650)',
    edge: '#9fe8ff',
    art: (
      <>
        <rect x="8" y="10" width="30" height="24" rx="6" fill="#c7d3ea" />
        <path d="M23 10V4" stroke="#c7d3ea" strokeWidth="2.6" />
        <circle cx="23" cy="4" r="3" fill="#ff5c6c" />
        <circle cx="17" cy="20" r="4" fill="#1b2a4a" />
        <circle cx="29" cy="20" r="4" fill="#1b2a4a" />
        <circle cx="18" cy="19" r="1.5" fill="#5ce8ff" />
        <circle cx="30" cy="19" r="1.5" fill="#5ce8ff" />
        <path d="M16 28h14" stroke="#1b2a4a" strokeWidth="2.4" strokeDasharray="2.4 2" />
        <g transform="translate(178 22)" fill="#ffb13b">
          {[0, 45, 90, 135].map(a => (
            <rect key={a} x="-3.5" y="-17" width="7" height="34" rx="2" transform={`rotate(${a})`} />
          ))}
          <circle r="12" />
          <circle r="5" fill="#3c4864" />
        </g>
      </>
    ),
  },
  legend: {
    bg: 'linear-gradient(100deg,#1a1230,#5a3a08 50%,#1a1230)',
    edge: '#ffd75e',
    ink: '#ffe9a0',
    art: (
      <>
        <g fill="#ffc928">
          {[-1, 1].map(w => (
            <g key={w} transform={`translate(${w < 0 ? 24 : 176} 22) scale(${w} 1)`}>
              {[-50, -20, 10, 40].map(a => (
                <ellipse key={a} cx="0" cy="-15" rx="3.4" ry="7" transform={`rotate(${-a - 70}) rotate(24 0 -15)`} />
              ))}
            </g>
          ))}
        </g>
        <path d={`${star(23, 21, 9)}${star(177, 21, 9)}`} fill="#fff3c2" />
      </>
    ),
  },
  hall: {
    bg: 'linear-gradient(180deg,#fff2c2,#e8b23c)',
    edge: '#ffffff',
    dark: '#7a4a08',
    art: (
      <>
        <g fill="#fff" stroke="#b5801c" strokeWidth="1.4">
          {[6, 20, 34, 158, 172, 186].map(x => (
            <path key={x} d={`M${x - 1} 10h10v3h-2v22h2v4h-10v-4h2V13h-2Z`} />
          ))}
          <path d="M2 10 24 1 46 10ZM154 10 176 1 198 10Z" />
        </g>
      </>
    ),
  },
  showstopper: {
    bg: 'linear-gradient(100deg,#b5122f,#6a0a24)',
    edge: '#ffd23e',
    art: (
      <>
        <path d="M0 0H42Q34 24 0 34ZM200 0H158Q166 24 200 34Z" fill="#e2263c" />
        <path d="M10 0Q10 18 0 28M24 0Q20 22 0 33M190 0Q190 18 200 28M176 0Q180 22 200 33" stroke="#8a0f26" strokeWidth="2" fill="none" />
        <path d={`${star(30, 34, 7)}${star(170, 34, 7)}${star(52, 9, 4)}${star(148, 9, 4)}`} fill="#ffe066" />
      </>
    ),
  },
  century: {
    bg: 'linear-gradient(100deg,#c23b22,#7a1a14)',
    edge: '#ffd75e',
    art: (
      <>
        <path d="M8 24a15 15 0 0 1 30-2v14h-7V26H19l-3 10H8Z" fill="#d9b13b" />
        <path d="M10 12Q23-10 40 14 30 4 23 6T10 12Z" fill="#ff5c4a" />
        <path d="M19 26h12v4H19Z" fill="#5a3a08" />
        <path d="M164 6h28v14q0 14-14 20-14-6-14-20Z" fill="#d9b13b" stroke="#fff3c2" strokeWidth="2" />
        <path d="M178 8v29M166 19h24" stroke="#c23b22" strokeWidth="4" />
      </>
    ),
  },
  cleansweep: {
    bg: 'linear-gradient(100deg,#4ad0c0,#2385b8)',
    edge: '#e0fffa',
    dark: '#0f5a78',
    art: (
      <>
        <path d="M40 2 22 24" stroke="#8a5a33" strokeWidth="4" strokeLinecap="round" />
        <path d="M15 20 27 30 16 42Q6 42 2 34Z" fill="#ffd23e" />
        <path d="M12 24 22 33M9 29 18 38" stroke="#d99a2e" strokeWidth="1.8" />
        <g fill="#fff" fillOpacity=".55" stroke="#fff" strokeWidth="1.6">
          <circle cx="178" cy="24" r="10" />
          <circle cx="160" cy="13" r="5" />
          <circle cx="191" cy="9" r="4" />
          <circle cx="163" cy="34" r="4" />
        </g>
        <path d="M172 20a7 7 0 0 1 4-4" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  bestfriends: {
    bg: 'linear-gradient(100deg,#ff8f6b,#ff5c9a 60%,#b04be0)',
    edge: '#ffe3ec',
    art: (
      <>
        <g fill="#fff">
          <ellipse cx="21" cy="26" rx="8.5" ry="7" />
          <ellipse cx="10" cy="17" rx="3.6" ry="4.8" />
          <ellipse cx="17.5" cy="11" rx="3.6" ry="5" />
          <ellipse cx="26" cy="11.5" rx="3.6" ry="5" />
          <ellipse cx="33" cy="18.5" rx="3.4" ry="4.6" />
        </g>
        <path d="M179 32C160 21 168 7 179 15 190 7 198 21 179 32Z" fill="#fff" />
        <path d="M179 27C168 20 173 12 179 17 185 12 190 20 179 27Z" fill="#ff3d7f" />
      </>
    ),
  },
  champion: {
    bg: 'linear-gradient(100deg,#8e1230,#d2233c 45%,#e8a21c)',
    edge: '#ffe28a',
    art: (
      <>
        <g transform="translate(-7 0)">
          <g stroke="#ffd75e" strokeWidth="3" fill="none" strokeLinecap="round">
            <path d="M13 13c-6 0-6 9 1 10M31 13c6 0 6 9-1 10" />
          </g>
          <path d="M12 8h20c0 12-3 17-8 18v5h5v4H15v-4h5v-5c-5-1-8-6-8-18Z" fill="#ffd23e" stroke="#8a5a10" strokeWidth="1.4" />
          <path d="m22 11 1.7 3.4 3.8.5-2.8 2.7.7 3.7-3.4-1.8-3.4 1.8.7-3.7-2.8-2.7 3.8-.5Z" fill="#fff" />
        </g>
        <g fill="#fff3c4">
          <path d="m180 8 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8Z" />
          <path d="m191 26 1.5 3 3.3.5-2.4 2.3.6 3.3-3-1.6-3 1.6.6-3.3-2.4-2.3 3.3-.5Z" opacity=".8" />
        </g>
      </>
    ),
  },
  giantslayer: {
    bg: 'linear-gradient(100deg,#3d2a78,#b5802a)',
    edge: '#ffe9a0',
    art: (
      <>
        <path
          d="M8 32 4 12 15 20 23 6 31 20 42 12 38 32Z"
          fill="#ffc928"
          stroke="#8a5a10"
          strokeWidth="1.6"
          transform="rotate(-16 23 20)"
        />
        <circle cx="22" cy="24" r="2.6" fill="#e2263c" />
        {bat(168, 20, 0.85, -42, '#e2263c')}
        {bat(184, 20, 0.85, 42, '#1f6fd0')}
      </>
    ),
  },
};

const known = (id: string): Art => ART[id as PlateId] ?? ART.rookie;
/** Only the picture, to lie behind something. */
export function PlateArt({ id }: { id: string }) {
  const a = known(id);
  return (
    <i className="plateart" style={{ background: a.bg }} aria-hidden>
      <svg viewBox="0 0 200 44" preserveAspectRatio="xMidYMid slice">
        {a.art}
      </svg>
    </i>
  );
}
/** The whole plate. Its size comes from the letters of whatever it stands in. */
export function Plate({ id }: { id: string }) {
  const a = known(id),
    name = nameOf('plate', id);
  return (
    <span className="plate" style={{ '--edge': a.edge, '--ink': a.ink ?? '#fff', '--dark': a.dark ?? '#0a1030' } as React.CSSProperties}>
      <PlateArt id={id} />
      <b className={name.length > 13 ? 'longer' : name.length > 10 ? 'long' : ''}>{name}</b>
    </span>
  );
}
/** The plate of somebody, from the code of their outfit. */
export const plateOf = (look: string) => PARTS.plate[read(look).outfit.plate]!;
/** Long names get smaller letters on the score board. */
export const fit = (name: string) => (name.length > 11 ? 'longer' : name.length > 8 ? 'long' : '');
