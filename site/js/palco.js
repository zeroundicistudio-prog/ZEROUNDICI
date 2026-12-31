import * as THREE from '../vendor/three.palco.js';
import { leggiModello } from './dati.js';
import { creaComuni, matCorpo, matCapelli, matScarpa, matParete, matLettere, LO, LATO } from './materiali.js';
import { FINE, geometriaSimbolo } from './lettere.js';
import { Capo, attributo, dolce } from './capo.js';
import { CAPI, TONI } from './catalogo.js';
import { Metro } from './metro.js';

const G = Math.PI / 180;
const blocca = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const misto = (a, b, t) => a + (b - a) * t;
const ORDINE_SOPRA = ['f051', 'f014', 'tee01', 'fullset'];
const ORDINE_SOTTO = ['p051', 'lino', 'short'];
// Le misure si influenzano: chi è più alto ha braccia e gambe più lunghe, una gamba più lunga alza il busto.
// Ogni riga dice quanto muovere una deformazione perché sul corpo il metro trovi proprio gli scarti chiesti
// (è l'inversa della matrice rilevata col metro della pagina, cm per cm).
const ORDINE_MISURE = ['altezza', 'torace', 'vita', 'fianchi', 'spalle', 'manica', 'gamba'];
const COMPENSA = {
  altezza: [1, 0, 0, 0, 0, 0, 0], torace: [0.018, 1.131, -0.268, 0.08, -0.532, -0.022, -0.021], vita: [0, -0.049, 1.323, -0.394, 0.023, 0, 0], fianchi: [0, 0, -0.046, 1.146, 0, 0, 0],
  spalle: [0.023, -0.074, 0.016, -0.005, 1.115, -0.028, -0.027], manica: [-0.83, -0.047, -0.014, 0.008, 0.017, 1.026, 0.978], gamba: [-0.543, 0, 0, 0, 0, 0, 1.109],
};

function lineare(hex) { const c = new THREE.Color(hex); return new THREE.Vector3(c.r, c.g, c.b); } // THREE.Color converte già in lineare

// molla: con smorza a 1 arriva senza rimbalzare, sotto 1 ondeggia un poco prima di fermarsi
class Molla {
  constructor(x = 0, k = 60, smorza = 1) { this.x = x; this.v = 0; this.a = x; this.k = k; this.z = smorza; }
  passo(dt) {
    const n = Math.ceil(dt / 0.012); const h = dt / n; const c = 2 * Math.sqrt(this.k) * this.z;
    for (let i = 0; i < n; i++) { this.v += (this.k * (this.a - this.x) - c * this.v) * h; this.x += this.v * h; }
    return this.x;
  }
  salta(x) { this.x = this.a = x; this.v = 0; }
}

export class Palco {
  constructor(tela, { base = '', leggero = false, fermo = false } = {}) {
    this.tela = tela; this.base = base; this.leggero = leggero; this.fermo = fermo;
    // contesto davvero opaco: capelli e bordi scrivono la copertura nell'alfa e la pagina non deve trasparire
    const context = tela.getContext('webgl2', { alpha: false, antialias: true, depth: true, stencil: false, powerPreference: 'high-performance' });
    if (!context) throw new Error('WebGL2 non disponibile');
    this.renderer = new THREE.WebGLRenderer({ canvas: tela, context, antialias: true, stencil: false });
    this.renderer.autoClear = true;
    this.scena = new THREE.Scene(); this.uomo = new THREE.Group(); this.scena.add(this.uomo); this.camera = new THREE.PerspectiveCamera(20, 1, 0.1, 30);
    this.scena.matrixWorldAutoUpdate = true;
    this.u = creaComuni();
    this.terra = -0.034; this.parete = -0.62; this.rilievo = 0.05;
    this.condivisi = {
      uZetaPezzi: { value: this.parete + this.rilievo + 0.004 }, uInchiostro: { value: new THREE.Vector3() }, uFilo: { value: new THREE.Vector3() }, uRighe: { value: 1 }, uForbici: { value: 0 },
      uMondoA: { value: lineare(TONI.bianco.parete) }, uMondoB: { value: lineare(TONI.bianco.parete) },
      uSegnoA: { value: lineare(TONI.bianco.segno) }, uSegnoB: { value: lineare(TONI.bianco.segno) },
      uParete: { value: new THREE.Vector2(1, 1) }, uStaccoP: { value: 2.2 },
    };
    this.capi = {}; this.attese = {};
    this.tono = 'bianco';
    this.look = { sopra: 'f014', sotto: 'p051' };
    this.fasi = { sopra: 1, sotto: 1 }; // dalla regia
    this.cambi = {}; this.voglio = {}; // per lato: cambio in corso, ultimo capo scelto
    this.occhi = { x: new Molla(0, 260), y: new Molla(0, 260) };
    this.testa = { x: new Molla(0, 46), y: new Molla(0, 46) };
    this.umore = { su: new Molla(0, 170, 0.75), sorriso: new Molla(0, 60) }; this.colpo = -99; // espressione, e quando si è accesa
    this.meta = { x: 0, y: 0 };
    this.giro = { x: 0, v: 0, a: 0, extra: 0 };
    this.coda = new Molla(0, 70, 0.32); // ritardo del tessuto nel giro
    this.inq = { y: new Molla(1.62, 26), h: new Molla(0.7, 26), x: new Molla(0, 26), yv: new Molla(0, 26), rot: new Molla(0, 22) };
    this.segno = { arrivo: 3 }; // dalla regia: quante cifre del simbolo sono in rilievo
    this.prossimoBattito = 4; this.battito = -1; this.t = 0;
    this.#ombre(); this.#stanza(); this.#mostraLuci(); this.#tratti(this.tono);
  }

