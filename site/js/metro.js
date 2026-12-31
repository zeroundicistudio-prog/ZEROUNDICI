import * as THREE from '../vendor/three.palco.js';
import { matMetro, LO, LATO } from './materiali.js';
import { TONI } from './catalogo.js';

// Il metro da sarto. Non è un disegno: taglia il capo indossato alla quota giusta e ci passa attorno teso.
// Il numero dove si chiude è la misura scelta. È rosso sui tessuti chiari, chiaro su quelli scuri.

const LARGO = 0.021; // nastro alto 21 mm
const quota = (v, i, c) => (v[i * 4 + c] / 65535) * LATO + LO[c];

// involucro convesso di punti [x, z], in senso antiorario
function involucro(p) {
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const giro = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const meta = (q) => { const r = []; for (const x of q) { while (r.length > 1 && giro(r[r.length - 2], r[r.length - 1], x) <= 0) r.pop(); r.push(x); } r.pop(); return r; };
  return [...meta(p), ...meta([...p].reverse())];
}

// punti equidistanti lungo una spezzata (chiusa o aperta), poi smussati
function ricampiona(p, n, chiusa) {
  const q = chiusa ? [...p, p[0]] : p; const L = [0];
  for (let i = 1; i < q.length; i++) L.push(L[i - 1] + Math.hypot(...q[i].map((x, c) => x - q[i - 1][c])));
  const tot = L[L.length - 1]; const r = []; let j = 0;
  for (let i = 0; i < n; i++) {
    const s = (tot * i) / (chiusa ? n : n - 1); while (j < L.length - 2 && L[j + 1] < s) j++;
    const t = (s - L[j]) / Math.max(L[j + 1] - L[j], 1e-9); r.push(q[j].map((x, c) => x + (q[j + 1][c] - x) * t));
  }
  return r;
}
function smussa(p, giri, chiusa) {
  const n = p.length;
  for (let g = 0; g < giri; g++) p = p.map((a, i) => { if (!chiusa && (i === 0 || i === n - 1)) return a; const b = p[(i + n - 1) % n], c = p[(i + 1) % n]; return a.map((x, k) => x * 0.5 + (b[k] + c[k]) * 0.25); });
  return p;
}

