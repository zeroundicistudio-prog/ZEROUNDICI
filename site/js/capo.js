import * as THREE from '../vendor/three.palco.js';
import { LATO, matCapo, matFilo, matTraccia } from './materiali.js';

export const attributo = (d, normale = true) => new THREE.BufferAttribute(d.v, d.c, normale);

const blocca = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const dolce = (t) => { t = blocca(t); return t * t * t * (t * (t * 6 - 15) + 10); };

// Un capo: pannelli del cartamodello che partono piatti dalla parete e si cuciono addosso.
export class Capo {
  constructor(chiave, dati, comuni, condivisi) {
    const { meta, a } = dati;
    this.chiave = chiave; this.dati = a;
    this.meta = meta;
    this.presenza = 0; // 0 = sulla parete, 1 = cucito
    this.pannelli = meta.pannelli;
    const n = this.pannelli.length;

    const g = new THREE.BufferGeometry();
    for (const k of ['pos', 'arr', 'nrm', 'uv', 'ds', 'cu', 'mi', 'occ']) if (a[k]) g.setAttribute(k, attributo(a[k]));
    if (!a.occ) g.setAttribute('occ', new THREE.BufferAttribute(new Uint8Array(a.pos.n * 4).fill(255), 4, true));
    g.setIndex(new THREE.BufferAttribute(a.t.v, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 6);

    this.pezzi = Array.from({ length: n }, () => new THREE.Vector4());
    this.colA = Array.from({ length: 9 }, () => new THREE.Vector3(1, 1, 1));
    this.colB = Array.from({ length: 9 }, () => new THREE.Vector3(1, 1, 1));
    this.uniformi = {
      uUv: { value: new THREE.Vector3(meta.uvlo[0], meta.uvlo[1], meta.uvs) }, uSmax: { value: meta.smax },
      uFase: { value: new THREE.Vector4(1, 1, 1, Math.random() * 6) }, uPezzi: { value: this.pezzi }, uZeta: condivisi.uZetaPezzi, uScalaP: { value: 1 },
      uOa: { value: new THREE.Vector4() }, uColA: { value: this.colA }, uColB: { value: this.colB },
      uStoffa: { value: new THREE.Vector4() }, uLinguetta: { value: 0 }, uMano: condivisi.uMano,
      uQuadroF: comuni.uQuadro, uSpesso: { value: 1.6 }, uRosso: condivisi.uRosso,
      uInchiostro: condivisi.uInchiostro, uTraccia: { value: new THREE.Vector2(0, 0) },
    };
    this.gruppo = new THREE.Group();
    this.maglia = new THREE.Mesh(g, matCapo(comuni, this.uniformi, n, false));
    this.maglia.userData.ombra = matCapo(comuni, this.uniformi, n, true);
    this.maglia.frustumCulled = false;
    this.margini = new THREE.Mesh(this.#margini(a, g), this.maglia.material); this.margini.frustumCulled = false;
    this.gruppo.add(this.maglia, this.margini);

    this.specchi = this.#versi(a);
    this.filo = this.#cuciture(a, g, comuni, n);
    this.traccia = this.#tracce(comuni, n);
    this.gruppo.add(this.filo);
    this.gruppo.visible = false;
    this.traccia.visible = false;
  }

  // i pannelli il cui dritto guarda il muro vanno ribaltati
  #versi(a) {
    const area = new Float64Array(this.pannelli.length);
    const { v: t } = a.t, uv = a.uv.v, mi = a.mi.v;
    for (let i = 0; i < t.length; i += 3) {
      const [p, q, r] = [t[i], t[i + 1], t[i + 2]];
      const s = (uv[q * 2] - uv[p * 2]) * (uv[r * 2 + 1] - uv[p * 2 + 1]) - (uv[r * 2] - uv[p * 2]) * (uv[q * 2 + 1] - uv[p * 2 + 1]);
      area[mi[p * 4 + 1]] += s / 1e6;
    }
    return Array.from(area, (x) => x < 0);
  }

  // colli, polsini, fondi e cinture stanno un millimetro più in dentro del resto: a capo cucito una striscia chiude la fessura, da cui si vedrebbe la pelle
  #margini(a, g) {
    const cp = a.cp.v, v = a.pos.v, idx = []; const aperti = (k) => { const i = cp[k * 2] * 4, j = cp[k * 2 + 1] * 4; return Math.hypot(v[i] - v[j], v[i + 1] - v[j + 1], v[i + 2] - v[j + 2]) > 2; };
    for (const [, , , , da, quanti] of this.meta.cuciture) for (let k = da; k + 1 < da + quanti; k++) if (aperti(k) || aperti(k + 1)) { const [a0, b0, a1, b1] = cp.subarray(k * 2, k * 2 + 4); idx.push(a0, a1, b0, b0, a1, b1); }
    const q = new THREE.BufferGeometry(); for (const [nome, x] of Object.entries(g.attributes)) q.setAttribute(nome, x); q.setIndex(idx); q.boundingSphere = g.boundingSphere; return q;
  }

