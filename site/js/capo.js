import * as THREE from '../vendor/three.palco.js';
import { LATO, matCapo, matFilo, matTraccia } from './materiali.js';
import { arrivi, vola } from './volo.js';

export const attributo = (d, normale = true) => new THREE.BufferAttribute(d.v, d.c, normale);

const blocca = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const dolce = (t) => { t = blocca(t); return t * t * t * (t * (t * 6 - 15) + 10); };

// Un capo: pannelli del cartamodello che partono piatti dalla parete e si cuciono addosso.
export class Capo {
  constructor(dati, comuni, condivisi) {
    const { meta, a } = dati;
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
      uFase: { value: new THREE.Vector4(1, 1, 1, Math.random() * 6) }, uGesto: { value: new THREE.Vector2(1, this.#alto(a) ? 1.95 : 0) }, uPezzi: { value: this.pezzi }, uCuore: { value: [] }, uArrivo: { value: [] }, uBase: { value: [] }, uVolo: { value: new Float32Array(n * 4) }, uPose: { value: new Float32Array(n * 16) }, uZeta: condivisi.uZetaPezzi, uScalaP: { value: 1 },
      uOa: { value: new THREE.Vector4() }, uColA: { value: this.colA }, uColB: { value: this.colB },
      uStoffa: { value: new THREE.Vector4() }, uLinguetta: { value: 0 },
      uQuadroF: comuni.uQuadro, uSpesso: { value: 1.6 }, uFilo: condivisi.uFilo, uRighe: condivisi.uRighe, uForbici: condivisi.uForbici,
      uInchiostro: condivisi.uInchiostro, uTraccia: { value: new THREE.Vector2(0, 0) },
    };
    this.gruppo = new THREE.Group();
    this.maglia = new THREE.Mesh(g, matCapo(comuni, this.uniformi, n, false));
    this.maglia.userData.ombra = matCapo(comuni, this.uniformi, n, true);
    this.maglia.frustumCulled = false;
    this.gruppo.add(this.maglia);

    this.specchi = this.#versi(a); const alto = this.uniformi.uGesto.value.y; this.arrivi = arrivi(meta, this.specchi, a, (p) => this.#abbassa(p, alto));
    for (const p of this.arrivi) { this.uniformi.uCuore.value.push(new THREE.Vector4(p.cx, p.cy, p.curva, p.verso)); this.uniformi.uArrivo.value.push(new THREE.Vector3(...p.C)); this.uniformi.uBase.value.push(new THREE.Vector4(...p.q)); }
    this.filo = this.#cuciture(a, g, comuni, n);
    this.traccia = this.#tracce(comuni, n);
    this.gruppo.add(this.filo);
    this.gruppo.visible = false;
    this.traccia.visible = false;
  }

  // il cappuccio sta in testa: si cuce abbassato sulla schiena, poi si tira su
  #alto({ pos }) { let y = 0; for (let i = 1; i < pos.v.length; i += 4) y = Math.max(y, pos.v[i]); return y / 65535 * LATO - 0.1 > 1.8; }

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

  // lo stesso cappuccio abbassato dello shader, per sapere dove arrivano i suoi pezzi
  #abbassa(p, raggio) {
    if (!raggio || p[1] < 1.6) return; let y = p[1] - 1.6, z = p[2] + 0.02; const t = blocca((y - 0.6 * Math.max(z, -0.02)) / 0.115), w = t * t * (3 - 2 * t), a = raggio * w, c = Math.cos(a), s = Math.sin(a);
    y *= 1 - 0.18 * w; z *= 1 - 0.18 * w; p[0] *= 1 + 0.0724 * w; p[1] = 1.6 + y * c + z * s; p[2] = -0.02 + z * c - y * s;
  }

  // i pezzi in volo, una volta per fotogramma
  vola(angolo) { const u = this.uniformi, volo = u.uFase.value.x; if (this.gruppo.visible && volo < 1) vola(this.arrivi, this.pezzi, u.uScalaP.value, u.uZeta.value, angolo, volo, { pose: u.uPose.value, stato: u.uVolo.value }); }

  // il filo rosso: zig-zag fra i due lembi di ogni cucitura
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

