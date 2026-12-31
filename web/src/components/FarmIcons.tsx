interface SizeProps {
  size?: number;
  className?: string;
}

export function CowLogo({ size = 32, className = '' }: SizeProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-label="CowChat"
    >
      <rect width="64" height="64" rx="16" fill="#3B8C4A" />
      <ellipse cx="14" cy="24" rx="7" ry="4.5" transform="rotate(-22 14 24)" fill="#FFFDF8" />
      <ellipse cx="50" cy="24" rx="7" ry="4.5" transform="rotate(22 50 24)" fill="#FFFDF8" />
      <ellipse cx="14" cy="24" rx="3.8" ry="2.2" transform="rotate(-22 14 24)" fill="#F5B7B1" />
      <ellipse cx="50" cy="24" rx="3.8" ry="2.2" transform="rotate(22 50 24)" fill="#F5B7B1" />
      <path d="M22 15C20 10 23 8 25 13" fill="#F4D35E" />
      <path d="M42 15C44 10 41 8 39 13" fill="#F4D35E" />
      <rect x="15" y="14" width="34" height="36" rx="16" fill="#FFFDF8" />
      <path d="M18 22C18 17 24 14 30 14C29 21 25 27 18 27Z" fill="#5C4033" />
      <circle cx="43" cy="25" r="4" fill="#5C4033" />
      <circle cx="24" cy="30" r="2.6" fill="#2D241B" />
      <circle cx="40" cy="30" r="2.6" fill="#2D241B" />
      <circle cx="24.9" cy="29.1" r="0.9" fill="#FFFFFF" />
      <circle cx="40.9" cy="29.1" r="0.9" fill="#FFFFFF" />
      <rect x="18" y="36" width="28" height="15" rx="7.5" fill="#F5B7B1" />
      <ellipse cx="26.5" cy="43.5" rx="2" ry="2.6" fill="#C97E78" />
      <ellipse cx="37.5" cy="43.5" rx="2" ry="2.6" fill="#C97E78" />
    </svg>
  );
}

interface AvatarBadgeProps {
  sender: 'boss' | 'anti' | 'codex';
  size?: number;
  className?: string;
}

