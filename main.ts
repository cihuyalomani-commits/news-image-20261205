// The World Today - Saturday, 5 December 2026
// A deterministic newspaper front page, drawn from scratch with Node stdlib only.
// Writes /output/entry.png (1024x1024 PNG, <= 1 MiB).
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const W = 1024;
const H = 1024;

// ---- palette ----
const PAPER = [246, 241, 229];
const INK = [20, 20, 20];
const RED = [158, 27, 27];
const NAVY = [29, 58, 95];
const GREY = [110, 108, 100];
const SKY = [140, 180, 214];
const DUSK = [226, 158, 96];
const SEA = [38, 84, 124];
const SAND = [214, 186, 134];
const ROCK = [148, 116, 84];
const ORANGE = [224, 122, 26];
const YELLOW = [240, 196, 64];
const WHITE = [250, 250, 248];
const DARK = [30, 34, 40];
const GOLD = [176, 141, 58];
const GREEN = [46, 92, 58];
const STEEL = [96, 104, 116];

// ---- pixel buffer ----
const px = new Uint8Array(W * H * 3);
function fill(c: number[]) {
  for (let i = 0; i < W * H; i++) { px[i * 3] = c[0]; px[i * 3 + 1] = c[1]; px[i * 3 + 2] = c[2]; }
}
function rect(x: number, y: number, w: number, h: number, c: number[]) {
  const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W, Math.ceil(x + w)), y1 = Math.min(H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
    const i = (yy * W + xx) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
  }
}
function dot(x: number, y: number, c: number[]) {
  const xx = Math.round(x), yy = Math.round(y);
  if (xx < 0 || xx >= W || yy < 0 || yy >= H) return;
  const i = (yy * W + xx) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function line(x0: number, y0: number, x1: number, y1: number, c: number[]) {
  const dx = x1 - x0, dy = y1 - y0, n = Math.max(Math.abs(dx), Math.abs(dy), 1);
  for (let i = 0; i <= n; i++) dot(x0 + (dx * i) / n, y0 + (dy * i) / n, c);
}
function circle(cx: number, cy: number, r: number, c: number[]) {
  for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) {
    if (xx * xx + yy * yy <= r * r) dot(cx + xx, cy + yy, c);
  }
}
// deterministic pseudo-random (mulberry32)
function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---- PNG encoder (from scratch) ----
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) { raw[y * (1 + W * 3)] = 0; raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1); }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr), pngChunk("IDAT", idat), pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---- 5x7 bitmap font (written from scratch) ----
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01111", "10000", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00010", "00100", "00100", "00100"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "01100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "01100", "01000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00010", "00100", "00000", "00100"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "/": ["00001", "00001", "00010", "00100", "01000", "10000", "10000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "$": ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "&": ["01100", "10010", "10010", "01000", "10101", "10010", "01101"],
  "+": ["00000", "00100", "00100", "01110", "00100", "00100", "00000"],
  "=": ["00000", "00000", "01110", "00000", "01110", "00000", "00000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  '"': ["01010", "01010", "00000", "00000", "00000", "00000", "00000"],
  "*": ["00000", "10101", "01110", "10101", "00000", "00000", "00000"],
};

