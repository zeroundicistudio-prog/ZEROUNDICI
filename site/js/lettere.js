import * as THREE from '../vendor/three.palco.js';

// Il simbolo 011 in rilievo, largo uno e spesso uno. Proporzioni prese dal logo: campo con anello scavato, disco al centro, due aste.
const ALTO = 668 / 1389, CAMPO = [0, 0.6312], ANELLO = [0.0636, 0.5603], DISCO = [0.1551, 0.4689], ASTE = [[0.7227, 0.8162], [0.9078, 1]];
export const FINE = [0, CAMPO[1], ASTE[0][1], ASTE[1][1]].map((x) => x + 1e-4); // dove finisce ogni cifra

// L'ombra vuole anche i fianchi. Il simbolo no: visti di scorcio, illuminati come la faccia, ne smusserebbero gli angoli.
export function geometriaSimbolo(fianchi) {
  const cx = (ANELLO[0] + ANELLO[1]) / 2, R = (ANELLO[1] - ANELLO[0]) / 2, r = (DISCO[1] - DISCO[0]) / 2; const mezzo = (raggio, y) => Math.sqrt(Math.max(0, raggio * raggio - y * y));
  const pos = [], nor = [], idx = [];
  const vertice = (x, y, z, nx, ny, nz) => { pos.push(x - 0.5, y, z); nor.push(nx, ny, nz); return pos.length / 3 - 1; };
  const quadro = (a, b, c, d) => idx.push(a, b, c, a, c, d);

  // corpo fra x0(y) e x1(y), da ya a yb: faccia, fianchi, testa e piede
  const corpo = (x0, x1, ya, yb, tondo = true) => {
    const e = 1e-4, quote = [ya, yb]; let p = null;
    // dove il cerchio si chiude i passi si infittiscono: suddivisione per angolo, non per altezza
    if (tondo) for (const raggio of [R, r]) for (let k = 0; k <= 180; k++) quote.push(raggio * Math.sin((k / 180 - 0.5) * Math.PI));
    for (const y of quote.filter((q) => q >= ya && q <= yb).sort((u, v) => u - v).filter((q, i, l) => !i || q - l[i - 1] > 1e-6)) {
      const a = x0(y), b = Math.max(x1(y), a), su = Math.min(yb, y + e), giu = Math.max(ya, y - e); const da = (x0(su) - x0(giu)) / (su - giu), db = (x1(su) - x1(giu)) / (su - giu), la = Math.hypot(1, da), lb = Math.hypot(1, db);
      const q = [vertice(a, y, 1, 0, 0, 1), vertice(b, y, 1, 0, 0, 1)]; if (p) quadro(p[0], p[1], q[1], q[0]);
      if (fianchi) {
        q.push(vertice(a, y, 0, -1 / la, da / la, 0), vertice(a, y, 1, -1 / la, da / la, 0), vertice(b, y, 1, 1 / lb, -db / lb, 0), vertice(b, y, 0, 1 / lb, -db / lb, 0));
        if (p) { quadro(p[2], p[3], q[3], q[2]); quadro(p[4], p[5], q[5], q[4]); }
      }
      p = q;
    }
    if (fianchi) for (const [y, s] of [[ya, -1], [yb, 1]]) {
      const a = x0(y), b = Math.max(x1(y), a); const v = [vertice(a, y, 0, 0, s, 0), vertice(b, y, 0, 0, s, 0), vertice(b, y, 1, 0, s, 0), vertice(a, y, 1, 0, s, 0)];
      if (s > 0) quadro(v[3], v[2], v[1], v[0]); else quadro(v[0], v[1], v[2], v[3]);
    }
  };
  const H = ALTO / 2;
  corpo(() => CAMPO[0], (y) => cx - mezzo(R, y), -H, H); corpo((y) => cx + mezzo(R, y), () => CAMPO[1], -H, H); corpo((y) => cx - mezzo(r, y), (y) => cx + mezzo(r, y), -r, r);
  for (const [a, b] of ASTE) corpo(() => a, () => b, -H, H, false);

  const g = new THREE.BufferGeometry(); for (const [nome, dati] of [['position', pos], ['normal', nor]]) g.setAttribute(nome, new THREE.Float32BufferAttribute(dati, 3));
  g.setIndex(idx); return g;
}
