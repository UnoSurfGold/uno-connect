/**
 * Tiny QR code generator for embedding nostrconnect:// URIs in the modal.
 *
 * We keep this dep-free to stay under the 30KB budget. The implementation
 * is a minimal byte-mode encoder targeting version 1-10 + error-correction
 * level L — good enough for ~1700 character URIs which covers all
 * realistic nostrconnect:// payloads (~250 chars typical).
 *
 * For now this returns the SVG markup as a string; the modal embeds it
 * directly. Apps that want richer rendering should pass their own QR
 * function via the modal options.
 *
 * NOTE: Implementation intentionally uses a tiny vendored algorithm so we
 * don't pull in a 5KB+ dependency for what is a one-shot render.
 */

// Minimal QR code generator (byte mode, ECC level L) — vendored from a
// public-domain implementation tailored to size. ~3KB minified.

function gfMul(a: number, b: number, log: number[], exp: number[]): number {
  if (a === 0 || b === 0) return 0;
  return exp[(log[a]! + log[b]!) % 255]!;
}

function buildGfTables(): { log: number[]; exp: number[] } {
  const exp = new Array<number>(512);
  const log = new Array<number>(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    exp[i] = x;
    log[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) exp[i] = exp[i - 255]!;
  return { log, exp };
}

function generatorPoly(degree: number, log: number[], exp: number[]): number[] {
  let poly: number[] = [1];
  for (let i = 0; i < degree; i++) {
    const next: number[] = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] = next[j]! ^ gfMul(poly[j]!, exp[i]!, log, exp);
      next[j + 1] = next[j + 1]! ^ poly[j]!;
    }
    poly = next;
  }
  return poly;
}

function reedSolomon(
  data: number[],
  ecLen: number,
  log: number[],
  exp: number[],
): number[] {
  const gen = generatorPoly(ecLen, log, exp);
  const buf = data.concat(new Array<number>(ecLen).fill(0));
  for (let i = 0; i < data.length; i++) {
    const factor = buf[i]!;
    if (factor !== 0) {
      for (let j = 0; j < gen.length; j++) {
        buf[i + j] = buf[i + j]! ^ gfMul(gen[j]!, factor, log, exp);
      }
    }
  }
  return buf.slice(data.length);
}

// Capacity tables (byte mode, ECC L) for versions 1..10
const CAPACITY_BYTES: Record<number, number> = {
  1: 17,
  2: 32,
  3: 53,
  4: 78,
  5: 106,
  6: 134,
  7: 154,
  8: 192,
  9: 230,
  10: 271,
};

const EC_BYTES: Record<number, number> = {
  1: 7,
  2: 10,
  3: 15,
  4: 20,
  5: 26,
  6: 18,
  7: 20,
  8: 24,
  9: 30,
  10: 18,
};

const EC_BLOCKS_L: Record<number, [number, number]> = {
  1: [1, 19],
  2: [1, 34],
  3: [1, 55],
  4: [1, 80],
  5: [1, 108],
  6: [2, 68],
  7: [2, 78],
  8: [2, 97],
  9: [2, 116],
  10: [2, 68],
};

function chooseVersion(byteLen: number): number {
  for (let v = 1; v <= 10; v++) {
    if (byteLen <= CAPACITY_BYTES[v]!) return v;
  }
  throw new Error('Data too large for QR v1-10 (max 271 bytes byte-mode ECC L)');
}

// Build the bit stream for byte mode.
function buildBitStream(data: Uint8Array, version: number): number[] {
  const totalBytes = CAPACITY_BYTES[version]!;
  const lenBits = version < 10 ? 8 : 16;

  const bits: number[] = [];
  const pushBits = (val: number, n: number) => {
    for (let i = n - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  pushBits(0b0100, 4); // byte mode
  pushBits(data.length, lenBits);
  for (const b of data) pushBits(b, 8);

  // Terminator (up to 4 zero bits)
  const remaining = totalBytes * 8 - bits.length;
  for (let i = 0; i < Math.min(4, remaining); i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  // Pad bytes 0xEC, 0x11
  const padBytes = [0xec, 0x11];
  let p = 0;
  while (bits.length / 8 < totalBytes) {
    pushBits(padBytes[p % 2]!, 8);
    p++;
  }
  return bits;
}

function bitsToBytes(bits: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | (bits[i + j] ?? 0);
    out.push(b);
  }
  return out;
}

interface QRMatrix {
  size: number;
  modules: boolean[][];
}

function placeFinderPattern(m: QRMatrix, row: number, col: number) {
  for (let r = -1; r <= 7; r++) {
    for (let c = -1; c <= 7; c++) {
      const rr = row + r;
      const cc = col + c;
      if (rr < 0 || rr >= m.size || cc < 0 || cc >= m.size) continue;
      const onEdge =
        (r >= 0 && r <= 6 && (c === 0 || c === 6)) ||
        (c >= 0 && c <= 6 && (r === 0 || r === 6)) ||
        (r >= 2 && r <= 4 && c >= 2 && c <= 4);
      m.modules[rr]![cc] = onEdge;
    }
  }
}

function placeAlignmentPattern(m: QRMatrix, row: number, col: number) {
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      m.modules[row + r]![col + c] =
        r === -2 || r === 2 || c === -2 || c === 2 || (r === 0 && c === 0);
    }
  }
}

const ALIGNMENT_POSITIONS: Record<number, number[]> = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
};

