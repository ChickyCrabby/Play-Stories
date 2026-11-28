// Simple, rounded inline SVG icons (consistent on every device, unlike emoji).
const s = (body, vb = "0 0 48 48") =>
  `<svg class="icon" viewBox="${vb}" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const icons = {
  headphones: s('<path d="M10 31v-5a14 14 0 0 1 28 0v5"/><rect x="8" y="29" width="8" height="12" rx="3"/><rect x="32" y="29" width="8" height="12" rx="3"/>'),
  picture: s('<rect x="7" y="11" width="34" height="26" rx="4"/><circle cx="17" cy="20" r="3"/><path d="M9 34l10-9 6 6 5-5 9 8"/>'),
  timer:  s('<circle cx="24" cy="27" r="13"/><path d="M24 20v7l5 3"/><path d="M19 8h10"/>'),
  home:   s('<path d="M8 23 24 9l16 14"/><path d="M13 20v18h22V20"/><path d="M21 38V28h6v10"/>'),
  back:   s('<path d="M29 10 15 24l14 14"/>'),
  next:   s('<path d="M19 10l14 14-14 14"/>'),
  play:   s('<path d="M16 10v28l22-14z" fill="currentColor"/>'),
  pause:  s('<path d="M17 11v26M31 11v26" stroke-width="7"/>'),
  replay: s('<path d="M11 24a13 13 0 1 0 4-9.4"/><path d="M11 8v8h8"/>'),
  book:   s('<path d="M24 13c-5-4-11-4-16-3v26c5-1 11-1 16 3 5-4 11-4 16-3V10c-5-1-11-1-16 3z"/><path d="M24 13v26"/>'),
  puzzle: s('<path d="M10 16h8a4 4 0 1 1 8 0h8v8a4 4 0 1 1 0 8v8H26a4 4 0 1 0-8 0h-8V32a4 4 0 1 0 0-8z"/>'),
  moon:   s('<path d="M33 30A14 14 0 0 1 20 10a14 14 0 1 0 17 17 13 13 0 0 1-4 3z"/>'),
  gear:   s('<circle cx="24" cy="24" r="6"/><path d="M24 6v6M24 36v6M6 24h6M36 24h6M11 11l4 4M33 33l4 4M37 11l-4 4M15 33l-4 4"/>'),
  ear:    s('<path d="M16 20a9 9 0 1 1 17 4c-2 3-5 4-5 8a5 5 0 0 1-9 2"/><path d="M21 21a3 3 0 1 1 5 2"/>'),
  sound:  s('<path d="M8 19v10h7l9 8V11l-9 8z" fill="currentColor"/><path d="M31 18a8 8 0 0 1 0 12M36 13a15 15 0 0 1 0 22"/>'),
  star:   s('<path d="m24 7 5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="currentColor"/>'),
  close:  s('<path d="M14 14l20 20M34 14 14 34"/>'),
  cc:     s('<rect x="6" y="11" width="36" height="26" rx="7"/><path d="M21 21a4 4 0 1 0 0 6M33 21a4 4 0 1 0 0 6"/>'),
  film:   s('<rect x="7" y="11" width="34" height="26" rx="6"/><path d="M21 18v12l10-6z" fill="currentColor"/>'),
  rotate: s('<rect x="14" y="8" width="20" height="32" rx="5"/><path d="M6 30a18 18 0 0 0 10 12M42 18A18 18 0 0 0 32 6"/>'),
  hand:   s('<path d="M16 26V12a3 3 0 0 1 6 0v10M22 22V9a3 3 0 0 1 6 0v13M28 22v-9a3 3 0 0 1 6 0v15c0 8-5 13-12 13-5 0-8-3-11-8l-4-7a3 3 0 0 1 5-3l2 3"/>')
};
