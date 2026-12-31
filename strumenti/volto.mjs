#!/usr/bin/env node
// Modella il personaggio della scheda del marchio e lo cuoce nei modelli.  Uso: node strumenti/volto.mjs
// Parte da strumenti/partenza/: il corpo prima che gli si modelli la testa e la giacca F.05.1 con il cappuccio ancora da adattare. Scrive corpo.json e f051.json in site/modelli/.
// Si cambia la testa? Misure qui sotto, poi si rilancia. Si rilancia anche quando cambiano gli altri capi: da loro vengono le ombre su collo e mani.
// Passi: 1) corpo morbido e mani piene  2) testa e collo  3) orecchie  4) capelli  5) cappuccio  6) ombre di contatto. Occhi, sopracciglia e bocca li disegna lo shader della pelle.
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateRawSync, inflateRawSync } from 'node:zlib';

const LO = [-0.75, -0.1, -0.75], LATO = 2.1; // le stesse costanti di site/js/materiali.js
const PI2 = 2 * Math.PI, G = Math.PI / 180, MODELLI = new URL('../site/modelli/', import.meta.url);
const blocca = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const liscia = (a, b, x) => { const t = blocca((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const misto = (a, b, t) => a + (b - a) * t;
const unisci = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; }; // unione con raccordo largo k
const uno = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
const giro = (f) => f - PI2 * Math.round(f / PI2); // angolo fra -π e π

// ================================================================ le misure del personaggio, in metri
const TAGLIO = 1.585;                                       // sotto resta il corpo di partenza, sopra collo e testa nuovi
const TESTA = {
  centro: [0, 1.753, 0.036],                                // da qui partono i raggi e da qui si misurano gli angoli del volto
  // contorni in millimetri dal centro, dalla cima al mento: di fianco, davanti, dietro
  fianco: [[0, 130], [50, 120.5], [82, 96], [100, 62], [106.5, 28], [107.5, 0], [105, -27], [98.5, -52], [88, -74], [73, -94], [53, -110], [28, -121], [0, -124.5]],
  fronte: [[0, 130], [50, 121], [85, 98], [105, 66], [112.5, 32], [113.5, 0], [113, -26], [110.5, -52], [106, -74], [98.5, -92], [85, -108], [62, -119.5], [33, -124.5], [0, -124.5]],
  dietro: [[0, 130], [50, 122], [86, 97], [108, 60], [115, 20], [113, -14], [104, -43], [88, -69], [64, -93], [34, -114], [0, -124.5]],
  naso: [[0, 1.7195, 0.1460], [0.0095, 0.0110, 0.0115]], dorso: [[0, 1.7360, 0.1405], [0.0060, 0.0180, 0.0095]], // uova: centro e semiassi
  mento: [[0, 1.6590, 0.1130], [0.0330, 0.0200, 0.0200]],
  collo: [0.0510, 0.0520, 0.022], gola: 0.010,              // semiassi della colonna e sua profondità; raccordo con la testa: stretto, così sotto il mento resta uno stacco netto
  orecchio: [[0.1040, 1.7390, 0.0230], [0.0095, 0.0245, 0.0165]],
};
const OCCHI = [35.5, -2.5]; // posto degli occhi sul volto disteso, in millimetri dal centro: li disegna lo shader della pelle

// ================================================================ attrezzi: maglie
const lati = (t) => { const e = new Int32Array(t.length * 2); for (let i = 0; i < t.length; i += 3) for (let k = 0; k < 3; k++) { e[(i + k) * 2] = t[i + k]; e[(i + k) * 2 + 1] = t[i + (k + 1) % 3]; } return e; };
// una passata verso la media dei vicini: forza(i) dice quanto; negativa rigonfia (Taubin)
function passata(p, e, forza, s = new Float64Array(p.length), q = new Float32Array(p.length / 3)) {
  s.fill(0); q.fill(0); for (let i = 0; i < e.length; i += 2) { const u = e[i], v = e[i + 1]; q[u]++; q[v]++; for (let c = 0; c < 3; c++) { s[u * 3 + c] += p[v * 3 + c]; s[v * 3 + c] += p[u * 3 + c]; } }
  for (let i = 0; i < q.length; i++) { const f = q[i] ? forza(i) : 0; if (f) for (let c = 0; c < 3; c++) p[i * 3 + c] += (s[i * 3 + c] / q[i] - p[i * 3 + c]) * f; }
}
function normali(p, t) {
  const n = new Float64Array(p.length);
  for (let i = 0; i < t.length; i += 3) {
    const [a, b, c] = [t[i] * 3, t[i + 1] * 3, t[i + 2] * 3], ax = p[b] - p[a], ay = p[b + 1] - p[a + 1], az = p[b + 2] - p[a + 2], bx = p[c] - p[a], by = p[c + 1] - p[a + 1], bz = p[c + 2] - p[a + 2];
    const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; for (const v of [a, b, c]) { n[v] += x; n[v + 1] += y; n[v + 2] += z; }
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; for (let c = 0; c < 3; c++) n[i + c] /= l; } return n;
}
// colonna di punti → funzione morbida (Catmull-Rom); "periodo" la chiude ad anello
function curva(punti, periodo = 0) {
  const n = punti.length, P = (k) => (periodo ? [punti[(k + n) % n][0] + periodo * Math.floor(k / n), punti[(k + n) % n][1]] : punti[blocca(k, 0, n - 1)]);
  return (x) => {
    if (periodo) x = punti[0][0] + (((x - punti[0][0]) % periodo) + periodo) % periodo; let i = 0; while (i < n - (periodo ? 1 : 2) && x > P(i + 1)[0]) i++;
    const [x0, y0] = P(i), [x1, y1] = P(i + 1), d = x1 - x0, t = blocca((x - x0) / d), m0 = (y1 - P(i - 1)[1]) / (x1 - P(i - 1)[0] || d) * d, m1 = (P(i + 2)[1] - y0) / (P(i + 2)[0] - x0 || d) * d, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * y1 + (t3 - t2) * m1;
  };
}
// luce diffusa che arriva in un punto: raggi nel semispazio contro i triangoli, divisi in celle
function cielo(p, t, { cella = 0.012 } = {}) {
  const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const i of t) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], p[i * 3 + c]); hi[c] = Math.max(hi[c], p[i * 3 + c]); }
  const N = lo.map((x, c) => Math.floor((hi[c] - x) / cella) + 1), celle = new Map(), posto = (x, c) => Math.floor((x - lo[c]) / cella);
  for (let i = 0; i < t.length; i += 3) {
    const a = [0, 1, 2].map((c) => posto(Math.min(p[t[i] * 3 + c], p[t[i + 1] * 3 + c], p[t[i + 2] * 3 + c]), c)), b = [0, 1, 2].map((c) => posto(Math.max(p[t[i] * 3 + c], p[t[i + 1] * 3 + c], p[t[i + 2] * 3 + c]), c));
    for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) { const k = (z * N[1] + y) * N[0] + x; if (!celle.has(k)) celle.set(k, []); celle.get(k).push(i); }
  }
  const tocca = (O, D, lungo) => { // il primo ostacolo entro "lungo"
    const q = O.map(posto), passo = D.map(Math.sign), dt = D.map((d) => cella / Math.max(Math.abs(d), 1e-9)), tm = D.map((d, c) => (lo[c] + (q[c] + (d > 0 ? 1 : 0)) * cella - O[c]) / (Math.abs(d) < 1e-9 ? 1e-9 : d));
    for (let s = 0; s < lungo;) {
      if (q.every((x, c) => x >= 0 && x < N[c])) for (const i of celle.get((q[2] * N[1] + q[1]) * N[0] + q[0]) ?? []) {
        const [A, B, C] = [t[i] * 3, t[i + 1] * 3, t[i + 2] * 3], ax = p[B] - p[A], ay = p[B + 1] - p[A + 1], az = p[B + 2] - p[A + 2], bx = p[C] - p[A], by = p[C + 1] - p[A + 1], bz = p[C + 2] - p[A + 2];
        const hx = D[1] * bz - D[2] * by, hy = D[2] * bx - D[0] * bz, hz = D[0] * by - D[1] * bx, det = ax * hx + ay * hy + az * hz; if (Math.abs(det) < 1e-14) continue;
        const sx = O[0] - p[A], sy = O[1] - p[A + 1], sz = O[2] - p[A + 2], u = (sx * hx + sy * hy + sz * hz) / det; if (u < 0 || u > 1) continue;
        const qx = sy * az - sz * ay, qy = sz * ax - sx * az, qz = sx * ay - sy * ax, v = (D[0] * qx + D[1] * qy + D[2] * qz) / det; if (v < 0 || u + v > 1) continue; const r = (bx * qx + by * qy + bz * qz) / det; if (r > 1e-5 && r < lungo) return r;
      }
      const c = tm[0] < tm[1] ? (tm[0] < tm[2] ? 0 : 2) : (tm[1] < tm[2] ? 1 : 2); s = tm[c]; tm[c] += dt[c]; q[c] += passo[c];
    }
    return 0;
  };
  // parte di cielo libera attorno alla normale: "apre" stringe il cono, "lungo" è fin dove si guarda
  return (P, n, { raggi = 40, lungo = 0.14, apre = 1, stacco = 0.0015 } = {}) => {
    const T = uno(...(Math.abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [0, -n[2], n[1]])), B = [n[1] * T[2] - n[2] * T[1], n[2] * T[0] - n[0] * T[2], n[0] * T[1] - n[1] * T[0]], O = P.map((x, c) => x + n[c] * stacco); let libero = 0;
    for (let k = 0; k < raggi; k++) { const r = Math.sqrt((k + 0.5) / raggi) * apre, f = k * 2.399963, x = r * Math.cos(f), y = r * Math.sin(f), z = Math.sqrt(1 - r * r); const d = tocca(O, [0, 1, 2].map((c) => T[c] * x + B[c] * y + n[c] * z), lungo); libero += d ? (d / lungo) ** 2 : 1; }
    return libero / raggi;
  };
}

