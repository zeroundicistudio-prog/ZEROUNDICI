import * as THREE from '../vendor/three.palco.js';

// Il simbolo 0-1-1 in rilievo, tagliato a fette orizzontali.
// Proporzioni prese dal logo: campo con anello scavato, disco al centro, due aste.
export const SIMBOLO = { rapporto: 1389 / 668, campo: [0, 0.6315], anello: [0.0630, 0.5600], disco: [0.1560, 0.4690], aste: [[0.7220, 0.8160], [0.9080, 1]] };

export function geometriaSimbolo(larghezza, spessore, fette = 18, passi = 7) {
  const H = 1 / SIMBOLO.rapporto; // altezza in unità di larghezza
  const cx = (SIMBOLO.anello[0] + SIMBOLO.anello[1]) / 2;
  const R = (SIMBOLO.anello[1] - SIMBOLO.anello[0]) / 2;
  const r = (SIMBOLO.disco[1] - SIMBOLO.disco[0]) / 2;
  const mezzo = (raggio, y) => Math.sqrt(Math.max(0, raggio * raggio - y * y));
  const pos = [], nor = [], fet = [], idx = [];
  const L = larghezza, D = spessore;
  const X = (x) => (x - 0.5) * L;

  const vertice = (x, y, z, nx, ny, nz, f) => {
    pos.push(X(x), y * L, z * D); nor.push(nx, ny, nz); fet.push(f[0], f[1], f[2], f[3]);
    return pos.length / 3 - 1;
  };
  const quadro = (a, b, c, d) => idx.push(a, b, c, a, c, d);

  // striscia fra x0(y) e x1(y) da ya a yb: faccia, fianchi, testa e piede
  const striscia = (x0, x1, ya, yb, n, f) => {
    let p = null;
    const e = 1e-4;
    const quote = [ya, yb];
    // dove il cerchio si chiude i passi si infittiscono: suddivisione per angolo, non per altezza
    for (const raggio of [R, r]) for (let k = 0; k <= 180; k++) quote.push(raggio * Math.sin((k / 180 - 0.5) * Math.PI));
    const livelli = n > 1 ? quote.filter((y) => y >= ya && y <= yb).sort((a, b) => a - b).filter((y, i, l) => !i || y - l[i - 1] > 1e-6) : [ya, yb];
    for (const y of livelli) {
      const a = x0(y), b = Math.max(x1(y), a);
      const da = (x0(Math.min(yb, y + e)) - x0(Math.max(ya, y - e))) / (Math.min(yb, y + e) - Math.max(ya, y - e));
      const db = (x1(Math.min(yb, y + e)) - x1(Math.max(ya, y - e))) / (Math.min(yb, y + e) - Math.max(ya, y - e));
      const la = Math.hypot(1, da), lb = Math.hypot(1, db);
      const q = [
        vertice(a, y, 1, 0, 0, 1, f), vertice(b, y, 1, 0, 0, 1, f),
        vertice(a, y, 0, -1 / la, da / la, 0, f), vertice(a, y, 1, -1 / la, da / la, 0, f),
        vertice(b, y, 1, 1 / lb, -db / lb, 0, f), vertice(b, y, 0, 1 / lb, -db / lb, 0, f),
      ];
      if (p) {
        quadro(p[0], p[1], q[1], q[0]);
        quadro(p[2], p[3], q[3], q[2]);
        quadro(p[4], p[5], q[5], q[4]);
      }
      p = q;
    }
    for (const [y, s] of [[ya, -1], [yb, 1]]) {
      const a = x0(y), b = Math.max(x1(y), a);
      const v = [vertice(a, y, 0, 0, s, 0, f), vertice(b, y, 0, 0, s, 0, f), vertice(b, y, 1, 0, s, 0, f), vertice(a, y, 1, 0, s, 0, f)];
      if (s > 0) quadro(v[3], v[2], v[1], v[0]); else quadro(v[0], v[1], v[2], v[3]);
    }
  };

  for (let i = 0; i < fette; i++) {
    const ya = -H / 2 + (H * i) / fette, yb = -H / 2 + (H * (i + 1)) / fette;
    const f = (lettera, x) => [i, lettera, X(x), ((ya + yb) / 2) * L];
    striscia(() => SIMBOLO.campo[0], (y) => cx - mezzo(R, y), ya, yb, passi, f(0, 0.05));
    striscia((y) => cx + mezzo(R, y), () => SIMBOLO.campo[1], ya, yb, passi, f(0, 0.58));
    const yd = Math.max(ya, -r), yu = Math.min(yb, r);
    if (yu > yd + 1e-5) striscia((y) => cx - mezzo(r, y), (y) => cx + mezzo(r, y), yd, yu, passi, f(1, cx));
    SIMBOLO.aste.forEach(([a, b], k) => striscia(() => a, () => b, ya, yb, 1, f(2 + k, (a + b) / 2)));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('fetta', new THREE.Float32BufferAttribute(fet, 4));
  g.setIndex(idx);
  return g;
}
