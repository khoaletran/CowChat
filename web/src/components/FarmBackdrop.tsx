import type { CSSProperties } from 'react';

const FIREFLIES: Array<{
  left: string;
  top: string;
  size: number;
  dx: string;
  dy: string;
  floatDur: string;
  glowDur: string;
  delay: string;
}> = [
  { left: '8%', top: '72%', size: 4, dx: '22px', dy: '-26px', floatDur: '11s', glowDur: '3.2s', delay: '0s' },
  { left: '16%', top: '58%', size: 3.5, dx: '-18px', dy: '-30px', floatDur: '13s', glowDur: '4.1s', delay: '-1.8s' },
  { left: '24%', top: '78%', size: 5, dx: '28px', dy: '-20px', floatDur: '10s', glowDur: '2.9s', delay: '-0.6s' },
  { left: '33%', top: '66%', size: 3, dx: '-24px', dy: '-18px', floatDur: '14s', glowDur: '3.7s', delay: '-3.1s' },
  { left: '42%', top: '80%', size: 4.5, dx: '16px', dy: '-34px', floatDur: '12s', glowDur: '3.5s', delay: '-2.2s' },
  { left: '51%', top: '60%', size: 3.5, dx: '-20px', dy: '-22px', floatDur: '15s', glowDur: '4.4s', delay: '-4.0s' },
  { left: '60%', top: '74%', size: 4, dx: '26px', dy: '-24px', floatDur: '11.5s', glowDur: '3.1s', delay: '-1.1s' },
  { left: '69%', top: '62%', size: 3.5, dx: '-16px', dy: '-28px', floatDur: '13.5s', glowDur: '3.9s', delay: '-2.7s' },
  { left: '78%', top: '76%', size: 5, dx: '-26px', dy: '-18px', floatDur: '10.5s', glowDur: '2.8s', delay: '-0.4s' },
  { left: '86%', top: '54%', size: 3, dx: '-14px', dy: '-24px', floatDur: '12.5s', glowDur: '4.2s', delay: '-3.5s' },
  { left: '92%', top: '70%', size: 4, dx: '-22px', dy: '-26px', floatDur: '11.8s', glowDur: '3.3s', delay: '-1.5s' },
  { left: '12%', top: '38%', size: 3, dx: '18px', dy: '-16px', floatDur: '14.5s', glowDur: '4.5s', delay: '-2.4s' },
  { left: '46%', top: '44%', size: 3, dx: '-18px', dy: '-18px', floatDur: '16s', glowDur: '4.0s', delay: '-5.2s' },
  { left: '74%', top: '40%', size: 3.5, dx: '14px', dy: '-20px', floatDur: '13.2s', glowDur: '3.6s', delay: '-1.9s' },
  { left: '29%', top: '48%', size: 3.5, dx: '20px', dy: '-22px', floatDur: '12.8s', glowDur: '3.8s', delay: '-3.9s' },
  { left: '64%', top: '84%', size: 4, dx: '18px', dy: '-28px', floatDur: '11.2s', glowDur: '3.0s', delay: '-0.9s' },
];

const STARS = [
  { cx: 90, cy: 52, r: 1.4, o: 0.7 },
  { cx: 185, cy: 36, r: 1.1, o: 0.5 },
  { cx: 290, cy: 78, r: 1.6, o: 0.65 },
  { cx: 410, cy: 44, r: 1.2, o: 0.55 },
  { cx: 530, cy: 64, r: 1.5, o: 0.7 },
  { cx: 640, cy: 32, r: 1.0, o: 0.45 },
  { cx: 760, cy: 86, r: 1.4, o: 0.6 },
  { cx: 880, cy: 48, r: 1.7, o: 0.75 },
  { cx: 980, cy: 72, r: 1.1, o: 0.5 },
  { cx: 1090, cy: 38, r: 1.5, o: 0.65 },
  { cx: 140, cy: 118, r: 1.0, o: 0.4 },
  { cx: 360, cy: 132, r: 1.3, o: 0.5 },
  { cx: 600, cy: 110, r: 1.1, o: 0.45 },
  { cx: 820, cy: 128, r: 1.2, o: 0.45 },
  { cx: 1020, cy: 122, r: 1.0, o: 0.4 },
];