  // -------------------------------------------------------------- ombre
  #ombre() {
    const n = this.leggero ? 1536 : 2048;
    const t = new THREE.WebGLRenderTarget(n, n, { depthBuffer: true, stencilBuffer: false });
    t.texture.generateMipmaps = false;
    t.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); t.depthTexture.format = THREE.DepthFormat;
    t.depthTexture.compareFunction = THREE.LessEqualCompare; t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.LinearFilter;
    this.ombra = t; this.u.uOmbra.value = t.depthTexture; this.scenaOmbra = [];
    const s = this.u.uSole.value.set(-0.72, 0.60, 0.74).normalize(); this.luce = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.5, 6.5);
    this.assiLuce = [new THREE.Vector3(s.z, 0, -s.x).normalize()]; this.assiLuce.push(s.clone().cross(this.assiLuce[0])); // destra e alto visti dalla luce
  }

  // la mappa delle ombre copre chi fa ombra (la figura e, quando ci sono, i pezzi) dove l'ombra si vede: più è stretta, più il bordo è fine
  #quadroLuce(cx, cy, mx, my, d) {
    const [r, u] = this.assiLuce, s = this.u.uSole.value, z = this.zona, sciolto = z && Object.values(this.capi).some((c) => c.traccia.visible), giro = sciolto ? 1 : 0.46, alta = 1.96 + (this.misure?.altezza?.x ?? 0) / 100;
    const campo = [r, u].map((a) => {
      const p = [], q = [-giro, giro].flatMap((k) => { const h = Math.hypot(a.x, a.z) * k; return [h - 0.04 * a.y, h + alta * a.y]; }); // la figura e lo spazio in cui gira; poi i pezzi
      for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { for (const zeta of [this.parete, 0.5]) { const k = (d - zeta) / d; p.push((cx + x * mx * k) * a.x + (cy + y * my * k) * a.y + zeta * a.z); } if (sciolto) q.push((x < 0 ? z.x0 : z.x1) * a.x + (y < 0 ? z.basso : z.alto) * a.y + this.parete * a.z); }
      return [Math.max(Math.min(...p), Math.min(...q)), Math.min(Math.max(...p), Math.max(...q))];
    }).flat();
    // si allarga subito e si stringe piano: il bordo delle ombre non scatta
    const k = (this.campo ??= campo).map((x, i) => (i % 2 ? Math.max : Math.min)(campo[i], x + (campo[i] - x) * 0.06)); this.campo = k;
    const lato = Math.max(k[1] - k[0], k[3] - k[2], 0.7) / 2 + 0.02, c = (this.centroLuce ??= new THREE.Vector3()).copy(r).multiplyScalar((k[0] + k[1]) / 2).addScaledVector(u, (k[2] + k[3]) / 2), n = this.ombra.width, L = this.luce;
    L.left = L.bottom = -lato; L.right = L.top = lato; L.position.copy(c).addScaledVector(s, 3.4); L.lookAt(c); L.updateMatrixWorld(); L.updateProjectionMatrix();
    this.u.uOmbraM.value.multiplyMatrices(L.projectionMatrix, L.matrixWorldInverse); this.u.uOmbraP.value.set(1 / n, Math.max(1.35 / n, 0.0011 / (2 * lato)), 0.0034, 1);
  }

  // -------------------------------------------------------------- parete, pavimento, simbolo
  #stanza() {
    const p = { ...this.condivisi, uZeta: { value: this.parete }, uTerra: { value: this.terra }, uPiedi: { value: new THREE.Vector4(-0.11, 0.03, 0.11, 0.03) } };
    const m = matParete(this.u, p); this.matParete = m;
    const muro = new THREE.Mesh(new THREE.PlaneGeometry(24, 12), m); muro.position.set(0, 6 + this.terra, this.parete);
    const suolo = new THREE.Mesh(new THREE.PlaneGeometry(24, 60), m); suolo.geometry.rotateX(-Math.PI / 2); suolo.position.set(0, this.terra, this.parete + 30); // arriva fin dietro la camera
    this.larghezzaSimbolo = 3.3;
    const l = { ...this.condivisi, uArrivo: { value: 1 }, uZeta: { value: this.parete } };
    this.simbolo = new THREE.Mesh(geometriaSimbolo(false), matLettere(this.u, l, false)); this.simboloOmbra = new THREE.Mesh(geometriaSimbolo(true), matLettere(this.u, l, true));
    this.uArrivo = l.uArrivo; this.simboloOmbra.renderOrder = 1;
    for (const s of [this.simbolo, this.simboloOmbra]) { s.frustumCulled = false; this.scena.add(s); }
    this.posaSimbolo(0, 1.22, this.larghezzaSimbolo);
    this.scena.add(muro, suolo);
  }

  posaSimbolo(x, y, larghezza) {
    for (const s of [this.simbolo, this.simboloOmbra]) { s.position.set(x, y, this.parete); s.scale.set(larghezza, larghezza, this.rilievo); }
  }

  // -------------------------------------------------------------- corpo
  async carica(avanza) {
    const B = this.base;
    const [corpo, scarpe, misure] = await Promise.all([
      leggiModello(`${B}modelli/corpo.json`, avanza), leggiModello(`${B}modelli/scarpe.json`, avanza), leggiModello(`${B}modelli/misure.json`, avanza),
    ]);
    this.#reticolo(misure);
    const { a, meta } = corpo; this.metaCorpo = meta;
    const attr = {}; for (const k of ['pos', 'nrm', 'mi', 'ca', 'cb', 'oa', 'ob']) attr[k] = attributo(a[k]);
    const ind = a.t.v, posV = a.pos.v;
    const yv = (i) => posV[i * 4 + 1] / 65535 * LATO + LO[1], xv = (i) => Math.abs(posV[i * 4] / 65535 * LATO + LO[0]);
    const scegli = (f) => { const r = []; for (let i = 0; i < ind.length; i += 3) if (f(ind[i], ind[i + 1], ind[i + 2])) r.push(ind[i], ind[i + 1], ind[i + 2]); return new THREE.BufferAttribute(new Uint32Array(r), 1); };
    this.uCorpo = {
      uCentro: { value: new THREE.Vector3(...meta.centro) }, uOcchio: { value: new THREE.Vector2(...meta.occhi) }, uBatti: { value: 0 }, uSguardo: { value: new THREE.Vector2() }, uUmore: { value: new THREE.Vector2() }, uSchiaccia: { value: 0 }, uCa: { value: new THREE.Vector4() }, uCb: { value: new THREE.Vector4() }, uOa: { value: new THREE.Vector4() }, uOb: { value: new THREE.Vector4() },
      uCalza: { value: lineare('#1A1A1A') }, uBoxer: { value: lineare('#1D1D1E') },
    };
    const geo = (indice) => { const g = new THREE.BufferGeometry(); for (const k in attr) g.setAttribute(k, attr[k]); g.setIndex(indice); return g; };
    const aggiungi = (g, tipo, ordine = 0) => { const m = new THREE.Mesh(g, matCorpo(this.u, this.uCorpo, tipo)); m.frustumCulled = false; m.renderOrder = ordine; this.uomo.add(m); return m; };
    const pelle = aggiungi(geo(new THREE.BufferAttribute(ind, 1)), 'pelle'); pelle.userData.ombra = matCorpo(this.u, this.uCorpo, 'ombra');
    this.intimo = aggiungi(geo(this.#busto(scegli((p, q, r) => { const y = yv(p); return y > 0.74 && y < 1.60 && Math.max(xv(p), xv(q), xv(r)) < 0.26; }), posV)), 'intimo');
    // capelli: forma e strada per rientrare sotto il cappuccio vengono da strumenti/volto.mjs; occhi, sopracciglia e bocca li disegna lo shader della pelle
    const capelli = new THREE.BufferGeometry(); for (const k of ['pos', 'nrm', 'rag']) capelli.setAttribute(k, attributo(a[`h_${k}`])); capelli.setIndex(new THREE.BufferAttribute(a.h_t.v, 1));
    const uc = { uSchiaccia: this.uCorpo.uSchiaccia, uRientra: { value: meta.rientra } }; this.capelli = new THREE.Mesh(capelli, matCapelli(this.u, uc, false)); this.capelli.userData.ombra = matCapelli(this.u, uc, true); this.capelli.frustumCulled = false; this.uomo.add(this.capelli);
    // scarpe
    const gs = new THREE.BufferGeometry(); gs.setAttribute('pos', attributo(scarpe.a.pos)); gs.setAttribute('nrm', attributo(scarpe.a.nrm)); gs.setAttribute('mi', attributo(scarpe.a.mi)); gs.setAttribute('cop', attributo(scarpe.a.cop)); gs.setIndex(new THREE.BufferAttribute(scarpe.a.t.v, 1));
    this.uScarpe = { uOs: { value: new THREE.Vector3() }, uCs: { value: new THREE.Vector3() }, uCuoio: { value: lineare('#161616') }, uSuola: { value: lineare('#0E0E0E') } };
    this.scarpe = [1, -1].map((s) => {
      const u = { ...this.uScarpe, uLatoS: { value: s } }; const m = new THREE.Mesh(gs, matScarpa(this.u, u, false));
      m.userData.ombra = matScarpa(this.u, u, true); m.frustumCulled = false; this.uomo.add(m); return m;
    });
    this.scenaOmbra.push(pelle, this.capelli, ...this.scarpe); this.pelle = pelle; this.metro = new Metro(this);
  }

  // della canotta tiene solo il busto: l'interno delle braccia passa per le stesse quote
  #busto(indice, pos) {
    const v = (i, c) => pos[i * 4 + c] / 65535 * LATO + LO[c];
    const dentro = (i) => { const x = Math.abs(v(i, 0)), y = v(i, 1); const g = Math.pow(blocca((y - 1.315) / 0.155), 0.42); return y < 1.08 || misto(0.235, 0.12, g) + 0.012 > x; };
    const padre = new Map(); const radice = (k) => { while (padre.get(k) !== k) { padre.set(k, padre.get(padre.get(k))); k = padre.get(k); } return k; };
    const nome = (i) => { const k = `${Math.round(v(i, 0) * 2e4)},${Math.round(v(i, 1) * 2e4)},${Math.round(v(i, 2) * 2e4)}`; if (!padre.has(k)) padre.set(k, k); return k; };
    const t = indice.array, tri = []; for (let i = 0; i < t.length; i += 3) if (dentro(t[i]) || dentro(t[i + 1]) || dentro(t[i + 2])) { const [a, b, c] = [nome(t[i]), nome(t[i + 1]), nome(t[i + 2])]; padre.set(radice(a), radice(b)); padre.set(radice(b), radice(c)); tri.push(i, a); }
    const centro = new Set(); for (let j = 0; j < tri.length; j += 2) if (Math.abs(v(t[tri[j]], 0)) < 0.05) centro.add(radice(tri[j + 1]));
    const r = []; for (let j = 0; j < tri.length; j += 2) if (centro.has(radice(tri[j + 1]))) r.push(t[tri[j]], t[tri[j] + 1], t[tri[j] + 2]); return new THREE.BufferAttribute(new Uint32Array(r), 1);
  }

  // -------------------------------------------------------------- misure
  #reticolo({ meta, a }) {
    const [nx, ny, nz] = meta.n; this.reticolo = { meta, a, n: nx * ny * nz };
    const d = new Uint16Array(nx * ny * nz * 4); const t = new THREE.Data3DTexture(d, nx, ny, nz);
    t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
    this.u.uMis.value = t; this.u.uMisN.value.set(nx, ny, nz); this.u.uMisLo.value.set(...meta.lo); this.u.uMisHi.value.set(...meta.hi);
    this.misure = Object.fromEntries(Object.keys(a).map((k) => [k, new Molla(0, 90)])); this.misureFerme = true;
  }

  // scostamenti in centimetri dalla figura base
  misura(v, subito = false) {
    Object.assign((this.voluti ??= {}), v); const d = ORDINE_MISURE.map((k) => this.voluti[k] ?? 0);
    for (const [k, riga] of Object.entries(COMPENSA)) { const x = riga.reduce((t, c, i) => t + c * d[i], 0); if (subito) this.misure[k].salta(x); else this.misure[k].a = x; } this.misureFerme = false;
  }

  #aggiornaReticolo(dt) {
    if (this.misureFerme) return; let mossa = 0;
    for (const m of Object.values(this.misure)) { m.passo(dt); mossa = Math.max(mossa, Math.abs(m.a - m.x)); if (Math.abs(m.a - m.x) < 0.004 && Math.abs(m.v) < 0.01) m.salta(m.a); }
    const { a, n, meta } = this.reticolo; const t = this.u.uMis.value; const d = t.image.data; const s = (this.somma ??= new Float32Array(n * 3)); s.fill(0);
    for (const [k, m] of Object.entries(this.misure)) { if (!m.x) continue; const f = m.x * meta.scala[k] / 127; const v = a[k].v; for (let i = 0; i < n * 3; i++) s[i] += v[i] * f; }
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) d[i * 4 + c] = THREE.DataUtils.toHalfFloat(s[i * 3 + c]);
    t.needsUpdate = true; if (mossa === 0) this.misureFerme = true;
    this.sposta((this.perno ??= this.u.uPerno.value.clone()), this.u.uPerno.value); // la testa gira attorno al collo di adesso
  }

  // spostamento del reticolo in un punto (per metro e quote)
  sposta(p, q = new THREE.Vector3()) {
    const { a, meta } = this.reticolo; const N = meta.n; const f = [0, 1, 2].map((i) => blocca((p.getComponent(i) - meta.lo[i]) / (meta.hi[i] - meta.lo[i])) * (N[i] - 1));
    const i0 = f.map((x, i) => Math.min(Math.floor(x), N[i] - 2)), w = f.map((x, i) => x - i0[i]); const r = [0, 0, 0];
    for (const [k, m] of Object.entries(this.misure)) {
      if (!m.x) continue; const s = m.x * meta.scala[k] / 127; const v = a[k].v;
      for (let b = 0; b < 8; b++) { const [dx, dy, dz] = [b & 1, (b >> 1) & 1, b >> 2]; const j = ((i0[2] + dz) * N[1] + i0[1] + dy) * N[0] + i0[0] + dx; const p2 = (dx ? w[0] : 1 - w[0]) * (dy ? w[1] : 1 - w[1]) * (dz ? w[2] : 1 - w[2]) * s; for (let c = 0; c < 3; c++) r[c] += v[j * 3 + c] * p2; }
    }
    return q.set(p.x + r[0], p.y + r[1], p.z + r[2]);
  }

  // cima della testa: quella del corpo, da cui si conta l'altezza, e quella disegnata, più alta
  cima() { const { altezza, cima } = this.metaCorpo, y = this.sposta(new THREE.Vector3(0, altezza, 0.02)).y; return { y, disegnata: y + cima - altezza }; }

  // -------------------------------------------------------------- capi
  async prendi(chiave, avanza) {
    if (this.capi[chiave]) return this.capi[chiave];
    this.attese[chiave] ??= leggiModello(`${this.base}modelli/${chiave}.json`, avanza).then((d) => {
      const c = new Capo(d, this.u, this.condivisi); const k = CAPI[chiave]; c.slot = k.slot;
      c.uniformi.uStoffa.value.set(...k.stoffa); const fondo = c.pannelli.find((p) => p.nome === 'fondo');
      c.uniformi.uLinguetta.value = k.linguetta && fondo?.interni.length ? Math.abs(fondo.interni[0][0]) / 1000 : 0;
      for (const b of ['A', 'B']) c.colora(this.#zone(chiave, this.tono), b);
      this.uomo.add(c.gruppo); this.scena.add(c.traccia); if (this.zona) c.disponi(this.zona); if (this.scaldato) this.renderer.compile(c.gruppo, this.camera, this.scena);
      this.scenaOmbra.push(c.maglia); this.capi[chiave] = c; c.fase(0); return c;
    }).catch((e) => { delete this.attese[chiave]; throw e; }); // si potrà riprovare
    return this.attese[chiave];
  }

  #zone(chiave, tono) { const z = CAPI[chiave].colori(TONI[tono], tono); return Array.from({ length: 9 }, (_, i) => lineare(z[i])); }

  // cambia il capo di un lato: il vecchio si scuce, il nuovo si cuce. Vale l'ultimo scelto, anche se arriva prima; se la rete cade si riprova
  async vesti(slot, chiave) {
    this.voglio[slot] = chiave; let nuovo; while (!(nuovo = await this.prendi(chiave).catch(() => null)) && this.voglio[slot] === chiave) await new Promise((r) => setTimeout(r, 2000));
    const vecchia = this.look[slot]; if (this.voglio[slot] !== chiave || vecchia === chiave) return; this.look[slot] = chiave;
    const c = this.cambi[slot]; const esce = this.capi[vecchia] ? vecchia : null;
    if (this.fermo) { this.cambi[slot] = null; for (const k of (slot === 'sopra' ? ORDINE_SOPRA : ORDINE_SOTTO)) if (k !== chiave) this.capi[k]?.fase(0); return; }
    if (c?.esce && c.esce !== chiave) this.capi[c.esce].fase(0);
    this.colpo = this.t; this.cambi[slot] = { esce, entra: chiave, t: 0, da: esce ? this.capi[esce].presenza : 0, inizio: nuovo.presenza };
  }

  // -------------------------------------------------------------- tono: l'onda
  // il fronte è già passato da questo punto dello schermo? (stessa retta dello shader, senza le sfrangiature)
  passata(px, py) {
    if (!this.onda) return true; const k = this.w / this.h, [e, , dx, dy] = this.u.uOnda.value.toArray(); const lungo = 0.5 * (Math.abs(dx) * k + Math.abs(dy));
    return (px / this.h - k / 2) * dx + (0.5 - py / this.h) * dy < -lungo - 0.42 + (2 * lungo + 0.84) * e;
  }

  mondo(tono, { subito = false, direzione } = {}) {
    if (tono === this.tono && !this.onda) return; const C = this.condivisi, t = TONI[tono];
    if (this.onda) this.#chiudiOnda(); if (tono === this.tono) return;
    this.tono = tono; C.uMondoB.value.copy(lineare(t.parete)); C.uSegnoB.value.copy(lineare(t.segno));
    for (const [k, c] of Object.entries(this.capi)) c.colora(this.#zone(k, tono), 'B');
    this.luciDa = this.luciA ?? this.#luci('bianco'); this.luciA = this.#luci(tono); this.#mostraLuci();
    const a = direzione ?? (Math.random() < 0.5 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.9;
    this.u.uOnda.value.set(0, Math.random() * 40, Math.cos(a), Math.sin(a)); this.onda = { t: 0, durata: this.fermo ? 0.5 : 1.7 };
    this.#tratti(tono); if (subito) this.#chiudiOnda();
  }

  // righe sulla parete e filo della cucitura: il filo è rosso finché si vede, sul capo rosso cambia
  #tratti(tono) {
    const { uInchiostro, uFilo } = this.condivisi, schermo = (c) => new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255));
    uInchiostro.value.copy(schermo(TONI[tono].scuro ? '#FFFFFF' : '#0E0E0F')); uFilo.value.copy(schermo(tono === 'rosso' ? '#0E0E0F' : '#D3161E'));
  }

  #luci(tono) {
    // chiave, cielo alto, cielo basso, taglio, quanto della chiave arriva alla testa e alle mani, argilla, capelli, contorno dell'argilla, canotta
    return { bianco: [1.02, 0.34, 0.16, 0.55, 0.96, '#DEDEDE', '#151516', 0, '#D3161E'], nero: [1.34, 0.50, 0.26, 0.30, 0.80, '#D4D4D4', '#0E0E0F', 0.6, '#EDEDEB'], rosso: [1.06, 0.42, 0.26, 0.10, 0.94, '#D6D6D6', '#0E0E0F', 0.6, '#EDEDEB'] }[tono];
  }

  #mostraLuci() {
    const u = this.u; const lati = [[this.luciDa ?? this.#luci('bianco'), this.condivisi.uMondoA.value], [this.luciA ?? this.#luci('bianco'), this.condivisi.uMondoB.value]];
    lati.forEach(([m, par], i) => {
      // la stanza rimanda un poco del suo colore
      const media = (par.x + par.y + par.z) / 3; const tinta = par.clone().divideScalar(Math.max(media, 1e-3)).lerp(new THREE.Vector3(1, 1, 1), 0.62);
      u.uChiaveT.value[i].set(1.02, 1, 0.965).multiplyScalar(m[0]); u.uCieloT.value[i].set(0.985, 1, 1.02).multiply(tinta).multiplyScalar(m[1]);
      u.uSuoloT.value[i].copy(tinta).multiplyScalar(m[2]); u.uBordoT.value[i].set(0.96, 0.99, 1.05).multiplyScalar(m[3]); u.uPelleT.value.setComponent(i, m[4]); u.uArgillaT.value[i].copy(lineare(m[5])); u.uCapelliT.value[i].copy(lineare(m[6])); u.uContornoT.value.setComponent(i, m[7]); u.uCanottaT.value[i].copy(lineare(m[8]));
    });
  }

  #chiudiOnda() {
    const C = this.condivisi; C.uMondoA.value.copy(C.uMondoB.value); C.uSegnoA.value.copy(C.uSegnoB.value); for (const c of Object.values(this.capi)) c.fissaColori();
    this.u.uOnda.value.x = 0; this.onda = null; this.luciDa = this.luciA; this.#mostraLuci();
  }

  guarda(x, y) { Object.assign(this.meta, { x, y, t: this.t }); }

  // inquadratura: centro e altezza visibile in metri, scarto della figura in frazioni di quadro
  inquadra({ y, h, x = 0, yv = 0, rot = 0 }, subito = false) { const i = this.inq; const v = { y, h, x, yv, rot }; for (const k in v) if (subito) i[k].salta(v[k]); else i[k].a = v[k]; }

  misuraTela(w, h, dpr) {
    this.w = w; this.h = h; this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); this.u.uQuadro.value.set(w * dpr, h * dpr); this.camera.aspect = w / h; this.dpr = dpr;
  }

  // da un punto del mondo ai pixel della tela
  schermo(v, q = new THREE.Vector3()) { q.copy(v).project(this.camera); return { x: (q.x * 0.5 + 0.5) * this.w, y: (0.5 - q.y * 0.5) * this.h }; }

  // un punto della parete (davanti al rilievo) in pixel
  punto(x, y) { return this.schermo((this.vParete ??= new THREE.Vector3()).set(x, y, this.condivisi.uZetaPezzi.value)); }

  zonaPezzi(z) { if (z === this.zona) return; this.zona = z; for (const c of Object.values(this.capi)) c.disponi(z); }

  // -------------------------------------------------------------- fotogramma
  // una macchina lenta fa più passi per fotogramma: qualche scatto in più, ma la stessa velocità
  passo(dt) {
    dt = Math.min(dt, 0.2); const n = Math.max(1, Math.ceil(dt / 0.05 - 1e-6)); for (let i = 0; i < n; i++) this.#avanza(dt / n);
    for (const c of Object.values(this.capi)) c.vola(this.uomo.rotation.y);
    this.#stati(); this.#ombreggia(); this.renderer.render(this.scena, this.camera);
  }

  #avanza(dt) {
    this.t += dt; const u = this.u; u.uTempo.value = this.t;
    // giro: inerzia e coda del tessuto
    const g = this.giro; const kg = 11; const cg = 2 * Math.sqrt(kg) * 1.0; const n = Math.ceil(dt / 0.012);
    for (let i = 0; i < n; i++) { const h = dt / n; g.v += (kg * (g.a - g.x) - cg * g.v) * h; g.v = blocca(g.v, -5.4, 5.4); g.x += g.v * h; }
    this.coda.a = -g.v * 0.052; this.coda.passo(dt); u.uInerzia.value.set(blocca(this.coda.x, -0.5, 0.5), g.v);
    const rot = this.inq.rot.passo(dt); const imbardata = rot + g.x + g.extra; this.uomo.rotation.y = imbardata;
    // respiro e peso
    const r = this.fermo ? 0 : 1; u.uRespiro.value.set((Math.sin(this.t * 1.55) * 0.5 + 0.5) * 0.0042 * r, Math.sin(this.t * 0.43) * 0.0052 * r, Math.sin(this.t * 0.31 + 1) * 0.0034 * r);
    this.#sguardo(dt, imbardata); this.#battito(dt); this.#cambi(dt); this.#onda(dt); this.metro?.passo(dt); this.#aggiornaReticolo(dt); this.#inquadra(dt);
  }

  #sguardo(dt, imbardata) {
    // direzione dal volto al puntatore, in coordinate del mondo
    const m = this.meta; const fermo = this.t - (m.t ?? -99) > 4.5; const f = this.fermo ? 0 : 1;
    let yaw = blocca(m.x, -1.4, 1.4) * 44 * G * f, pit = blocca(m.y, -1.4, 1.4) * 26 * G * f;
    if (fermo && !this.fermo) { yaw = yaw * 0.25 + Math.sin(this.t * 0.37) * 5 * G + Math.sin(this.t * 0.83) * 2 * G; pit = pit * 0.25 + Math.sin(this.t * 0.51) * 1.6 * G; }
    // nel giro la testa resta sul pubblico finché può, poi scatta dall'altra parte
    let rel = yaw - imbardata; rel = Math.atan2(Math.sin(rel), Math.cos(rel)); const dietro = Math.abs(rel) > 1.9; const lim = 62 * G; let corpo = blocca(rel, -lim, lim); if (dietro) corpo *= 0.25;
    this.testa.x.k = this.testa.y.k = Math.abs(this.giro.v) > 0.6 ? 90 : 46;
    this.testa.x.a = corpo * 0.78; this.testa.y.a = blocca(pit * 0.66, -15 * G, 13 * G); const hx = this.testa.x.passo(dt), hy = this.testa.y.passo(dt);
    this.occhi.x.a = blocca(corpo - hx, -11 * G, 11 * G); this.occhi.y.a = blocca((pit - hy) * 0.9, -8 * G, 7 * G); const ex = this.occhi.x.passo(dt), ey = this.occhi.y.passo(dt);
    this.u.uTesta.value.set(hx, -hy, -hx * 0.07); this.uCorpo?.uSguardo.value.set(ex, ey).multiplyScalar(114); this.#umore(dt); // nello shader un beccheggio positivo abbassa il mento
    // un colpo d'occhio grande chiama un battito
    if (Math.abs(this.occhi.x.a - ex) > 8 * G && this.battito < 0 && this.t > (this.ultimoBattito ?? 0) + 1.4) this.prossimoBattito = Math.min(this.prossimoBattito, this.t + 0.05);
  }

  // a ogni cambio di capo le sopracciglia si alzano, poi un accenno di sorriso che si spegne da solo
  #umore(dt) {
    const m = this.umore, t = this.t - this.colpo; m.su.a = t < 0.5 ? 1 : 0; m.sorriso.a = t > 0.35 && t < 2.8 ? 1 : 0; const su = m.su.passo(dt), sorriso = m.sorriso.passo(dt); this.uCorpo?.uUmore.value.set(su, sorriso);
  }

  #battito(dt) {
    if (this.fermo) return; if (this.battito < 0 && this.t > this.prossimoBattito) { this.battito = 0; }
    if (this.battito >= 0) { this.battito += dt / 0.21; const b = this.battito, v = b < 0.3 ? dolce(dolce(b / 0.3)) : 1 - dolce(dolce((b - 0.45) / 0.55)); this.uCorpo && (this.uCorpo.uBatti.value = blocca(v)); if (b >= 1) { this.battito = -1; this.ultimoBattito = this.t; this.prossimoBattito = this.t + (Math.random() < 0.14 ? 0.22 : 2.2 + Math.random() * 3.6); this.uCorpo.uBatti.value = 0; } }
  }

  #cambi(dt) {
    for (const slot of ['sopra', 'sotto']) {
      const c = this.cambi[slot]; const corrente = this.capi[this.look[slot]]; const meta = this.fasi[slot];
      if (c) {
        c.t += dt; const fuori = c.esce ? this.capi[c.esce] : null; const te = blocca(c.t / 0.95), ti = blocca((c.t - (fuori ? 0.42 : 0)) / 1.75);
        if (fuori) { const s = c.da * (1 - te); fuori.fase(s < 0.09 ? 0 : s); }
        corrente?.fase(misto(c.inizio, meta, ti)); if (ti >= 1 && te >= 1) { this.cambi[slot] = null; this.metro.traccia(); }
      } else if (corrente && corrente.presenza !== meta) corrente.fase(meta);
    }
  }

  #onda(dt) {
    if (this.onda) {
      const o = this.onda; o.t += dt / o.durata; const p = blocca(o.t); const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; this.u.uOnda.value.x = Math.max(e, 0.001);
      if (o.t >= 1) this.#chiudiOnda();
    }
    // cifra per cifra, un bordo netto le scopre da sinistra a destra: mai a metà fra il loro colore e quello della parete
    const a = this.segno.arrivo, i = Math.min(2, Math.floor(a)); this.simbolo.visible = this.simboloOmbra.visible = a > 0; this.uArrivo.value = misto(FINE[i], FINE[i + 1], 1 - (1 - blocca(a - i)) ** 2);
  }

  #stati() {
    const u = this.uCorpo; const F = (k) => { const c = this.capi[k]; return c && c.presenza > 0 ? c : null; }; if (!u) return;
    ORDINE_SOPRA.forEach((k, i) => { const c = F(k); u.uCa.value.setComponent(i, c ? c.copre : 0); u.uOa.value.setComponent(i, c ? c.ombreggia : 0); });
    ORDINE_SOTTO.forEach((k, i) => { const c = F(k); u.uCb.value.setComponent(i, c ? c.copre : 0); u.uOb.value.setComponent(i, c ? c.ombreggia : 0); if (c) c.uniformi.uOa.value.copy(u.uOa.value); this.uScarpe.uOs.value.setComponent(i, c ? c.ombreggia : 0); this.uScarpe.uCs.value.setComponent(i, c ? c.copre : 0); });
    u.uCb.value.w = u.uOb.value.w = 1; // le scarpe ci sono sempre
    const c5 = F('f051')?.schiaccia ?? 0; u.uSchiaccia.value = c5; this.capelli.visible = c5 < 0.99; // sotto il cappuccio capelli e orecchie rientrano
  }

  #inquadra(dt) {
    const i = this.inq; const y = i.y.passo(dt), h = i.h.passo(dt), x = i.x.passo(dt), yv = i.yv.passo(dt); const c = this.camera; const d = h / 2 / Math.tan((c.fov / 2) * G);
    c.position.set(0, y, d); c.rotation.set(0, 0, 0); if (this.w) c.setViewOffset(this.w, this.h, -x * this.w, yv * this.h, this.w, this.h); c.updateProjectionMatrix(); c.updateMatrixWorld(); this.u.uCamera.value.copy(c.position); this.px = this.h / h;
    if (this.w) { const largo = (h * this.w) / this.h; this.#quadroLuce(-x * largo, y - yv * h, largo / 2, h / 2, d); }
  }

  #ombreggia() {
    if (!this.uomo) return; const R = this.renderer; this.uomo.updateMatrixWorld(true); const visibili = this.scenaOmbra.filter((m) => m.visible && (m.parent === this.uomo || m.parent.visible));
    const s = (this.scenaLuce ??= new THREE.Scene()); s.matrixWorldAutoUpdate = false; const vecchi = visibili.map((m) => { const o = m.material; m.material = m.userData.ombra; return [m, o]; });
    const t = R.getRenderTarget(); R.setRenderTarget(this.ombra); R.clear(true, true, false); s.children = visibili; this.u.uOmbra.value = null; R.render(s, this.luce); s.children = []; this.u.uOmbra.value = this.ombra.depthTexture;
    R.setRenderTarget(t); for (const [m, o] of vecchi) m.material = o;
  }
}