// ================================================================ 1. corpo: volumi morbidi, mani piene, la testa di partenza se ne va
function corpoMorbido({ a, meta }) {
  const v = a.pos.v, chiavi = new Map(), di = new Int32Array(a.pos.n), da = [];
  for (let i = 0; i < a.pos.n; i++) { const k = (v[i * 4] * 65536 + v[i * 4 + 1]) * 65536 + v[i * 4 + 2]; let u = chiavi.get(k); if (u === undefined) { chiavi.set(k, (u = da.length)); da.push(i); } di[i] = u; } // le cuciture delle immagini sdoppiavano i vertici
  const m = da.length, p = new Float64Array(m * 3); da.forEach((i, u) => { for (let c = 0; c < 3; c++) p[u * 3 + c] = v[i * 4 + c] / 65535 * LATO + LO[c]; });
  let t = []; for (let i = 0; i < a.t.v.length; i += 3) { const q = [0, 1, 2].map((k) => di[a.t.v[i + k]]); if (Math.max(...q.map((u) => p[u * 3 + 1])) < TAGLIO) t.push(...q); }
  t = ricuci(t, p, m); const e = lati(t), prima = p.slice(), X = (i) => Math.abs(p[i * 3]), Y = (i) => p[i * 3 + 1], Z = (i) => p[i * 3 + 2];
  const N0 = (i, c) => a.nrm.v[da[i] * 4 + c] / 32767;
  // via nocche, tendini e pieghe senza assottigliare; il piede resta com'è: sta nella calza
  const orlo = new Uint8Array(m), conta = new Map(); for (let i = 0; i < e.length; i += 2) { const k = Math.min(e[i], e[i + 1]) * m + Math.max(e[i], e[i + 1]); conta.set(k, (conta.get(k) ?? 0) + 1); } for (const [k, q] of conta) if (q === 1) orlo[k % m] = orlo[Math.floor(k / m)] = 1;
  for (let k = 0; k < 52; k++) passata(p, e, (i) => (Y(i) > 0.142 && !orlo[i] ? (k % 2 ? -0.60 : 0.62) : 0));
  // mani: unghie e nocche spariscono del tutto, poi le dita si riempiono
  const J = meta.articolazioni, asse = uno(...J.hand_l_head.map((x, c) => x - J.lowerarm_l_head[c])), lungo = (i) => (X(i) - J.hand_l_head[0]) * asse[0] + (Y(i) - J.hand_l_head[1]) * asse[1] + (Z(i) - J.hand_l_head[2]) * asse[2];
  const mano = new Float32Array(m); for (let i = 0; i < m; i++) if (X(i) > 0.28 && Y(i) < 1.05 && Y(i) > 0.7) mano[i] = liscia(0.02, 0.07, lungo(i));
  for (let k = 0; k < 70; k++) passata(p, e, (i) => mano[i] * (k % 2 ? -0.60 : 0.62));
  { const n = normali(p, t), dito = mano.map((x, i) => x * liscia(0.075, 0.125, lungo(i))); for (let i = 0; i < m; i++) for (let c = 0; c < 3; c++) p[i * 3 + c] += n[i * 3 + c] * (0.0006 * mano[i] + 0.0013 * dito[i]); for (let k = 0; k < 6; k++) passata(p, e, (i) => mano[i] * (k % 2 ? -0.55 : 0.55)); }
  { // busto: petto e addome diventano un volume solo. La maglia è fitta a macchie: ogni vertice si muove in proporzione al quadrato del suo passo
    const fermo = p.slice(), h = new Float64Array(m), q = new Uint16Array(m), dentro = (i) => Y(i) > 0.92 && Y(i) < 1.48 && X(i) < 0.21, E = [];
    for (let i = 0; i < e.length; i += 2) { const u = e[i], w = e[i + 1]; if (!dentro(u) && !dentro(w)) continue; E.push(u, w); const l = Math.hypot(p[u * 3] - p[w * 3], p[u * 3 + 1] - p[w * 3 + 1], p[u * 3 + 2] - p[w * 3 + 2]); h[u] += l; h[w] += l; q[u]++; q[w]++; }
    for (let i = 0; i < m; i++) h[i] = q[i] && dentro(i) ? Math.min(0.6, 0.6 * (0.0030 * q[i] / h[i]) ** 2) : 0; const s = new Float64Array(m * 3), qq = new Float32Array(m); for (let k = 0; k < 220; k++) passata(p, E, (i) => h[i], s, qq);
    // via i due rilievi del petto: lì passa la superficie liscia che continua l'anello attorno (minimi quadrati, pesati con l'area)
    for (const s of [1, -1]) {
      const d = (i) => Math.hypot(p[i * 3] - s * 0.102, Y(i) - 1.361), base = (i) => { const x = (p[i * 3] - s * 0.102) * 20, y = (Y(i) - 1.361) * 20; return [1, x, y, x * x, x * y, y * y]; }, A = Array.from({ length: 6 }, () => new Array(7).fill(0));
      for (let i = 0; i < m; i++) if (h[i] && Z(i) > 0.05 && X(i) < 0.15 && d(i) > 0.034 && d(i) < 0.070) { const b = base(i); for (let r = 0; r < 6; r++) { for (let c = 0; c < 6; c++) A[r][c] += b[r] * b[c] / h[i]; A[r][6] += b[r] * Z(i) / h[i]; } }
      for (let k = 0; k < 6; k++) for (let r = 0; r < 6; r++) if (r !== k) { const f = A[r][k] / A[k][k]; for (let c = k; c < 7; c++) A[r][c] -= f * A[k][c]; }
      for (let i = 0; i < m; i++) if (h[i] && Z(i) > 0.05 && d(i) < 0.050) p[i * 3 + 2] = misto(Z(i), base(i).reduce((t, x, k) => t + x * A[k][6] / A[k][k], 0), liscia(0.050, 0.024, d(i)));
    }
    for (let i = 0; i < m; i++) { const y = fermo[i * 3 + 1], k = liscia(0.95, 1.05, y) * liscia(1.46, 1.38, y) * liscia(0.19, 0.14, Math.abs(fermo[i * 3])); for (let c = 0; c < 3; c++) p[i * 3 + c] = misto(fermo[i * 3 + c], p[i * 3 + c], k); }
  }
  for (let k = 0; k < 40; k++) passata(p, e, (i) => (orlo[i] ? 0 : 0.5 * liscia(1.485, 1.53, Y(i)) * liscia(0.15, 0.11, X(i)))); // collo: via pomo, tendini e fossette
  // sotto i capi cuciti a filo nessun punto esce più di prima
  for (let i = 0; i < m; i++) { const bacino = Y(i) > 0.74 && Y(i) < 1.06 && X(i) < 0.24, collo = Y(i) > 1.46; if (!bacino && !collo) continue; let d = collo ? 0.0004 : 0; for (let c = 0; c < 3; c++) d += (p[i * 3 + c] - prima[i * 3 + c]) * N0(i, c); if (d > 0) for (let c = 0; c < 3; c++) p[i * 3 + c] -= d * N0(i, c); }
  // si tengono solo i vertici usati
  const nuovo = new Int32Array(m).fill(-1), fila = []; for (const i of t) if (nuovo[i] < 0) nuovo[i] = 0; for (let i = 0; i < m; i++) if (!nuovo[i]) { nuovo[i] = fila.length; fila.push(i); }
  const colonna = (k) => fila.flatMap((i) => [0, 1, 2, 3].map((c) => a[k].v[da[i] * 4 + c] / 255));
  return { p: fila.flatMap((i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]), t: t.map((i) => nuovo[i]), w: fila.map((i) => v[da[i] * 4 + 3] / 65535), mi: fila.flatMap((i) => [a.mi.v[da[i] * 4] / 255, 0, 0, 0]), ...Object.fromEntries(['ca', 'cb', 'oa', 'ob'].map((k) => [k, colonna(k)])) };
}
// dove la maglia fitta incontra quella rada restano vertici a metà di un lato: il triangolo rado si divide lì, così lisciando non si aprono fessure
function ricuci(t, p, m) {
  const chiave = (u, v) => Math.min(u, v) * m + Math.max(u, v), conta = new Map(), mezzi = new Map(); for (let i = 0; i < t.length; i += 3) for (let k = 0; k < 3; k++) { const c = chiave(t[i + k], t[i + (k + 1) % 3]); conta.set(c, (conta.get(c) ?? 0) + 1); }
  const orli = [...conta].filter(([, q]) => q === 1).map(([k]) => [Math.floor(k / m), k % m]);
  for (const v of new Set(orli.flat())) {
    const V = v * 3; if (p[V + 1] > 1.5) continue; let meglio = null, dm = 0.003; // lassù l'orlo è il taglio del collo
    for (const [a, b] of orli) { if (a === v || b === v) continue; const A = a * 3, B = b * 3, x = p[B] - p[A], y = p[B + 1] - p[A + 1], z = p[B + 2] - p[A + 2], k = ((p[V] - p[A]) * x + (p[V + 1] - p[A + 1]) * y + (p[V + 2] - p[A + 2]) * z) / (x * x + y * y + z * z || 1); if (k < 0.1 || k > 0.9) continue; const d = Math.hypot(p[A] + x * k - p[V], p[A + 1] + y * k - p[V + 1], p[A + 2] + z * k - p[V + 2]); if (d < dm) { dm = d; meglio = [chiave(a, b), v, a, k]; } }
    if (meglio) { const [k, ...q] = meglio; if (!mezzi.has(k)) mezzi.set(k, []); mezzi.get(k).push(q); }
  }
  const coda = [], r = []; for (let i = 0; i < t.length; i += 3) coda.push([t[i], t[i + 1], t[i + 2]]);
  while (coda.length) {
    const T = coda.pop(), k = [0, 1, 2].find((k) => mezzi.has(chiave(T[k], T[(k + 1) % 3]))); if (k === undefined) { r.push(...T); continue; } const [a, b, c] = [T[k], T[(k + 1) % 3], T[(k + 2) % 3]], l = chiave(a, b);
    const f = [a, ...mezzi.get(l).map(([v, da, x]) => [v, da === a ? x : 1 - x]).sort((x, y) => x[1] - y[1]).map((x) => x[0]), b]; mezzi.delete(l); for (let i = 0; i + 1 < f.length; i++) coda.push([f[i], f[i + 1], c]);
  }
  return r;
}

