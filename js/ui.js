// Icons, logo and illustrations (inline SVG so the app works offline and themes cleanly).
const s = (body, vb = "0 0 24 24") =>
  `<svg viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const icon = {
  camera: s('<path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.8l1.4-2h6.6l1.4 2h1.8A2.5 2.5 0 0 1 21 8.5v9A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5z"/><circle cx="12" cy="13" r="3.8"/><circle cx="17.6" cy="9" r=".4" fill="currentColor"/>'),
  scan: s('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/>'),
  history: s('<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3 4v4h4"/><path d="M12 7.5V12l3 2"/>'),
  settings: s('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  sun: s('<circle cx="12" cy="12" r="4.2"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  moon: s('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'),
  eye: s('<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/>'),
  eyeOff: s('<path d="M3 3l18 18M10.6 6.1A10 10 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3 3.6M6.6 6.6C3.7 8.4 2 12 2 12s3.6 6.5 10 6.5c1.7 0 3.2-.4 4.4-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2"/>'),
  back: s('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
  chevron: s('<path d="M9 6l6 6-6 6"/>'),
  shieldCheck: s('<path d="M12 3l7.5 3v5.5c0 4.5-3.2 8.3-7.5 9.5-4.3-1.2-7.5-5-7.5-9.5V6z"/><path d="M8.6 12.2l2.4 2.4 4.6-4.8"/>'),
  alert: s('<path d="M10.3 3.9L2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4.5M12 17h.01"/>'),
  question: s('<circle cx="12" cy="12" r="9.5"/><path d="M9.3 9.2a2.8 2.8 0 0 1 5.4 1c0 1.9-2.7 2.5-2.7 4M12 17.2h.01"/>'),
  check: s('<circle cx="12" cy="12" r="9.5"/><path d="M8 12.3l2.7 2.7L16.2 9.5"/>'),
  x: s('<circle cx="12" cy="12" r="9.5"/><path d="M9 9l6 6M15 9l-6 6"/>'),
  dot: s('<circle cx="12" cy="12" r="9.5"/><path d="M8 12h8"/>'),
  user: s('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  globe: s('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h4M7 13h10M7 16h6"/>'),
  bell: s('<path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/>'),
  shield: s('<path d="M12 3l7.5 3v5.5c0 4.5-3.2 8.3-7.5 9.5-4.3-1.2-7.5-5-7.5-9.5V6z"/>'),
  help: s('<circle cx="12" cy="12" r="9.5"/><path d="M9.3 9.2a2.8 2.8 0 0 1 5.4 1c0 1.9-2.7 2.5-2.7 4M12 17.2h.01"/>'),
  info: s('<circle cx="12" cy="12" r="9.5"/><path d="M12 11v6M12 7.5h.01"/>'),
  trash: s('<path d="M4 7h16M10 11v6M14 11v6M5.5 7l1 12.5A1.5 1.5 0 0 0 8 21h8a1.5 1.5 0 0 0 1.5-1.5L18.5 7M9 7V4h6v3"/>'),
  logout: s('<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3"/>'),
  image: s('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>'),
  keyboard: s('<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>'),
  flash: s('<path d="M13 2L4.5 13.5H12L11 22l8.5-11.5H12z"/>'),
  flag: s('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
  tick: s('<path d="M5 12.5l4.5 4.5L19 7.5"/>', "0 0 24 24"),
};

export const logo = (cls = "logo-sm", withText = false) => withText
  ? `<svg class="${cls}" viewBox="0 0 250 60" role="img" aria-label="PROOFIX — The Right Product, The Right Proof">
      ${mark()}
      <line x1="66" y1="8" x2="66" y2="52" stroke="currentColor" stroke-width="1.5"/>
      <text x="76" y="34" font-family="Inter,Arial" font-weight="800" font-size="25" fill="currentColor" letter-spacing=".5">PROOFI<tspan fill="#e5322d">X</tspan></text>
      <text x="77" y="48" font-family="Inter,Arial" font-size="8.4" fill="currentColor">The Right Product, The Right Proof</text>
    </svg>`
  : `<svg class="${cls}" viewBox="0 0 62 60" role="img" aria-label="PROOFIX">${mark()}
      <text x="14" y="58" font-family="Inter,Arial" font-weight="800" font-size="8" fill="currentColor">PROOFI<tspan fill="#e5322d">X</tspan></text></svg>`;
function mark() {
  return `<g transform="translate(14 4)">
    <path d="M6 10h16c9 0 15 5 15 13s-6 13-15 13h-6v13H6z M16 19v8h5.5c3 0 5-1.6 5-4s-2-4-5-4z" fill="currentColor" fill-rule="evenodd"/>
    <path d="M-4 0l7 7M3 0l-7 7" stroke="#e5322d" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M-2 23h28" stroke="#e5322d" stroke-width="1.4" opacity=".9"/>
  </g>`;
}

// Product thumbnails for history cards and onboarding art.
export const productArt = {
  serum: `<svg viewBox="0 0 60 60"><rect width="60" height="60" fill="#efe7dc"/><rect x="24" y="10" width="12" height="9" rx="2" fill="#c9a14a"/><rect x="27" y="4" width="6" height="7" rx="3" fill="#f3efe7"/><rect x="19" y="18" width="22" height="34" rx="5" fill="#e9c27a" opacity=".85"/><rect x="22" y="28" width="16" height="12" rx="1.5" fill="#fff" opacity=".9"/></svg>`,
  cleanser: `<svg viewBox="0 0 60 60"><rect width="60" height="60" fill="#f1e9e2"/><rect x="26" y="5" width="8" height="5" fill="#ddd"/><rect x="22" y="9" width="16" height="6" rx="1" fill="#e8e8e8"/><rect x="20" y="14" width="20" height="40" rx="4" fill="#fafafa" stroke="#ddd"/><rect x="23" y="26" width="14" height="14" fill="#cfe3ef"/></svg>`,
  jar: `<svg viewBox="0 0 60 60"><rect width="60" height="60" fill="#f3f3f3"/><rect x="12" y="20" width="36" height="10" rx="3" fill="#e9eef0"/><rect x="13" y="28" width="34" height="20" rx="3" fill="#f2a43a"/><rect x="18" y="33" width="24" height="10" fill="#fff" opacity=".85"/></svg>`,
  lotion: `<svg viewBox="0 0 60 60"><rect width="60" height="60" fill="#e8e4d4"/><rect x="27" y="4" width="6" height="10" fill="#cfcfcf"/><rect x="22" y="12" width="16" height="6" rx="1" fill="#ddd"/><rect x="20" y="17" width="20" height="38" rx="5" fill="#fafafa"/><rect x="23" y="28" width="14" height="10" fill="#e8e8e8"/></svg>`,
  unknown: `<svg viewBox="0 0 60 60"><rect width="60" height="60" fill="#d9d9d9"/><rect x="20" y="14" width="20" height="36" rx="4" fill="#bdbdbd"/><text x="30" y="38" text-anchor="middle" font-family="Inter,Arial" font-weight="800" font-size="16" fill="#fff">?</text></svg>`,
};

export const onboardingArt = [
  // shelf of bottles
  `<svg viewBox="0 30 400 250" preserveAspectRatio="xMidYMid meet">
    <rect width="400" height="300" fill="var(--bg)"/>
    <ellipse cx="200" cy="262" rx="180" ry="10" fill="#000" opacity=".08"/>
    ${[[40,110,34,150,"#f3f1ec"],[90,140,30,120,"#e9b44c"],[132,95,34,165,"#f5f3ee"],[178,120,32,140,"#e8a93a"],[222,90,36,170,"#f4f2ed"],[270,130,30,130,"#e5a53b"],[312,108,34,152,"#f2f0ea"]]
      .map(([x,y,w,h,c]) => `<rect x="${x+w/2-5}" y="${y-22}" width="10" height="16" fill="#d8d8d8"/><rect x="${x+w/2-9}" y="${y-8}" width="18" height="10" rx="2" fill="#c7c7c7"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${c}"/><rect x="${x+5}" y="${y+h*0.35}" width="${w-10}" height="${h*0.28}" fill="#fff" opacity=".85"/>`).join("")}
    <rect x="150" y="205" width="62" height="54" rx="6" fill="#3f8f82"/><rect x="146" y="196" width="70" height="14" rx="4" fill="#f4f4f4"/>
    <rect x="222" y="200" width="66" height="58" rx="6" fill="#3a8a7e"/><rect x="218" y="190" width="74" height="15" rx="4" fill="#f4f4f4"/>
    <rect x="95" y="225" width="52" height="30" rx="8" fill="#f4f4f4" stroke="#ddd"/>
  </svg>`,
  // dropper serum
  `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice">
    <rect width="400" height="300" fill="#e9e5df"/>
    <path d="M250 300 L300 120 Q330 100 360 130 L400 200 L400 300z" fill="#c8b394"/>
    <path d="M262 300 L306 150 Q330 132 352 152 L390 230 L390 300z" fill="#b39c7a" opacity=".6"/>
    <g transform="rotate(-28 200 170)">
      <rect x="140" y="110" width="120" height="170" rx="26" fill="#f4f6f6" opacity=".75" stroke="#cfd6d6" stroke-width="2"/>
      <rect x="160" y="150" width="80" height="110" rx="14" fill="#fff" opacity=".35"/>
      <rect x="170" y="70" width="60" height="44" rx="6" fill="#c9a14a"/>
      <rect x="182" y="10" width="36" height="66" rx="18" fill="#f3efe7"/>
      <rect x="196" y="112" width="8" height="120" rx="4" fill="#dfe6e6"/>
    </g>
  </svg>`,
  // aloe gel tube
  `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice">
    <rect width="400" height="300" fill="var(--bg)"/>
    <path d="M240 -10 h120 l-18 250 h-84z" fill="#8fc98a" opacity=".85"/>
    <path d="M262 -10 h40 l-6 240 h-24z" fill="#5aa857" opacity=".6"/>
    ${Array.from({ length: 26 }, (_, i) => `<circle cx="${252 + ((i * 37) % 96)}" cy="${10 + ((i * 53) % 210)}" r="${2 + (i % 3)}" fill="#fff" opacity=".55"/>`).join("")}
    <rect x="256" y="236" width="84" height="40" rx="6" fill="#eef3ee" stroke="#cfd8cf"/>
  </svg>`,
];