// ---- text helpers ----
function textW(s: string, scale: number): number { return s.length * 6 * scale - scale; }
function drawChar(x: number, y: number, ch: string, scale: number, c: number[]) {
  const g = FONT[ch];
  if (!g) return;
  for (let r = 0; r < 7; r++) for (let col = 0; col < 5; col++) {
    if (g[r][col] === "1") rect(x + col * scale, y + r * scale, scale, scale, c);
  }
}
function drawText(x: number, y: number, s: string, scale: number, c: number[]) {
  let cx = x;
  for (const ch of s) { if (ch !== " ") drawChar(cx, y, ch, scale, c); cx += 6 * scale; }
}
function drawCentered(cx: number, y: number, s: string, scale: number, c: number[]) {
  drawText(cx - Math.floor(textW(s, scale) / 2), y, s, scale, c);
}
function wrap(s: string, scale: number, maxW: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? cur + " " + w : w;
    if (textW(t, scale) <= maxW) cur = t;
    else { if (cur) lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}
function drawWrapped(x: number, y: number, s: string, scale: number, c: number[], maxW: number, lh: number): number {
  const lines = wrap(s, scale, maxW);
  lines.forEach((l, i) => drawText(x, y + i * lh, l, scale, c));
  return lines.length;
}

// ---- drawn scenes (all inside the given rect) ----
function sceneHormuz(x: number, y: number, w: number, h: number) {
  rect(x, y, w, Math.floor(h * 0.55), SKY);
  rect(x, y + Math.floor(h * 0.55), w, h - Math.floor(h * 0.55), SEA);
  // distant clouds
  rect(x + 18, y + 14, 60, 10, WHITE); rect(x + 250, y + 26, 70, 10, WHITE);
  // sun glare
  circle(x + w - 52, y + 34, 16, YELLOW);
  // tanker: hull + containers + funnel
  const hy = y + Math.floor(h * 0.62);
  rect(x + 20, hy, w - 60, 26, DARK);
  rect(x + 34, hy - 26, 46, 26, RED); rect(x + 88, hy - 26, 46, 26, NAVY); rect(x + 142, hy - 26, 46, 26, GOLD);
  rect(x + w - 74, hy - 40, 26, 40, DARK);
  // flame + smoke above the tanker mid-deck
  circle(x + 110, hy - 34, 14, ORANGE); circle(x + 118, hy - 42, 10, YELLOW); circle(x + 102, hy - 44, 8, YELLOW);
  circle(x + 104, hy - 62, 9, GREY); circle(x + 116, hy - 76, 11, GREY); circle(x + 128, hy - 92, 12, [140, 138, 130]);
  // jet + parachute in the sky
  line(x + 200, y + 40, x + 252, y + 30, DARK); line(x + 214, y + 44, x + 232, y + 24, DARK);
  circle(x + 300, y + 46, 12, WHITE);
  line(x + 288, y + 54, x + 300, y + 76, INK); line(x + 312, y + 54, x + 300, y + 76, INK); line(x + 300, y + 46, x + 300, y + 76, INK);
  circle(x + 300, y + 80, 4, INK);
  // sea spray / waves
  for (let i = 0; i < 5; i++) line(x + 16 + i * 66, y + h - 16, x + 46 + i * 66, y + h - 16, WHITE);
}

function sceneAsteroid(x: number, y: number, w: number, h: number) {
  rect(x, y, w, h, [8, 10, 18]);
  const r = rng(505);
  for (let i = 0; i < 46; i++) dot(x + r() * w, y + r() * h, r() > 0.8 ? YELLOW : WHITE);
  // Earth in the corner
  circle(x + w - 26, y + 26, 16, [52, 110, 190]); circle(x + w - 32, y + 20, 8, [70, 140, 90]);
  // asteroid: grey cratered rock
  circle(x + 62, y + h - 42, 34, [120, 118, 112]); circle(x + 52, y + h - 50, 8, [88, 86, 80]); circle(x + 74, y + h - 34, 6, [88, 86, 80]); circle(x + 66, y + h - 58, 5, [140, 138, 132]);
  // spacecraft: body, panels, sampling arm
  rect(x + 108, y + 30, 34, 22, GOLD);
  rect(x + 84, y + 34, 22, 12, NAVY); rect(x + 144, y + 34, 22, 12, NAVY);
  line(x + 125, y + 52, x + 96, y + h - 62, WHITE);
  circle(x + 94, y + h - 64, 5, YELLOW);
  // motion dashes
  for (let i = 0; i < 4; i++) rect(x + 96 + i * 6, y + 66 + i * 8, 3, 3, WHITE);
}

function sceneUkraine(x: number, y: number, w: number, h: number) {
  rect(x, y, w, Math.floor(h * 0.5), DUSK);
  rect(x, y + Math.floor(h * 0.5), w, h - Math.floor(h * 0.5), [52, 62, 78]);
  // skyline
  const base = y + Math.floor(h * 0.62);
  rect(x + 6, base - 34, 22, 34, DARK); rect(x + 32, base - 52, 26, 52, DARK); rect(x + 62, base - 28, 20, 28, DARK); rect(x + 118, base - 44, 24, 44, DARK);
  const r = rng(1205);
  for (let i = 0; i < 14; i++) dot(x + 8 + r() * (w - 16), base - 8 - r() * 44, YELLOW);
  // explosion over the skyline
  circle(x + 96, base - 58, 16, ORANGE); circle(x + 96, base - 58, 9, YELLOW); circle(x + 82, base - 48, 7, ORANGE); circle(x + 110, base - 48, 7, ORANGE);
  circle(x + 88, base - 78, 8, GREY); circle(x + 104, base - 88, 10, GREY);
  // dam + river at the bottom
  rect(x, y + h - 26, w, 10, [120, 122, 124]);
  for (let i = 0; i < 4; i++) line(x + 10 + i * 40, y + h - 8, x + 30 + i * 40, y + h - 8, WHITE);
}

function sceneMI6(x: number, y: number, w: number, h: number) {
  rect(x, y, w, h, NAVY);
  // circuit motif
  const gold = GOLD;
  line(x + 8, y + 18, x + w - 8, y + 18, gold); line(x + 8, y + h - 18, x + w - 8, y + h - 18, gold);
  for (let i = 0; i < 5; i++) { const cx = x + 16 + i * 28; circle(cx, y + 18, 4, gold); circle(cx, y + h - 18, 4, gold); line(cx, y + 18, cx, y + 30, gold); line(cx, y + h - 18, cx, y + h - 30, gold); }
  // Doha skyline silhouette
  rect(x + 10, y + h - 44, 18, 30, DARK); rect(x + 32, y + h - 58, 14, 44, DARK); rect(x + 50, y + h - 36, 22, 22, DARK); rect(x + w - 34, y + h - 50, 16, 36, DARK);
  // podium + speaker
  rect(x + Math.floor(w / 2) - 22, y + h - 52, 44, 38, [24, 26, 32]);
  circle(x + Math.floor(w / 2), y + h - 66, 9, [210, 180, 150]);
  rect(x + Math.floor(w / 2) - 3, y + h - 58, 6, 8, [210, 180, 150]);
  line(x + Math.floor(w / 2) + 12, y + h - 62, x + Math.floor(w / 2) + 26, y + h - 78, WHITE);
  circle(x + Math.floor(w / 2) + 27, y + h - 79, 3, WHITE);
}

function sceneHasan(x: number, y: number, w: number, h: number) {
  rect(x, y, w, Math.floor(h * 0.6), SKY);
  rect(x, y + Math.floor(h * 0.6), w, h - Math.floor(h * 0.6), SAND);
  // flag on a pole
  line(x + 14, y + 10, x + 14, y + 62, INK);
  for (let i = 0; i < 7; i++) rect(x + 15, y + 12 + i * 5, 44, 3, i % 2 === 0 ? RED : WHITE);
  rect(x + 15, y + 12, 18, 15, NAVY);
  for (let i = 0; i < 6; i++) dot(x + 18 + (i % 3) * 5, y + 15 + Math.floor(i / 3) * 5, WHITE);
  // fort wall + gate
  rect(x + 66, y + 46, 76, h - 56, [150, 140, 120]);
  rect(x + 66, y + 40, 76, 8, [120, 110, 92]);
  rect(x + 92, y + h - 34, 24, 24, DARK);
  // watchtower
  rect(x + w - 26, y + 30, 16, h - 40, [120, 110, 92]);
  rect(x + w - 30, y + 24, 24, 8, [120, 110, 92]);
}

function sceneReko(x: number, y: number, w: number, h: number) {
  rect(x, y, w, Math.floor(h * 0.5), SKY);
  rect(x, y + Math.floor(h * 0.5), w, h - Math.floor(h * 0.5), SAND);
  circle(x + w - 24, y + 18, 12, YELLOW);
  // mountains
  line(x + 6, y + 52, x + 52, y + 14, ROCK); line(x + 52, y + 14, x + 96, y + 52, ROCK);
  line(x + 70, y + 52, x + 118, y + 22, ROCK); line(x + 118, y + 22, x + 162, y + 52, ROCK);
  // mine buildings + conveyor
  rect(x + 16, y + h - 34, 30, 22, GREY); rect(x + 52, y + h - 26, 40, 14, DARK); rect(x + 98, y + h - 30, 24, 18, GREY);
  line(x + 20, y + h - 36, x + 130, y + 58, INK);
  // helicopter
  circle(x + w - 46, y + 34, 7, DARK); line(x + w - 62, y + 30, x + w - 30, y + 30, DARK); line(x + w - 52, y + 38, x + w - 62, y + 46, DARK);
}

// ---- story block: kicker + headline + deck, text at (x,y), scene drawn left ----
function storyBlock(x: number, y: number, tw: number, kicker: string, head: string, deck: string, scene: (x: number, y: number, w: number, h: number) => void, sw: number, sh: number, kcol: number[]) {
  scene(x, y, sw, sh);
  const tx = x + sw + 14;
  const mw = tw - sw - 14;
  drawText(tx, y + 2, kicker, 2, kcol);
  const hl = drawWrapped(tx, y + 22, head, 3, INK, mw, 24);
  drawWrapped(tx, y + 22 + hl * 24 + 4, deck, 2, [60, 58, 52], mw, 17);
}

// ---- front page layout ----
function main() {
  fill(PAPER);

  // masthead
  drawCentered(512, 28, "THE WORLD TODAY", 7, INK);
  drawCentered(512, 96, "SATURDAY, 5 DECEMBER 2026", 3, RED);
  rect(24, 124, 976, 3, INK);
  rect(24, 130, 976, 1, INK);

  // lead: HORMUZ
  drawText(36, 154, "HORMUZ", 3, RED);
  const leadLines = drawWrapped(36, 182, "F-16 PILOT RESCUED AS TANKER HIT OFF FUJAIRAH", 4, INK, 560, 34);
  drawWrapped(36, 182 + leadLines * 34 + 8,
    "US PILOT PULLED FROM THE SEA OFF OMAN AFTER HIS JET WENT DOWN NEAR THE STRAIT. A TANKER IS STRUCK BY A PROJECTILE, THREE CREW HURT, AND SAUDI DEFENCES DOWN HOUTHI MISSILES OVER RIYADH FOR A THIRD NIGHT.",
    2, [60, 58, 52], 560, 17);
  sceneHormuz(620, 154, 368, 276);
  rect(24, 450, 976, 2, INK);

  // grid 2x2
  storyBlock(24, 462, 472, "TIANWEN-2",
    "CHINA SAMPLES ASTEROID KAMO'OALEWA",
    "TIANWEN-2 TOUCHES THE TINY QUASI-MOON. SAMPLES COME HOME IN LATE 2027.",
    sceneAsteroid, 150, 164, NAVY);
  storyBlock(528, 462, 472, "UKRAINE",
    "RUSSIAN STRIKES KILL 12, DAM TARGETED",
    "MISSILES HIT KYIV AND THE KANIV DAM. 25 CRUISE MISSILES DOWNED.",
    sceneUkraine, 150, 164, RED);
  storyBlock(24, 646, 472, "MI6",
    "SPY CHIEF WARNS OF AI 'CATASTROPHE'",
    "MI6 HEAD WARNS OF CYBER DISRUPTION AND URGES WEST-CHINA TEAMWORK.",
    sceneMI6, 150, 164, NAVY);
  storyBlock(528, 646, 472, "HASAN",
    "FORT HOOD GUNMAN EXECUTED",
    "NIDAL HASAN DIES BY FIRING SQUAD, THE US MILITARY'S FIRST EXECUTION IN 65 YEARS.",
    sceneHasan, 150, 164, RED);
  rect(24, 824, 976, 2, INK);

  // bottom strip: REKO DIQ
  sceneReko(24, 838, 200, 104);
  drawText(238, 840, "REKO DIQ", 2, RED);
  drawText(238, 862, "SIEGE AT PAKISTAN GOLD MINE ENDS", 3, INK);
  drawWrapped(238, 894,
    "MILITANTS SEIZE 30 HOSTAGES AT THE REKO DIQ MINE. EIGHT HOSTAGES ARE KILLED BEFORE TROOPS KILL ALL SEVEN GUNMEN.",
    2, [60, 58, 52], 762, 17);

  // footer
  rect(24, 956, 976, 1, INK);
  drawWrapped(24, 966,
    "ALSO: EU, NATO AND UKRAINE URGE TALKS DATE - FUJIAN TUNNEL FIRE KILLS 26 - SPAIN ELECTION - HEZBOLLAH CAMPAIGN",
    2, GREY, 976, 17);
}

main();
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
const png = encodePNG();
writeFileSync(join(outDir, "entry.png"), png);
console.log("wrote entry.png", png.length, "bytes");