// ================================================================ 2. testa e collo: una superficie sola, saldata al busto
const uovo = (x, y, z, [c, r]) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = Math.hypot(a, b, d); return k < 1e-6 ? -Math.min(...r) : k * (k - 1) / Math.hypot(a / r[0], b / r[1], d / r[2]); };
// raggio della testa per direzione: fra un contorno e l'altro la sezione è un'ellisse appena squadrata, che dà le guance; ai poli torna tonda, sennò in cima resta una stella
const PROFILI = Object.fromEntries(['fianco', 'fronte', 'dietro'].map((k) => {
  const q = TESTA[k].map(([x, y]) => [Math.atan2(x, y), Math.hypot(x, y) / 1000]), n = q.length, c = curva([[-q[1][0], q[1][1]], ...q, [PI2 - q[n - 2][0], q[n - 2][1]]]); // oltre i due poli prosegue a specchio: in cima nessuna tacca
  let v = Float64Array.from({ length: 721 }, (_, i) => c(i / 720 * Math.PI)); for (let g = 0; g < 50; g++) v = v.map((x, i) => (v[Math.abs(i - 4)] + 2 * x + v[720 - Math.abs(716 - i)]) / 4); return [k, v]; // curvatura continua: la luce non fa righe
}));
const testaSola = (x, y, z, naso = true) => {
  const T = TESTA, X = x - T.centro[0], Y = y - T.centro[1], Z = z - T.centro[2], o = Math.hypot(X, Z), r = Math.hypot(o, Y) || 1e-9, g = Math.acos(Y / r) / Math.PI * 720, i = Math.min(719, Math.floor(g)), l = (k) => misto(PROFILI[k][i], PROFILI[k][i + 1], g - i);
  const q = 2 + 0.16 * (o / r) ** 2, d = r - (o < 1e-6 ? l('fianco') : (Math.abs(X / o / l('fianco')) ** q + Math.abs(Z / o / l(Z > 0 ? 'fronte' : 'dietro')) ** q) ** (-1 / q)); return naso ? unisci(unisci(d, unisci(uovo(x, y, z, T.naso), uovo(x, y, z, T.dorso), 0.018), 0.018), uovo(x, y, z, T.mento), 0.022) : d;
};
// testa e collo insieme: il collo parte dal busto, dove la sua larghezza è "sotto(angolo)", e sale a colonna fin dentro la testa
const conCollo = (x, y, z, sotto) => {
  const [ca, cb, zc] = TESTA.collo, a = Math.atan2(x, z - zc), r = misto(sotto(a), 1 / Math.hypot(Math.sin(a) / ca, Math.cos(a) / cb), liscia(TAGLIO, 1.630, y)); return unisci(testaSola(x, y, z), Math.max((Math.hypot(x, z - zc) - r) * 0.75, y - 1.70), TESTA.gola);
};
const segue = (w, y) => misto(w, 1, liscia(TAGLIO, 1.650, y)); // quanto un punto segue la testa: da com'era sul busto fino a del tutto
// dalla O verso D, da dentro a fuori: quanta strada fino alla superficie
const esce = (f, O, D) => { let s = 0; for (let k = 0; k < 70; k++) { const d = f(O[0] + D[0] * s, O[1] + D[1] * s, O[2] + D[2] * s); if (d > -2e-6) break; s -= d * 0.8; } return s; };
const verso = (f, x, y, z, e = 0.0006) => uno(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e));

