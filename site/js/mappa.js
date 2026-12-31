import * as THREE from '../vendor/three.palco.js';
import { leggiModello } from './dati.js';
import { materiale } from './materiali.js';
import { COMUNE, LUCE } from './glsl.js';
import { Molla } from './molla.js';

// Il plastico del quartiere: davanti ai piedi dell'uomo il pavimento scende verso chi guarda e porta le strade e i palazzi veri
// (li prepara strumenti/mappa.py). Luce, colori e onda sono quelli della parete.
// Tutto si misura in pixel dello schermo; metri: x verso destra, y verso il fondo, il negozio in 0,0.
const ANGOLO = 40 * Math.PI / 180; // quanto è alzata la tavola: le ombre dei palazzi sono calcolate per questo angolo
const SEN = Math.sin(ANGOLO); const COS = Math.cos(ANGOLO);
const blocca = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

const TAVOLA = /* glsl */ `
uniform vec4 uVista;             // metro al centro (x, y), pixel per metro, quanto sono cresciuti i palazzi
uniform vec4 uTavola;            // dove sta quel metro: x dal centro dello schermo, distanza dal bordo lungo la tavola; quota del bordo, distanza di chi guarda
uniform vec2 uMezzo;
const vec3 SU = vec3(0., ${SEN.toFixed(5)}, ${(-COS).toFixed(5)}), FUORI = vec3(0., ${COS.toFixed(5)}, ${SEN.toFixed(5)});
vec3 posa(vec2 m, float z) { vec2 q = (m - uVista.xy) * uVista.z; return vec3(uTavola.x + q.x, uTavola.z, 0.) + SU * (q.y - uTavola.y) + FUORI * z * uVista.z; }
vec4 proietta(vec3 p) { float w = (uTavola.w - p.z) / uTavola.w; return vec4(p.xy / uMezzo, -p.z / 6000. * w, w); }
`;
const COLORI = /* glsl */ `
uniform vec3 uMondoA, uMondoB, uSegnoA, uSegnoB, uAccentoA, uAccentoB;
uniform vec4 uVelo;              // a sinistra, dove sta la risposta: forza, fin qui pieno, fin qui niente; in basso, dove stanno le domande
uniform float uSfuma;            // quanto è alta la sfumatura sopra le domande
const vec3 FUORI = vec3(0., ${COS.toFixed(5)}, ${SEN.toFixed(5)});
vec3 mondo_, segno_, accento_;
vec3 terra() { return mondo_ * .97 * (uChiave * dot(FUORI, uSole) + cielo(FUORI)); }
void tinte(float w) { mondo_ = mix(uMondoA, uMondoB, w); segno_ = mix(uSegnoA, uSegnoB, w); accento_ = mix(uAccentoA, uAccentoB, w); }
float lato() { return uVelo.x * smoothstep(uVelo.z, uVelo.y, gl_FragCoord.x); }
float velo() { return max(lato(), smoothstep(uVelo.w + uSfuma, uVelo.w, gl_FragCoord.y)); }
vec4 chiudi(vec3 c) { c = mix(c, terra(), velo()); c += mix(mondo_, vec3(1.), .5) * orlo() * .10; return vec4(stampa(c), 1.); }
`;