  // l'imbastitura: zig-zag fra i due lembi di ogni cucitura
  #cuciture(a, g, comuni, n) {
    const cp = a.cp.v; const seg = [];
    for (const [, , , , da, quanti] of this.meta.cuciture) {
      const passo = Math.max(1, Math.round(quanti / Math.max(4, Math.round(quanti / 2.6))));
      for (let k = 0; k + passo < quanti; k += passo) {
        const [ia, ib, ja] = [cp[(da + k) * 2], cp[(da + k) * 2 + 1], cp[(da + k + passo) * 2]];
        if (ia === ib) continue;
        seg.push([ia, ib], [ib, ja]);
      }
    }
    const geo = new THREE.BufferGeometry(); const nv = seg.length * 4;
    const copia = (nome, scambia, nuovo) => {
      const s = g.getAttribute(nome); const c = s.itemSize; const v = new s.array.constructor(nv * c);
      seg.forEach(([i, j], k) => {
        const giro = scambia ? [j, j, i, i] : [i, i, j, j];
        giro.forEach((q, m) => { for (let x = 0; x < c; x++) v[(k * 4 + m) * c + x] = s.array[q * c + x]; });
      });
      geo.setAttribute(nuovo ?? nome, new THREE.BufferAttribute(v, c, true));
    };
    for (const k of ['pos', 'arr', 'nrm', 'uv', 'ds', 'cu', 'mi', 'occ']) copia(k, false);
    copia('pos', true, 'altro'); copia('arr', true, 'altroArr');
    const lato = new Float32Array(nv * 2), idx = new Uint32Array(seg.length * 6);
    for (let k = 0; k < seg.length; k++) {
      [0.5, -0.5, -0.5, 0.5].forEach((s, m) => { lato[(k * 4 + m) * 2] = s; });
      idx.set([0, 1, 2, 2, 1, 3].map((x) => x + k * 4), k * 6);
    }
    geo.setAttribute('lato', new THREE.BufferAttribute(lato, 2)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.Mesh(geo, matFilo(comuni, this.uniformi, n)); m.frustumCulled = false; m.renderOrder = 5; return m;
  }