function testaECollo(B) {
  const zc = TESTA.collo[2], ang = (i) => Math.atan2(B.p[i * 3], B.p[i * 3 + 2] - zc);
  // l'anello aperto dal taglio, in ordine d'angolo
  const e = lati(B.t), n0 = B.p.length / 3, conta = new Map(); for (let i = 0; i < e.length; i += 2) { const k = Math.min(e[i], e[i + 1]) * n0 + Math.max(e[i], e[i + 1]); conta.set(k, (conta.get(k) ?? 0) + 1); }
  const anello = [...new Set([...conta].filter(([, q]) => q === 1).flatMap(([k]) => [Math.floor(k / n0), k % n0]))].filter((i) => B.p[i * 3 + 1] > 1.55 && Math.abs(B.p[i * 3]) < 0.12).sort((a, b) => ang(a) - ang(b));
  const presso = (f, valore) => { let s = 0, t = 0; for (const i of anello) { const g = Math.exp(-((giro(ang(i) - f) / 0.16) ** 2)); s += g * valore(i); t += g; } return s / t; };
  const orlo = Array.from({ length: 181 }, (_, k) => presso(k / 180 * PI2 - Math.PI, (i) => Math.hypot(B.p[i * 3], B.p[i * 3 + 2] - zc))), attorno = (f) => { const x = (giro(f) + Math.PI) / PI2 * 180, i = Math.min(179, Math.floor(x)); return misto(orlo[i], orlo[i + 1], x - i); };
  const f = (x, y, z) => conCollo(x, y, z, (a) => attorno(a) - 0.0016 * liscia(TAGLIO, TAGLIO + 0.010, y));
  // raggi dalla cima alla base: prima dal centro della testa, poi il punto di partenza scende lungo il collo e i raggi si stendono
  const NF = 116, NT = 104, C = TESTA.centro, Y1 = TAGLIO + 0.007, colonne = Array.from({ length: NF }, (_, i) => { const u = i / NF * PI2 - Math.PI; return u - 0.48 * Math.sin(u); }); // più fitte davanti
  const raggio = (s, a) => { const g = liscia(0.60, 1, s), k = blocca(s / 0.72), th = misto(k * 118 * G, Math.PI / 2, liscia(0.66, 1, s)), O = [0, misto(C[1], Y1, g), misto(C[2], zc, g)], D = [Math.sin(th) * Math.sin(a), Math.cos(th), Math.sin(th) * Math.cos(a)], r = esce(f, O, D); return O.map((x, c) => x + D[c] * r); };
  const fitte = 420, passi = [0]; { const spie = [0, 0.35, 0.9, 1.57, 2.3, 3.14]; let q = spie.map((a) => raggio(0, a)); for (let i = 1; i <= fitte; i++) { const r = spie.map((a) => raggio(i / fitte, a)); passi.push(passi[i - 1] + Math.max(...r.map((x, k) => Math.hypot(...x.map((y, c) => y - q[k][c]))))); q = r; } }
  const righe = Array.from({ length: NT }, (_, j) => { const L = passi[fitte] * (j + 1) / NT; let i = 1; while (passi[i] < L - 1e-9) i++; return (i - 1 + (L - passi[i - 1]) / (passi[i] - passi[i - 1])) / fitte; });
  const cima = B.p.length / 3; B.p.push(...raggio(0, 0)); B.w.push(1);
  for (const s of righe) for (const a of colonne) { const q = raggio(s, a); B.p.push(...q); B.w.push(segue(presso(a, (i) => B.w[i]), q[1])); }
  const at = (j, i) => cima + 1 + j * NF + ((i % NF) + NF) % NF; for (let i = 0; i < NF; i++) B.t.push(cima, at(0, i), at(0, i + 1)); for (let j = 0; j + 1 < NT; j++) for (let i = 0; i < NF; i++) B.t.push(at(j, i), at(j + 1, i), at(j, i + 1), at(j, i + 1), at(j + 1, i), at(j + 1, i + 1));
  // la cerniera fra l'anello del busto e l'ultima riga del collo: avanza chi resta indietro
  { const A = anello, a = (i) => ang(A[i % A.length]) + PI2 * Math.floor(i / A.length), b = (j) => colonne[j % NF] + PI2 * Math.floor(j / NF), R = (j) => at(NT - 1, j); let i = 0, j = 0; while (j < NF && b(j) < a(0)) j++; const j0 = j; while (i < A.length || j < j0 + NF) { if (j >= j0 + NF || (i < A.length && a(i + 1) < b(j + 1))) { B.t.push(A[i % A.length], A[(i + 1) % A.length], R(j)); i++; } else { B.t.push(R(j), A[i % A.length], R(j + 1)); j++; } } }
  // la giunta si spiana, poi le normali: dai triangoli sul busto, dalla forma esatta sulla testa
  const p = Float64Array.from(B.p), E = lati(B.t), vicino = p.map((_, i) => (i % 3 ? 0 : liscia(1.545, 1.562, p[i + 1]) * liscia(1.625, 1.606, p[i + 1]) * liscia(0.16, 0.12, Math.abs(p[i])))); for (let k = 0; k < 14; k++) passata(p, E, (i) => vicino[i * 3] * 0.5);
  { const m = normali(B.p, B.t); for (let i = 0; i < cima; i++) { let d = 0; for (let c = 0; c < 3; c++) d += (p[i * 3 + c] - B.p[i * 3 + c]) * m[i * 3 + c]; if (d > 0) for (let c = 0; c < 3; c++) p[i * 3 + c] -= d * m[i * 3 + c]; } } B.p = Array.from(p); // mai più in fuori: lì ci sono i colletti
  B.n = Array.from(normali(B.p, B.t)); for (let i = cima; i < B.p.length / 3; i++) { const [x, y, z] = B.p.slice(i * 3, i * 3 + 3), k = liscia(1.606, 1.626, y); if (!k) continue; const g = verso(f, x, y, z), n = uno(...[0, 1, 2].map((c) => misto(B.n[i * 3 + c], g[c], k))); for (let c = 0; c < 3; c++) B.n[i * 3 + c] = n[c]; }
}