// il nastro disegnato: una tacca al centimetro, il numero ogni dieci
function nastro(fondo, segni) {
  const c = document.createElement('canvas'); c.width = 4096; c.height = 64; const x = c.getContext('2d'); const cm = 4096 / 220;
  x.fillStyle = fondo; x.fillRect(0, 0, 4096, 64); x.fillStyle = segni;
  for (let i = 0; i < 220; i++) { const h = i % 10 === 0 ? 64 : i % 5 === 0 ? 30 : 18; x.fillRect(i * cm - 1.4, 0, 2.8, h); }
  x.textBaseline = 'middle'; x.font = '600 46px Inter, system-ui, sans-serif';
  for (let i = 10; i < 220; i += 10) { x.save(); x.translate(i * cm + 7, 38); x.scale(cm / 30, 1); x.fillText(String(i), 0, 0); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.ClampToEdgeWrapping; t.generateMipmaps = true; return t;
}

export class Metro {
  constructor(palco) {
    this.p = palco; this.nome = null; this.prossimo = null; this.corsa = 0; this.punti = []; this.fianco = 0.62;
    const g = new THREE.BufferGeometry(); const N = (this.N = 144);
    this.pos = new THREE.BufferAttribute(new Float32Array(N * 6), 3); this.nrm = new THREE.BufferAttribute(new Float32Array(N * 6), 3); this.uv = new THREE.BufferAttribute(new Float32Array(N * 4), 2);
    const idx = []; for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nrm); g.setAttribute('uv', this.uv); g.setIndex(idx);
    this.nastri = {}; this.u = { uNastro: { value: null }, uCorsa: { value: 0 }, uSegue: { value: 1 }, uLungo: { value: 1 } };
    this.maglia = new THREE.Mesh(g, matMetro(palco.u, this.u)); this.maglia.frustumCulled = false; this.maglia.visible = false; this.maglia.renderOrder = 2;
    palco.uomo.add(this.maglia);
  }

  // quanto lontano dall'uomo sta il metro dell'altezza, in metri: lo decide lo spazio fra la mano e i comandi
  accosta(x) { if (Math.abs(x - this.fianco) < 0.002) return; this.fianco = x; if (this.nome === 'altezza') this.traccia(); }

  mostra(nome, cm) {
    const filo = TONI[this.p.tono].filo; if (this.filo !== filo) { this.filo = filo; this.u.uNastro.value = this.nastri[filo] ??= filo === '#6A070E' ? nastro(filo, '#FFFFFF') : nastro(filo, '#1E1E1E'); }
    if (cm) this.cm = cm; if (nome === this.nome && !this.prossimo) this.u.uLungo.value = this.cm; else this.prossimo = { nome };
  }

  // tutti i punti in cui i capi attraversano la quota y
  #fetta(y, { braccia = false, largo = 0.30 } = {}) {
    const fuori = []; const P = this.p;
    const passa = (geo, salta, lim) => {
      const v = geo.getAttribute('pos').array, t = geo.index.array, mi = geo.getAttribute('mi').array; const h = ((y - LO[1]) / LATO) * 65535;
      for (let i = 0; i < t.length; i += 3) {
        const a = t[i], b = t[i + 1], c = t[i + 2]; const ya = v[a * 4 + 1] - h, yb = v[b * 4 + 1] - h, yc = v[c * 4 + 1] - h;
        if ((ya > 0 && yb > 0 && yc > 0) || (ya < 0 && yb < 0 && yc < 0)) continue; if (salta && salta(mi[a * 4 + 1])) continue;
        for (const [m, n, ym, yn] of [[a, b, ya, yb], [b, c, yb, yc], [c, a, yc, ya]]) {
          if (ym * yn >= 0) continue; const k = ym / (ym - yn); const x = quota(v, m, 0) * (1 - k) + quota(v, n, 0) * k; if (Math.abs(x) > lim) continue;
          fuori.push([x, quota(v, m, 2) * (1 - k) + quota(v, n, 2) * k]);
        }
      }
    };
    for (const slot of ['sopra', 'sotto']) {
      const c = P.capi[P.look[slot]]; if (!c || c.presenza < 0.9) continue;
      passa(c.maglia.geometry, braccia ? null : (k) => /^(manica|polso)/.test(c.pannelli[k]?.nome ?? ''), largo);
    }
    if (fuori.length < 30) passa((braccia ? P.pelle : P.intimo).geometry, null, largo); // senza capi si misura il busto nudo
    return fuori;
  }

  // la superficie più vicina a chi guarda, attorno a (x, y)
  #davanti(punti, braccio) {
    const P = this.p; const geo = [P.pelle.geometry]; for (const s of ['sopra', 'sotto']) { const c = P.capi[P.look[s]]; if (c && c.presenza > 0.9) geo.push(c.maglia.geometry); }
    const z = new Float32Array(punti.length).fill(-9); const r2 = 0.013 ** 2;
    for (const g of geo) { const v = g.getAttribute('pos').array; for (let i = 0; i < v.length / 4; i++) { const x = quota(v, i, 0), y = quota(v, i, 1); for (let j = 0; j < punti.length; j++) { const dx = x - punti[j][0], dy = y - punti[j][1]; if (dx * dx + dy * dy < r2) { const q = quota(v, i, 2); if (q > z[j]) z[j] = q; } } } }
    let ultimo = 0.05; return punti.map((p, i) => { if (z[i] > -5) ultimo = z[i]; return [p[0], p[1], ultimo + (braccio ? 0.006 : 0.008)]; });
  }

  #percorso(nome) {
    const J = this.p.metaCorpo.articolazioni; const anello = (y, o) => {
      const h = involucro(this.#fetta(y, o)); if (h.length < 3) return null; const c = h.reduce((s, q) => [s[0] + q[0] / h.length, s[1] + q[1] / h.length], [0, 0]);
      // si parte da davanti, al centro
      const r = ricampiona(h, 160, true).map(([x, z]) => { const l = Math.hypot(x - c[0], z - c[1]); const k = 1 + 0.007 / l; return [c[0] + (x - c[0]) * k, y, c[1] + (z - c[1]) * k]; });
      let i0 = 0; r.forEach((q, i) => { if (q[2] > c[1] && Math.abs(q[0]) < Math.abs(r[i0][0]) + (r[i0][2] > c[1] ? 0 : 9)) i0 = i; }); const q = [...r.slice(i0), ...r.slice(0, i0)]; if (q[4][0] < q[0][0]) q.reverse(); return smussa(q, 3, true);
    };
    if (nome === 'torace') return { p: anello(1.315), chiuso: true };
    if (nome === 'vita') return { p: anello(1.095), chiuso: true };
    if (nome === 'fianchi') return { p: anello(0.925), chiuso: true };
    if (nome === 'spalle') {
      const a = anello(1.445, { braccia: true, largo: 0.225 }); if (!a) return null; const zc = a.reduce((t, q) => t + q[2] / a.length, 0); const f = a.filter((q) => q[2] > zc + 0.02 && Math.abs(q[0]) < 0.212).sort((m, n) => m[0] - n[0]); return { p: ricampiona(f, 60, false) };
    }
    const [s, g, m] = [J.J_upperarm_l_head ?? J.upperarm_l_head, J.J_lowerarm_l_head ?? J.lowerarm_l_head, J.J_hand_l_head ?? J.hand_l_head];
    if (nome === 'manica') { const q = ricampiona([[s[0] + 0.012, s[1] + 0.03], [g[0], g[1]], [m[0], m[1]]], 48, false); return { p: smussa(this.#davanti(q, true), 6, false) }; }
    if (nome === 'gamba') { const q = ricampiona([[0.035, 0.862], [0.075, 0.5], [0.098, 0.075]], 60, false); return { p: smussa(this.#davanti(q, false), 8, false) }; }
    return null;
  }

  // costruisce il nastro lungo il percorso
  traccia() {
    const nome = this.nome; if (!nome) return; const P = this.p; let r;
    if (nome === 'altezza') {
      const alto = P.sposta(new THREE.Vector3(0, P.metaCorpo.altezza, 0.02)).y; r = { p: Array.from({ length: 48 }, (_, i) => [this.fianco, (alto * i) / 47, 0.02]) };
      this.u.uSegue.value = 0;
    } else { r = this.#percorso(nome); this.u.uSegue.value = 1; }
    if (!r?.p) { this.maglia.visible = false; return; }
    const N = this.N; const q = ricampiona(r.p, r.chiuso ? N - 1 : N, !!r.chiuso); if (r.chiuso) q.push([...q[0]]);
    const vert = Math.abs(q[N - 1][1] - q[0][1]) > 0.25; const a = new THREE.Vector3(), b = new THREE.Vector3(), t = new THREE.Vector3(), n = new THREE.Vector3(), l = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      a.set(...q[r.chiuso ? (i + N - 2) % (N - 1) : Math.max(0, i - 1)]); b.set(...q[r.chiuso ? (i + 1) % (N - 1) : Math.min(N - 1, i + 1)]); t.subVectors(b, a).normalize();
      if (vert) { l.set(t.y > 0 ? -1 : 1, 0, 0); l.addScaledVector(t, -l.dot(t)).normalize(); /* così i numeri si leggono anche salendo */ n.crossVectors(l, t).normalize(); if (n.z < 0) n.negate(); } else { l.set(0, 1, 0).addScaledVector(t, -t.y).normalize(); n.crossVectors(t, l).normalize(); if (n.x * q[i][0] + n.z * (q[i][2] - 0.01) < 0) n.negate(); }
      for (const [k, s] of [[0, 0.5], [1, -0.5]]) { const o = i * 2 + k; this.pos.setXYZ(o, q[i][0] + l.x * LARGO * s, q[i][1] + l.y * LARGO * s, q[i][2] + l.z * LARGO * s); this.nrm.setXYZ(o, n.x, n.y, n.z); this.uv.setXY(o, i / (N - 1), k ? 0 : 1); }
    }
    this.pos.needsUpdate = this.nrm.needsUpdate = this.uv.needsUpdate = true; this.punti = q; this.u.uLungo.value = this.cm;
  }

  // dove attaccare la scritta: il punto più a destra per chi guarda
  ancora(dove = new THREE.Vector3()) {
    if (!this.maglia.visible || !this.punti.length) return null; let m = null, mx = -9; const v = new THREE.Vector3();
    if (this.nome === 'altezza') m = this.punti[this.punti.length - 1]; else for (const q of this.punti) { v.set(...q); v.applyMatrix4(this.p.uomo.matrixWorld); if (v.x > mx && v.z > -0.25) { mx = v.x; m = q; } }
    if (!m) return null; dove.set(...m); if (this.u.uSegue.value) this.p.sposta(dove, dove); return dove.applyMatrix4(this.p.uomo.matrixWorld);
  }

  passo(dt) {
    if (this.prossimo) { // prima si riavvolge, poi si stende sulla nuova misura
      this.corsa = Math.max(0, this.corsa - dt * (this.p.fermo ? 99 : 3.4)); if (this.corsa <= 0) { this.nome = this.prossimo.nome; this.prossimo = null; if (this.nome) this.traccia(); }
    } else if (this.nome) this.corsa = Math.min(1, this.corsa + dt * (this.p.fermo ? 99 : 1.25));
    this.maglia.visible = this.corsa > 0.001 && !!this.punti.length; const c = this.corsa; this.u.uCorsa.value = c * c * (3 - 2 * c);
    if (this.maglia.visible && !this.p.misureFerme && this.nome === 'altezza') this.traccia();
  }
}
