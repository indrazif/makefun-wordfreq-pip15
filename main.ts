import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

function top10(buf: Buffer): string {
  // open-addressing table keyed by word bytes in the buffer itself:
  // hash only picks a slot, equality always compares the actual bytes,
  // so crafted hash collisions can never merge different words.
  let cap = 1024;
  while (cap < buf.length / 2) cap <<= 1;
  const starts = new Int32Array(cap).fill(-1);
  const lens = new Int32Array(cap);
  const cnts = new Int32Array(cap);
  const used: number[] = [];
  let s = -1;
  let h = 0;
  for (let i = 0; i <= buf.length; i++) {
    const ch = i < buf.length ? buf[i] : 32;
    if (ch >= 97 && ch <= 122) {
      if (s < 0) { s = i; h = 5381; }
      h = ((h * 33) ^ ch) >>> 0;
    } else if (s >= 0) {
      const len = i - s;
      let idx = h & (cap - 1);
      for (;;) {
        const st = starts[idx];
        if (st < 0) {
          starts[idx] = s; lens[idx] = len; cnts[idx] = 1; used.push(idx);
          break;
        }
        if (lens[idx] === len) {
          let eq = true;
          for (let j = 0; j < len; j++) {
            if (buf[st + j] !== buf[s + j]) { eq = false; break; }
          }
          if (eq) { cnts[idx]++; break; }
        }
        idx = (idx + 1) & (cap - 1);
      }
      s = -1;
    }
  }
  const top: [string, number][] = [];
  for (const idx of used) {
    const c = cnts[idx];
    if (top.length === 10 && c < top[9][1]) continue;
    const w = buf.toString('latin1', starts[idx], starts[idx] + lens[idx]);
    let i = top.length;
    if (i === 10) {
      const last = top[9];
      if (c < last[1] || (c === last[1] && w > last[0])) continue;
      i = 9;
    }
    while (i > 0) {
      const p = top[i - 1];
      if (p[1] > c || (p[1] === c && p[0] < w)) break;
      top[i] = p;
      i--;
    }
    top[i] = [w, c];
  }
  let out = '';
  for (const [w, c] of top) out += w + ' ' + c + '\n';
  return out;
}

const inputDir = '/input';
let done = false;
if (existsSync(inputDir)) {
  const names = readdirSync(inputDir).filter((f) => f.endsWith('.in')).sort();
  if (names.length) {
    const text = readFileSync(join(inputDir, names[0]));
    const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, names[0].slice(0, -3) + '.out'), top10(text));
    done = true;
  }
}
if (!done) {
  process.stdout.write(top10(readFileSync(0)));
}