// -------------------------------------------------------------- quello che sta steso: terra, verde, strade, ombre
const PIANO_VERT = /* glsl */ `${COMUNE}${TAVOLA}
in vec2 pos; void main() { gl_Position = proietta(posa(pos * .1, 0.)); }`;
const TERRA_VERT = /* glsl */ `${COMUNE} in vec2 pos; void main() { gl_Position = vec4(pos, .99, 1.); }`;
const PIANO_FRAG = /* glsl */ `${COMUNE}${LUCE}${COLORI}
uniform vec2 uTinta; uniform float uOrlo; out vec4 colore;  // da terra a strada, quanto è chiara la terra
void main() {
  if (gl_FragCoord.y > uOrlo) discard; tinte(accendi()); vec3 alb = mix(mondo_ * uTinta.y, max(segno_ * 1.06, mondo_ * 1.3 + .034), uTinta.x);
  colore = chiudi(alb * (uChiave * dot(FUORI, uSole) + cielo(FUORI)));
}`;
const OMBRE_FRAG = /* glsl */ `${COMUNE}${LUCE}${COLORI}
uniform float uOrlo; out vec4 colore; float grigio(vec3 c) { return dot(c, vec3(.3, .6, .1)); }
void main() { // scurisce quello che c'è sotto di quanto toglie la luce dura
  if (gl_FragCoord.y > uOrlo) discard; tinte(accendi()); vec3 k = uChiave * dot(FUORI, uSole), c = cielo(FUORI);
  colore = vec4(vec3(mix(pow(grigio(c) / grigio(k + c), 1. / 2.2), 1., velo())), 1.);
}`;

// -------------------------------------------------------------- palazzi
const CASE_VERT = /* glsl */ `${COMUNE}${TAVOLA}
in vec3 pos; in vec2 centro; out vec3 vP; out float vH, vC;
void main() {
  vec2 c = centro * .1; float d = length(c), lungo = (c.y - uVista.y) * uVista.z - uTavola.y;
  // crescono a cerchio attorno al negozio, e solo quando sono sulla tavola
  float su = smoothstep(0., 1., clamp(uVista.w * 1.9 - d / 900., 0., 1.)) * smoothstep(2., -26., lungo);
  su *= clamp((-2. - lungo * SU.y) / max(pos.z * .1 * uVista.z * FUORI.y, 1.), 0., 1.); // nessuno sporge oltre il bordo: lì ci sono le scarpe
  vH = pos.z * .1; vC = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); vP = posa(pos.xy * .1, vH * su); gl_Position = proietta(vP); if (su <= .001) gl_Position = vec4(2., 2., 2., 1.);
}`;
const CASE_FRAG = /* glsl */ `${COMUNE}${LUCE}${COLORI}
in vec3 vP; in float vH, vC; uniform float uRosso, uOrlo; out vec4 colore;
void main() {
  vec3 N = normalize(cross(dFdx(vP), dFdy(vP))); if (N.z < 0.) N = -N; if (gl_FragCoord.y > uOrlo) discard; tinte(accendi());
  vec3 alb = mix(segno_ * (.965 + .07 * vC), accento_ / cala_, uRosso); float ao = mix(.60, 1., smoothstep(0., 8., vH));
  vec3 riflesso = cielo(N); riflesso = mix(riflesso, vec3(dot(riflesso, vec3(.3, .6, .1))), uRosso); // il negozio non prende il colore della parete: nel tono rosso diventerebbe rosa
  colore = chiudi(alb * (uChiave * max(dot(N, uSole), 0.) + riflesso * ao));
}`;

// -------------------------------------------------------------- la strada a piedi: un nastro di spessore fisso
const VIA_VERT = /* glsl */ `${COMUNE}${TAVOLA}
in vec4 pos; in vec2 lato; uniform float uSpesso; out float vS; // punto, punto dopo; lato, quanta strada fin qui
void main() {
  vec3 a = posa(pos.xy, 0.), b = posa(pos.zw, 0.); vec2 d = b.xy - a.xy; float l = length(d); vec2 n = l > 1e-3 ? vec2(-d.y, d.x) / l : vec2(0.);
  a.xy += n * lato.x * uSpesso; vS = lato.y; gl_Position = proietta(a);
}`;
const VIA_FRAG = /* glsl */ `${COMUNE}${LUCE}${COLORI}
in float vS; uniform float uOrlo; uniform vec2 uCorsa; out vec4 colore; // fin dove, opacità
void main() { if (vS > uCorsa.x || gl_FragCoord.y > uOrlo || gl_FragCoord.y < uVelo.w) discard; tinte(accendi()); colore = vec4(stampa(accento_ * 1.05 / cala_), uCorsa.y * (1. - lato())); }`;