// ================================================================ 3. orecchie: una conchiglia liscia, che sotto il cappuccio rientra
function orecchie(B) {
  const [c, r] = TESTA.orecchio, A = 40, R = 26;
  for (const s of [1, -1]) {
    // nel suo piano: x fuori, y su, z avanti; inclinata indietro e un poco aperta
    const f = (x, y, z) => { const y1 = y * 0.985 + z * 0.174, z1 = z * 0.985 - y * 0.174, x1 = x + z1 * 0.30; return -unisci(-uovo(x1, y1, z1, [[0, 0, 0], r]), uovo(x1, y1, z1, [[0.0110, 0.002, 0.002], [0.0062, 0.0160, 0.0090]]), 0.007); };
    const base = B.p.length / 3, tondo = (x, y, z) => { let m = 0; for (const [a, b, d] of [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]]) m += f(x + a * 0.0010, y + b * 0.0010, z + d * 0.0010); return m / 4; };
    for (let j = 0; j <= R; j++) for (let i = 0; i < A; i++) { const th = j / R * Math.PI, a = i / A * PI2, D = [Math.cos(th), Math.sin(th) * Math.cos(a), Math.sin(th) * Math.sin(a)], d = esce(tondo, [-0.003, 0, 0], D), q = [D[0] * d - 0.003, D[1] * d, D[2] * d], n = verso(tondo, ...q); B.p.push(s * (c[0] + q[0]), c[1] + q[1], c[2] + q[2]); B.n.push(s * n[0], n[1], n[2]); B.w.push(1); }
    for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const a = base + j * A + i, b = base + j * A + (i + 1) % A; if (s > 0) B.t.push(a, a + A, b, b, a + A, b + A); else B.t.push(a, b, a + A, b, b + A, a + A); }
  }
}

// ================================================================ 4. capelli: una superficie sola, alta quanto dice la pettinatura
// Si lavora sul cranio disteso: X verso la sinistra di chi indossa, Z verso la fronte, in radianti dalla cima
const CAPO = [0, 1.766, 0.030];
// attaccatura: gradi dalla cima per ogni direzione (0 fronte, 90 sinistra di chi indossa); la basetta scende davanti all'orecchio e finisce in piano
const ATTACCO = curva([[0, 56.5], [14, 56], [28, 54.5], [40, 56.5], [49, 63], [56, 73], [62, 85], [66, 94], [70, 98], [76, 98.5], [82, 97], [87, 88], [94, 84], [103, 86], [112, 95], [121, 108], [132, 118.5], [148, 123.5], [180, 125], [212, 123.5], [228, 118.5], [239, 108], [248, 95], [257, 86], [266, 84], [273, 88], [278, 97], [284, 98.5], [290, 98], [294, 94], [298, 85], [304, 73], [311, 63], [320, 56.5], [332, 54.5], [346, 56]], 360);
const CORTO = 0.0042; // spessore di lati e nuca, e di tutto il resto quando il cappuccio preme
// ciuffo: un volume solo, diviso da solchi ad arco attorno a un perno; parte dalla fronte, sale indietro e si spegne verso la tempia destra
// per ogni ciocca: raggio, gradi di partenza e di arrivo, altezze in millimetri lungo la via. La prima e l'ultima riga sono i fianchi del ciuffo
const FULCRO = [-1.15, 0.80], CIUFFO = [[0.25, -26, 88, [0, 0, 0, 0, 0]], [0.51, -26, 92, [19, 24, 22, 12, 0]], [0.71, -24, 98, [25, 31, 28, 16, 0]], [0.93, -20, 100, [27, 34, 30, 17, 0]], [1.16, -16, 98, [26, 33, 29, 16, 0]], [1.39, -14, 90, [22, 28, 25, 14, 0]], [1.60, -12, 80, [15, 20, 18, 11, 0]], [1.79, -12, 76, [0, 0, 0, 0, 0]]].map(([r, da, a, alto]) => ({ r, da, a, alto: curva(alto.map((h, i) => [i / 4, h / 1000])) }));
const SOLCO = 0.0062;
function capelli() {
  const f = (x, y, z) => testaSola(x, y, z, false), versoDi = (a, th) => [Math.sin(th) * Math.sin(a), Math.cos(th), Math.sin(th) * Math.cos(a)], tondo = (e) => Math.sqrt(1 - (1 - blocca(e)) ** 2);
  // quanto è alta la chioma in un punto; "orlo" è la distanza dall'attaccatura in metri
  const alta = (X, Z, orlo) => {
    const x = X + 0.08, z = Z + 0.36, l = Math.hypot(x, z), g = (Math.atan2(x, -z) + 0.28 * l) / PI2 * 11, s = 2 * (g - Math.floor(g)) - 1; // dalla chierica alla nuca solchi larghi, che sfumano nel corto
    const corto = (CORTO + 0.0045 * liscia(1.55, 0.7, l) - 0.0018 * (0.5 - 0.5 * Math.cos(s * Math.PI)) ** 3 * liscia(0.02, 0.30, l) * liscia(1.55, 0.95, l)) * tondo(orlo / 0.0045);
    const giri = Math.atan2(FULCRO[1] - Z, X - FULCRO[0]) / G, R = Math.hypot(X - FULCRO[0], Z - FULCRO[1]) + 0.022 * Math.sin(giri * 0.05 + 1); let i = 0; while (i < CIUFFO.length && CIUFFO[i].r < R) i++; if (!i || i === CIUFFO.length) return corto;
    const A = CIUFFO[i - 1], B = CIUFFO[i], m = (R - A.r) / (B.r - A.r), k = liscia(0, 1, m), t = (giri - misto(A.da, B.da, k)) / (misto(A.a, B.a, k) - misto(A.da, B.da, k)), h = t > -0.5 && t < 1 ? misto(A.alto(blocca(t)), B.alto(blocca(t)), k) : 0;
    const solco = i > 1 && i < CIUFFO.length - 1 ? SOLCO * (1 - Math.sqrt((2 * m - 1) ** 2 * 0.94 + 0.06)) ** 1.5 * liscia(0, 0.014, h) : 0;
    return -unisci(-corto, -(h - solco) * tondo(orlo / (0.0022 + 0.55 * h)), 0.004);
  };
  const punto = (a, k) => { // k: 0 alla cima, 1 all'attaccatura, oltre 1 s'infila sotto la pelle
    const fine = ATTACCO(a / G) * G, th = misto(0.03, fine, 1 - Math.max(0, 1 - k) ** 1.6), D = versoDi(a, th), r = esce(f, CAPO, D), h = k > 1 ? -0.005 : alta(th * Math.sin(a), th * Math.cos(a), (fine - th) * r);
    const su = Math.max(0, h - 0.007) * liscia(0.05, 0.75, D[2] / Math.max(0.3, Math.hypot(D[0], D[2])) * th); return { r, D, q: [CAPO[0] + D[0] * (r + h) - 0.12 * su, CAPO[1] + D[1] * (r + h) + 0.20 * su, CAPO[2] + D[2] * (r + h) + 0.34 * su] }; // il ciuffo si porta avanti e in alto
  };
  // colonne equidistanti lungo l'attaccatura, così il bordo è netto anche alle tempie; righe più fitte verso il bordo
  const orlo = Array.from({ length: 1441 }, (_, i) => { const D = versoDi(i * G / 4, ATTACCO(i / 4) * G), r = esce(f, CAPO, D); return D.map((x) => x * r); }), L = [0]; for (let i = 1; i <= 1440; i++) L.push(L[i - 1] + Math.hypot(...orlo[i].map((x, c) => x - orlo[i - 1][c])));
  const C = 300, R = 92, angolo = Array.from({ length: C }, (_, k) => { const q = L[1440] * k / C; let i = 1; while (L[i] < q) i++; return (i - 1 + (q - L[i - 1]) / (L[i] - L[i - 1])) * G / 4; }), dove = (k) => { const i = Math.floor(k), a = angolo[(i + C) % C], b = angolo[(i + 1 + C) % C]; return a + giro(b - a) * (k - i); };
  const p = [], n = [], rag = [], t = [], e = 0.6, riga = (i) => i / (R - 2);
  for (let i = 0; i < R; i++) for (let k = 0; k < C; k++) {
    const { q, D, r } = punto(dove(k), riga(i)), i1 = Math.min(R - 2, i + e), i0 = Math.max(0, i1 - 2 * e), u = punto(dove(k), riga(i1)).q.map((x, c) => x - punto(dove(k), riga(i0)).q[c]), v = punto(dove(k + e), riga(Math.min(i, R - 2))).q.map((x, c) => x - punto(dove(k - e), riga(Math.min(i, R - 2))).q[c]);
    p.push(...q); n.push(...uno(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])); rag.push(...q.map((x, c) => CAPO[c] + D[c] * (r - 0.006) - x)); // la strada per rientrare nel cranio
  }
  for (let i = 0; i + 1 < R; i++) for (let k = 0; k < C; k++) { const a = i * C + k, b = i * C + (k + 1) % C; t.push(a, a + C, b, b, a + C, b + C); }
  for (const v of [p, n, rag]) v.push(...[0, 1, 2].map((c) => { let s = 0; for (let k = 0; k < C; k++) s += v[k * 3 + c]; return s / C; })); for (let k = 0; k < C; k++) t.push(R * C, k, (k + 1) % C); // il tappo in cima
  return { p, n, rag, t };
}

