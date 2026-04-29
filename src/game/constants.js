// ─── PHYSICS ──────────────────────────────────────────────────
export const GRAVITY    = 0.17;
export const MIN_SPD    = 4;
export const MAX_SPD    = 20;
export const MAX_RANGE  = 750;
export const DEF_RANGE  = 130;
export const PROJ_DMG   = 28;

// ─── ENERGY ───────────────────────────────────────────────────
export const ENGY_PER_TURN = 10;
export const MAX_ENGY      = 20;

// ─── MODULE TABLES ────────────────────────────────────────────
export const COST = Object.freeze({ hub: 5, extractor: 3, defense: 4, missile: 4 });
export const RAD  = Object.freeze({ hub: 22, extractor: 16, defense: 18, missile: 18 });
export const HP   = Object.freeze({ hub: 70, extractor: 30, defense: 55, missile: 35 });

// ─── COLOURS ──────────────────────────────────────────────────
export const COL1 = Object.freeze({ hub: '#00aaff', extractor: '#00ff88', defense: '#bb00ff', missile: '#ff8800' });
export const COL2 = Object.freeze({ hub: '#ff2200', extractor: '#ff6600', defense: '#ff00bb', missile: '#ffcc00' });
export const CORD1 = '#00cfff';
export const CORD2 = '#ff3300';

// ─── UTILITIES ────────────────────────────────────────────────
export const rnd  = (a, b) => a + Math.random() * (b - a);
export const rndI = (a, b) => Math.floor(rnd(a, b + 1));
export const dst  = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const clp  = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lrp  = (a, b, t) => a + (b - a) * t;