  // contorni e linee interne disegnati sulla parete
  #tracce(comuni, n) {
    const pos = [], alt = [], idx = [];
    const linea = (p, k, chiusa) => {
      const N = p.length / 2; const giri = chiusa ? N : N - 1; const L = [0];
      for (let i = 0; i < giri; i++) { const j = (i + 1) % N; L.push(L[i] + Math.hypot(p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1])); }
      const tot = L[giri] || 1;
      for (let i = 0; i < giri; i++) {
        const j = (i + 1) % N; const A = [p[i * 2] / 1000, p[i * 2 + 1] / 1000], B = [p[j * 2] / 1000, p[j * 2 + 1] / 1000]; const b = pos.length / 3;
        for (const s of [0.5, -0.5]) { pos.push(...A, k); alt.push(...B, s, L[i] / tot); }
        for (const s of [-0.5, 0.5]) { pos.push(...B, k); alt.push(...A, s, L[i + 1] / tot); }
        idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
      }
    };
    this.pannelli.forEach((p, k) => { linea(p.bordo, k, true); p.interni.forEach((q) => linea(q, k, false)); });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('altro', new THREE.Float32BufferAttribute(alt, 4)); g.setIndex(idx);
    const m = new THREE.Mesh(g, matTraccia(comuni, { ...this.uniformi, uSpesso: { value: 1.2 } }, n)); m.frustumCulled = false; m.renderOrder = 4; return m;
  }

  // posa i pannelli sulla parete, ai due lati della figura: a grandezza vera se ci stanno, altrimenti un po' ridotti.
  // Dove c'è poco posto la fascia del fondo può stare in piedi lungo il margine: è lunga un metro, e sdraiata rimpicciolirebbe tutti gli altri
  disponi({ sx, dx, alto, basso, ritta }) {
    for (let scala = 1; scala > 0.3; scala *= 0.94) for (const inPiedi of ritta ? [false, true] : [false]) {
      const righe = this.#ripiani(sx, dx, scala, inPiedi); if (righe && righe.every((r) => r.tot <= alto - basso) || scala < 0.34) { this.#posa(righe ?? [], [sx, dx], alto, basso, scala); return; }
    }
  }

  #ripiani(sx, dx, scala, inPiedi) {
    const aria = 0.055; const larghi = [sx[1] - sx[0], dx[1] - dx[0]];
    const tutte = this.pannelli.map((p, k) => ({ k, w: (p.hi[0] - p.lo[0]) * scala, h: (p.hi[1] - p.lo[1]) * scala, p })).sort((a, b) => b.w * b.h - a.w * a.h);
    const fascia = inPiedi && tutte.find((m) => m.w > 6 * m.h), misure = tutte.filter((m) => m !== fascia); if (fascia) { [fascia.w, fascia.h] = [fascia.h, fascia.w]; larghi[0] -= fascia.w + 1.5 * aria; }
    const lati = [[], []], area = [0, 0];
    for (const m of misure) {
      const cape = [0, 1].filter((s) => m.w <= larghi[s] + 1e-6); if (!cape.length) return null;
      const s = cape.length === 1 ? cape[0] : area[0] / larghi[0] <= area[1] / larghi[1] ? 0 : 1; lati[s].push(m); area[s] += (m.w + aria) * (m.h + aria);
    }
    return lati.map((lista, s) => { // dall'alto verso il basso
      const righe = []; for (const m of lista.sort((a, b) => b.h - a.h)) {
        let r = righe.find((q) => q.w + m.w <= larghi[s] && m.h <= q.h + 0.02); if (!r) { r = { w: 0, h: m.h, el: [] }; righe.push(r); } r.el.push(m); r.w += m.w + aria;
      }
      righe.tot = righe.reduce((t, r) => t + r.h + aria, -aria); if (fascia && !s) { righe.fascia = fascia; righe.tot = Math.max(righe.tot, fascia.h); } return righe;
    });
  }

  #posa(lati, zone, alto, basso, scala) {
    const aria = 0.055; const tutti = []; this.uniformi.uScalaP.value = scala;
    lati.forEach((righe, s) => {
      let [x0, x1] = zone[s], y = Math.min(alto, (alto + basso) / 2 + righe.tot / 2);
      if (righe.fascia) {
        const m = righe.fascia, giu = this.specchi[m.k], cima = y - (righe.tot - m.h) / 2;
        this.pezzi[m.k].set(x0 + scala * m.p.hi[1], cima - m.h + scala * (giu ? m.p.hi[0] : -m.p.lo[0]), 0, (giu ? 100 : 0) + Math.PI / 2);
        m.p.centro = [x0 + m.w / 2, cima - m.h / 2]; tutti.push(m); x0 += m.w + 1.5 * aria;
      }
      for (const r of righe) {
        const vuoto = x1 - x0 - (r.w - aria); let x = x0 + vuoto * (s ? 0.35 : 0.65);
        for (const m of s ? r.el : [...r.el].reverse()) {
          const giu = this.specchi[m.k]; // il dritto guarda il muro: si ribalta
          this.pezzi[m.k].set(x + scala * (giu ? m.p.hi[0] : -m.p.lo[0]), y - m.h - m.p.lo[1] * scala, 0, giu ? 100 : 0);
          m.p.centro = [x + m.w / 2, y - m.h / 2]; tutti.push(m); x += m.w + aria;
        }
        y -= r.h + aria;
      }
    });
    // ritardi: prima i pannelli grandi
    tutti.sort((a, b) => b.w * b.h - a.w * a.h).forEach((m, i) => { this.pezzi[m.k].z = i / Math.max(1, tutti.length - 1); });
  }

  // il punto più interno di un pannello (coordinate di cartamodello, metri) e quanto spazio ha attorno
  cuore(k) {
    const p = this.pannelli[k]; if (p.cuore) return p.cuore; const b = p.bordo; const n = b.length / 2; let m = [0, 0, -1]; const N = 30;
    const presso = (x, y, x0, y0, x1, y1) => { const t = blocca(((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2 || 1)); return Math.hypot(x - x0 - t * (x1 - x0), y - y0 - t * (y1 - y0)); };
    for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) {
      const x = (p.lo[0] + (p.hi[0] - p.lo[0]) * i / N) * 1000, y = (p.lo[1] + (p.hi[1] - p.lo[1]) * j / N) * 1000; let d = 1e9, dentro = false;
      for (let a = 0, c = n - 1; a < n; c = a++) { const [x0, y0, x1, y1] = [b[c * 2], b[c * 2 + 1], b[a * 2], b[a * 2 + 1]]; if (y0 > y !== y1 > y && x < ((x1 - x0) * (y - y0)) / (y1 - y0) + x0) dentro = !dentro; d = Math.min(d, presso(x, y, x0, y0, x1, y1)); }
      if (dentro) for (const q of p.interni) for (let a = 0; a + 3 < q.length; a += 2) d = Math.min(d, presso(x, y, q[a], q[a + 1], q[a + 2], q[a + 3]) * 1.15);
      if (dentro && d > m[2]) m = [x, y, d];
    }
    return (p.cuore = m.map((q) => q / 1000));
  }
  // lo stesso punto quando il pannello è sulla parete
  cuoreParete(k) { const [x, y, r] = this.cuore(k); const z = this.pezzi[k], s = this.uniformi.uScalaP.value; return [z.x + (z.w > 50 ? -x : x) * s, z.y + y * s, r * s]; }

  // metri di cucitura, contati sul capo chiuso
  get metri() {
    if (this.lunghezza) return this.lunghezza; const cp = this.dati.cp.v, v = this.dati.pos.v; let t = 0;
    for (const [, , , , da, quanti] of this.meta.cuciture) for (let k = 0; k + 1 < quanti; k++) { const a = cp[(da + k) * 2] * 4, b = cp[(da + k + 1) * 2] * 4; t += Math.hypot(v[a] - v[b], v[a + 1] - v[b + 1], v[a + 2] - v[b + 2]); }
    return (this.lunghezza = (t / 65535) * LATO);
  }

  // avanzamento unico 0..1: disegno, taglio, volo, cucitura
  fase(s) {
    this.presenza = s; const u = this.uniformi;
    const tratto = blocca(s / 0.16), taglio = blocca((s - 0.08) / 0.14), volo = blocca((s - 0.2) / 0.42), cuce = blocca((s - 0.5) / 0.5);
    u.uFase.value.set(volo, cuce, taglio, u.uFase.value.w);
    u.uTraccia.value.set(tratto, 0.55 * blocca(s / 0.05) * (1 - dolce((s - 0.72) / 0.25)));
    this.gruppo.visible = taglio > 0; this.traccia.visible = s > 0 && s < 0.98; this.filo.visible = volo > 0.9 && cuce < 1; this.margini.visible = s >= 1;
    // quanto il capo copre già il corpo
    this.copre = dolce((cuce - 0.45) / 0.35); this.ombreggia = dolce((volo - 0.6) / 0.4) * (0.35 + 0.65 * dolce(cuce));
  }

  colora(lista, bersaglio = 'B') { lista.forEach((c, i) => this[`col${bersaglio}`][i].copy(c)); }
  fissaColori() { this.colB.forEach((c, i) => this.colA[i].copy(c)); }
}
