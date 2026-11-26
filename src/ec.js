/* ---------- Ed25519 group arithmetic for verifiable card shuffles (§17.13) ----------
   Cards are points of the prime-order subgroup. A player's key is a scalar k mod L; encrypting is k·P,
   which commutes between players. Every input point has its cofactor cleared first (k/8 · 8P), so a
   player cannot tag cards with small-order components to follow them through other players' shuffles. */
const Ec = (() => {
  const ll = nacl.lowlevel, gf = ll.gf, M = ll.M, S = ll.S, A = ll.A, Z = ll.Z;
  const L = (1n << 252n) + 27742317777372353535851937790883648493n;
  const gf0 = gf(), gf1 = gf([1]);
  const I = gf([0xa0b0, 0x4a0e, 0x1b27, 0xc4ee, 0xe478, 0xad2f, 0x1806, 0x2f43, 0xd7a7, 0x3dfb, 0x0099, 0x2b4d, 0xdf0b, 0x4fc1, 0x2480, 0x2b83]);
  const modpow = (b, e, m) => { let r = 1n; b %= m; while (e > 0n) { if (e & 1n) r = (r * b) % m; b = (b * b) % m; e >>= 1n; } return r; };
  const INV8 = modpow(8n, L - 2n, L);
  const p25 = (a) => { const d = new Uint8Array(32); ll.pack25519(d, a); return d; };
  const par = (a) => p25(a)[0] & 1;
  const neq = (a, b) => { const x = p25(a), y = p25(b); let d = 0; for (let i = 0; i < 32; i++) d |= x[i] ^ y[i]; return d !== 0; };
  function inv(o, i) {
    const c = gf(); for (let a = 0; a < 16; a++) c[a] = i[a];
    for (let a = 253; a >= 0; a--) { S(c, c); if (a !== 2 && a !== 4) M(c, c, i); }
    for (let a = 0; a < 16; a++) o[a] = c[a];
  }
  function pack(p) {
    const tx = gf(), ty = gf(), zi = gf(), r = new Uint8Array(32);
    inv(zi, p[2]); M(tx, p[0], zi); M(ty, p[1], zi);
    ll.pack25519(r, ty); r[31] ^= par(tx) << 7;
    return r;
  }
  function unpack(b) {
    const r = [gf(), gf(), gf(), gf()], t = gf(), chk = gf(), num = gf(), den = gf(), den2 = gf(), den4 = gf(), den6 = gf();
    ll.set25519(r[2], gf1); ll.unpack25519(r[1], b);
    S(num, r[1]); M(den, num, ll.D); Z(num, num, r[2]); A(den, r[2], den);
    S(den2, den); S(den4, den2); M(den6, den4, den2); M(t, den6, num); M(t, t, den);
    ll.pow2523(t, t); M(t, t, num); M(t, t, den); M(t, t, den); M(r[0], t, den);
    S(chk, r[0]); M(chk, chk, den); if (neq(chk, num)) M(r[0], r[0], I);
    S(chk, r[0]); M(chk, chk, den); if (neq(chk, num)) return null;
    if (par(r[0]) !== (b[31] >> 7)) Z(r[0], gf0, r[0]);
    M(r[3], r[0], r[1]);
    return r;
  }
  const copy = (p) => p.map((x) => { const y = gf(); for (let i = 0; i < 16; i++) y[i] = x[i]; return y; });
  const sbytes = (k) => { const o = new Uint8Array(32); let x = k; for (let i = 0; i < 32; i++) { o[i] = Number(x & 255n); x >>= 8n; } return o; };
  function smul(p, k) { const q = [gf(), gf(), gf(), gf()]; ll.scalarmult(q, copy(p), sbytes(k)); return q; }
  const dbl3 = (p) => { const q = copy(p); for (let i = 0; i < 3; i++) ll.add(q, copy(q)); return q; };
  const isId = (b) => b[0] === 1 && b.slice(1).every((x) => x === 0);
  /* decode a canonical encoding and clear its cofactor; null if invalid or small-order */
  function clean(b) {
    if (!(b instanceof Uint8Array) || b.length !== 32) return null;
    const p = unpack(b); if (!p) return null;
    const e = pack(p); for (let i = 0; i < 32; i++) if (e[i] !== b[i]) return null;
    const q = dbl3(p); return isId(pack(q)) ? null : q;
  }
  const scalar = (h) => { if (typeof h !== 'string' || !/^[0-9a-f]{1,64}$/.test(h)) throw new Error('badScalar'); const k = BigInt('0x' + h) % L; if (k === 0n) throw new Error('badScalar'); return k; };
  const enc = (b) => b64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const dec = (s) => { if (typeof s !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(s)) return null; try { return unb64(s.replace(/-/g, '+').replace(/_/g, '/') + '='); } catch { return null; } };
  function mulOne(s, k) {
    const q = clean(dec(s)); if (!q) throw new Error('badPoint');
    return enc(pack(smul(q, (k * INV8) % L)));
  }
  const cache = new Map();
  return {
    L,
    /* n deterministic card points for a deck label, with unknown discrete logs between them */
    points(label, n) {
      const ck = label + '|' + n; if (cache.has(ck)) return cache.get(ck);
      const out = [];
      for (let i = 0; i < n; i++) {
        for (let c = 0; ; c++) {
          const h = nacl.hash(utf8('dandelion-card/v1|' + label + '|' + i + '|' + c)).slice(0, 32);
          const p = unpack(h); if (!p) continue;
          const b = pack(dbl3(p)); if (isId(b)) continue;
          out.push(enc(b)); break;
        }
      }
      cache.set(ck, out); if (cache.size > 8) cache.delete(cache.keys().next().value);
      return out;
    },
    mul(pts, kh) { const k = scalar(kh); return pts.map((s) => mulOne(s, k)); },
    mulEach(pts, khs) { if (khs.length !== pts.length) throw new Error('badData'); return pts.map((s, i) => mulOne(s, scalar(khs[i]))); },
    valid(s) { return !!clean(dec(s)); },
  };
})();