export class Mappa {
  constructor(palco, { meta, a }) {
    this.p = palco; this.meta = meta; this.scena = new THREE.Scene(); const C = palco.condivisi;
    this.u = {
      uVista: { value: new THREE.Vector4(0, 0, 1.5, 0) }, uTavola: { value: new THREE.Vector4(0, 100, 0, 2500) }, uMezzo: { value: new THREE.Vector2(1, 1) }, uOrlo: { value: 0 }, uVelo: { value: new THREE.Vector4(0, 0, 1, 0) }, uSfuma: { value: 32 },
      uMondoA: C.uMondoA, uMondoB: C.uMondoB, uSegnoA: C.uSegnoA, uSegnoB: C.uSegnoB, uAccentoA: C.uAccentoA, uAccentoB: C.uAccentoB, uCorsa: { value: new THREE.Vector2(0, 1) }, uSpesso: { value: 1.6 },
    };
    const attr = (d) => new THREE.BufferAttribute(d.v, d.c, false); let ordine = 0;
    const metti = (g, m) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = ordine++; this.scena.add(x); return x; };
    const steso = { depthTest: false, depthWrite: false, side: THREE.DoubleSide };
    const piano = (nome) => { const g = new THREE.BufferGeometry(); g.setAttribute('pos', attr(a[nome])); g.setIndex(new THREE.BufferAttribute(a[`${nome}_t`].v, 1)); return g; };
    const tinta = (x, y) => ({ ...this.u, uTinta: { value: new THREE.Vector2(x, y) } });