// ================================================================ 5. cappuccio della F.05.1: resta quello del capo vero, cima piatta e visiera larga
// cresce di un quinto attorno al collo, poi si allarga solo dove la testa nuova lo toccherebbe e si accosta al viso lungo l'apertura
const PERNO = [0, 1.615, 0.015], CRESCE = 0.20;
// la scollatura si raccoglie attorno al mento: quota e di quanto si stringe verso la zip, che intanto sale fin lì
const STROZZA = curva([[1.575, 0], [1.600, 0.32], [1.620, 0.34], [1.640, 0.20], [1.660, 0.05], [1.680, 0]]);
const scollo = ([x, y, z]) => { const a = Math.abs(x), k = liscia(0.03, 0.08, z); return y < 1.48 || y > 1.68 ? [x, y, z] : [x * (1 - STROZZA(y) * liscia(0.115, 0.060, a) * k), y + 0.017 * liscia(1.48, 1.60, y) * liscia(1.68, 1.61, y) * liscia(0.080, 0.015, a) * k, z]; };
function cappuccio(a) {
  const C = TESTA.centro, v = a.pos.v, w = a.arr.v, N = a.nrm.v, qui = [], cresce = (v, i, s) => scollo([0, 1, 2].map((c) => PERNO[c] + (v[i * 4 + c] / 65535 * LATO + LO[c] - PERNO[c]) * (1 + CRESCE * s)));
  const P = Array.from({ length: a.pos.n }, (_, i) => { const p = cresce(v, i, v[i * 4 + 3] / 65535); if (p[1] > 1.48 && Math.abs(p[0]) < 0.17) qui.push(i); return p; }), dentro = new Set(qui);
  // un vertice per punto: i pezzi cuciti dividono la stessa posizione
  const nome = new Map(), di = new Map(); for (const i of qui) { const k = P[i].map((x) => Math.round(x * 2500)).join(); if (!nome.has(k)) nome.set(k, i); di.set(i, nome.get(k)); }
  const T = []; for (let i = 0; i < a.t.v.length; i += 3) { const q = [0, 1, 2].map((k) => a.t.v[i + k]); if (q.every((x) => dentro.has(x) && a.mi.v[x * 4] < 5)) T.push(...q.map((x) => di.get(x))); } // zip e cursore seguono, non decidono
  const conta = new Map(); for (let i = 0; i < T.length; i += 3) for (let k = 0; k < 3; k++) { const u = T[i + k], q = T[i + (k + 1) % 3], c = Math.min(u, q) * 1e6 + Math.max(u, q); if (u !== q) conta.set(c, (conta.get(c) ?? 0) + 1); }
  // via le grinze strette fra mandibola e nuca: da lì la stoffa scende liscia alle spalle
  const S = Float64Array.from(P.flat()), E = lati(T), molle = Float32Array.from(P, ([, y, z], i) => (dentro.has(i) ? 0.5 * liscia(1.575, 1.610, y) * liscia(1.750, 1.690, y) * liscia(0.060, 0.030, z) : 0)), prima = normali(P.flat(), T); for (let k = 0; k < 24; k++) passata(S, E, (i) => molle[i]);
  for (const i of qui) { const u = di.get(i) * 3; let d = 0; for (let c = 0; c < 3; c++) d += (S[u + c] - P[di.get(i)][c]) * prima[u + c]; for (let c = 0; c < 3; c++) S[i * 3 + c] = P[i][c] + d * prima[u + c]; } // solo in dentro e in fuori: le cuciture restano al loro posto
  // quanto spostare la stoffa lungo ogni raggio che parte dal centro della testa: una griglia di direzioni
  const NA = 144, NE = 72, passo = PI2 / NA, minimo = new Float64Array(NA * NE).fill(-9), tira = new Float64Array(NA * NE).fill(NaN), testa = (x, y, z) => conCollo(x, y, z, () => 0.076);
  const raggio = (p) => { const d = p.map((x, c) => x - C[c]), r = Math.hypot(...d), D = d.map((x) => x / r); return { r, D, u: (Math.atan2(D[0], D[2]) + Math.PI) / passo - 0.5, e: (Math.asin(D[1]) + Math.PI / 2) / passo - 0.5 }; }, cella = (u, e) => blocca(e, 0, NE - 1) * NA + ((u % NA) + NA) % NA;
  const prova = (p, cb) => { if (p[1] < 1.625) return; const { r, D, u, e } = raggio(p); cb(esce(testa, C, D) - r, u, e, D); };
  for (let i = 0; i < T.length; i += 3) for (const [x, y] of [[0.1, 0.1], [0.8, 0.1], [0.1, 0.8], [0.35, 0.35]]) prova([0, 1, 2].map((c) => S[T[i] * 3 + c] * (1 - x - y) + S[T[i + 1] * 3 + c] * x + S[T[i + 2] * 3 + c] * y), (d, u, e) => { for (const j of [0, 1]) for (const k of [0, 1]) { const c = cella(Math.floor(u) + j, Math.floor(e) + k); minimo[c] = Math.max(minimo[c], d + 0.0045); } });
  for (const [k, q] of conta) if (q === 1) for (const x of [0, 0.25, 0.5, 0.75]) prova(P[Math.floor(k / 1e6)].map((y, c) => misto(y, P[k % 1e6][c], x)), (d, u, e, D) => { const c = cella(Math.round(u), Math.round(e)), falda = liscia(0.30, 0.42, D[1]); tira[c] = Math.min(tira[c] || 9, Math.min(0, d + misto(0.0055, 0.013, falda))); }); // lungo le guance quasi a filo, la visiera resta un poco discosta
  let s = new Float64Array(NA * NE); for (let g = 0; g < 700; g++) { const q = s.slice(); for (let e = 0; e < NE; e++) for (let u = 0; u < NA; u++) { const c = e * NA + u, m = (s[cella(u - 1, e)] + s[cella(u + 1, e)] + s[cella(u, e - 1)] + s[cella(u, e + 1)]) / 4 * 0.996; q[c] = Math.max(minimo[c], g < 694 && !Number.isNaN(tira[c]) ? tira[c] : m); } s = q; }
  const campo = (u, e) => { const i = Math.floor(u), j = Math.floor(e); return misto(misto(s[cella(i, j)], s[cella(i + 1, j)], u - i), misto(s[cella(i, j + 1)], s[cella(i + 1, j + 1)], u - i), e - j); };
  const Q = P.map((p, i) => { if (!dentro.has(i)) return p; const q = Array.from(S.subarray(i * 3, i * 3 + 3)), { D, u, e } = raggio(q), k = campo(u, e) * liscia(1.590, 1.650, q[1]); return q.map((x, c) => x + D[c] * k); });
  // il cursore della zip è di metallo: non si deforma, si sposta e si inclina tutto intero, e segue la testa come il nastro che ha sotto
  const cursore = qui.filter((i) => a.mi.v[i * 4] === 6), nato = (v, i) => [0, 1, 2].map((c) => v[i * 4 + c] / 65535 * LATO + LO[c]), medio = (f) => cursore.reduce((s, i) => f(i).map((x, c) => s[c] + x / cursore.length), [0, 0, 0]);
  const g0 = medio((i) => nato(v, i)), g1 = medio((i) => Q[i]), peso = (i) => segue(v[i * 4 + 3] / 65535, Q[i][1]), m = medio((i) => [peso(i), 0, 0])[0]; let sn = 0, cs = 0, sp = 0, sy = 0; for (const i of cursore) { const p = nato(v, i), y = p[1] - g0[1], z = p[2] - g0[2], y1 = Q[i][1] - g1[1], z1 = Q[i][2] - g1[2]; sn += y * z1 - z * y1; cs += y * y1 + z * z1; sp += y * (peso(i) - m); sy += y * y; } const l = Math.hypot(sn, cs); sn /= l; cs /= l;
  const inclina = ([x, y, z]) => [x, y * cs - z * sn, y * sn + z * cs], posto = (p) => inclina(p.map((x, c) => x - g0[c])).map((x, c) => x + g1[c]), intero = cursore.map((i) => [i, posto(nato(v, i)), posto(nato(w, i)), inclina([N[i * 4], N[i * 4 + 1], N[i * 4 + 2]]), m + sp / sy * (nato(v, i)[1] - g0[1])]);
  // le normali girano di quanto è girata la stoffa: resta il dettaglio delle pieghe
  const dopo = normali(Q.flat(), T), metti = (v, i, q) => q.forEach((x, c) => { v[i * 4 + c] = Math.round(blocca((x - LO[c]) / LATO) * 65535); });
  for (const i of qui) {
    const g = v[i * 4 + 3] / 65535, u = di.get(i); metti(w, i, cresce(w, i, g).map((x, c) => x + Q[i][c] - P[i][c])); metti(v, i, Q[i]); v[i * 4 + 3] = Math.round(segue(g, Q[i][1]) * 65535); // il lembo ancora aperto si sposta con il suo punto cucito; tutto gira con il collo che copre
    uno(...[0, 1, 2].map((c) => N[i * 4 + c] / 32767 + dopo[u * 3 + c] - prima[u * 3 + c])).forEach((x, c) => { N[i * 4 + c] = Math.round(x * 32767); });
  }
  for (const [i, p, r, n, k] of intero) { metti(v, i, p); metti(w, i, r); v[i * 4 + 3] = Math.round(k * 65535); n.forEach((x, c) => { N[i * 4 + c] = x; }); }
}

