// Il volo dei pezzi. Ognuno resta un foglio piatto: si stacca dalla parete, passa dietro la figura o le gira attorno di lato,
// mai davanti al viso; arrivato accanto al suo posto si avvolge sul corpo.
import { LATO, LO } from './materiali.js';

const blocca = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const dolce = (t) => { t = blocca(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const scala = (v, k) => v.map((x) => x * k), somma = (a, b, k = 1) => a.map((x, i) => x + b[i] * k), punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const versore = (v) => scala(v, 1 / (Math.hypot(...v) || 1)), croce = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// orientamenti come quaternioni [x, y, z, w]
const attorno = (asse, a) => { const q = [0, 0, 0, Math.cos(a / 2)]; q[asse] = Math.sin(a / 2); return q; };
const per = ([a, b, c, d], [x, y, z, w]) => [d * x + a * w + b * z - c * y, d * y - a * z + b * w + c * x, d * z + a * y - b * x + c * w, d * w - a * x - b * y - c * z];
const parte = (q, k) => { const [x, y, z, w] = q[3] < 0 ? scala(q, -1) : q, s = Math.hypot(x, y, z), a = Math.atan2(s, w) * k, f = s > 1e-6 ? Math.sin(a) / s : k; return [x * f, y * f, z * f, Math.cos(a)]; }; // solo una parte k della rotazione
const daAssi = ([a, b, c], [d, e, f], [g, h, i]) => { // colonne X, Y, N
  const t = a + e + i; if (t > 0) { const s = 2 * Math.sqrt(1 + t); return [(f - h) / s, (g - c) / s, (b - d) / s, s / 4]; }
  if (a > e && a > i) { const s = 2 * Math.sqrt(1 + a - e - i); return [s / 4, (d + b) / s, (g + c) / s, (f - h) / s]; }
  if (e > i) { const s = 2 * Math.sqrt(1 + e - a - i); return [(d + b) / s, s / 4, (h + f) / s, (g - c) / s]; }
  const s = 2 * Math.sqrt(1 + i - a - e); return [(g + c) / s, (h + f) / s, s / 4, (b - d) / s];
};

// i tempi, in parti del viaggio. strada: quando arriva; posa, forma, avvolge: [inizio, durata] di quando si appoggia, prende la forma del capo, si chiude sul corpo
// stacco: da quanto lontano si appoggia (metri); ritardo: di quanto la coda del foglio si piega dietro la punta
const TEMPI = {
  foglio: { strada: 0.8, posa: [0.62, 0.38], forma: [0.3, 0.4], avvolge: [0.58, 0.42], stacco: 0.22, inclina: [0.3, 0.6], ritardo: 0.055 },
  davanti: { strada: 0.79, posa: [0.63, 0.2], forma: [0.38, 0.23], avvolge: [0.6, 0.25], stacco: 0.36, inclina: [0.3, 0.6], ritardo: 0.055 }, // si chiudono come una giacca, dai lati e un po' dal basso
  dietro: { strada: 0.8, posa: [0.62, 0.38], forma: [0.3, 0.4], avvolge: [0.58, 0.42], stacco: 0.22, inclina: [0.3, 0.6], ritardo: 0.01 },
  nastro: { strada: 0.8, posa: [0.62, 0.38], forma: [0.3, 0.4], avvolge: [0.58, 0.42], stacco: 0.14, inclina: [0.3, 0.6], ritardo: 0.055 },
  anello: { strada: 0.6, posa: [0.58, 0.3], forma: [0.3, 0.4], culla: [0.42, 0.26, 0.62], avvolge: [0.74, 0.26], stacco: 0.3, inclina: [0.3, 0.6], ritardo: 0.03 }, // fondo e cintura: si curvano dietro la figura, le passano attorno e si chiudono
  colletto: { strada: 0.5, posa: [0.38, 0.2], forma: [0.1, 0.37], avvolge: [0.56, 0.2], stacco: 0.39, inclina: [0.3, 0.6], ritardo: 0.03 }, // si appoggia sulla nuca, poi si chiude
  cappuccio: { strada: 0.7, posa: [0.7, 0.3], forma: [0.78, 0.22], avvolge: [0.58, 0.42], stacco: 0.34, inclina: [0.62, 0.38], volta: 0.4, ritardo: 0.02 }, // le due metà arrivano piatte dietro la nuca, di faccia, e si voltano e si piegano solo lì
};

// dove arriva ogni pezzo: centro, piano su cui è steso, curvatura con cui avvolge il corpo
export function arrivi({ pannelli, uvlo, uvs }, specchi, a, abbassa) {
  const { v: arr, n } = a.arr, { v: uv } = a.uv, { v: mi } = a.mi, punti = pannelli.map(() => []), quanti = pannelli.map(() => 0), buono = (i) => mi[i * 4] !== 5 && mi[i * 4] !== 6; // la zip segue il davanti
  for (let i = 0; i < n; i++) if (buono(i)) quanti[mi[i * 4 + 1]]++;
  const salto = quanti.map((x) => Math.ceil(x / 400)), conta = pannelli.map(() => 0); // qualche centinaio di punti per pezzo basta
  for (let i = 0; i < n; i++) {
    const k = mi[i * 4 + 1]; if (!buono(i) || conta[k]++ % salto[k]) continue;
    const p = [0, 1, 2].map((c) => arr[i * 4 + c] / 65535 * LATO + LO[c]); abbassa(p); punti[k].push([uv[i * 2] / 65535 * uvs + uvlo[0], uv[i * 2 + 1] / 65535 * uvs + uvlo[1], ...p]);
  }
  return pannelli.map(({ nome, lo, hi }, k) => {
    const cy = (lo[1] + hi[1]) / 2, w = hi[0] - lo[0], h = hi[1] - lo[1], sp = specchi[k] ? -1 : 1, nastro = h < 0.1, cappuccio = nome.startsWith('cappuccio');
    // piano medio della fascia attorno a cx, ai minimi quadrati: posizione = C + Ax x + Ay y. X e Y sul foglio visto dal dritto, N verso fuori
    const piano = (cx, largo) => {
      const s = new Float64Array(15); for (const [x, y, ...p] of punti[k]) { const X = x - cx, Y = y - cy; if (Math.abs(X) < largo) [1, X, Y, X * X, X * Y, Y * Y, ...p, ...scala(p, X), ...scala(p, Y)].forEach((v, i) => { s[i] += v; }); }
      const [n, x, y, xx, xy, yy] = s, m = [xx * yy - xy * xy, xy * y - x * yy, x * xy - xx * y, n * yy - y * y, x * y - n * xy, n * xx - x * x], det = n * m[0] + x * m[1] + y * m[2], riga = (i, j, l) => [0, 1, 2].map((c) => (s[6 + c] * i + s[9 + c] * j + s[12 + c] * l) / det);
      const C = riga(m[0], m[1], m[2]), Ax = riga(m[1], m[3], m[4]), Y = versore(riga(m[2], m[4], m[5])), X = scala(versore(somma(Ax, Y, -punto(Ax, Y))), sp); return { cx, C, X, Y, N: croce(X, Y) };
    };
    let p = piano((lo[0] + hi[0]) / 2, 0.16 * w); if (nome === 'collo') for (let i = 2; i < 11; i++) { const q = piano(lo[0] + w * i / 12, 0.08 * w); if (q.N[2] < p.N[2]) p = q; } // il colletto si apre dalla nuca
    const { cx, C, X, Y, N } = p, gira = Math.atan2(N[0], N[2]), modo = cappuccio || Math.abs(gira) > 1.9 ? 'dietro' : Math.abs(gira) > 0.85 ? 'lato' : 'davanti';
    // il raggio su cui il foglio si chiude: quello che meglio ripete la riga di mezzo
    let curva = 1e-3, meglio = Infinity; const riga = punti[k].filter((q, i) => i % 3 === 0 && Math.abs(q[1] - cy) < 0.3 * h).map(([x, , ...q]) => { const d = somma(q, C, -1); return [(x - cx) * sp, punto(d, X), punto(d, N)]; });
    for (let i = 0; !cappuccio && i <= 50; i++) {
      const g = Math.max(1e-3, i / 50 * 2.05 * Math.PI / w); let e = 0, m = 0; for (const [t, , z] of riga) m += (z - (Math.cos(g * t) - 1) / g) / riga.length;
      for (const [t, u, z] of riga) e += (u - Math.sin(g * t) / g) ** 2 + (z - m - (Math.cos(g * t) - 1) / g) ** 2; if (e < meglio) { meglio = e; curva = g; }
    }
    // un anello è simmetrico: sulla parete si può mostrare a rovescio, così arriva dietro la figura senza voltarsi
    const anello = nastro && modo === 'dietro', v = anello ? -1 : 1, lato = Math.sign(Math.round(C[0] * 20));
    const tipo = cappuccio ? 'cappuccio' : nome === 'collo' ? 'colletto' : anello ? 'anello' : nastro ? 'nastro' : modo === 'lato' ? 'foglio' : modo, da = { cappuccio: [lato * 0.35, -0.12, -1], colletto: [0, 0, -1], davanti: [lato * 0.61, -0.5, 1] }[tipo] ?? [N[0], N[1] + (modo === 'dietro' ? 0.3 : 0), N[2]];
    return { nome, cx, cy, w, h, appeso: sp * (anello ? lo[0] + hi[0] - cx : cx), verso: sp * v, nastro, anello, C, N, curva: curva * v, modo, q: daAssi(scala(X, v), Y, scala(N, v)), da: versore(da), ...TEMPI[tipo] };
  });
}

// chiude la strada nel punto d'arrivo e dà a ogni tappa il suo momento, secondo quanto è lontana
function tragitto(tappe, E, W, da, arrivo) {
  tappe.push([...E, arrivo, 0]); let t = 0; const nodi = tappe.map((q, i) => { const o = tappe[i - 1]; return o ? t += Math.hypot(q[0] - o[0], q[1] - o[1], q[2] - o[2]) + 0.12 * Math.hypot(q[3] - o[3], q[4] - o[4]) : 0; });
  return { tappe, nodi: nodi.map((x) => x / t), da, E, W, base: attorno(1, arrivo) };
}

// le tappe di un pezzo: x, y, z, imbardata, giro nel proprio piano
function rotta(p, muro, misura, zeta, angolo) {
  const c = Math.cos(angolo), s = Math.sin(angolo), mondo = ([x, y, z]) => [x * c + z * s, y, z * c - x * s], da = mondo(p.da), N = mondo(p.N), E = somma(mondo(p.C), da, p.stacco), W = [...muro, zeta], tappe = [[...W, 0, 0]];
  const senso = Math.sign(E[0] - W[0]) || 1, verso = (k) => [W[0] + (E[0] - W[0]) * k, W[1] + (E[1] - W[1]) * k], mezzo = p.w / 2 * Math.max(misura, 0.7); let arrivo = p.anello ? 0 : Math.atan2(N[0], N[2]) * (p.volta ?? 1);
  if (p.anello) for (const k of [0.25, 0.7]) tappe.push([...verso(k), -0.44, 0, 0]);
  else if (p.modo === 'dietro') { // si volta appena staccato, dove c'è spazio, poi scende dietro la figura
    if (Math.abs(arrivo) > 1.2 && arrivo * senso < 0) arrivo += 2 * Math.PI * senso;
    for (const [k, g] of [[0.16, 0.42], [0.4, 0.9]]) tappe.push([...verso(k), Math.max(-0.3, zeta + mezzo + 0.02), arrivo * g, 0]);
  } else {
    const lato = p.modo === 'davanti' && Math.abs(W[0]) > 0.42 ? Math.sign(W[0]) : Math.sign(Math.round(E[0] * 20)) || Math.sign(W[0]) || 1, ruota = p.nastro && p.modo === 'davanti' ? 0 : 1; // da che parte gira; un nastro passa in verticale
    const largo = E[1] > 1.55 ? 0.34 : E[1] > 1.12 ? 0.58 : 0.76, quota = E[1] - (p.modo === 'davanti' ? 0.05 : 0);
    if (p.nastro && p.modo === 'davanti' && W[0] * lato > 0.42) { tappe.push([W[0], W[1] + (E[1] - W[1]) * 0.12, 0.3, 0, 0]); return tragitto(tappe, E, W, da, arrivo); } // la cintura esce dalla parete e scivola davanti alle gambe
    if (W[0] * lato <= largo + 0.2) { if (W[0] * lato < 0) tappe.push([0, quota, -0.44, 0, 0]); tappe.push([lato * largo, quota, Math.max(-0.36, zeta + mezzo * 0.72 * ruota + 0.02), lato * 0.8 * ruota, (1 - ruota) * 1.35 * lato]); }
    if (p.modo === 'davanti') tappe.push([lato * (largo + 0.1), quota, 0.32, lato * 1.28 * ruota, (1 - ruota) * 1.5 * lato]);
  }
  return tragitto(tappe, E, W, da, arrivo);
}

// una curva dolce per tutte le tappe, senza mai superarle
function curva({ tappe: P, nodi: T }, u) {
  const n = P.length - 1; let i = 0; while (i < n - 1 && u > T[i + 1]) i++; const d = T[i + 1] - T[i], t = (u - T[i]) / d, a = t * t * (3 - 2 * t), b = t * (1 - t) * (1 - t) * d, e = t * t * (t - 1) * d;
  return P[0].map((_, c) => {
    const corda = (j) => (P[j + 1][c] - P[j][c]) / (T[j + 1] - T[j]), pende = (j) => { if (j === 0) return corda(0); if (j === n) return corda(n - 1); const x = corda(j - 1), y = corda(j); return x * y <= 0 ? 0 : 2 * x * y / (x + y); };
    return P[i][c] * (1 - a) + P[i + 1][c] * a + b * pende(i) + e * pende(i + 1);
  });
}

// scrive la posa di ogni pezzo: posizione e scala, poi l'orientamento di coda, centro e punta. Un foglio si flette ma non si allunga: la posizione è una sola
export function vola(pezzi, muri, misura, zeta, angolo, volo, { pose, stato }) {
  pezzi.forEach((p, k) => {
    const { x, y, z: turno } = muri[k], muro = [x + misura * p.appeso, y + misura * p.cy], r = blocca(volo * 1.6 - turno * 0.6), via = rotta(p, muro, misura, zeta, angolo), quando = ([da, dura]) => dolce((r - da) / dura);
    const [a, b, c, d] = via.base, resto = per([-a, -b, -c, d], per(attorno(1, angolo), p.q)); // quanto il foglio si inclina ancora per posarsi
    const posa = p.stacco * quando(p.posa), dove = curva(via, dolce(r / p.strada)), grande = misura + (1 - misura) * dolce(r / 0.6); let sporge = 0;
    for (let i = 0; i < 3; i++) {
      const t = blocca(r * (1 + 2 * p.ritardo) - p.ritardo * (2 - i)), [, , , gira, piano] = curva(via, dolce(t / p.strada)), q = per(per(attorno(1, gira), attorno(2, piano)), parte(resto, dolce((t - p.inclina[0]) / p.inclina[1])));
      pose.set(q, k * 16 + 4 + i * 4); sporge = Math.max(sporge, Math.abs(q[0] * q[2] - q[3] * q[1]) * p.w + Math.abs(q[1] * q[2] + q[3] * q[0]) * p.h);
    }
    const [px, py, pz] = via.da.map((x, i) => dove[i] - x * posa); pose.set([px, py, Math.max(pz, zeta + sporge * grande), grande], k * 16); // il bordo non entra mai nella parete
    const dx = via.E[0] - via.W[0], dy = via.E[1] - via.W[1], l = Math.hypot(dx, dy) || 1, mezzo = (Math.abs(dx) * p.w + Math.abs(dy) * p.h) / 2 / l;
    stato.set([dx / l / mezzo, dy / l / mezzo, p.culla ? p.culla[2] * quando(p.culla) + (1 - p.culla[2]) * quando(p.avvolge) : quando(p.avvolge), quando(p.forma)], k * 4);
  });
}