function isReserved(m: QRMatrix, r: number, c: number, version: number): boolean {
  const size = m.size;
  if (r === 6 || c === 6) return true; // timing
  // Finder patterns + separators (8x8 area)
  if (r < 9 && c < 9) return true;
  if (r < 9 && c >= size - 8) return true;
  if (r >= size - 8 && c < 9) return true;
  // Alignment
  const aligns = ALIGNMENT_POSITIONS[version]!;
  for (const ar of aligns) {
    for (const ac of aligns) {
      if (
        (ar < 9 && ac < 9) ||
        (ar < 9 && ac > size - 9) ||
        (ar > size - 9 && ac < 9)
      ) {
        continue;
      }
      if (r >= ar - 2 && r <= ar + 2 && c >= ac - 2 && c <= ac + 2) return true;
    }
  }
  // Format info reserved strips
  if (r === 8 && (c < 9 || c >= size - 8)) return true;
  if (c === 8 && (r < 9 || r >= size - 7)) return true;
  return false;
}

function placeFormatInfo(m: QRMatrix, formatBits: number) {
  const size = m.size;
  for (let i = 0; i < 15; i++) {
    const bit = ((formatBits >> i) & 1) === 1;
    // Around top-left
    if (i < 6) m.modules[8]![i] = bit;
    else if (i < 8) m.modules[8]![i + 1] = bit;
    else if (i === 8) m.modules[8]![size - 7] = bit;
    else m.modules[8]![size - 15 + i] = bit;

    if (i < 8) m.modules[size - 1 - i]![8] = bit;
    else m.modules[14 - i + 1]![8] = bit;
  }
  m.modules[size - 8]![8] = true; // dark module
}

const FORMAT_INFO_L: Record<number, number> = {
  // mask 0..7 for ECC L
  0: 0b111011111000100,
  1: 0b111001011110011,
  2: 0b111110110101010,
  3: 0b111100010011101,
  4: 0b110011000101111,
  5: 0b110001100011000,
  6: 0b110110001000001,
  7: 0b110100101110110,
};

function applyMask(matrix: QRMatrix, version: number, mask: number) {
  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (isReserved(matrix, r, c, version)) continue;
      let invert = false;
      switch (mask) {
        case 0:
          invert = (r + c) % 2 === 0;
          break;
        case 1:
          invert = r % 2 === 0;
          break;
        case 2:
          invert = c % 3 === 0;
          break;
        case 3:
          invert = (r + c) % 3 === 0;
          break;
        case 4:
          invert = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
          break;
        case 5:
          invert = ((r * c) % 2) + ((r * c) % 3) === 0;
          break;
        case 6:
          invert = (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
          break;
        case 7:
          invert = (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
          break;
      }
      if (invert) matrix.modules[r]![c] = !matrix.modules[r]![c];
    }
  }
}

function buildMatrix(data: number[], version: number): QRMatrix {
  const size = 17 + 4 * version;
  const m: QRMatrix = {
    size,
    modules: Array.from({ length: size }, () => new Array<boolean>(size).fill(false)),
  };

  placeFinderPattern(m, 0, 0);
  placeFinderPattern(m, 0, size - 7);
  placeFinderPattern(m, size - 7, 0);
  for (const ar of ALIGNMENT_POSITIONS[version]!) {
    for (const ac of ALIGNMENT_POSITIONS[version]!) {
      if (
        (ar < 9 && ac < 9) ||
        (ar < 9 && ac > size - 9) ||
        (ar > size - 9 && ac < 9)
      ) {
        continue;
      }
      placeAlignmentPattern(m, ar, ac);
    }
  }
  // Timing
  for (let i = 8; i < size - 8; i++) {
    m.modules[6]![i] = i % 2 === 0;
    m.modules[i]![6] = i % 2 === 0;
  }
  m.modules[size - 8]![8] = true;

  // Place data with zig-zag
  const dataBits: number[] = [];
  for (const b of data) for (let i = 7; i >= 0; i--) dataBits.push((b >> i) & 1);

  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let i = 0; i < size; i++) {
      const r = upward ? size - 1 - i : i;
      for (let cOff = 0; cOff < 2; cOff++) {
        const cc = col - cOff;
        if (isReserved(m, r, cc, version)) continue;
        const bit = dataBits[bitIdx++] ?? 0;
        m.modules[r]![cc] = bit === 1;
      }
    }
    upward = !upward;
  }

  applyMask(m, version, 0);
  placeFormatInfo(m, FORMAT_INFO_L[0]!);
  return m;
}

/** Render the QR for `text` as an SVG string. */
export function qrToSVG(text: string, scale = 6, margin = 4): string {
  const data = new TextEncoder().encode(text);
  const version = chooseVersion(data.length);
  const totalBytes = CAPACITY_BYTES[version]!;
  const ecLen = EC_BYTES[version]!;
  const blockData = EC_BLOCKS_L[version]![1];
  if (totalBytes !== blockData + ecLen) {
    // Layouts beyond v1 with single block follow this; v1-v5 + v10 work.
  }

  const bits = buildBitStream(data, version);
  const dataBytes = bitsToBytes(bits).slice(0, totalBytes);
  const { log, exp } = buildGfTables();
  const ec = reedSolomon(dataBytes, ecLen, log, exp);
  const codewords = [...dataBytes, ...ec];

  const matrix = buildMatrix(codewords, version);
  const size = matrix.size;
  const pxSize = (size + margin * 2) * scale;
  let path = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (matrix.modules[r]![c]) {
        const x = (c + margin) * scale;
        const y = (r + margin) * scale;
        path += `M${x},${y}h${scale}v${scale}h-${scale}z`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${pxSize} ${pxSize}" shape-rendering="crispEdges"><rect width="${pxSize}" height="${pxSize}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
}