export function FarmBackdrop() {
  return (
    <div
      className="farm-backdrop pointer-events-none absolute inset-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Day scenic layer (shown in light mode) */}
      <div className="farm-day absolute inset-0">
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, #E8F4F0 0%, #F4F7E9 48%, #FAF4E8 100%)',
          }}
        />
        <svg
          className="absolute inset-x-0 bottom-0 h-full w-full"
          viewBox="0 0 1200 600"
          preserveAspectRatio="xMidYMax slice"
          fill="none"
        >
          {/* Warm morning sun */}
          <circle cx="960" cy="110" r="64" fill="#FCE588" opacity="0.32" />
          <circle cx="960" cy="110" r="38" fill="#F9D661" opacity="0.5" />

          {/* Soft clouds */}
          <g fill="#FFFFFF" opacity="0.72">
            <path d="M130 120C130 105 142 93 157 93C165 78 181 69 199 69C223 69 243 87 245 110C257 112 266 122 266 134C266 147 255 158 242 158H149C138 158 130 149 130 139Z" />
            <path d="M620 148C620 137 629 128 640 128C646 117 658 110 672 110C691 110 706 124 708 142C717 143 724 151 724 160C724 170 715 178 705 178H634C626 178 620 172 620 164Z" />
            <path d="M980 210C980 201 987 194 996 194C1001 185 1010 180 1021 180C1036 180 1048 191 1050 205C1057 206 1062 212 1062 220C1062 228 1055 234 1047 234H992C985 234 980 229 980 223Z" />
          </g>

          {/* Far rolling hill */}
          <path
            d="M0 455C180 390 360 400 540 440C720 480 940 390 1200 435V600H0V455Z"
            fill="#C7DFBF"
            opacity="0.58"
          />

          {/* Cozy red barn on far hill */}
          <g transform="translate(885, 382)" opacity="0.72">
            <rect x="0" y="28" width="68" height="44" rx="2" fill="#D97A5C" />
            <path d="M-8 31L34 2L76 31H-8Z" fill="#9E4A35" />
            <rect x="23" y="46" width="22" height="26" rx="2" fill="#FFF7E8" />
            <path d="M23 46L45 72M45 46L23 72" stroke="#D9B596" strokeWidth="1.5" />
            <rect x="27" y="20" width="14" height="12" rx="1.5" fill="#FFF7E8" />
          </g>

          {/* Windmill */}
          <g transform="translate(835, 360)" opacity="0.62">
            <path d="M12 22L4 78H20L12 22Z" fill="#B59B7E" />
            <circle cx="12" cy="22" r="3.5" fill="#7D6248" />
            <path d="M12 22L12 0M12 22L32 22M12 22L12 44M12 22L-8 22" stroke="#9D8366" strokeWidth="2.5" strokeLinecap="round" />
          </g>

          {/* Mid meadow hill */}
          <path
            d="M0 500C220 442 460 458 680 492C890 524 1040 468 1200 490V600H0V500Z"
            fill="#A6CE9A"
            opacity="0.58"
          />

          {/* Wooden pasture fence */}
          <g fill="#C9A87C" opacity="0.58">
            <rect x="110" y="492" width="6" height="32" rx="2" />
            <rect x="170" y="486" width="6" height="34" rx="2" />
            <rect x="230" y="482" width="6" height="36" rx="2" />
            <rect x="290" y="486" width="6" height="34" rx="2" />
            <rect x="350" y="492" width="6" height="32" rx="2" />
            <rect x="96" y="497" width="274" height="4.5" rx="2" />
            <rect x="96" y="509" width="274" height="4.5" rx="2" />
          </g>

          {/* Front soft pasture */}
          <path
            d="M0 536C280 508 620 518 920 544C1040 554 1130 542 1200 534V600H0V536Z"
            fill="#87BC7B"
            opacity="0.48"
          />
        </svg>
      </div>

      {/* Night scenic layer with fireflies (shown in dark mode) */}
      <div className="farm-night absolute inset-0">
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, #0E1320 0%, #141D26 44%, #15211D 78%, #101A15 100%)',
          }}
        />
        <svg
          className="absolute inset-x-0 bottom-0 h-full w-full"
          viewBox="0 0 1200 600"
          preserveAspectRatio="xMidYMax slice"
          fill="none"
        >
          {/* Soft stars */}
          <g fill="#F8F1D8">
            {STARS.map((s, i) => (
              <circle key={i} cx={s.cx} cy={s.cy} r={s.r} opacity={s.o} />
            ))}
          </g>

          {/* Crescent moon */}
          <g transform="translate(950, 96)">
            <circle cx="0" cy="0" r="56" fill="#FDE68A" opacity="0.1" />
            <circle cx="0" cy="0" r="34" fill="#FDE68A" opacity="0.18" />
            <path
              d="M12 -22C2 -20 -6 -10 -6 2C-6 15 4 26 17 26C21 26 25 25 28 23C23 29 15 33 6 33C-10 33 -23 20 -23 4C-23 -12 -10 -25 6 -25C8 -25 10 -23 12 -22Z"
              fill="#FBE4A0"
            />
          </g>

          {/* Far dark hill */}
          <path
            d="M0 455C180 392 360 404 540 442C720 480 940 392 1200 436V600H0V455Z"
            fill="#1A2824"
          />

          {/* Barn silhouette with warm lit window */}
          <g transform="translate(885, 382)">
            <rect x="0" y="28" width="68" height="44" rx="2" fill="#18201E" />
            <path d="M-8 31L34 2L76 31H-8Z" fill="#121817" />
            <rect x="27" y="20" width="14" height="12" rx="1.5" fill="#F5C451" opacity="0.82" />
            <rect x="26" y="48" width="16" height="20" rx="1.5" fill="#F5C451" opacity="0.5" />
          </g>

          {/* Mid dark hill */}
          <path
            d="M0 502C220 446 460 460 680 494C890 526 1040 470 1200 492V600H0V502Z"
            fill="#16241D"
          />

          {/* Wooden fence silhouette */}
          <g fill="#221F1A" opacity="0.9">
            <rect x="110" y="492" width="6" height="32" rx="2" />
            <rect x="170" y="486" width="6" height="34" rx="2" />
            <rect x="230" y="482" width="6" height="36" rx="2" />
            <rect x="290" y="486" width="6" height="34" rx="2" />
            <rect x="350" y="492" width="6" height="32" rx="2" />
            <rect x="96" y="497" width="274" height="4.5" rx="2" />
            <rect x="96" y="509" width="274" height="4.5" rx="2" />
          </g>

          {/* Foreground dark pasture */}
          <path
            d="M0 538C280 510 620 520 920 546C1040 556 1130 544 1200 536V600H0V538Z"
            fill="#111D16"
          />
        </svg>

        {/* Animated Fireflies (đom đóm) */}
        <div className="absolute inset-0 overflow-hidden">
          {FIREFLIES.map((f, idx) => {
            const style = {
              left: f.left,
              top: f.top,
              width: `${f.size}px`,
              height: `${f.size}px`,
              '--ff-dx': f.dx,
              '--ff-dy': f.dy,
              animationDuration: `${f.floatDur}, ${f.glowDur}`,
              animationDelay: `${f.delay}, ${f.delay}`,
            } as CSSProperties;
            return <span key={idx} className="firefly" style={style} />;
          })}
        </div>
      </div>
    </div>
  );
}
