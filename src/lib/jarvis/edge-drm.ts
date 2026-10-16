// Port fiel do token Sec-MS-GEC v2 (edge-tts 7.x, drm.py). BigInt para replicar aritmética de inteiros do Python.
const M = 0xffffffffn;
const B = (n: number) => BigInt(n);
const INIT = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19].map(B);
const STATE = [0xfd9fbea2, 0x91243ce7, 0xbe499094, 0xcd2e1e0a, 0x6c006f49, 0x04bd35ab, 0xfeb0a7e4, 0x03efffbd2 & 0xffffffff].map(B);
STATE[7] = 0x03efffd2n; // valor original 0x03EFFBD2
STATE[7] = 0x03effbd2n;
const SCHED = [0xeb24bf9e, 0x1558691f, 0xa0c09ee2, 0x0cfa32ba, 0xa622ee8c, 0xd1dd9491, 0xc0dd25a0, 0xf9e70ab6, 0xf0c31573, 0x7058ce4e, 0x7188e606, 0x00e5ab33, 0xd258b060, 0x72766564].map(B);
const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2].map(B);
const ADJ = 0xc9dc06a7n;
const KB = [...K.slice(0, 14), ADJ, ...K.slice(15)];
const S0A = 0x059c0b80n, S1A = 0x000b92c0n;
const CS = [[0xe82e91b1, 0xb32700d0], [0x44de24c6, 0x88dff51d], [0x3beb65bc, 0x29514038], [0xc89c5933, 0xb328cbdf], [0x8d1ec211, 0xd405b4d5], [0x314ef5d5, 0x26e55f3c], [0xe92491b1, 0x607801c6], [0xf0a5b9d5, 0x82b2c1fb], [0x06064cf3, 0xfa51a3da], [0xda79fa60, 0x207cc464], [0xbed20560, 0x3c3c74f3], [0x89f9c9f8, 0xd2d14b61], [0x35fa38c6, 0xbb04a2c1], [0xcb49e3c6, 0xc5626167]].map(([a, b]) => [B(a), B(b)]);
const rol16 = (v: bigint) => { v &= M; return ((v << 16n) | (v >> 16n)) & M; };
const sig0 = (v: bigint) => ((v >> 7n) ^ (v << 25n) ^ (v >> 18n) ^ (v << 14n) ^ (v >> 3n)) & M;
const sig1 = (v: bigint) => ((v >> 17n) ^ (v << 15n) ^ (v >> 19n) ^ (v << 13n) ^ (v >> 10n)) & M;
const R = 0x100000001n;