// ================================================================ 6. ombre: del corpo su se stesso, e dei capi sul collo, sul volto e sulle mani
function ombre(B, H, capi) {
  const n = B.p.length / 3, P = (i) => [B.p[i * 3], B.p[i * 3 + 1], B.p[i * 3 + 2]], N = (i) => [B.n[i * 3], B.n[i * 3 + 1], B.n[i * 3 + 2]], E = lati(B.t);
  const zona = Array.from({ length: n }, (_, i) => { const [x, y] = P(i).map(Math.abs); return y > 1.50 && x < 0.15 ? liscia(1.50, 1.54, y) * liscia(0.15, 0.12, x) : x > 0.21 && y < 1.44 ? liscia(0.21, 0.23, x) * liscia(1.44, 1.42, y) : 0; }), qui = []; zona.forEach((z, i) => { if (z) qui.push(i); });
  const spiana = (v, giri) => { const q = Float64Array.from({ length: n * 3 }, (_, i) => (i % 3 ? 0 : v[i / 3])); for (let k = 0; k < giri; k++) passata(q, E, (i) => (zona[i] ? 0.5 : 0)); return Array.from(v, (_, i) => q[i * 3]); };
  { const capo = cielo([...B.p, ...H.p], [...B.t.filter((_, i, t) => B.p[t[i - i % 3] * 3 + 1] > 1.45), ...H.t.map((i) => i + n)]); // testa, collo, orecchie e capelli fra loro
    const v = new Array(n).fill(1); for (const i of qui) if (B.p[i * 3 + 1] > 1.5) v[i] = capo(P(i), N(i), { lungo: 0.10 }); const s = spiana(v, 2); for (const i of qui) if (B.p[i * 3 + 1] > 1.5) B.mi[i * 4] = misto(B.mi[i * 4], s[i], zona[i]);
    // i vertici affondati sotto un'altra ciocca prendono la luce dei vicini: il solco resta morbido, senza denti
    const ao = Float64Array.from(H.p, (_, i) => (i % 3 ? 0 : capo(H.p.slice(i, i + 3), H.n.slice(i, i + 3), { lungo: 0.05, raggi: 32 }))), sotto = ao.map((x) => (x < 0.12 ? 1 : 0)), e = lati(H.t);
    for (let k = 0; k < 8; k++) passata(ao, e, (i) => (sotto[i * 3] ? 1 : k < 3 ? 0.3 : 0)); H.ao = Array.from({ length: ao.length / 3 }, (_, i) => ao[i * 3]); }
  const vie = []; for (let i = 0; i < E.length; i += 2) if (zona[E[i]] || zona[E[i + 1]]) vie.push([E[i], E[i + 1], Math.hypot(...P(E[i]).map((x, c) => x - P(E[i + 1])[c]))]);
  capi.forEach((c, k) => {
    const tutto = cielo(c.p, c.t), v = new Array(n).fill(1), sotto = new Uint8Array(n), d = new Float64Array(n).fill(0.05);
    for (const i of qui) { const p = P(i), m = N(i); v[i] = tutto(p, m, { lungo: misto(0.16, 0.045, liscia(1.625, 1.650, p[1])) }); // sul volto conta solo la stoffa vicina
      sotto[i] = tutto(p, m, { raggi: 20, lungo: 0.026, apre: 0.6, stacco: -0.005 }) < 0.5 ? 1 : 0; } // si parte da sotto pelle: la stoffa può sfiorarla
    // distanza dall'orlo del capo camminando sulla pelle, positiva sotto la stoffa: lì il corpo rientra piano, appena fuori c'è l'ombra di contatto
    for (let g = 0; g < 16; g++) for (const [a, b, l] of vie) if (sotto[a] !== sotto[b]) { d[a] = Math.min(d[a], l / 2); d[b] = Math.min(d[b], l / 2); } else { d[a] = Math.min(d[a], d[b] + l); d[b] = Math.min(d[b], d[a] + l); }
    const luce = spiana(v, 2), riva = spiana(Array.from(d, (x, i) => (sotto[i] ? x : -x)), 3);
    for (const i of qui) {
      const [x, y] = P(i), volto = liscia(1.625, 1.650, y), testa = x * x < 0.0225 ? liscia(1.63, 1.60, y) : 1, r = riva[i], copre = (0.28 * liscia(-0.005, 0.002, r) + 0.72 * liscia(0, 0.035, r)) * testa;
      B.oa[i * 4 + k] = misto(B.oa[i * 4 + k], luce[i] ** misto(1.25, 0.6, volto) * (1 - 0.45 * Math.exp(Math.min(r, 0) / misto(0.018, 0.005, volto))), zona[i]); B.ca[i * 4 + k] = misto(B.ca[i * 4 + k], copre, zona[i]);
    }
  });
}

