import type { CSSProperties } from 'react';

const FIREFLIES: Array<{
  left: string;
  top: string;
  size: number;
  bokeh?: boolean;
  dx: string;
  dy: string;
  floatDur: string;
  glowDur: string;
  delay: string;
}> = [
  { left: '6%', top: '74%', size: 8, bokeh: true, dx: '26px', dy: '-30px', floatDur: '11s', glowDur: '3.4s', delay: '0s' },
  { left: '14%', top: '58%', size: 4, dx: '-18px', dy: '-26px', floatDur: '13s', glowDur: '4.1s', delay: '-1.8s' },
  { left: '22%', top: '80%', size: 5.5, dx: '28px', dy: '-22px', floatDur: '10s', glowDur: '2.9s', delay: '-0.6s' },
  { left: '31%', top: '65%', size: 3.5, dx: '-24px', dy: '-18px', floatDur: '14s', glowDur: '3.7s', delay: '-3.1s' },
  { left: '40%', top: '82%', size: 7, bokeh: true, dx: '18px', dy: '-34px', floatDur: '12s', glowDur: '3.5s', delay: '-2.2s' },
  { left: '49%', top: '59%', size: 4, dx: '-20px', dy: '-22px', floatDur: '15s', glowDur: '4.4s', delay: '-4.0s' },
  { left: '58%', top: '75%', size: 4.5, dx: '26px', dy: '-24px', floatDur: '11.5s', glowDur: '3.1s', delay: '-1.1s' },
  { left: '67%', top: '62%', size: 3.5, dx: '-16px', dy: '-28px', floatDur: '13.5s', glowDur: '3.9s', delay: '-2.7s' },
  { left: '76%', top: '77%', size: 8.5, bokeh: true, dx: '-26px', dy: '-22px', floatDur: '10.5s', glowDur: '2.8s', delay: '-0.4s' },
  { left: '84%', top: '52%', size: 4, dx: '-14px', dy: '-24px', floatDur: '12.5s', glowDur: '4.2s', delay: '-3.5s' },
  { left: '91%', top: '69%', size: 5, dx: '-22px', dy: '-26px', floatDur: '11.8s', glowDur: '3.3s', delay: '-1.5s' },
  { left: '11%', top: '34%', size: 3.5, dx: '18px', dy: '-16px', floatDur: '14.5s', glowDur: '4.5s', delay: '-2.4s' },
  { left: '28%', top: '44%', size: 4, dx: '20px', dy: '-22px', floatDur: '12.8s', glowDur: '3.8s', delay: '-3.9s' },
  { left: '45%', top: '41%', size: 3.5, dx: '-18px', dy: '-18px', floatDur: '16s', glowDur: '4.0s', delay: '-5.2s' },
  { left: '62%', top: '86%', size: 4.5, dx: '18px', dy: '-28px', floatDur: '11.2s', glowDur: '3.0s', delay: '-0.9s' },
  { left: '73%', top: '38%', size: 4, dx: '14px', dy: '-20px', floatDur: '13.2s', glowDur: '3.6s', delay: '-1.9s' },
  { left: '88%', top: '36%', size: 3, dx: '-16px', dy: '-18px', floatDur: '14.0s', glowDur: '4.3s', delay: '-2.8s' },
  { left: '19%', top: '68%', size: 3.5, dx: '22px', dy: '-20px', floatDur: '12.2s', glowDur: '3.4s', delay: '-1.3s' },
  { left: '36%', top: '72%', size: 4, dx: '-14px', dy: '-24px', floatDur: '11.7s', glowDur: '3.2s', delay: '-3.0s' },
  { left: '54%', top: '70%', size: 7.5, bokeh: true, dx: '16px', dy: '-20px', floatDur: '13.8s', glowDur: '3.9s', delay: '-4.4s' },
  { left: '79%', top: '63%', size: 3.5, dx: '-20px', dy: '-16px', floatDur: '10.9s', glowDur: '3.1s', delay: '-0.7s' },
  { left: '94%', top: '82%', size: 6.5, bokeh: true, dx: '-24px', dy: '-28px', floatDur: '12.6s', glowDur: '3.7s', delay: '-2.1s' },
];