    const tutto = new THREE.BufferGeometry(); tutto.setAttribute('pos', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)); tutto.setIndex([0, 1, 2, 0, 2, 3]);
    metti(tutto, materiale(palco.u, tinta(0, 0.97), TERRA_VERT, PIANO_FRAG, steso));
    metti(piano('verde'), materiale(palco.u, tinta(0, 0.86), PIANO_VERT, PIANO_FRAG, steso));
    metti(piano('sentieri'), materiale(palco.u, tinta(0.5, 1), PIANO_VERT, PIANO_FRAG, steso));
    metti(piano('strade'), materiale(palco.u, tinta(1, 1), PIANO_VERT, PIANO_FRAG, steso));
    metti(piano('ferro'), materiale(palco.u, tinta(0, 0.5), PIANO_VERT, PIANO_FRAG, steso));
    metti(piano('ombre'), materiale(palco.u, this.u, PIANO_VERT, OMBRE_FRAG, { ...steso, transparent: true, blending: 5, blendEquation: 100, blendSrc: 208, blendDst: 200 })); // moltiplica
    for (const [nome, rosso] of [['palazzi', 0], ['negozio', 1]]) {
      const g = piano(nome); g.setAttribute('centro', attr(a[`${nome}_c`])); metti(g, materiale(palco.u, { ...this.u, uRosso: { value: rosso } }, CASE_VERT, CASE_FRAG, { side: THREE.DoubleSide }));
    }
    this.via = metti(this.#nastro(meta.percorso), materiale(palco.u, this.u, VIA_VERT, VIA_FRAG, { ...steso, transparent: true }));

    // dove si guarda e con quanta strada già disegnata: tutto con le molle, come la camera
    this.m = { x: new Molla(0, 22), y: new Molla(0, 22), s: new Molla(1, 22), vx: new Molla(0, 22), vy: new Molla(0, 22), velo: new Molla(0, 30), corsa: new Molla(0, 9), su: new Molla(0, 3.2) };
  }

  static async carica(palco, url, avanza) { return new Mappa(palco, await leggiModello(url, avanza)); }

  #nastro(punti) {
    const pos = [], lato = [], idx = []; const tratti = punti.slice(1).map((b, i) => [punti[i], b, Math.hypot(b[0] - punti[i][0], b[1] - punti[i][1])]); const tot = tratti.reduce((t, q) => t + q[2], 0); let s = 0;
    for (const [a, b, l] of tratti) {
      const k = pos.length / 4; for (const v of [1, -1]) { pos.push(...a, ...b); lato.push(v, s / tot); } s += l; for (const v of [-1, 1]) { pos.push(...b, ...a); lato.push(v, s / tot); } idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('pos', new THREE.Float32BufferAttribute(pos, 4)); g.setAttribute('lato', new THREE.Float32BufferAttribute(lato, 2)); g.setIndex(idx); return g;
  }

  // bordo: dove finisce il pavimento, in pixel dall'alto. basso: altezza della fascia delle domande, in pixel dal fondo
  posa({ bordo, basso = 0 }) { this.bordo = bordo; this.basso = basso; }

  // x, y: metri da mettere sotto il punto px, py dello schermo; s: pixel per metro; velo: [forza, da, a]
  guarda({ x, y, s, px, py, velo, corsa = 0 }, subito = false) {
    const v = { x, y, s: Math.log(s), vx: px, vy: py, velo: velo ? 1 : 0, corsa }; if (velo) this.lembo = velo;
    for (const k in v) if (subito) this.m[k].salta(v[k]); else this.m[k].a = v[k];
  }
  cresci(quanto = 1, subito = false) { if (subito) this.m.su.salta(quanto); else this.m.su.a = quanto; }

  passo(dt) {
    const { m, p, u } = this; for (const k in m) m[k].passo(dt); const D = p.h / 2 / Math.tan(10 * Math.PI / 180), r = p.dpr;
    const orlo = p.h / 2 - this.bordo, Y = p.h / 2 - m.vy.x, giu = D * (orlo - Y) / (D * SEN - Y * COS); // dallo schermo alla tavola
    u.uTavola.value.set((m.vx.x - p.w / 2) * (D - giu * COS) / D, giu, orlo, D); u.uVista.value.set(m.x.x, m.y.x, Math.exp(m.s.x), blocca(m.su.x)); u.uMezzo.value.set(p.w / 2, p.h / 2);
    u.uOrlo.value = Math.round((p.h - this.bordo) * r); const l = this.lembo ?? [0, 0, 1]; u.uVelo.value.set(m.velo.x * 0.96, l[0] * r, l[1] * r, this.basso * r); u.uSfuma.value = 32 * r; u.uCorsa.value.set(m.corsa.x, blocca(m.corsa.x * 8)); this.via.visible = m.corsa.x > 0.002;
  }

  // a che altezza dello schermo cadrebbe un metro lontano così, guardando la mappa in quest'altro modo
  quota({ y, s, py }, lontano, bordo, h) {
    const D = h / 2 / Math.tan(10 * Math.PI / 180), orlo = h / 2 - bordo, Y = h / 2 - py; const su = (lontano - y) * s - D * (orlo - Y) / (D * SEN - Y * COS);
    return h / 2 - (orlo + su * SEN) * D / (D + su * COS);
  }

  // un metro della mappa in pixel dello schermo; z è l'altezza da terra
  punto(x, y, z = 0) {
    const { p } = this, v = this.u.uVista.value, t = this.u.uTavola.value; const qx = t.x + (x - v.x) * v.z, su = (y - v.y) * v.z - t.y, a = z * v.z; const Y = t.z + su * SEN + a * COS, Z = -su * COS + a * SEN, k = t.w / (t.w - Z);
    return { x: p.w / 2 + qx * k, y: p.h / 2 - Y * k, k, dentro: su < 0 };
  }
  // la trasformazione CSS che stende una scritta sulla tavola, girata di tanti gradi
  matrice(x, y, gradi) { const q = this.punto(x, y), g = gradi * Math.PI / 180, c = Math.cos(g) * q.k, s = Math.sin(g) * q.k; return { ...q, css: `matrix(${c.toFixed(4)},${(-s * SEN).toFixed(4)},${s.toFixed(4)},${(c * SEN).toFixed(4)},${q.x.toFixed(2)},${q.y.toFixed(2)})` }; }

  disegna(renderer, camera) { renderer.autoClear = false; renderer.clearDepth(); renderer.render(this.scena, camera); renderer.autoClear = true; }
}