  // appende i pezzi alla parete in file ordinate, da sinistra, alla scala più grande che ci sta. I pezzi gemelli restano vicini, anche se costa un po' di scala
  disponi({ x0, x1, alto, basso, massimo = 1 }) {
    const ORDINE = ['dietro', 'davanti', 'manica', 'cappuccio', 'collo', 'cintura', 'fondo', 'polso'], ARIA = 0.055, somma = (l, f) => l.reduce((t, q) => t + f(q), 0);
    const tutti = this.pannelli.map((p, k) => ({ p, k, w: p.hi[0] - p.lo[0], h: p.hi[1] - p.lo[1], posto: ORDINE.findIndex((n) => p.nome.startsWith(n)) })).sort((a, b) => a.posto - b.posto || b.p.nome.localeCompare(a.p.nome));
    let scala = 0, voto = 0, massima = 0, file = [];
    for (let tagli = 0; tagli < 1 << (tutti.length - 1); tagli++) { // il bit i manda a capo dopo il pezzo i: si provano tutti i modi
      const prova = [[]]; let divisi = 0; tutti.forEach((q, i) => { prova.at(-1).push(q); if (tagli >> i & 1) { prova.push([]); if (tutti[i + 1].posto === q.posto) divisi++; } });
      const s = Math.min(massimo, (alto - basso - ARIA * (prova.length - 1)) / somma(prova, (f) => Math.max(...f.map((q) => q.h))), ...prova.map((f) => (x1 - x0 - ARIA * (f.length - 1)) / somma(f, (q) => q.w)));
      const v = s * 0.85 ** divisi, lunga = Math.max(...prova.map((f) => somma(f, (q) => q.w))), pari = Math.abs(v - voto) < 1e-6; // a parità: poche file, e uguali
      if (v > voto + 1e-6 || (pari && (prova.length < file.length || (prova.length === file.length && lunga < massima)))) { voto = v; scala = s; file = prova; massima = lunga; }
    }
    this.uniformi.uScalaP.value = scala; let y = alto;
    for (const f of file) {
      const aria = Math.min(3 * ARIA, (x1 - x0 - scala * somma(f, (q) => q.w)) / Math.max(1, f.length - 1)), alta = scala * Math.max(...f.map((q) => q.h)); let x = x0;
      for (const { p, k, w, h } of f) {
        const giu = this.specchi[k], cala = h * scala < 0.4 * alta ? alta - h * scala : 0; // il dritto guarda il muro: si ribalta; le strisce poggiano sulla linea degli orli
        this.pezzi[k].set(x + scala * (giu ? p.hi[0] : -p.lo[0]), y - cala - scala * (h + p.lo[1]), 0, giu ? 100 : 0); x += w * scala + aria;
      }
      y -= alta + ARIA;
    }
    // ritardi: prima i pannelli grandi
    tutti.sort((a, b) => b.w * b.h - a.w * a.h).forEach((q, i) => { this.pezzi[q.k].z = i / Math.max(1, tutti.length - 1); });
  }

  // il punto più interno di un pannello (coordinate di cartamodello, metri) e quanto spazio ha attorno
  cuore(k) {
    const p = this.pannelli[k]; if (p.cuore) return p.cuore; const b = p.bordo, n = b.length / 2, N = 30, dentroTutti = [];
    const presso = (x, y, x0, y0, x1, y1) => { const t = blocca(((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2 || 1)); return Math.hypot(x - x0 - t * (x1 - x0), y - y0 - t * (y1 - y0)); };
    for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) {
      const x = (p.lo[0] + (p.hi[0] - p.lo[0]) * i / N) * 1000, y = (p.lo[1] + (p.hi[1] - p.lo[1]) * j / N) * 1000; let d = 1e9, dentro = false;
      for (let a = 0, c = n - 1; a < n; c = a++) { const [x0, y0, x1, y1] = [b[c * 2], b[c * 2 + 1], b[a * 2], b[a * 2 + 1]]; if (y0 > y !== y1 > y && x < ((x1 - x0) * (y - y0)) / (y1 - y0) + x0) dentro = !dentro; d = Math.min(d, presso(x, y, x0, y0, x1, y1)); }
      if (dentro) for (const q of p.interni) for (let a = 0; a + 3 < q.length; a += 2) d = Math.min(d, presso(x, y, q[a], q[a + 1], q[a + 2], q[a + 3]) * 1.15);
      if (dentro) dentroTutti.push([x, y, d]);
    }
    // fra i punti con lo stesso spazio attorno vale il più centrale: nelle strisce sono tanti
    const ampio = Math.max(...dentroTutti.map((q) => q[2])) * 0.97, lontano = ([x, y]) => Math.hypot(x / 500 - p.lo[0] - p.hi[0], y / 500 - p.lo[1] - p.hi[1]);
    return (p.cuore = dentroTutti.filter((q) => q[2] >= ampio).reduce((a, q) => (lontano(q) < lontano(a) - 1e-6 ? q : a)).map((q) => q / 1000));
  }
  // lo stesso punto quando il pannello è sulla parete
  cuoreParete(k) { const [x, y, r] = this.cuore(k); const z = this.pezzi[k], s = this.uniformi.uScalaP.value; return [z.x + (z.w > 50 ? -x : x) * s, z.y + y * s, r * s]; }


  // avanzamento unico 0..1: disegno, taglio, volo, cucitura
  fase(s) {
    this.presenza = s; const u = this.uniformi;
    const tratto = blocca(s / 0.16), taglio = blocca((s - 0.08) / 0.14), volo = blocca((s - 0.2) / 0.42), cuce = blocca((s - 0.5) / 0.5);
    u.uFase.value.set(volo, cuce, taglio, u.uFase.value.w);
    u.uTraccia.value.set(tratto, 0.55 * blocca(s / 0.05) * (1 - dolce((s - 0.72) / 0.25)));
    this.gruppo.visible = taglio > 0; this.traccia.visible = s > 0 && s < 0.98; this.filo.visible = volo > 0.9 && cuce < 1;
    // quanto il capo copre già il corpo
    const su = blocca((cuce - 0.42) / 0.5); u.uGesto.value.x = dolce(su);
    this.schiaccia = 0.7 * dolce((su - 0.38) / 0.26) + 0.3 * dolce((su - 0.6) / 0.25); // il ciuffo si abbassa prima che cali la visiera, il taglio corto sparisce solo a cappuccio chiuso
    this.copre = dolce((cuce - 0.45) / 0.35); this.ombreggia = dolce((volo - 0.6) / 0.4) * (0.35 + 0.65 * dolce(cuce));
  }

  colora(lista, bersaglio = 'B') { lista.forEach((c, i) => this[`col${bersaglio}`][i].copy(c)); }
  fissaColori() { this.colB.forEach((c, i) => this.colA[i].copy(c)); }
}