const STARS = [
  { cx: 80, cy: 56, r: 1.5, d: '0s' },
  { cx: 170, cy: 34, r: 1.2, d: '-1.2s' },
  { cx: 265, cy: 84, r: 1.7, d: '-2.4s' },
  { cx: 380, cy: 42, r: 1.3, d: '-0.7s' },
  { cx: 490, cy: 68, r: 1.6, d: '-3.1s' },
  { cx: 610, cy: 28, r: 1.2, d: '-1.8s' },
  { cx: 730, cy: 88, r: 1.5, d: '-2.9s' },
  { cx: 845, cy: 44, r: 1.8, d: '-0.3s' },
  { cx: 960, cy: 76, r: 1.3, d: '-2.1s' },
  { cx: 1080, cy: 36, r: 1.6, d: '-1.5s' },
  { cx: 135, cy: 124, r: 1.1, d: '-3.4s' },
  { cx: 340, cy: 138, r: 1.4, d: '-0.9s' },
  { cx: 560, cy: 112, r: 1.2, d: '-2.6s' },
  { cx: 790, cy: 132, r: 1.3, d: '-1.1s' },
  { cx: 1015, cy: 126, r: 1.2, d: '-3.8s' },
];

const DAISIES = [
  { x: 148, y: 548, s: 1 },
  { x: 184, y: 562, s: 0.85 },
  { x: 268, y: 554, s: 0.9 },
  { x: 420, y: 558, s: 1.05 },
  { x: 492, y: 548, s: 0.8 },
  { x: 642, y: 562, s: 0.95 },
  { x: 760, y: 556, s: 0.85 },
  { x: 962, y: 564, s: 1 },
  { x: 1044, y: 554, s: 0.9 },
];

