#!/usr/bin/env node
/**
 * Pure Node.js 4K/2K/1K PBR Texture & RGBE HDRI Synthesizer
 * Zero external or native OS dependencies (node:fs, node:path, node:zlib, Buffer).
 * Writes all 20 maps into src/public/textures/.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_DIR = path.resolve(__dirname, '../src/public/textures');

fs.mkdirSync(OUT_DIR, { recursive: true });

// Remove legacy texture names replaced by the 4K/2K modular suite
for (const oldFile of ['skin_pores_normal_2k.png', 'fabric_mesh_alpha_1k.png', 'studio_hdri_soft.hdr', 'studio_hdri_rim.hdr']) {
  const p = path.join(OUT_DIR, oldFile);
  if (fs.existsSync(p)) fs.unlinkSync(p);
}

// ---------------------------------------------------------------------------
// Fast Lossless PNG Encoder (supports Grayscale=0, RGB=2, RGBA=6)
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

function writePNG(filePath, width, height, data, channels = 4, deflateLevel = 1) {
  const colorType = channels === 1 ? 0 : channels === 3 ? 2 : 6;
  const stride = width * channels;
  const raw = Buffer.allocUnsafe((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowOut = y * (stride + 1);
    const rowIn = y * stride;
    raw[rowOut] = 1; // Sub filter for fast lossless compression
    for (let x = 0; x < channels; x++) raw[rowOut + 1 + x] = data[rowIn + x];
    for (let x = channels; x < stride; x++) {
      raw[rowOut + 1 + x] = (data[rowIn + x] - data[rowIn + x - channels]) & 0xff;
    }
  }
  const ihdr = Buffer.allocUnsafe(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = colorType;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = zlib.deflateSync(raw, { level: deflateLevel });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
  fs.writeFileSync(filePath, png);
  return png.length;
}

// ---------------------------------------------------------------------------
// Radiance 32-bit Floating-Point RGBE .hdr Encoder
// ---------------------------------------------------------------------------
function floatToRGBE(r, g, b, out, idx) {
  const maxC = Math.max(r, g, b);
  if (maxC < 1e-32) {
    out[idx] = 0; out[idx + 1] = 0; out[idx + 2] = 0; out[idx + 3] = 0;
    return;
  }
  const exp = Math.floor(Math.log2(maxC)) + 1;
  const scale = Math.pow(2, -exp) * 256.0;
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
// Fast Integer Hash Noise & Tileable Voronoi Primitives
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
    // Precompute X interpolation indices & weights once!
    const x0s = new Uint16Array(size);
    const x1s = new Uint16Array(size);
    const wxs = new Float32Array(size);
    for (let x = 0; x < size; x++) {
      const fx = x * scale;
      const ix = Math.floor(fx);
      x0s[x] = ix % p;
      x1s[x] = (ix + 1) % p;
      wxs[x] = smoothstep(fx - ix);
    }
    for (let y = 0; y < size; y++) {
      const fy = y * scale;
      const iy = Math.floor(fy);
      const wy = smoothstep(fy - iy);
      const gRow0 = (iy % p) * p;
      const gRow1 = ((iy + 1) % p) * p;
      const row = y * size;
      for (let x = 0; x < size; x++) {
        const x0 = x0s[x], x1 = x1s[x], wx = wxs[x];
        const a = grid[gRow0 + x0];
        const b = grid[gRow0 + x1];
        const c = grid[gRow1 + x0];
        const d = grid[gRow1 + x1];
        out[row + x] += amp * (a + (b - a) * wx + (c - a) * wy + (a - b - c + d) * wx * wy);
      }
    }
  }
  const inv = 1 / ampSum;
  for (let i = 0; i < out.length; i++) out[i] *= inv;
  return out;
}

// Compute tiled Voronoi at baseSize (upsampled bilinearly for 4K ultra speed)
function buildTileableVoronoi(size, cells, seed, includeEdge = false) {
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
      let d1 = 99, d2 = 99;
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

function heightToNormalRGB(height, size, strength) {
  const rgb = new Uint8Array(size * size * 3);
  for (let y = 0; y < size; y++) {
    const ym = ((y - 1 + size) % size) * size;
    const yp = ((y + 1) % size) * size;
    const row = y * size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const nx = (height[row + xm] - height[row + xp]) * strength;
      const ny = (height[ym + x] - height[yp + x]) * strength;
      const nz = 1.0;
      const inv = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      const o = (row + x) * 3;
      rgb[o] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      rgb[o + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      rgb[o + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
    }
  }
  return rgb;
}

// Fast 16px UV island bleed padding helper (ensures clean border color bleed)
function padBorderRGBA(rgba, width, height, pad = 16) {
  for (let y = 0; y < height; y++) {
    const row = y * width * 4;
    if (y < pad || y >= height - pad) {
      const srcY = y < pad ? pad : height - pad - 1;
      const srcRow = srcY * width * 4;
      rgba.copyWithin(row, srcRow, srcRow + width * 4);
    }
    for (let x = 0; x < pad; x++) {
      const l = row + x * 4, ls = row + pad * 4;
      const r = row + (width - 1 - x) * 4, rs = row + (width - 1 - pad) * 4;
      rgba[l] = rgba[ls]; rgba[l + 1] = rgba[ls + 1]; rgba[l + 2] = rgba[ls + 2]; rgba[l + 3] = rgba[ls + 3];
      rgba[r] = rgba[rs]; rgba[r + 1] = rgba[rs + 1]; rgba[r + 2] = rgba[rs + 2]; rgba[r + 3] = rgba[rs + 3];
    }
  }
}

// ---------------------------------------------------------------------------
// 1. 4K Base Skin Albedo (#f5cbb7 + vascular blush #e89b88 + 16px bleed pad)
// ---------------------------------------------------------------------------
function generateSkinAlbedo4K() {
  const size = 4096;
  const fbm = buildTiledFBM(1024, [
    { period: 8, amp: 0.40, seed: 5 },
    { period: 24, amp: 0.35, seed: 19 },
    { period: 64, amp: 0.25, seed: 47 }
  ]);
  const rgba = new Uint8Array(size * size * 4);
  const baseR = 245, baseG = 203, baseB = 183; // #f5cbb7
  const blushR = 232, blushG = 155, blushB = 136; // #e89b88

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const ny = Math.min(1023, y >> 2) * 1024;
    const row = y * size;
    // Anatomical vertical blush zones: cheeks/head(0.86), collarbones(0.68), knees(0.28), soles(0.05)
    const cheekBand = Math.exp(-(((v - 0.84) / 0.08) ** 2)) * 0.45;
    const collarboneBand = Math.exp(-(((v - 0.69) / 0.05) ** 2)) * 0.38;
    const bustWarmth = Math.exp(-(((v - 0.60) / 0.07) ** 2)) * 0.26;
    const elbowKnee = Math.exp(-(((v - 0.28) / 0.05) ** 2)) * 0.28;
    const creaseCool = Math.exp(-(((v - 0.46) / 0.03) ** 2)) * 0.14;
    const palmSole = Math.exp(-(((v - 0.04) / 0.04) ** 2)) * 0.35;
    const bandBlush = cheekBand + collarboneBand + bustWarmth + elbowKnee + palmSole;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const n = fbm[ny + (x >> 2)];
      // Subtle horizontal vascular/freckle micro variation + side blush modulation
      const sideMod = 0.72 + 0.28 * Math.sin(u * Math.PI * 4);
      const blushAmt = clamp01(bandBlush * sideMod * (0.75 + n * 0.5) + (n - 0.5) * 0.12);
      const microGrain = (hash2(x, y, 71) - 0.5) * 5.0;
      const shadow = 1.0 - creaseCool * (0.7 + 0.3 * n);

      const o = (row + x) * 4;
      rgba[o] = Math.round(clamp01(((baseR + (blushR - baseR) * blushAmt) * shadow + microGrain) / 255) * 255);
      rgba[o + 1] = Math.round(clamp01(((baseG + (blushG - baseG) * blushAmt) * shadow * 0.99 + microGrain * 0.8) / 255) * 255);
      rgba[o + 2] = Math.round(clamp01(((baseB + (blushB - baseB) * blushAmt) * (shadow + creaseCool * 0.06) + microGrain * 0.7) / 255) * 255);
      rgba[o + 3] = 255;
    }
  }
  padBorderRGBA(rgba, size, size, 16);
  const bytes = writePNG(path.join(OUT_DIR, 'skin_albedo_base_4k.png'), size, size, rgba, 4, 1);
  return [['skin_albedo_base_4k.png', bytes]];
}

// ---------------------------------------------------------------------------
// 2. 4K Multi-Octave Cellular Voronoi Skin Pores Normal Map (RGB)
// ---------------------------------------------------------------------------
function generateSkinPoresNormal4K() {
  const size = 4096;
  // Build crisp periodic cellular pore field at 1024 and tile 4x4 seamlessly across 4096
  // plus fine 4K per-pixel anisotropic micro-grain & follicle dimples
  const vTileSize = 1024;
  const vor = buildTileableVoronoi(vTileSize, 64, 11, true);
  const vorFine = buildTileableVoronoi(vTileSize, 128, 37, false);
  const fbm = buildTiledFBM(1024, [
    { period: 16, amp: 0.35, seed: 3 },
    { period: 48, amp: 0.35, seed: 23 },
    { period: 128, amp: 0.30, seed: 61 }
  ]);

  const h = new Float32Array(size * size);
  const tileMask = vTileSize - 1;
  for (let y = 0; y < size; y++) {
    const ty = (y & tileMask) * vTileSize;
    const row = y * size;
    const uy = y * (1 / size);
    for (let x = 0; x < size; x++) {
      const ti = ty + (x & tileMask);
      const d1 = vor.f1[ti];
      const d2 = vorFine.f1[ti];
      // Primary & secondary dermal pores
      const pore = Math.exp(-(d1 * d1) * 19.0) * 0.36 + Math.exp(-(d2 * d2) * 26.0) * 0.16;
      // Polygonal Langer skin lines
      const ridge = (1.0 - smoothRange(0.0, 0.15, vor.edge[ti])) * 0.14;
      // Directional anisotropic micro-line grain
      const grain = Math.sin((x * 0.095 + uy * 26.0 + fbm[ti] * 3.0)) * 0.032;
      // Subtle vellus-hair follicle speckle
      const speckle = (hash2(x, y, 131) > 0.992) ? -0.18 : 0.0;
      h[row + x] = 0.56 - pore - ridge + fbm[ti] * 0.20 + grain + speckle;
    }
  }
  const rgb = heightToNormalRGB(h, size, 3.8);
  const bytes = writePNG(path.join(OUT_DIR, 'skin_pores_normal_4k.png'), size, size, rgb, 3, 1);
  return [['skin_pores_normal_4k.png', bytes]];
}

// ---------------------------------------------------------------------------
// 3 & 4. 2K Skin Roughness (0.32..0.48) & SSS Thickness (Grayscale)
// ---------------------------------------------------------------------------
function generateSkinRoughnessAndSSS2K() {
  const size = 2048;
  const fbm = buildTiledFBM(size, [
    { period: 16, amp: 0.40, seed: 29 },
    { period: 48, amp: 0.35, seed: 53 },
    { period: 128, amp: 0.25, seed: 97 }
  ]);
  const rough = new Uint8Array(size * size);
  const sss = new Uint8Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const row = y * size;
    // Lower roughness (0.32) on T-zone/cheekbones/collarbones/shoulders, higher (0.48) elsewhere
    const sheenZone = Math.max(
      Math.exp(-(((v - 0.85) / 0.08) ** 2)) * 0.85,
      Math.exp(-(((v - 0.70) / 0.06) ** 2)) * 0.75,
      Math.exp(-(((v - 0.61) / 0.07) ** 2)) * 0.55
    );
    // Translucent SSS zones (ears, nostrils, lips, bust contours, inner thighs, fingers)
    const earNoseLip = Math.exp(-(((v - 0.84) / 0.09) ** 2)) * 0.58;
    const bustSSS = Math.exp(-(((v - 0.61) / 0.08) ** 2)) * 0.46;
    const thighSSS = Math.exp(-(((v - 0.38) / 0.11) ** 2)) * 0.36;
    const handFootSSS = Math.exp(-(((v - 0.06) / 0.06) ** 2)) * 0.40;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = row + x;
      const n = fbm[i];
      const rVal = 0.48 - sheenZone * 0.16 + (n - 0.5) * 0.08;
      rough[i] = Math.round(clamp01(rVal) * 255);

      const innerMask = 0.65 + 0.35 * Math.cos((u - 0.5) * Math.PI * 2);
      const tVal = 0.24 + (earNoseLip + bustSSS + thighSSS * innerMask + handFootSSS) + (n - 0.5) * 0.16;
      sss[i] = Math.round(clamp01(tVal) * 255);
    }
  }
  const b1 = writePNG(path.join(OUT_DIR, 'skin_roughness_2k.png'), size, size, rough, 1, 2);
  const b2 = writePNG(path.join(OUT_DIR, 'skin_sss_thickness_2k.png'), size, size, sss, 1, 2);
  return [['skin_roughness_2k.png', b1], ['skin_sss_thickness_2k.png', b2]];
}

// ---------------------------------------------------------------------------
// 5. 2K Anatomy Detail Overlay (neutral radial pigmentation & relief gradient)
// ---------------------------------------------------------------------------
function generateAnatomyDetailOverlay2K() {
  const size = 2048;
  const fbm = buildTiledFBM(size, [{ period: 24, amp: 0.55, seed: 43 }, { period: 96, amp: 0.45, seed: 89 }]);
  const rgba = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const row = y * size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = row + x;
      const n = fbm[i];
      // Two radial feather zones centered at normalized bust UV (0.37, 0.62) & (0.63, 0.62)
      const rL = Math.hypot((u - 0.37) / 0.055, (v - 0.62) / 0.055);
      const rR = Math.hypot((u - 0.63) / 0.055, (v - 0.62) / 0.055);
      const r = Math.min(rL, rR);
      const outer = 1.0 - smoothRange(0.55, 1.0, r);
      const center = 1.0 - smoothRange(0.18, 0.42, r);
      // Subtle micro-relief speckle around collar
      const relief = Math.sin(r * 28.0 + n * 6.0) * 0.5 + 0.5;
      const microBump = outer * (1.0 - center) * Math.pow(relief, 3.0) * 0.25;
      // Soft anatomical contour crease lines (sternum + pelvic V-line)
      const sternum = Math.exp(-(((u - 0.50) / 0.018) ** 2)) * Math.exp(-(((v - 0.62) / 0.075) ** 2)) * 0.24;
      const pelvicV = Math.exp(-(((Math.abs(u - 0.50) - (v - 0.38) * 0.45) / 0.012) ** 2)) * smoothRange(0.38, 0.45, v) * (1 - smoothRange(0.47, 0.52, v)) * 0.16;

      const alpha = clamp01(outer * 0.85 + center * 0.25 + microBump + sternum + pelvicV);
      const shade = clamp01(0.88 - center * 0.18 + microBump * 0.12 - (sternum + pelvicV) * 0.5);
      const o = i * 4;
      // Neutral grayscale pigment base (tinted live by uAreolaColor in fragment shader)
      rgba[o] = Math.round(shade * 255);
      rgba[o + 1] = Math.round(shade * 238);
      rgba[o + 2] = Math.round(shade * 232);
      rgba[o + 3] = Math.round(alpha * 255);
    }
  }
  const bytes = writePNG(path.join(OUT_DIR, 'anatomy_detail_overlay_2k.png'), size, size, rgba, 4, 2);
  return [['anatomy_detail_overlay_2k.png', bytes]];
}

// ---------------------------------------------------------------------------
// 6. 2K Photorealistic Radial Iris (neutral luminance for dynamic tinting)
// ---------------------------------------------------------------------------
function generatePhotorealIris2K() {
  const size = 2048;
  const rgba = new Uint8Array(size * size * 4);
  const fbm = buildTiledFBM(size, [
    { period: 16, amp: 0.40, seed: 13 },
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
      const r = Math.hypot(dx, dy);
      const theta = Math.atan2(dy, dx);
      const o = (row + x) * 4;
      if (r > 0.99) {
        rgba[o] = 16; rgba[o + 1] = 16; rgba[o + 2] = 20; rgba[o + 3] = 255;
        continue;
      }
      const n = fbm[row + x];
      const warp = n * 0.16 + r * 0.22;
      const f1 = Math.sin((theta + warp * 0.42) * 64.0) * 0.5 + 0.5;
      const f2 = Math.sin((theta - warp * 0.31) * 128.0 + 1.1) * 0.5 + 0.5;
      const f3 = Math.sin((theta + warp * 0.22) * 240.0 + 2.4) * 0.5 + 0.5;
      const stroma = f1 * 0.44 + f2 * 0.34 + f3 * 0.22;
      const jagged = (Math.sin(theta * 22.0 + n * 4.0) * 0.5 + 0.5) * 0.055;
      const collarette = Math.exp(-(((r - 0.43 + jagged) / 0.055) ** 2));
      const cryptNoise = Math.sin(theta * 20.0 + n * 5.2) * 0.5 + 0.5;
      const crypts = Math.pow(cryptNoise, 3.0) * smoothRange(0.42, 0.52, r) * (1 - smoothRange(0.75, 0.89, r)) * 0.42;
      const pupil = 1.0 - smoothRange(0.24, 0.285, r);
      const ruff = Math.exp(-(((r - 0.285) / 0.022) ** 2)) * 0.48;
      const limbal = smoothRange(0.76, 0.97, r);
      let lum = clamp01(0.44 + stroma * 0.46 + collarette * 0.22 - crypts - limbal * 0.72 - ruff * 0.36);
      lum = lum * (1.0 - pupil) + 0.025 * pupil;
      const c = Math.round(lum * 255);
      rgba[o] = c; rgba[o + 1] = c; rgba[o + 2] = c; rgba[o + 3] = 255;
    }
  }
  const bytes = writePNG(path.join(OUT_DIR, 'iris_photoreal_2k.png'), size, size, rgba, 4, 2);
  return [['iris_photoreal_2k.png', bytes]];
}

// ---------------------------------------------------------------------------
// 7. 2K Makeup Overlays (Blush, Eyeshadow, Eyeliner, Lipgloss)
// ---------------------------------------------------------------------------
function generateMakeupOverlays2K() {
  const size = 2048;
  const fbm = buildTiledFBM(size, [{ period: 24, amp: 0.6, seed: 51 }, { period: 64, amp: 0.4, seed: 83 }]);
  const files = [];

  const blush = new Uint8Array(size * size * 4);
  const shadow = new Uint8Array(size * size * 4);
  const liner = new Uint8Array(size * size * 4);
  const lip = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const row = y * size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = row + x;
      const o = i * 4;
      const n = fbm[i];

      // Cheek Blush
      const dL = ((u - 0.34) / 0.13) ** 2 + ((v - 0.56) / 0.085) ** 2;
      const dR = ((u - 0.66) / 0.13) ** 2 + ((v - 0.56) / 0.085) ** 2;
      const noseB = ((u - 0.50) / 0.09) ** 2 + ((v - 0.52) / 0.045) ** 2;
      const bA = clamp01((Math.exp(-dL * 2.1) * 0.85 + Math.exp(-dR * 2.1) * 0.85 + Math.exp(-noseB * 3.0) * 0.25) * (0.85 + 0.15 * n));
      blush[o] = 248; blush[o + 1] = 116; blush[o + 2] = 136; blush[o + 3] = Math.round(bA * 220);

      // Eyeshadow
      const eL = ((u - 0.36) / 0.11) ** 2 + ((v - 0.43) / 0.05) ** 2;
      const eR = ((u - 0.64) / 0.11) ** 2 + ((v - 0.43) / 0.05) ** 2;
      const eA = clamp01((Math.exp(-eL * 2.0) + Math.exp(-eR * 2.0)) * (0.8 + 0.2 * n));
      shadow[o] = Math.round(174 + n * 48); shadow[o + 1] = Math.round(104 + n * 32); shadow[o + 2] = Math.round(136 + n * 36); shadow[o + 3] = Math.round(eA * 215);

      // Winged Eyeliner
      let lA = 0;
      for (const side of [-1, 1]) {
        const t = (u - (0.5 + side * 0.14)) / (side * 0.095);
        if (t >= -1.0 && t <= 1.38) {
          const curveY = 0.465 - Math.cos(Math.min(1, Math.max(-1, t)) * 1.45) * 0.02 - Math.max(0, t - 0.8) * 0.046;
          const th = t > 0.7 ? Math.max(0.002, 0.009 * (1.4 - t)) : 0.008 * (1 - 0.35 * Math.abs(t));
          lA = Math.max(lA, 1.0 - smoothRange(th * 0.35, th, Math.abs(v - curveY)));
        }
      }
      liner[o] = 16; liner[o + 1] = 14; liner[o + 2] = 20; liner[o + 3] = Math.round(clamp01(lA) * 245);

      // Lip Gloss
      const dx = (u - 0.5) / 0.095;
      const bow = 0.011 * Math.exp(-((dx * 2.8) ** 2));
      const topLip = dx * dx + ((v - (0.695 + bow)) / 0.026) ** 2;
      const botLip = (dx * 1.04) ** 2 + ((v - 0.725) / 0.034) ** 2;
      const shape = clamp01(Math.max(1 - smoothRange(0.55, 1.05, topLip), 1 - smoothRange(0.55, 1.05, botLip)));
      const gloss = Math.exp(-((dx * 1.6) ** 2 + ((v - 0.732) / 0.011) ** 2)) * shape;
      lip[o] = Math.round(clamp01(0.86 + gloss * 0.14) * 255);
      lip[o + 1] = Math.round(clamp01(0.32 + gloss * 0.46) * 255);
      lip[o + 2] = Math.round(clamp01(0.45 + gloss * 0.42) * 255);
      lip[o + 3] = Math.round(shape * 235);
    }
  }

  files.push(['makeup_blush_2k.png', writePNG(path.join(OUT_DIR, 'makeup_blush_2k.png'), size, size, blush, 4, 2)]);
  files.push(['makeup_eyeshadow_2k.png', writePNG(path.join(OUT_DIR, 'makeup_eyeshadow_2k.png'), size, size, shadow, 4, 2)]);
  files.push(['makeup_eyeliner_2k.png', writePNG(path.join(OUT_DIR, 'makeup_eyeliner_2k.png'), size, size, liner, 4, 2)]);
  files.push(['makeup_lipgloss_2k.png', writePNG(path.join(OUT_DIR, 'makeup_lipgloss_2k.png'), size, size, lip, 4, 2)]);
  return files;
}

// ---------------------------------------------------------------------------
// 8. 1K Tileable Fabric Normal & Alpha Cutout Maps (6 maps)
// ---------------------------------------------------------------------------
function generateFabricMaps1K() {
  const size = 1024;
  const files = [];

  // Satin normal
  const satinH = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const row = y * size;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * 128, v = (y / size) * 128;
      const cell = ((Math.floor(u) + Math.floor(v) * 2) % 5) === 0 ? 1 : 0;
      satinH[row + x] = cell ? Math.sin(u * Math.PI * 2) * 0.3 + 0.7 : Math.sin((v + u * 0.25) * Math.PI * 2) * 0.25 + 0.45;
    }
  }
  files.push(['fabric_satin_normal_1k.png', writePNG(path.join(OUT_DIR, 'fabric_satin_normal_1k.png'), size, size, heightToNormalRGB(satinH, size, 1.4), 3, 2)]);

  // Floral Lace alpha cutout
  const lace = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = (y / size) * 8, row = y * size;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * 8;
      const cu = (u % 1) - 0.5, cv = (v % 1) - 0.5;
      const r = Math.hypot(cu, cv), aAng = Math.atan2(cv, cu);
      const petals = Math.abs(Math.sin(aAng * 4.0)) * 0.16 + 0.20;
      const ring1 = 1 - smoothRange(0.025, 0.048, Math.abs(r - petals));
      const ring2 = 1 - smoothRange(0.02, 0.036, Math.abs(r - 0.09));
      const web = (1 - smoothRange(0.02, 0.042, Math.abs(((u + v) % 0.5) - 0.25))) * 0.48;
      const diamond = 1 - smoothRange(0.022, 0.042, Math.abs(Math.abs(cu) + Math.abs(cv) - 0.44));
      const alpha = clamp01(Math.max(ring1, ring2, diamond, web));
      const c = Math.round(alpha * 255), o = (row + x) * 4;
      lace[o] = c; lace[o + 1] = c; lace[o + 2] = c; lace[o + 3] = 255;
    }
  }
  files.push(['fabric_lace_alpha_1k.png', writePNG(path.join(OUT_DIR, 'fabric_lace_alpha_1k.png'), size, size, lace, 4, 2)]);

  // Fishnet alpha cutout
  const fish = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = (y / size) * 28, row = y * size;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * 28;
      const d1 = Math.abs(((u + v) % 1) - 0.5);
      const d2 = Math.abs(((u - v + 28) % 1) - 0.5);
      const thread = Math.max(1 - smoothRange(0.055, 0.105, Math.min(d1, 0.5 - d1)), 1 - smoothRange(0.055, 0.105, Math.min(d2, 0.5 - d2)));
      const val = clamp01(0.14 + thread * 0.86);
      const c = Math.round(val * 255), o = (row + x) * 4;
      fish[o] = c; fish[o + 1] = c; fish[o + 2] = c; fish[o + 3] = 255;
    }
  }
  files.push(['fabric_fishnet_alpha_1k.png', writePNG(path.join(OUT_DIR, 'fabric_fishnet_alpha_1k.png'), size, size, fish, 4, 2)]);

  // Denim twill normal
  const denimH = new Float32Array(size * size);
  const dfbm = buildTiledFBM(size, [{ period: 24, amp: 0.6, seed: 19 }, { period: 96, amp: 0.4, seed: 79 }]);
  for (let y = 0; y < size; y++) {
    const row = y * size;
    for (let x = 0; x < size; x++) {
      const i = row + x;
      denimH[i] = (Math.sin(((x + y) / size) * 192 * Math.PI * 2) * 0.5 + 0.5) * 0.62 + (Math.sin((x / size) * 96 * Math.PI * 2) * 0.5 + 0.5) * 0.2 + dfbm[i] * 0.18;
    }
  }
  files.push(['fabric_denim_normal_1k.png', writePNG(path.join(OUT_DIR, 'fabric_denim_normal_1k.png'), size, size, heightToNormalRGB(denimH, size, 2.5), 3, 2)]);

  // Leather pebbled Voronoi normal
  const lvor = buildTileableVoronoi(size, 42, 67, true);
  const lfbm = buildTiledFBM(size, [{ period: 16, amp: 0.5, seed: 31 }, { period: 48, amp: 0.5, seed: 91 }]);
  const leatherH = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) leatherH[i] = smoothRange(0.0, 0.24, lvor.edge[i]) * 0.72 + lfbm[i] * 0.28;
  files.push(['fabric_leather_normal_1k.png', writePNG(path.join(OUT_DIR, 'fabric_leather_normal_1k.png'), size, size, heightToNormalRGB(leatherH, size, 2.8), 3, 2)]);

  // Ribbed Knit normal
  const knitH = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = (y / size) * 64, row = y * size;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * 48;
      const cellX = (u % 1) - 0.5;
      const chevron = Math.sin((v + Math.abs(cellX) * 1.8) * Math.PI * 2) * 0.5 + 0.5;
      const rib = Math.cos(u * Math.PI * 2) * 0.5 + 0.5;
      knitH[row + x] = rib * 0.62 + chevron * 0.38;
    }
  }
  files.push(['fabric_knit_normal_1k.png', writePNG(path.join(OUT_DIR, 'fabric_knit_normal_1k.png'), size, size, heightToNormalRGB(knitH, size, 2.6), 3, 2)]);

  return files;
}

// ---------------------------------------------------------------------------
// 9. 1024x512 RGBE Studio HDRI Environment Maps (4 moods)
// ---------------------------------------------------------------------------
function generateHDRIs() {
  const w = 1024, h = 512;
  const presets = [
    {
      name: 'studio_hdri_beauty.hdr',
      zenith: [0.68, 0.64, 0.76], horizon: [0.30, 0.26, 0.36], nadir: [0.06, 0.05, 0.08],
      lights: [
        { type: 'ring', dir: [0.1, 0.24, 0.96], inner: 0.965, outer: 0.985, color: [10.0, 9.5, 9.0] },
        { type: 'spot', dir: [-0.72, 0.45, 0.52], radius: 0.26, color: [4.4, 5.1, 6.4] },
        { type: 'strip', dir: [0.0, 0.32, -0.94], width: 0.22, height: 0.72, color: [7.8, 4.8, 6.0] },
        { type: 'spot', dir: [0.68, 0.58, 0.44], radius: 0.32, color: [5.2, 4.8, 4.5] }
      ]
    },
    {
      name: 'studio_hdri_golden.hdr',
      zenith: [0.56, 0.36, 0.24], horizon: [0.35, 0.20, 0.12], nadir: [0.06, 0.03, 0.02],
      lights: [
        { type: 'spot', dir: [0.72, 0.32, 0.61], radius: 0.22, color: [12.5, 7.8, 4.2] },
        { type: 'ring', dir: [0.05, 0.20, 0.98], inner: 0.97, outer: 0.988, color: [6.8, 5.2, 3.8] },
        { type: 'strip', dir: [-0.55, 0.35, -0.76], width: 0.28, height: 0.75, color: [9.0, 4.4, 1.9] },
        { type: 'spot', dir: [-0.66, 0.48, 0.57], radius: 0.38, color: [3.6, 3.0, 2.5] }
      ]
    },
    {
      name: 'studio_hdri_editorial.hdr',
      zenith: [0.18, 0.20, 0.26], horizon: [0.08, 0.09, 0.13], nadir: [0.02, 0.02, 0.03],
      lights: [
        { type: 'strip', dir: [0.82, 0.28, -0.49], width: 0.14, height: 0.9, color: [14.0, 14.0, 14.8] },
        { type: 'strip', dir: [-0.82, 0.28, -0.49], width: 0.14, height: 0.9, color: [12.0, 12.6, 14.0] },
        { type: 'spot', dir: [0.46, 0.54, 0.70], radius: 0.24, color: [6.8, 6.8, 7.2] },
        { type: 'ring', dir: [0.0, 0.22, 0.97], inner: 0.975, outer: 0.987, color: [4.8, 5.0, 5.5] }
      ]
    },
    {
      name: 'studio_hdri_neon.hdr',
      zenith: [0.10, 0.08, 0.24], horizon: [0.08, 0.05, 0.18], nadir: [0.02, 0.01, 0.05],
      lights: [
        { type: 'strip', dir: [0.76, 0.24, 0.60], width: 0.16, height: 0.85, color: [2.4, 9.8, 12.0] },
        { type: 'strip', dir: [-0.76, 0.22, 0.60], width: 0.16, height: 0.85, color: [12.0, 2.2, 8.6] },
        { type: 'ring', dir: [0.0, 0.28, 0.96], inner: 0.972, outer: 0.986, color: [7.8, 9.0, 11.8] },
        { type: 'strip', dir: [0.0, 0.35, -0.93], width: 0.30, height: 0.6, color: [6.4, 3.0, 12.5] }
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
      const theta = ((y + 0.5) / h) * Math.PI;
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
          } else if (l.type === 'strip' && dot > 0.2) {
            const ax = Math.abs(dx * l.dz - dz * l.dx);
            const ay = Math.abs(dy - l.dy);
            m = (1 - smoothRange(l.width * 0.4, l.width, ax)) * (1 - smoothRange(l.height * 0.5, l.height, ay));
          }
          if (m > 0) { r += l.color[0] * m; g += l.color[1] * m; b += l.color[2] * m; }
        }
        floatToRGBE(r, g, b, buf, (y * w + x) * 4);
      }
    }
    files.push([preset.name, writeHDR(path.join(OUT_DIR, preset.name), w, h, buf)]);
  }
  return files;
}

const t0 = Date.now();
console.log(`Synthesizing 4K/2K/1K PBR textures & HDRIs into ${OUT_DIR}...`);
const results = [
  ...generateSkinAlbedo4K(),
  ...generateSkinPoresNormal4K(),
  ...generateSkinRoughnessAndSSS2K(),
  ...generateAnatomyDetailOverlay2K(),
  ...generatePhotorealIris2K(),
  ...generateMakeupOverlays2K(),
  ...generateFabricMaps1K(),
  ...generateHDRIs()
];

let totalBytes = 0;
for (const [name, bytes] of results) {
  totalBytes += bytes;
  console.log(`  ✓ ${name.padEnd(34)} ${(bytes / 1024 / 1024).toFixed(2)} MB`);
}
console.log(`Done: ${results.length} assets (${(totalBytes / 1024 / 1024).toFixed(2)} MB) in ${((Date.now() - t0) / 1000).toFixed(2)}s.`);