function rounds(st: bigint[], w: bigint[], first = 0) {
  let [a, b, c, d, e, f, g, h] = st;
  const k = first === 14 ? KB : K;
  for (let i = first; i < 64; i++) {
    const re = e * R, ra = a * R;
    const t1 = h + ((re >> 6n) ^ (re >> 11n) ^ (re >> 25n)) + (g ^ (e & (f ^ g))) + k[i] + w[i];
    const t2 = ((ra >> 2n) ^ (ra >> 13n) ^ (ra >> 22n)) + ((a & b) | (c & (a | b)));
    h = g; g = f; f = e; e = (d + t1) & M; d = c; c = b; b = a; a = (t1 + t2) & M;
  }
  return [a, b, c, d, e, f, g, h];
}
function expand(w: bigint[], first = 16) {
  for (let i = first; i < 64; i++) {
    const x = w[i - 2], y = w[i - 15];
    const s1 = (x >> 17n) ^ (x << 15n) ^ (x >> 19n) ^ (x << 13n) ^ (x >> 10n);
    const s0 = (y >> 7n) ^ (y << 25n) ^ (y >> 18n) ^ (y << 14n) ^ (y >> 3n);
    w.push((s1 + w[i - 7] + s0 + w[i - 16]) & M);
  }
}
const be = (u: Uint8Array, o: number, n: number) => { let v = 0n; for (let i = 0; i < n; i++) v = (v << 8n) | B(u[o + i] ?? 0); return v; };
function init(d: Uint8Array) {
  const w: bigint[] = [...Array(14).fill(0n), be(d, 0, 3), be(d, 3, 4)];
  for (let i = 16; i < 30; i++) {
    let v = SCHED[i - 16];
    if (i - 2 >= 14) v += i === 16 ? sig1(w[i - 2]) ^ S1A : sig1(w[i - 2]);
    if (i - 7 >= 14) v += w[i - 7];
    if (i - 15 >= 14) v += i === 29 ? sig0(w[i - 15]) ^ S0A : sig0(w[i - 15]);
    w.push(v & M);
  }
  w.push((sig1(w[28]) + w[23] + sig0(w[15]) + w[14] + ADJ - K[14]) & M);
  expand(w, 31);
  const wk = rounds(STATE, w, 14);
  return INIT.map((x, i) => (x + wk[i]) & M);
}
function sha(data: Uint8Array) {
  const len = 57 + data.length;
  const padLen = (((55 - len) % 64) + 64) % 64;
  const p = new Uint8Array(data.length - 7 + 1 + padLen + 8);
  p.set(data.slice(7)); p[data.length - 7] = 0x80;
  let bits = B(len * 8); for (let i = 0; i < 8; i++) { p[p.length - 1 - i] = Number(bits & 0xffn); bits >>= 8n; }
  let st = init(data.slice(0, 7));
  for (let o = 0; o < p.length; o += 64) {
    const w: bigint[] = []; for (let i = 0; i < 16; i++) w.push(be(p, o + i * 4, 4));
    expand(w); const wk = rounds(st, w); st = st.map((x, i) => (x + wk[i]) & M);
  }
  const out = new Uint8Array(32); st.forEach((v, i) => { for (let j = 0; j < 4; j++) out[i * 4 + j] = Number((v >> B(24 - 8 * j)) & 0xffn); });
  return out;
}
const le = (u: Uint8Array, o: number) => B(u[o]) | (B(u[o + 1]) << 8n) | (B(u[o + 2]) << 16n) | (B(u[o + 3]) << 24n);
function cs64(data: Uint8Array, dg: Uint8Array) {
  let ka = le(dg, 0) | 1n, kb = le(dg, 4) | 1n;
  const F = 0x82893933n, fac = [(ka * F) & M, (kb * F) & M];
  const terms = CS.map(([c], i) => (c * fac[i % 2]) & M), offs = CS.map(([, o]) => o);
  const raw = new Uint8Array([0, ...data]);
  const pl = raw.length + ((4 - (raw.length % 4)) % 4); const pad = new Uint8Array(pl); pad.set(raw);
  const words: bigint[] = []; for (let i = 0; i < pl; i += 4) words.push(le(pad, i));
  if (words.length % 2) words.push(0n);
  words.forEach((wd, i) => {
    let t = wd * (i % 2 === 0 ? ka : kb), o = rol16(wd) * (i % 2 === 0 ? 0xef0569fbn : 0xc31713dbn);
    if (i === 0) { t += 0xf2f90b1an * fac[0]; o += 0x0b1a0000n; }
    terms.push(t & M); offs.push(o & M);
  });
  let sa = 0n, sl = 0n, s = 0n, acc = 0n;
  for (let i = 0; i < terms.length; i += 2) {
    const x = terms[i], y = terms[i + 1];
    let t = rol16((offs[i] + x) & M), q = (t * 0x76f50f34n) & M;
    sa += (rol16(q) * 0xc3efea97n + q) & M;
    t = rol16((offs[i + 1] + y) & M); q = (t * 0x1881ce3cn) & M;
    sl = (rol16(q) * 0x35bd1ec9n + q) & M;
    sa = (sa + sl) & M;
    s = (s * ka + x) & M;
    for (const m of [0xcf98b111n, 0x87085b9fn, 0x12ceb96dn, 0x257e1d83n]) s = (rol16(s) * m) & M;
    acc += s;
    t = (s * kb + y) & M;
    t = (rol16(t) * 0xa27416f5n) & M; t = (rol16(t) * 0xd38396ffn) & M;
    s = (rol16((rol16(t) * 0x7c932b89n) & M) * 0xbfa49f69n) & M;
    acc = (acc + s) & M;
  }
  return [sl ^ s, sa ^ acc];
}
const hex = (u: Uint8Array) => [...u].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
export function secMsGec(unix = Date.now() / 1000, token = "6A5AA1D4EAFF4E9FB37E23D68491D6F4") {
  let t = Math.floor(unix) + 11644473600; t -= t % 300;
  const data = new TextEncoder().encode(`${BigInt(t) * 10000000n}${token}`);
  const dg = sha(data); const [a, b] = cs64(data, dg);
  const o = new Uint8Array(8); [a, b].forEach((v, i) => { for (let j = 0; j < 4; j++) o[i * 4 + j] = Number((v >> B(8 * j)) & 0xffn); });
  return `${hex(o)}-${hex(dg)}`;
}