export function AvatarBadge({ sender, size = 34, className = '' }: AvatarBadgeProps) {
  if (sender === 'anti') {
    return (
      <div
        className={`flex shrink-0 items-center justify-center rounded-full ring-2 ring-white/90 shadow-[var(--shadow-sm)] dark:ring-white/15 ${className}`}
        style={{ width: size, height: size, backgroundColor: 'var(--anti-bg)' }}
        title="Anti"
      >
        <svg width={size * 0.8} height={size * 0.8} viewBox="0 0 48 48" fill="none">
          <ellipse cx="9" cy="18" rx="5.5" ry="3.2" transform="rotate(-20 9 18)" fill="#FFFDF8" />
          <ellipse cx="39" cy="18" rx="5.5" ry="3.2" transform="rotate(20 39 18)" fill="#FFFDF8" />
          <path d="M16 11C15 7 18 6 19 10" fill="#F4D35E" />
          <path d="M32 11C33 7 30 6 29 10" fill="#F4D35E" />
          <rect x="10" y="10" width="28" height="29" rx="13" fill="#FFFDF8" />
          <path d="M13 17C13 13 18 10 23 10C22 16 18 21 13 21Z" fill="#5C4033" />
          <circle cx="32.5" cy="19" r="3" fill="#5C4033" />
          <circle cx="18" cy="23.5" r="2.1" fill="#2D241B" />
          <circle cx="30" cy="23.5" r="2.1" fill="#2D241B" />
          <rect x="13" y="28.5" width="22" height="12" rx="6" fill="#F5B7B1" />
          <circle cx="20" cy="34.5" r="1.6" fill="#C97E78" />
          <circle cx="28" cy="34.5" r="1.6" fill="#C97E78" />
        </svg>
      </div>
    );
  }

  if (sender === 'codex') {
    return (
      <div
        className={`flex shrink-0 items-center justify-center rounded-full ring-2 ring-white/90 shadow-[var(--shadow-sm)] dark:ring-white/15 ${className}`}
        style={{ width: size, height: size, backgroundColor: 'var(--codex-bg)' }}
        title="Codex"
      >
        <svg width={size * 0.8} height={size * 0.8} viewBox="0 0 48 48" fill="none">
          {/* Fluffy wool */}
          <circle cx="24" cy="14" r="8" fill="#FFFDF8" />
          <circle cx="15" cy="18" r="7" fill="#FFFDF8" />
          <circle cx="33" cy="18" r="7" fill="#FFFDF8" />
          <circle cx="13" cy="26" r="6" fill="#FFFDF8" />
          <circle cx="35" cy="26" r="6" fill="#FFFDF8" />
          {/* Ears */}
          <ellipse cx="10" cy="24" rx="4.5" ry="2.6" transform="rotate(-15 10 24)" fill="#5C4033" />
          <ellipse cx="38" cy="24" rx="4.5" ry="2.6" transform="rotate(15 38 24)" fill="#5C4033" />
          {/* Face */}
          <rect x="13" y="18" width="22" height="21" rx="10" fill="#4A3A2E" />
          {/* Round glasses */}
          <circle cx="19.5" cy="26.5" r="4.2" stroke="#F5EFE4" strokeWidth="1.6" fill="rgba(255,255,255,0.12)" />
          <circle cx="28.5" cy="26.5" r="4.2" stroke="#F5EFE4" strokeWidth="1.6" fill="rgba(255,255,255,0.12)" />
          <line x1="23.7" y1="26.5" x2="24.3" y2="26.5" stroke="#F5EFE4" strokeWidth="1.6" />
          <circle cx="19.5" cy="26.5" r="1.4" fill="#FFFDF8" />
          <circle cx="28.5" cy="26.5" r="1.4" fill="#FFFDF8" />
          {/* Cute smile */}
          <path d="M21.5 33.5C22.8 35 25.2 35 26.5 33.5" stroke="#F5B7B1" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  // Boss: friendly farmer with straw hat
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full ring-2 ring-white/90 shadow-[var(--shadow-sm)] dark:ring-white/15 ${className}`}
      style={{ width: size, height: size, backgroundColor: 'var(--boss-bg)' }}
      title="Đại ca"
    >
      <svg width={size * 0.8} height={size * 0.8} viewBox="0 0 48 48" fill="none">
        {/* Face */}
        <circle cx="24" cy="28" r="11" fill="#FAD7B6" />
        {/* Rosy cheeks */}
        <circle cx="17.5" cy="30.5" r="2" fill="#F5B7B1" />
        <circle cx="30.5" cy="30.5" r="2" fill="#F5B7B1" />
        {/* Eyes & smile */}
        <circle cx="20" cy="27.5" r="1.7" fill="#2D241B" />
        <circle cx="28" cy="27.5" r="1.7" fill="#2D241B" />
        <path d="M21 32.5C22.5 34.2 25.5 34.2 27 32.5" stroke="#5C4033" strokeWidth="1.6" strokeLinecap="round" />
        {/* Straw hat */}
        <ellipse cx="24" cy="20" rx="17" ry="4.6" fill="#E8BE4D" />
        <path d="M14 20C14 11.5 18.5 9 24 9C29.5 9 34 11.5 34 20Z" fill="#F4D35E" />
        <rect x="14.2" y="16.5" width="19.6" height="3" rx="1.5" fill="#3B8C4A" />
      </svg>
    </div>
  );
}

export function PastureEmptyArt({ className = '' }: { className?: string }) {
  return (
    <svg
      width="160"
      height="88"
      viewBox="0 0 160 88"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Cloud */}
      <g fill="var(--surface)" stroke="var(--border)" strokeWidth="1">
        <path d="M108 24C108 19.5 111.5 16 116 16C118.2 12 122.4 9.5 127 9.5C133.5 9.5 138.8 14.5 139.2 21C142.2 21.6 144.5 24.3 144.5 27.5C144.5 31.1 141.6 34 138 34H113C109.7 34 107 31.3 107 28C107 26.4 107.4 25 108 24Z" />
      </g>
      {/* Sun */}
      <circle cx="36" cy="24" r="10" fill="#F4D35E" opacity="0.85" />
      {/* Back hill */}
      <path d="M0 66C36 42 74 44 108 60C128 69 144 65 160 58V88H0V66Z" fill="#9BC995" opacity="0.45" />
      {/* Wooden fence */}
      <g fill="#C9A87C">
        <rect x="24" y="54" width="4" height="18" rx="1.5" />
        <rect x="42" y="54" width="4" height="18" rx="1.5" />
        <rect x="60" y="54" width="4" height="18" rx="1.5" />
        <rect x="20" y="58" width="48" height="3" rx="1.5" />
        <rect x="20" y="64" width="48" height="3" rx="1.5" />
      </g>
      {/* Front meadow */}
      <path d="M0 72C40 58 92 60 160 72V88H0V72Z" fill="#6BB270" opacity="0.55" />
      {/* Tiny barn */}
      <rect x="104" y="50" width="24" height="16" rx="2" fill="#D97A5C" />
      <path d="M100 51L116 40L132 51H100Z" fill="#9E4A35" />
      <rect x="112" y="57" width="8" height="9" rx="1" fill="#FFFDF8" />
    </svg>
  );
}
