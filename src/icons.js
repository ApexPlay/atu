// Small line-free pictures for upgrades and boosts, as SVG on a 32 x 32 grid.
const SHAPES = {
  crystal: '<path d="M16 2 26 12 16 30 6 12z" fill="#3fa9a3"/><path d="M16 2 21 12 16 30 11 12z" fill="#8fe8dd"/><path d="M16 2 21 12H11z" fill="#d6fff8"/>',
  heart: '<path d="M16 28C6 20 3 15 3 10.500a6.5 6.5 0 0 1 13-2 6.5 6.5 0 0 1 13 2C29 15 26 20 16 28z" fill="#d8412f"/><path d="M6 11a4 4 0 0 1 5-4c-2 1-3 3-3 6z" fill="#ffab9c"/>',
  drop: '<path d="M16 3c6 8 9 12 9 17a9 9 0 0 1-18 0c0-5 3-9 9-17z" fill="#7a6690"/><path d="M11 19c0-3 1-5 3-7-1 4 0 8 3 11-4 0-6-2-6-4z" fill="#c3b1d8"/>',
  clock: '<circle cx="16" cy="16" r="13" fill="#dcd3c3"/><circle cx="16" cy="16" r="10" fill="#4a5a6b"/><path d="M15 8h2v8l5 4-1.5 1.500L15 17z" fill="#fff3cf"/>',
  aim: '<path d="M16 4a12 12 0 1 0 0 24 12 12 0 0 0 0-24zm0 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16z" fill="#f1e6cf"/><path d="M15 1h2v8h-2zM15 23h2v8h-2zM1 15h8v2H1zM23 15h8v2h-8z" fill="#f1e6cf"/><circle cx="16" cy="16" r="3" fill="#d8412f"/>',
  shell: '<path d="M16 2c5 4 7 9 7 14v8H9v-8c0-5 2-10 7-14z" fill="#8d959b"/><path d="M16 2c-5 4-7 9-7 14v8h4v-8c0-5 1-10 3-14z" fill="#d3dadd"/><path d="M8 24h16v5H8z" fill="#c99a3d"/>',
  drone: '<path d="m7 7 18 18M25 7 7 25" stroke="#9fb0b8" stroke-width="3"/><g fill="#dfe6e6"><circle cx="7" cy="7" r="5"/><circle cx="25" cy="7" r="5"/><circle cx="7" cy="25" r="5"/><circle cx="25" cy="25" r="5"/></g><rect x="10" y="10" width="12" height="12" rx="4" fill="#fff"/><circle cx="16" cy="16" r="3" fill="#d8412f"/>',
  star: '<path d="m16 2 4.2 9.300L30 12.500l-7.4 6.700L24.8 29 16 24l-8.8 5 2.2-9.800L2 12.500l9.8-1.200z" fill="#ffd45e"/><path d="m16 2 4.2 9.300L16 24l-8.8 5 2.2-9.800L2 12.500l9.8-1.200z" fill="#fff0a8"/>',
  coin: '<circle cx="16" cy="16" r="13" fill="#c8901f"/><circle cx="16" cy="15" r="12" fill="#f5c33b"/><circle cx="16" cy="15" r="8.5" fill="#d9a22b"/><path d="M14 10h4v10h-4z" fill="#fff0a8"/>',
  pick: '<path d="m14 11 4 4L8 29l-4-4z" fill="#94714a"/><path d="M8 5c8-3 17 2 20 13l-3 1C22 13 17 9 8 8z" fill="#cfd6d8"/><circle cx="25" cy="25" r="4.5" fill="#f5c33b"/>',
  lock: '<path d="M10 15v-4a6 6 0 0 1 12 0v4" fill="none" stroke="#e6e2ea" stroke-width="3"/><rect x="7" y="14" width="18" height="14" rx="3" fill="#e6e2ea"/><path d="M15 19h2v5h-2z" fill="#5b5660"/>',
  home: '<path d="M16 3 30 15H2z" fill="#b7533b"/><path d="M6 15h20v13H6z" fill="#f1e6cf"/><path d="M13 19h6v9h-6z" fill="#6c251d"/><path d="M8.5 18h3v3h-3zM20.5 18h3v3h-3z" fill="#ffd45e"/>',
  repair: '<path d="M11 5h10v5h-3V8h-4v2h-3z" fill="#c9b8ae"/><rect x="3" y="9" width="26" height="19" rx="3" fill="#f1e6cf"/><path d="M3 22h26v3a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="#cdbfa6"/><path d="M14 12h4v4h4v4h-4v4h-4v-4h-4v-4h4z" fill="#d8412f"/>',
  crate: '<path d="M5 13h22v15H5z" fill="#94714a"/><path d="M5 13h22v3H5zM5 25h22v3H5zM5 13h3v15H5zM24 13h3v15h-3z" fill="#5f4630"/><g fill="#f5c33b"><circle cx="10" cy="10" r="4"/><circle cx="17" cy="8" r="4.5"/><circle cx="23" cy="10" r="4"/></g><g fill="#fff0a8"><circle cx="9" cy="9" r="1.5"/><circle cx="16" cy="6.5" r="1.7"/><circle cx="22" cy="9" r="1.5"/></g>',
  freeze: '<g stroke="#bfeaf5" stroke-width="2.6" stroke-linecap="round" fill="none"><path d="M16 3v26M4.7 9.500l22.6 13M27.3 9.500l-22.6 13"/><path d="m12 5 4 4 4-4M12 27l4-4 4 4M4.5 14.500l5.5-1.500L8.5 7.500M27.5 17.5 22 19l1.5 5.500M27.5 14.5 22 13l1.5-5.500M4.5 17.5 10 19l-1.5 5.5"/></g>',
  overdrive: '<path d="M19 1 5 18h9l-3 13 16-19h-9z" fill="#f0862f"/><path d="M19 1 5 18h9l-3 13 5-13H9z" fill="#ffd45e"/>',
  strike: '<path d="M12 3h8l-2 5h-4z" fill="#8d959b"/><path d="M16 6c6 0 8 5 8 11 0 5-3 9-8 13-5-4-8-8-8-13 0-6 2-11 8-11z" fill="#5a4a55"/><path d="M12 8c-3 2-4 5-4 9 0 5 3 9 8 13-3-5-5-13-4-22z" fill="#8f7c89"/><path d="M8.2 15h15.600v4H8.200z" fill="#d8412f"/>',
};

export const icon = name => `<svg viewBox="0 0 32 32" aria-hidden="true">${SHAPES[name]}</svg>`;