export function FarmBackdrop() {
  return (
    <div
      className="farm-backdrop pointer-events-none absolute inset-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Day scenic layer: Ghibli pastel morning pasture */}
      <div className="farm-day absolute inset-0">
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, #DDF2FF 0%, #EAF7F0 42%, #F5FAE8 72%, #FFF7E6 100%)',
          }}
        />
        <svg
          className="absolute inset-x-0 bottom-0 h-full w-full"
          viewBox="0 0 1200 600"
          preserveAspectRatio="xMidYMax slice"
          fill="none"
        >
          {/* Warm soft sun */}
          <circle cx="965" cy="112" r="88" fill="#FFE899" opacity="0.24" />
          <circle cx="965" cy="112" r="56" fill="#FFE07A" opacity="0.38" />
          <circle cx="965" cy="112" r="36" fill="#FFF0A8" opacity="0.72" />

          {/* Fluffy drifting clouds */}
          <g className="cloud-slow" fill="#FFFFFF" opacity="0.86">
            <path d="M110 126C110 109 124 95 141 95C150 78 168 68 188 68C215 68 238 88 240 114C254 116 264 127 264 140C264 155 252 167 237 167H132C119 167 110 157 110 145Z" />
          </g>
          <g className="cloud-mid" fill="#FFFFFF" opacity="0.78">
            <path d="M585 152C585 140 595 130 607 130C614 118 627 110 642 110C663 110 680 125 682 145C692 147 700 156 700 166C700 177 690 186 679 186H601C592 186 585 179 585 170Z" />
            <path d="M980 218C980 208 988 200 998 200C1004 190 1014 184 1026 184C1043 184 1057 196 1059 212C1067 213 1073 220 1073 229C1073 238 1065 245 1056 245H994C986 245 980 239 980 231Z" />
          </g>

          {/* Far pastel hill */}
          <path
            d="M0 448C170 382 365 392 555 436C745 480 945 384 1200 432V600H0V448Z"
            fill="#C7E4BD"
            opacity="0.72"
          />

          {/* Windmill */}
          <g transform="translate(822, 356)" opacity="0.78">
            <path d="M13 22L4 78H22L13 22Z" fill="#EFE0CC" />
            <path d="M13 22L9 78H17L13 22Z" fill="#DCC4A7" />
            <circle cx="13" cy="22" r="4" fill="#9A7B5E" />
            <path
              d="M13 22L13 -2M13 22L35 22M13 22L13 46M13 22L-9 22"
              stroke="#B29375"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>

          {/* Cute red barn with heart loft window */}
          <g transform="translate(874, 378)" opacity="0.88">
            <rect x="0" y="28" width="76" height="48" rx="4" fill="#E38B73" />
            <path d="M-9 31L38 2L85 31H-9Z" fill="#C4624B" />
            <path d="M-9 31L38 2L85 31" stroke="#FFF8F0" strokeWidth="2.5" strokeLinecap="round" />
            <rect x="26" y="48" width="24" height="28" rx="3" fill="#FFF8EC" />
            <path d="M26 48L50 76M50 48L26 76" stroke="#E0C3A4" strokeWidth="1.6" />
            <path
              d="M38 29C38 29 31 24.5 31 20.5C31 18.2 32.8 16.5 35 16.5C36.4 16.5 37.5 17.3 38 18.4C38.5 17.3 39.6 16.5 41 16.5C43.2 16.5 45 18.2 45 20.5C45 24.5 38 29 38 29Z"
              fill="#FFF8EC"
            />
          </g>

          {/* Mid matcha meadow */}
          <path
            d="M0 492C230 436 470 452 695 488C910 522 1055 466 1200 488V600H0V492Z"
            fill="#A9D39C"
            opacity="0.72"
          />

          {/* Tiny peaceful cow grazing */}
          <g transform="translate(300, 468)" opacity="0.82">
            <ellipse cx="22" cy="18" rx="14" ry="9" fill="#FFFDF8" />
            <circle cx="18" cy="15" r="4" fill="#6C5243" />
            <circle cx="28" cy="20" r="3.2" fill="#6C5243" />
            <rect x="12" y="23" width="3" height="8" rx="1.5" fill="#FFFDF8" />
            <rect x="20" y="23" width="3" height="8" rx="1.5" fill="#FFFDF8" />
            <rect x="28" y="23" width="3" height="8" rx="1.5" fill="#FFFDF8" />
            <circle cx="8" cy="16" r="6" fill="#FFFDF8" />
            <ellipse cx="5" cy="18" rx="3.4" ry="2.5" fill="#F6C2C2" />
            <circle cx="8" cy="14" r="1.2" fill="#433228" />
          </g>

          {/* Soft wooden fence */}
          <g fill="#D5B893" opacity="0.75">
            <rect x="92" y="492" width="7" height="34" rx="3" />
            <rect x="150" y="486" width="7" height="36" rx="3" />
            <rect x="208" y="482" width="7" height="38" rx="3" />
            <rect x="266" y="486" width="7" height="36" rx="3" />
            <rect x="324" y="492" width="7" height="34" rx="3" />
            <rect x="78" y="498" width="268" height="5" rx="2.5" />
            <rect x="78" y="511" width="268" height="5" rx="2.5" />
          </g>

          {/* Foreground meadow */}
          <path
            d="M0 532C285 504 630 516 930 542C1050 552 1135 538 1200 530V600H0V532Z"
            fill="#8DC280"
            opacity="0.62"
          />

          {/* Tiny daisies & buttercups */}
          {DAISIES.map((d, i) => (
            <g key={i} transform={`translate(${d.x}, ${d.y}) scale(${d.s})`} opacity="0.85">
              <circle cx="0" cy="-4" r="2.6" fill="#FFFFFF" />
              <circle cx="3.8" cy="-1" r="2.6" fill="#FFFFFF" />
              <circle cx="2.4" cy="3.2" r="2.6" fill="#FFFFFF" />
              <circle cx="-2.4" cy="3.2" r="2.6" fill="#FFFFFF" />
              <circle cx="-3.8" cy="-1" r="2.6" fill="#FFFFFF" />
              <circle cx="0" cy="0" r="2.3" fill="#F9D661" />
            </g>
          ))}
        </svg>
      </div>

      {/* Night scenic layer: Moonlit farm with twinkling stars & fireflies */}
      <div className="farm-night absolute inset-0">
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, #0D1426 0%, #142230 44%, #15251E 78%, #0E1B15 100%)',
          }}
        />
        <svg
          className="absolute inset-x-0 bottom-0 h-full w-full"
          viewBox="0 0 1200 600"
          preserveAspectRatio="xMidYMax slice"
          fill="none"
        >
          {/* Twinkling stars */}
          <g fill="#FFF6DC">
            {STARS.map((s, i) => (
              <circle
                key={i}
                cx={s.cx}
                cy={s.cy}
                r={s.r}
                className="star-twinkle"
                style={{ animationDelay: s.d }}
              />
            ))}
          </g>

          {/* Soft crescent moon */}
          <g transform="translate(952, 98)">
            <circle cx="0" cy="0" r="72" fill="#FDE68A" opacity="0.08" />
            <circle cx="0" cy="0" r="42" fill="#FDE68A" opacity="0.16" />
            <path
              d="M12 -22C2 -20 -6 -10 -6 2C-6 15 4 26 17 26C21 26 25 25 28 23C23 29 15 33 6 33C-10 33 -23 20 -23 4C-23 -12 -10 -25 6 -25C8 -25 10 -23 12 -22Z"
              fill="#FBE7A6"
            />
          </g>

          {/* Far hill */}
          <path
            d="M0 448C170 384 365 394 555 438C745 480 945 386 1200 434V600H0V448Z"
            fill="#1B2B28"
          />

          {/* Cozy barn silhouette with warm golden windows + light spill */}
          <g transform="translate(874, 378)">
            <ellipse cx="38" cy="76" rx="52" ry="12" fill="#F5C451" opacity="0.12" />
            <rect x="0" y="28" width="76" height="48" rx="4" fill="#182120" />
            <path d="M-9 31L38 2L85 31H-9Z" fill="#121919" />
            <path
              d="M38 29C38 29 31 24.5 31 20.5C31 18.2 32.8 16.5 35 16.5C36.4 16.5 37.5 17.3 38 18.4C38.5 17.3 39.6 16.5 41 16.5C43.2 16.5 45 18.2 45 20.5C45 24.5 38 29 38 29Z"
              fill="#F9D060"
              opacity="0.9"
            />
            <rect x="28" y="50" width="20" height="24" rx="2" fill="#F5C451" opacity="0.52" />
          </g>

          {/* Mid hill */}
          <path
            d="M0 494C230 440 470 456 695 492C910 526 1055 470 1200 492V600H0V494Z"
            fill="#16261E"
          />

          {/* Fence silhouette */}
          <g fill="#221E1A" opacity="0.9">
            <rect x="92" y="492" width="7" height="34" rx="3" />
            <rect x="150" y="486" width="7" height="36" rx="3" />
            <rect x="208" y="482" width="7" height="38" rx="3" />
            <rect x="266" y="486" width="7" height="36" rx="3" />
            <rect x="324" y="492" width="7" height="34" rx="3" />
            <rect x="78" y="498" width="268" height="5" rx="2.5" />
            <rect x="78" y="511" width="268" height="5" rx="2.5" />
          </g>

          {/* Foreground dark meadow */}
          <path
            d="M0 534C285 506 630 518 930 544C1050 554 1135 540 1200 532V600H0V534Z"
            fill="#0F1C14"
          />
        </svg>

        {/* Animated golden fireflies (đom đóm) */}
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
            return (
              <span
                key={idx}
                className={`firefly ${f.bokeh ? 'firefly-bokeh' : ''}`}
                style={style}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
