#!/usr/bin/env node
/**
 * Pure Node.js High-Detail PBR Texture & RGBE HDRI Baker
 * Outputs 2048x2048 and 1024x1024 lossless RGBA PNGs plus 1024x512 Radiance HDRI maps
 * into src/public/textures/ with zero native/external dependencies.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_DIR = path.resolve(__dirname, '../src/public/textures');

fs.mkdirSync(OUT_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// Fast PNG Encoder (CRC32 + IHDR/IDAT/IEND, filter type 1 Sub for speed/size)
// ---------------------------------------------------------------------------
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.allocUnsafe(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.allocUnsafe(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, crcInput, crcBuf]);
}

function writePNG(filePath, width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.allocUnsafe((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowOut = y * (stride + 1);
    const rowIn = y * stride;
    raw[rowOut] = 1; // Sub filter
    for (let x = 0; x < 4; x++) raw[rowOut + 1 + x] = rgba[rowIn + x];
    for (let x = 4; x < stride; x++) raw[rowOut + 1 + x] = (rgba[rowIn + x] - rgba[rowIn + x - 4]) & 0xff;
  }
  const ihdr = Buffer.allocUnsafe(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  const idat = zlib.deflateSync(raw, { level: 3 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
  fs.writeFileSync(filePath, png);
  return png.length;
}

// ---------------------------------------------------------------------------
// Radiance RGBE .hdr Encoder (uncompressed scanlines, universally valid)
// ---------------------------------------------------------------------------
function floatToRGBE(r, g, b, out, idx) {
  const maxC = Math.max(r, g, b);
  if (maxC < 1e-32) {
    out[idx] = 0; out[idx + 1] = 0; out[idx + 2] = 0; out[idx + 3] = 0;
    return;
  }
  const exp = Math.floor(Math.log2(maxC)) + 1;
  const scale = (Math.pow(2, -exp) * 256.0);
  out[idx] = Math.min(255, Math.max(0, Math.floor(r * scale)));
  out[idx + 1] = Math.min(255, Math.max(0, Math.floor(g * scale)));
  out[idx + 2] = Math.min(255, Math.max(0, Math.floor(b * scale)));
  out[idx + 3] = Math.min(255, Math.max(0, exp + 128));
}

function writeHDR(filePath, width, height, rgbeBytes) {
  const header = Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${height} +X ${width}\n`, 'ascii');
  const out = Buffer.concat([header, rgbeBytes]);
  fs.writeFileSync(filePath, out);
  return out.length;
}

// ---------------------------------------------------------------------------
// Fast Tileable Noise Primitives (Integer Hash + Value Noise + Voronoi)
// ---------------------------------------------------------------------------
function hash2(ix, iy, seed) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) * (1 / 4294967296);
}

function smoothstep(t) { return t * t * (3 - 2 * t); }
function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
function smoothRange(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function tileableValueNoise(x, y, period, seed) {
  const gx = x * period;
  const gy = y * period;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = smoothstep(gx - ix);
  const fy = smoothstep(gy - iy);
  const x0 = ((ix % period) + period) % period;
  const y0 = ((iy % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;
  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

// Fast precomputed tileable Voronoi cell distance buffer (F1 and F2-F1)
function buildTileableVoronoiGrid(size, cells, seed, includeEdge = false) {
  const ptsX = new Float32Array(cells * cells);
  const ptsY = new Float32Array(cells * cells);
  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      const idx = cy * cells + cx;
      ptsX[idx] = cx + 0.14 + hash2(cx, cy, seed) * 0.72;
      ptsY[idx] = cy + 0.14 + hash2(cx, cy, seed + 97) * 0.72;
    }
  }
  const f1Buf = new Float32Array(size * size);
  const edgeBuf = includeEdge ? new Float32Array(size * size) : null;
  const invSize = cells / size;

  for (let y = 0; y < size; y++) {
    const py = y * invSize;
    const cyBase = Math.floor(py);
    const rowOff = y * size;
    for (let x = 0; x < size; x++) {
      const px = x * invSize;
      const cxBase = Math.floor(px);
      let d1 = 99;
      let d2 = 99;
      for (let dy = -1; dy <= 1; dy++) {
        let cy = cyBase + dy;
        let offY = 0;
        if (cy < 0) { cy += cells; offY = -cells; }
        else if (cy >= cells) { cy -= cells; offY = cells; }
        const cRow = cy * cells;
        for (let dx = -1; dx <= 1; dx++) {
          let cx = cxBase + dx;
          let offX = 0;
          if (cx < 0) { cx += cells; offX = -cells; }
          else if (cx >= cells) { cx -= cells; offX = cells; }
          const idx = cRow + cx;
          const vx = ptsX[idx] + offX - px;
          const vy = ptsY[idx] + offY - py;
          const d2v = vx * vx + vy * vy;
          if (d2v < d1) { d2 = d1; d1 = d2v; }
          else if (d2v < d2) { d2 = d2v; }
        }
      }
      const dist1 = Math.sqrt(d1);
      f1Buf[rowOff + x] = dist1;
      if (edgeBuf) edgeBuf[rowOff + x] = Math.sqrt(d2) - dist1;
    }
  }
  return { f1: f1Buf, edge: edgeBuf };
}

function heightToNormalRGBA(height, size, strength) {
  const rgba = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ym = ((y - 1 + size) % size) * size;
    const yp = ((y + 1) % size) * size;
    const row = y * size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const hL = height[row + xm];
      const hR = height[row + xp];
      const hD = height[ym + x];
      const hU = height[yp + x];
      const nx = (hL - hR) * strength;
      const ny = (hD - hU) * strength;
      const nz = 1.0;
      const inv = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      const o = (row + x) * 4;
      rgba[o] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      rgba[o + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      rgba[o + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      rgba[o + 3] = 255;
    }
  }
  return rgba;
}

// Fast separable box-blur-friendly upsampled value noise grid for 2K generation
function buildTiledFBM(size, octaves) {
  const out = new Float32Array(size * size);
  let ampSum = 0;
  for (const oct of octaves) {
    const p = oct.period;
    const grid = new Float32Array(p * p);
    for (let gy = 0; gy < p; gy++) {
      for (let gx = 0; gx < p; gx++) grid[gy * p + gx] = hash2(gx, gy, oct.seed);
    }
    const scale = p / size;
    const amp = oct.amp;
    ampSum += amp;
    for (let y = 0; y < size; y++) {
      const fyAll = y * scale;
      const y0 = Math.floor(fyAll);
      const y1 = (y0 + 1) % p;
      const wy = smoothstep(fyAll - y0);
      const row = y * size;
      const gRow0 = (y0 % p) * p;
      const gRow1 = y1 * p;
      for (let x = 0; x < size; x++) {
        const fxAll = x * scale;
        const x0 = Math.floor(fxAll);
        const x1 = (x0 + 1) % p;
        const wx = smoothstep(fxAll - x0);
        const a = grid[gRow0 + (x0 % p)];
        const b = grid[gRow0 + x1];
        const c = grid[gRow1 + (x0 % p)];
        const d = grid[gRow1 + x1];
        out[row + x] += amp * (a + (b - a) * wx + (c - a) * wy + (a - b - c + d) * wx * wy);
      }
    }
  }
  const inv = 1 / ampSum;
  for (let i = 0; i < out.length; i++) out[i] *= inv;
  return out;
}

// ---------------------------------------------------------------------------
// Generators
// ---------------------------------------------------------------------------
function generateSkinPoresAndRoughness() {
  const size = 2048;
  // Multi-octave cellular dermal pore map (tileable Voronoi + fine micro-wrinkle FBM)
  const vorPores = buildTileableVoronoiGrid(size, 64, 11, true);
  const fbm = buildTiledFBM(size, [
    { period: 16, amp: 0.30, seed: 3 },
    { period: 32, amp: 0.28, seed: 17 },
    { period: 96, amp: 0.24, seed: 41 },
    { period: 192, amp: 0.18, seed: 73 }
  ]);
  const h = new Float32Array(size * size);
  const roughRgba = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    const row = y * size;
    const uy = y / size;
    for (let x = 0; x < size; x++) {
      const i = row + x;
      const ux = x / size;
      // Fine dermal pore dimple
      const d = vorPores.f1[i];
      const poreDimple = Math.exp(-(d * d) * 18.0);
      // Polygonal micro-relief skin network (Langer lines / micro-wrinkles)
      const ridge = 1.0 - smoothRange(0.0, 0.16, vorPores.edge[i]);
      // Subtle directional micro-wrinkle wave
      const grain = Math.sin((ux * 48.0 + fbm[i] * 2.2) * Math.PI * 2) * 0.5 + 0.5;
      const height = 0.55 - poreDimple * 0.34 - ridge * 0.14 + fbm[i] * 0.22 + grain * 0.04;
      h[i] = height;

      // Sebum/micro-roughness variation in range 0.34..0.52 (byte 87..133)
      const sebum = clamp01(fbm[i] * 0.65 + (1 - poreDimple) * 0.25 + ridge * 0.10);
      const roughVal = Math.round((0.34 + sebum * 0.18) * 255);
      const o = i * 4;
      roughRgba[o] = roughVal;
      roughRgba[o + 1] = roughVal;
      roughRgba[o + 2] = roughVal;
      roughRgba[o + 3] = 255;
    }
  }

  const normalRgba = heightToNormalRGBA(h, size, 3.2);
  const b1 = writePNG(path.join(OUT_DIR, 'skin_pores_normal_2k.png'), size, size, normalRgba);
  const b2 = writePNG(path.join(OUT_DIR, 'skin_roughness_2k.png'), size, size, roughRgba);
  return [['skin_pores_normal_2k.png', b1], ['skin_roughness_2k.png', b2]];
}

function generateSSSThickness() {
  const size = 1024;
  const rgba = new Uint8Array(size * size * 4);
  const fbm = buildTiledFBM(size, [
    { period: 8, amp: 0.5, seed: 23 },
    { period: 24, amp: 0.3, seed: 59 },
    { period: 64, amp: 0.2, seed: 101 }
  ]);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const row = y * size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Soft anatomical warmth zones (ears/sides, nose center, lips, chest contours, inner thighs)
      const earL = Math.exp(-((u - 0.12) ** 2 + (v - 0.22) ** 2) * 45);
      const earR = Math.exp(-((u - 0.88) ** 2 + (v - 0.22) ** 2) * 45);
      const nose = Math.exp(-((u - 0.5) ** 2 * 90 + (v - 0.34) ** 2 * 55));
      const lips = Math.exp(-((u - 0.5) ** 2 * 70 + (v - 0.44) ** 2 * 140));
      const bustL = Math.exp(-((u - 0.36) ** 2 + (v - 0.62) ** 2) * 32);
      const bustR = Math.exp(-((u - 0.64) ** 2 + (v - 0.62) ** 2) * 32);
      const innerThigh = Math.exp(-((u - 0.5) ** 2 * 40 + (v - 0.84) ** 2 * 26));
      const t = clamp01(0.28 + earL * 0.55 + earR * 0.55 + nose * 0.52 + lips * 0.6 + (bustL + bustR) * 0.38 + innerThigh * 0.35 + (fbm[row + x] - 0.5) * 0.18);
      const o = (row + x) * 4;
      // Warm peach/rose thickness mask tinted around #ff7462
      rgba[o] = Math.round(t * 255);
      rgba[o + 1] = Math.round(t * 116);
      rgba[o + 2] = Math.round(t * 98);
      rgba[o + 3] = 255;
    }
  }
  const b = writePNG(path.join(OUT_DIR, 'skin_sss_thickness_2k.png'), size, size, rgba);
  return [['skin_sss_thickness_2k.png', b]];
}

function generatePhotorealIris() {
  const size = 2048;
  const rgba = new Uint8Array(size * size * 4);
  const fbm = buildTiledFBM(size, [
    { period: 16, amp: 0.4, seed: 13 },
    { period: 48, amp: 0.35, seed: 37 },
    { period: 128, amp: 0.25, seed: 89 }
  ]);
  const half = size * 0.5;
  const invHalf = 1 / half;

  for (let y = 0; y < size; y++) {
    const dy = (y - half) * invHalf;
    const row = y * size;
    for (let x = 0; x < size; x++) {
      const dx = (x - half) * invHalf;
      const r = Math.sqrt(dx * dx + dy * dy);
      const theta = Math.atan2(dy, dx);
      const o = (row + x) * 4;

      if (r > 0.99) {
        rgba[o] = 24; rgba[o + 1] = 24; rgba[o + 2] = 28; rgba[o + 3] = 255;
        continue;
      }

      const n = fbm[row + x];
      // Radial ciliary fibers (multi-frequency angular streaks warped slightly by radius/noise)
      const warp = n * 0.14 + r * 0.25;
      const f1 = Math.sin((theta + warp * 0.4) * 58.0) * 0.5 + 0.5;
      const f2 = Math.sin((theta - warp * 0.3) * 114.0 + 1.3) * 0.5 + 0.5;
      const f3 = Math.sin((theta + warp * 0.2) * 212.0 + 2.7) * 0.5 + 0.5;
      const fibers = f1 * 0.46 + f2 * 0.34 + f3 * 0.20;

      // Collarette ring around r = 0.44
      const collarette = Math.exp(-(((r - 0.44 + (n - 0.5) * 0.08) / 0.065) ** 2));
      // Crypts (dark radial cavities between collarette and limbal ring)
      const cryptNoise = Math.sin(theta * 18.0 + n * 4.5) * 0.5 + 0.5;
      const cryptMask = smoothRange(0.42, 0.54, r) * (1 - smoothRange(0.76, 0.90, r));
      const crypts = Math.pow(cryptNoise, 3.0) * cryptMask * 0.35;

      // Pupil + pupillary ruff
      const pupil = 1.0 - smoothRange(0.24, 0.295, r);
      const ruff = Math.exp(-(((r - 0.29) / 0.025) ** 2)) * 0.45;
      // Soft dark limbal ring near outer edge
      const limbal = smoothRange(0.76, 0.97, r);

      // Specular catchlight accent in sclera-free iris base (grayscale ready for dynamic tinting)
      let lum = 0.42 + fibers * 0.48 + collarette * 0.22 - crypts - limbal * 0.68 - ruff * 0.32;
      // Brighter mid-iris zone so tinting looks vibrant and dimensional
      const midGlow = Math.exp(-(((r - 0.58) / 0.22) ** 2)) * 0.14;
      lum = clamp01(lum + midGlow);
      lum = lum * (1.0 - pupil) + 0.03 * pupil;

      const c = Math.round(lum * 255);
      // Slight cool neutral tint preserved in limbal/pupil depth
      rgba[o] = c;
      rgba[o + 1] = c;
      rgba[o + 2] = Math.min(255, Math.round(c * (1.0 + (1.0 - pupil) * 0.03)));
      rgba[o + 3] = 255;
    }
  }
  const b = writePNG(path.join(OUT_DIR, 'iris_photoreal_2k.png'), size, size, rgba);
  return [['iris_photoreal_2k.png', b]];
}

function generateMakeupOverlays() {
  const size = 2048;
  const fbm = buildTiledFBM(size, [{ period: 24, amp: 0.6, seed: 51 }, { period: 64, amp: 0.4, seed: 83 }]);
  const files = [];

  // Blush (feathered dual cheek ellipses)
  const blush = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const row = y * size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const dL = ((u - 0.31) / 0.14) ** 2 + ((v - 0.58) / 0.09) ** 2;
      const dR = ((u - 0.69) / 0.14) ** 2 + ((v - 0.58) / 0.09) ** 2;
      const noseBridge = ((u - 0.50) / 0.11) ** 2 + ((v - 0.54) / 0.05) ** 2;
      const a = clamp01(Math.exp(-dL * 2.1) * 0.85 + Math.exp(-dR * 2.1) * 0.85 + Math.exp(-noseBridge * 3.0) * 0.28) * (0.85 + 0.15 * fbm[row + x]);
      const o = (row + x) * 4;
      blush[o] = 248; blush[o + 1] = 112; blush[o + 2] = 132;
      blush[o + 3] = Math.round(clamp01(a) * 210);
    }
  }
  files.push(['makeup_blush_2k.png', writePNG(path.join(OUT_DIR, 'makeup_blush_2k.png'), size, size, blush)]);

  // Eyeshadow (feathered upper lid gradient)
  const shadow = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const row = y * size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const dL = ((u - 0.33) / 0.12) ** 2 + ((v - 0.42) / 0.055) ** 2;
      const dR = ((u - 0.67) / 0.12) ** 2 + ((v - 0.42) / 0.055) ** 2;
      const shimmer = 0.8 + 0.2 * fbm[row + x];
      const a = clamp01((Math.exp(-dL * 2.0) + Math.exp(-dR * 2.0)) * shimmer);
      const o = (row + x) * 4;
      // Soft rose-taupe eyeshadow with subtle shimmer peak
      shadow[o] = Math.round(168 + shimmer * 42);
      shadow[o + 1] = Math.round(98 + shimmer * 28);
      shadow[o + 2] = Math.round(128 + shimmer * 32);
      shadow[o + 3] = Math.round(a * 200);
    }
  }
  files.push(['makeup_eyeshadow_2k.png', writePNG(path.join(OUT_DIR, 'makeup_eyeshadow_2k.png'), size, size, shadow)]);

  // Eyeliner (crisp winged curves)
  const liner = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const row = y * size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      let a = 0;
      for (const side of [-1, 1]) {
        const t = (u - (0.5 + side * 0.17)) / (side * 0.11);
        if (t >= -1.0 && t <= 1.35) {
          const curveY = 0.455 - Math.cos(Math.min(1, Math.max(-1, t)) * 1.45) * 0.022 - Math.max(0, t - 0.8) * 0.048;
          const thickness = t > 0.7 ? Math.max(0.002, 0.009 * (1.38 - t)) : 0.0085 * (1 - 0.35 * Math.abs(t));
          const dist = Math.abs(v - curveY);
          a = Math.max(a, 1.0 - smoothRange(thickness * 0.35, thickness, dist));
        }
      }
      const o = (row + x) * 4;
      liner[o] = 18; liner[o + 1] = 14; liner[o + 2] = 20;
      liner[o + 3] = Math.round(clamp01(a) * 245);
    }
  }
  files.push(['makeup_eyeliner_2k.png', writePNG(path.join(OUT_DIR, 'makeup_eyeliner_2k.png'), size, size, liner)]);

  // Lip gloss (feathered cupid's bow lip shape + specular highlight)
  const lip = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const row = y * size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const dx = (u - 0.5) / 0.105;
      const bow = 0.012 * Math.exp(-((dx * 2.8) ** 2));
      const topLip = ((dx) ** 2) + ((v - (0.705 + bow)) / 0.028) ** 2;
      const botLip = ((dx * 1.04) ** 2) + ((v - 0.735) / 0.036) ** 2;
      const shape = clamp01(Math.max(1 - smoothRange(0.55, 1.05, topLip), 1 - smoothRange(0.55, 1.05, botLip)));
      const gloss = Math.exp(-((dx * 1.6) ** 2 + ((v - 0.742) / 0.012) ** 2)) * shape;
      const o = (row + x) * 4;
      lip[o] = Math.round(clamp01(0.84 + gloss * 0.16) * 255);
      lip[o + 1] = Math.round(clamp01(0.30 + gloss * 0.48) * 255);
      lip[o + 2] = Math.round(clamp01(0.42 + gloss * 0.44) * 255);
      lip[o + 3] = Math.round(shape * 225);
    }
  }
  files.push(['makeup_lipgloss_2k.png', writePNG(path.join(OUT_DIR, 'makeup_lipgloss_2k.png'), size, size, lip)]);

  return files;
}

function generateFabricMaps() {
  const size = 1024;
  const files = [];

  // 1. Satin Silk normal (tight 5-harness satin weave)
  const satinH = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const row = y * size;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * 128;
      const v = (y / size) * 128;
      const warp = Math.sin(u * Math.PI * 2) * 0.5 + 0.5;
      const weft = Math.sin((v + u * 0.25) * Math.PI * 2) * 0.5 + 0.5;
      const cell = ((Math.floor(u) + Math.floor(v) * 2) % 5) === 0 ? 1 : 0;
      satinH[row + x] = cell ? warp * 0.65 + 0.35 : weft * 0.5 + 0.22;
    }
  }
  files.push(['fabric_satin_normal_1k.png', writePNG(path.join(OUT_DIR, 'fabric_satin_normal_1k.png'), size, size, heightToNormalRGBA(satinH, size, 1.35))]);

  // 2. Floral/geometric lace cutout alpha
  const lace = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = (y / size) * 8;
    const row = y * size;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * 8;
      const cu = (u % 1) - 0.5;
      const cv = (v % 1) - 0.5;
      const r = Math.sqrt(cu * cu + cv * cv);
      const aAng = Math.atan2(cv, cu);
      const petals = Math.abs(Math.sin(aAng * 4.0)) * 0.16 + 0.20;
      const ring1 = 1 - smoothRange(0.025, 0.048, Math.abs(r - petals));
      const ring2 = 1 - smoothRange(0.02, 0.036, Math.abs(r - 0.09));
      const web = 1 - smoothRange(0.02, 0.045, Math.abs(((u + v) % 0.5) - 0.25)) + (1 - smoothRange(0.02, 0.045, Math.abs(((u - v + 8) % 0.5) - 0.25)));
      const diamond = 1 - smoothRange(0.022, 0.042, Math.abs(Math.abs(cu) + Math.abs(cv) - 0.44));
      const alpha = clamp01(Math.max(ring1, ring2, diamond, web * 0.45));
      const c = Math.round(alpha * 255);
      const o = (row + x) * 4;
      lace[o] = c; lace[o + 1] = c; lace[o + 2] = c; lace[o + 3] = 255;
    }
  }
  files.push(['fabric_lace_alpha_1k.png', writePNG(path.join(OUT_DIR, 'fabric_lace_alpha_1k.png'), size, size, lace)]);

  // 3. Sheer fine diamond mesh cutout alpha
  const mesh = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = (y / size) * 32;
    const row = y * size;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * 32;
      const d1 = Math.abs(((u + v) % 1) - 0.5);
      const d2 = Math.abs(((u - v + 32) % 1) - 0.5);
      const thread = Math.max(1 - smoothRange(0.055, 0.11, Math.min(d1, 0.5 - d1)), 1 - smoothRange(0.055, 0.11, Math.min(d2, 0.5 - d2)));
      // Base semi-sheer floor so silhouette reads cleanly
      const val = clamp01(0.18 + thread * 0.82);
      const c = Math.round(val * 255);
      const o = (row + x) * 4;
      mesh[o] = c; mesh[o + 1] = c; mesh[o + 2] = c; mesh[o + 3] = 255;
    }
  }
  files.push(['fabric_mesh_alpha_1k.png', writePNG(path.join(OUT_DIR, 'fabric_mesh_alpha_1k.png'), size, size, mesh)]);

  // 4. Fine pebbled leather normal (Voronoi grain)
  const vor = buildTileableVoronoiGrid(size, 42, 67, true);
  const lfbm = buildTiledFBM(size, [{ period: 16, amp: 0.5, seed: 31 }, { period: 48, amp: 0.5, seed: 91 }]);
  const leatherH = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    leatherH[i] = smoothRange(0.0, 0.24, vor.edge[i]) * 0.72 + lfbm[i] * 0.28;
  }
  files.push(['fabric_leather_normal_1k.png', writePNG(path.join(OUT_DIR, 'fabric_leather_normal_1k.png'), size, size, heightToNormalRGBA(leatherH, size, 2.8))]);

  // 5. Diagonal twill denim normal
  const denimH = new Float32Array(size * size);
  const dfbm = buildTiledFBM(size, [{ period: 24, amp: 0.6, seed: 19 }, { period: 96, amp: 0.4, seed: 79 }]);
  for (let y = 0; y < size; y++) {
    const row = y * size;
    for (let x = 0; x < size; x++) {
      const i = row + x;
      const diag = Math.sin(((x + y) / size) * 192 * Math.PI * 2) * 0.5 + 0.5;
      const cross = Math.sin((x / size) * 96 * Math.PI * 2) * 0.5 + 0.5;
      denimH[i] = diag * 0.62 + cross * 0.2 + dfbm[i] * 0.18;
    }
  }
  files.push(['fabric_denim_normal_1k.png', writePNG(path.join(OUT_DIR, 'fabric_denim_normal_1k.png'), size, size, heightToNormalRGBA(denimH, size, 2.4))]);

  return files;
}

function generateHDRIEnvironments() {
  const w = 1024, h = 512;
  const presets = [
    {
      name: 'studio_hdri_soft.hdr',
      zenith: [0.65, 0.62, 0.72], horizon: [0.28, 0.24, 0.34], nadir: [0.06, 0.05, 0.08],
      lights: [
        // Ring softbox in front-upper for eye catchlights
        { type: 'ring', dir: [0.1, 0.25, 0.96], inner: 0.965, outer: 0.985, color: [9.5, 9.0, 8.6] },
        { type: 'spot', dir: [-0.72, 0.45, 0.52], radius: 0.26, color: [4.2, 4.9, 6.2] },
        { type: 'strip', dir: [0.0, 0.32, -0.94], width: 0.22, height: 0.7, color: [7.5, 4.6, 5.8] },
        { type: 'spot', dir: [0.68, 0.58, 0.44], radius: 0.32, color: [5.0, 4.6, 4.4] }
      ]
    },
    {
      name: 'studio_hdri_golden.hdr',
      zenith: [0.55, 0.36, 0.24], horizon: [0.34, 0.19, 0.12], nadir: [0.06, 0.03, 0.02],
      lights: [
        { type: 'spot', dir: [0.72, 0.32, 0.61], radius: 0.22, color: [12.0, 7.6, 4.0] },
        { type: 'ring', dir: [0.05, 0.20, 0.98], inner: 0.97, outer: 0.988, color: [6.5, 5.0, 3.6] },
        { type: 'strip', dir: [-0.55, 0.35, -0.76], width: 0.28, height: 0.75, color: [8.8, 4.2, 1.8] },
        { type: 'spot', dir: [-0.66, 0.48, 0.57], radius: 0.38, color: [3.4, 2.8, 2.4] }
      ]
    },
    {
      name: 'studio_hdri_neon.hdr',
      zenith: [0.10, 0.08, 0.24], horizon: [0.08, 0.05, 0.18], nadir: [0.02, 0.01, 0.05],
      lights: [
        { type: 'strip', dir: [0.76, 0.24, 0.60], width: 0.16, height: 0.85, color: [2.4, 9.8, 12.0] },
        { type: 'strip', dir: [-0.76, 0.22, 0.60], width: 0.16, height: 0.85, color: [12.0, 2.2, 8.6] },
        { type: 'ring', dir: [0.0, 0.28, 0.96], inner: 0.972, outer: 0.986, color: [7.5, 8.8, 11.5] },
        { type: 'strip', dir: [0.0, 0.35, -0.93], width: 0.30, height: 0.6, color: [6.4, 3.0, 12.5] }
      ]
    },
    {
      name: 'studio_hdri_rim.hdr',
      zenith: [0.18, 0.20, 0.26], horizon: [0.08, 0.09, 0.12], nadir: [0.02, 0.02, 0.03],
      lights: [
        { type: 'strip', dir: [0.82, 0.28, -0.49], width: 0.14, height: 0.9, color: [14.0, 14.0, 14.8] },
        { type: 'strip', dir: [-0.82, 0.28, -0.49], width: 0.14, height: 0.9, color: [12.0, 12.6, 14.0] },
        { type: 'spot', dir: [0.46, 0.54, 0.70], radius: 0.24, color: [6.8, 6.8, 7.2] },
        { type: 'ring', dir: [0.0, 0.22, 0.97], inner: 0.975, outer: 0.987, color: [4.5, 4.7, 5.2] }
      ]
    }
  ];

  const files = [];
  for (const preset of presets) {
    const buf = Buffer.allocUnsafe(w * h * 4);
    const normLights = preset.lights.map((l) => {
      const len = Math.hypot(l.dir[0], l.dir[1], l.dir[2]);
      return { ...l, dx: l.dir[0] / len, dy: l.dir[1] / len, dz: l.dir[2] / len };
    });

    for (let y = 0; y < h; y++) {
      const theta = ((y + 0.5) / h) * Math.PI; // 0 top, pi bottom
      const sinT = Math.sin(theta);
      const dy = Math.cos(theta);
      const up = smoothRange(-0.1, 0.9, dy);
      const down = smoothRange(0.1, -0.8, dy);

      const br = preset.horizon[0] * (1 - up - down) + preset.zenith[0] * up + preset.nadir[0] * down;
      const bg = preset.horizon[1] * (1 - up - down) + preset.zenith[1] * up + preset.nadir[1] * down;
      const bb = preset.horizon[2] * (1 - up - down) + preset.zenith[2] * up + preset.nadir[2] * down;

      for (let x = 0; x < w; x++) {
        const phi = ((x + 0.5) / w) * Math.PI * 2 - Math.PI;
        const dx = sinT * Math.sin(phi);
        const dz = sinT * Math.cos(phi);

        let r = br, g = bg, b = bb;
        for (const l of normLights) {
          const dot = dx * l.dx + dy * l.dy + dz * l.dz;
          let m = 0;
          if (l.type === 'ring') {
            if (dot > l.inner - 0.015 && dot < l.outer + 0.015) {
              const mid = (l.inner + l.outer) * 0.5;
              const hw = (l.outer - l.inner) * 0.5;
              m = 1 - smoothRange(hw * 0.5, hw * 1.4, Math.abs(dot - mid));
            }
          } else if (l.type === 'spot') {
            const d = Math.acos(Math.min(1, Math.max(-1, dot)));
            if (d < l.radius * 1.35) m = 1 - smoothRange(l.radius * 0.35, l.radius * 1.35, d);
          } else if (l.type === 'strip') {
            if (dot > 0.2) {
              const ax = Math.abs(dx * l.dz - dz * l.dx);
              const ay = Math.abs(dy - l.dy);
              const mx = 1 - smoothRange(l.width * 0.4, l.width, ax);
              const my = 1 - smoothRange(l.height * 0.5, l.height, ay);
              m = mx * my;
            }
          }
          if (m > 0) {
            r += l.color[0] * m;
            g += l.color[1] * m;
            b += l.color[2] * m;
          }
        }
        floatToRGBE(r, g, b, buf, (y * w + x) * 4);
      }
    }
    files.push([preset.name, writeHDR(path.join(OUT_DIR, preset.name), w, h, buf)]);
  }
  return files;
}

const t0 = Date.now();
console.log(`Generating PBR textures & HDRI maps into ${OUT_DIR}...`);
const results = [
  ...generateSkinPoresAndRoughness(),
  ...generateSSSThickness(),
  ...generatePhotorealIris(),
  ...generateMakeupOverlays(),
  ...generateFabricMaps(),
  ...generateHDRIEnvironments()
];

let totalBytes = 0;
for (const [name, bytes] of results) {
  totalBytes += bytes;
  console.log(`  ✓ ${name.padEnd(32)} ${(bytes / 1024 / 1024).toFixed(2)} MB`);
}
console.log(`Done: ${results.length} assets (${(totalBytes / 1024 / 1024).toFixed(2)} MB) in ${((Date.now() - t0) / 1000).toFixed(2)}s.`);