// ================================================================ lettura e scrittura: il formato è descritto in site/js/dati.js
const TIPI = { uint8: Uint8Array, int8: Int8Array, uint16: Uint16Array, int16: Int16Array };
function leggi(file) {
  const { meta, colonne, dati } = JSON.parse(readFileSync(file)); const b = inflateRawSync(Buffer.from(dati, 'base64')), a = {};
  for (const [nome, [tipo, n, c, da, byte]] of Object.entries(colonne)) {
    const v = new TIPI[tipo](n * c), passo = v.BYTES_PER_ELEMENT, q = b.subarray(da, da + byte);
    for (let k = 0; k < c; k++) { let s = 0; for (let i = 0; i < n; i++) { let d = 0; for (let j = 0; j < passo; j++) d |= q[j * n * c + k * n + i] << (8 * j); s = (s + d) | 0; v[i * c + k] = s; } }
    a[nome] = { v, n, c, tipo };
  }
  return { meta, a };
}
function scrivi(nome, { meta, a }) {
  const colonne = {}, pezzi = [], file = new URL(nome, MODELLI); let da = 0;
  for (const [nome, { v, n, c, tipo }] of Object.entries(a)) {
    const passo = v.BYTES_PER_ELEMENT, q = new Uint8Array(n * c * passo);
    for (let k = 0; k < c; k++) { let s = 0; for (let i = 0; i < n; i++) { const x = v[i * c + k], d = x - s; s = x; for (let j = 0; j < passo; j++) q[j * n * c + k * n + i] = (d >> (8 * j)) & 255; } }
    colonne[nome] = [tipo, n, c, da, q.length]; pezzi.push(q); da += q.length;
  }
  writeFileSync(file, JSON.stringify({ formato: 'zeroundici-modello-1', compressione: 'deflate-raw', meta, colonne, dati: deflateRawSync(Buffer.concat(pezzi), { level: 9 }).toString('base64') }));
  console.log(`${file.pathname}: ${(readFileSync(file).length / 1024).toFixed(0)} kB`);
}

// ================================================================ si comincia
const giacca = leggi(new URL('partenza/f051.json', import.meta.url)); cappuccio(giacca.a); scrivi('f051.json', giacca);
const { meta, a } = leggi(new URL('partenza/corpo.json', import.meta.url)), B = corpoMorbido({ a, meta }), base = B.w.length;
testaECollo(B); const testa = B.w.length; orecchie(B); const totale = B.w.length, H = capelli();
for (let i = base; i < totale; i++) { B.mi.push(1, i < testa ? 0 : 1, 0, 0); B.ca.push(0, 0, 0, 0); B.cb.push(0, 0, 0, 0); B.oa.push(1, 1, 1, 1); B.ob.push(1, 1, 1, 1); } // mi.y: le orecchie, che sotto il cappuccio rientrano
ombre(B, H, meta.cov.slice(0, 4).map((k) => { const { a } = leggi(new URL(`${k}.json`, MODELLI)), p = []; for (let i = 0; i < a.pos.n; i++) for (let c = 0; c < 3; c++) p.push(a.pos.v[i * 4 + c] / 65535 * LATO + LO[c]); return { p, t: Array.from(a.t.v) }; }));

const colonna = (tipo, c, x) => ({ v: TIPI[tipo].from(x), n: x.length / c, c, tipo }), byte = (v) => colonna('uint8', 4, v.map((x) => Math.round(blocca(x) * 255)));
const punti = (p, s) => colonna('uint16', 4, s.flatMap((q, i) => [...[0, 1, 2].map((c) => Math.round((p[i * 3 + c] - LO[c]) / LATO * 65535)), Math.round(blocca(q) * 65535)]));
const interi = (v, c, passo = 32) => colonna('int16', c, v.map((x) => Math.min(32767, Math.round(blocca(x, -1, 1) * 32767 / passo) * passo))); // un passo largo si comprime meglio, e l'occhio non lo vede
const RIENTRA = 0.06; // quanto vale 1 nella colonna h_rag, in metri
delete meta.bl; delete meta.raggio; Object.assign(meta, { cima: Math.max(...H.p.filter((_, i) => i % 3 === 1)), centro: TESTA.centro, occhi: OCCHI, rientra: RIENTRA });
scrivi('corpo.json', { meta, a: {
  pos: punti(B.p, B.w), nrm: interi(B.n, 3), mi: byte(B.mi), ca: byte(B.ca), cb: byte(B.cb), oa: byte(B.oa), ob: byte(B.ob), t: colonna('uint16', 3, B.t),
  h_pos: punti(H.p, H.ao), h_nrm: interi(H.n, 3), h_rag: interi(H.rag.map((x) => x / RIENTRA), 3, 128), h_t: colonna('uint16', 3, H.t),
} });
console.log(`corpo ${base} vertici, testa e collo ${totale - base}, capelli ${H.p.length / 3}; cima dei capelli ${meta.cima.toFixed(3)} m`);
