import * as THREE from '../vendor/three.palco.js';
import { COMUNE, DEFORMA, LUCE, RILIEVO } from './glsl.js';

export const LO = [-0.75, -0.1, -0.75];
export const LATO = 2.1;

// valori condivisi: un solo oggetto per tutti i materiali
export function creaComuni() {
  const v = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });
  const due = () => ({ value: [new THREE.Vector3(1, 1, 1), new THREE.Vector3(1, 1, 1)] });
  return {
    uMis: { value: null }, uMisLo: v(-0.62, -0.06, -0.34), uMisHi: v(0.62, 1.94, 0.4), uMisN: v(2, 2, 2),
    uTesta: v(), uPerno: v(0, 1.615, 0.015), uArgillaT: due(), uCapelliT: due(), uCanottaT: due(), uRespiro: v(), uInerzia: { value: new THREE.Vector2() },
    uSole: v(-0.6, 0.5, 0.72), uCamera: v(), uChiaveT: due(), uCieloT: due(), uSuoloT: due(), uBordoT: due(), uPelleT: { value: new THREE.Vector2(1, 1) }, uContornoT: { value: new THREE.Vector2() },
    uOmbraM: { value: new THREE.Matrix4() }, uOmbra: { value: null }, uOmbraP: { value: new THREE.Vector4(1 / 2048, 1, 0.0035, 1) },
    uOnda: { value: new THREE.Vector4(0, 0, 0.94, 0.34) }, uQuadro: { value: new THREE.Vector2(1, 1) }, uTempo: { value: 0 },
  };
}

function materiale(comuni, propri, vert, frag, opz = {}, def = {}) {
  return new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { ...comuni, ...propri }, defines: { CAMPIONI: 12, ...def },
    vertexShader: vert, fragmentShader: frag, ...opz,
  });
}
const OMBRA_FRAG = `${COMUNE}\nout vec4 colore;\nvoid main(){ colore = vec4(1.); }`;
const OMBRA_CAPO = `${COMUNE}\nin float vTaglio; uniform vec4 uFase; out vec4 colore;\nvoid main(){ if (vTaglio > uFase.z && uFase.z < 1.) discard; colore = vec4(1.); }`;

// ================================================================ corpo
const CORPO_VERT = /* glsl */ `${COMUNE}${DEFORMA}
in vec4 pos, mi, ca, cb, oa, ob; in vec3 nrm;
uniform float uSchiaccia;        // sotto il cappuccio le orecchie rientrano
uniform vec4 uCa, uCb;           // quanto ogni capo copre il corpo
uniform vec4 uOa, uOb;           // quanto ogni capo lo mette in ombra
uniform float uSporge;           // strato intimo: scostamento dalla pelle
out vec3 vP, vN, vO; out float vAo, vCop;
void main() {
  vec3 p = pos.xyz * ${LATO.toFixed(4)} + vec3(${LO.map((x) => x.toFixed(4)).join(',')}); vec3 n = normalize(nrm);
  vO = p; p.x -= sign(p.x) * .032 * mi.y * uSchiaccia;
  // ogni capo per conto suo: il corpo rientra sotto il tessuto
  vec4 a = ca * uCa, b = cb * uCb; float cop = max(max(max(a.x, a.y), max(a.z, a.w)), max(max(b.x, b.y), max(b.z, b.w)));
  vCop = cop;
  vec4 c = mix(vec4(1.), oa, uOa), d = mix(vec4(1.), ob, uOb);
  vAo = mi.x * c.x * c.y * c.z * c.w * d.x * d.y * d.z * d.w;
  p += n * (uSporge - cop * .013);
  deforma(p, n, pos.w, 0.);
  vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; vN = mat3(modelMatrix) * n;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

// argilla satinata: un solo materiale per testa, mani e gambe; il colore segue il tono del mondo
const ARGILLA = /* glsl */ `
uniform vec3 uArgillaT[2], uCapelliT[2];
vec3 argilla(vec3 alb, vec3 N, vec3 V, float sh, float ao, float ruv, float sat) {
  vec3 kp = neutro(uChiave * uPelleL, .94); float nl = dot(N, uSole); float d = clamp((nl + .16) / 1.16, 0., 1.); d = mix(d, d * d, .25);
  // l'ombra propria resta morbida e grigia; negli angoli chiusi si spegne anche un po' della luce dura: è l'ombra di contatto
  vec3 c = alb * (kp * d * mix(1., ao, .65) * sh + neutro(cielo(N), .94) * mix(ao, sqrt(ao), .25) * 1.35); // la stanza la tocca appena: l'argilla resta bianca
  float f = pow(1. - max(dot(N, V), 0.), 4.);
  c += kp * sh * ao * ao * (lucido(N, V, uSole, ruv, .040) * .75 + lucido(N, V, uSole, ruv * .52, .040) * .22) * sat;
  c += (neutro(cielo(reflect(-V, N)), .94) * f * .35 + uBordo * taglio(N, V)) * ao * sat; float o = 1. - max(dot(N, V), 0.); return c * (1. - uContorno * o * o * sat);
}`;

// Il volto della scheda del marchio, disegnato in nero pieno sull'argilla. Il foglio è avvolto attorno alla testa: x lungo la guancia, y in alto, in millimetri dal centro.
// Ogni segno è una distanza dal suo contorno: il bordo resta liscio a ogni grandezza e niente può uscire dalla sagoma.
const VOLTO = /* glsl */ `
uniform vec3 uCentro;            // centro della testa (metri)
uniform vec2 uOcchio;            // posto dell'occhio sul foglio
uniform float uBatti;            // ammiccamento
uniform vec2 uSguardo;           // scorrimento degli occhi
uniform vec2 uUmore;             // sopracciglia su, sorriso
float copre(float d, float px) { return smoothstep(.55, -.55, d / clamp(length(vec2(dFdx(d), dFdy(d))), .3 * px, 4. * px)); } // dalla distanza alla copertura del pixel; il limite serve dove il naso copre l'altro occhio
float occhio(vec2 q, float px) { // ovale con la cima appena spianata: sguardo fermo; nel battito si schiaccia da sopra e da sotto fino a una linea curva
  vec2 r = vec2(14.7 * (1. + .12 * uBatti), mix(21.5, max(2.3, px * .7), uBatti)); float x = q.x / r.x; q.y -= (4.4 * x * x - 6.5) * smoothstep(.6, 1., uBatti);
  float k = length(q / r), d = k * (k - 1.) / max(length(q / (r * r)), 1e-4), taglio = q.y - r.y * (.84 + .16 * uUmore.x + 2. * uBatti), m = max(0., 6. - abs(d - taglio)); return max(d, taglio) + m * m / 24.;
}
float tratto(vec2 q, float l, float spesso, vec2 capi, float pende, float arco, float px) { // pennellata ad arco: mezza lunghezza, mezzo spessore, quanto ne resta ai due capi
  float x = clamp(q.x / l, -1., 1.); vec2 g = vec2(l, pende + 2. * arco * x); x = clamp(x + dot(q - vec2(l * x, pende * x + arco * x * x), g) / dot(g, g), -1., 1.); // il punto più vicino dell'arco
  return length(q - vec2(l * x, pende * x + arco * x * x)) - max(spesso * mix(1., x < 0. ? capi.x : capi.y, x * x), px * .6);
}
vec2 volto(vec3 p, float px) { // quanto nero e quanto punto di luce
  vec3 d = p - uCentro; vec2 f = vec2(atan(d.x, d.z), atan(d.y, length(d.xz))) * 114.; float s = f.x < 0. ? -1. : 1., r = max(3.7, px * .9);
  vec2 o = vec2(f.x - s * uOcchio.x, f.y - uOcchio.y) - uSguardo, c = vec2(s * (f.x - uSguardo.x * .7) - uOcchio.x - 1., f.y - uSguardo.y * .5 - uOcchio.y - 33. - 10. * uUmore.x + 2.5 * uBatti), b = f - uSguardo * .5 - vec2(1., -58.);
  float nero = max(copre(occhio(o, px), px), max(copre(tratto(c, 18.5, 4.7, vec2(.72, .50), 1.3, -1.8, px), px), copre(tratto(b, 17.5 + 2.5 * uUmore.y, 2.6, vec2(.70), 1.5, 1.7 + 4. * uUmore.y, px), px)));
  return vec2(nero, smoothstep(r + px * .55, r - px * .55, length(o - vec2(-4.2, 5.2))) * smoothstep(.35, .10, uBatti)) * step(1.655, p.y) * step(.02, d.z);
}`;
const PELLE_FRAG = /* glsl */ `${COMUNE}${LUCE}${RILIEVO}${ARGILLA}${VOLTO}
in vec3 vP, vN, vO; in float vAo, vCop;
uniform vec3 uCalza, uBoxer, uCanottaT[2];
out vec4 colore;
void main() {
  if (vCop > .985) discard; // tutto sotto i capi: non si disegna
  float w_ = accendi();
  vec3 N = normalize(vN), V = normalize(uCamera - vP); vec3 alb = mix(uArgillaT[0], uArgillaT[1], w_);
  // la mano dello scultore: grana di gesso, solo da vicino
  float mm = length(fwidth(vO)) * 1000.; float vicino = smoothstep(.9, .25, mm);
  if (vicino > 0.) { Base b = base(vP, N); float h = rumore(vec2(vO.x, vO.y + vO.z * 1.3) * 620.); N = normalize(N - pend(b, h) * .00003 * vicino); alb *= 1. + (h - .5) * .03 * vicino; }
  float calza = smoothstep(.1385, .1375, vO.y); // calze nere fin sopra la caviglia
  // sotto canotta e boxer il corpo prende il loro colore: dalle fessure fra i pezzi si vede stoffa, non pelle
  float x = abs(vO.x); bool coperto = vO.y > .784 + x * .05 && x < (vO.y < 1.18 ? .25 : vO.y < 1.30 ? .185 : vO.y < 1.40 ? .112 : 0.);
  alb = mix(alb, uCalza, calza); if (coperto) { alb = vO.y < 1.0745 ? uBoxer : mix(uCanottaT[0], uCanottaT[1], w_); calza = 1.; }
  float sh = ombra(vP + N * .001, N, 1.);
  vec2 segno = volto(vO, min(length(dFdx(vO)), length(dFdy(vO))) * 1000.);
  colore = vec4(mix(mix(stampa(argilla(alb, N, V, sh, vAo, .44, 1. - calza * .85)), vec3(.055), segno.x), vec3(1.), segno.y), 1.);
}`;

// strato intimo: canotta a costine e boxer, ritagliati sul corpo da una linea, non dalla maglia
const INTIMO_FRAG = /* glsl */ `${COMUNE}${LUCE}${RILIEVO}${ARGILLA}
in vec3 vP, vN, vO; in float vAo, vCop;
uniform vec3 uBoxer, uCanottaT[2]; out vec4 colore;
float canotta(vec3 p) {
  float x = abs(p.x), f = smoothstep(-.03, .03, p.z);
  float collo = mix(1.505 + pow(x / .078, 2.6) * .040, 1.442 + pow(x / .082, 2.8) * .085, f);
  float g = smoothstep(1.315, 1.470, p.y); float giro = mix(.235, mix(.118, .121, f), pow(g, .42));
  return min(collo - p.y, giro - x);
}
void main() {
  float w_ = accendi();
  float t = canotta(vO); float gamba = vO.y - (.780 + abs(vO.x) * .05); float d = min(t, gamba);
  float bordo = smoothstep(-.6, .6, d / max(fwidth(d), 1e-6)); if (bordo < .04 || vCop > .97) discard;
  vec3 N = normalize(vN), V = normalize(uCamera - vP); Base b = base(vP, N);
  float fascia = smoothstep(1.036, 1.037, vO.y) * smoothstep(1.075, 1.074, vO.y), sotto = smoothstep(1.0365, 1.0355, vO.y);
  // costina: un canale ogni 4,4 mm attorno al busto; ai bordi una fettuccia liscia di 9 mm
  float ang = atan(vO.x, vO.z + .01), f = ang * .155 / .0044, fw = length(vec2(dFdx(vO.x) * (vO.z + .01) - dFdx(vO.z) * vO.x, dFdy(vO.x) * (vO.z + .01) - dFdy(vO.z) * vO.x)) / dot(vec2(vO.x, vO.z + .01), vec2(vO.x, vO.z + .01)) * .155 / .0044, profilo = smoothstep(.0098, .0082, d) * (1. - sotto);
  float k = smoothstep(.44, .15, fw) * (1. - sotto) * (1. - fascia * .4) * (1. - profilo);
  float h = (-.0010 * exp(-pow(d / .0024, 2.)) + .0007 * profilo) * smoothstep(.0013, .0004, fwidth(d));
  vec3 canale = normalize(cross(vec3(0., 1., 0.), N)) * cos(f * 6.2831) * .40 * k; // pendenza esatta: niente marezzature
  float bordi = -.0007 * (exp(-pow((vO.y - 1.0365) / .0012, 2.)) + exp(-pow((vO.y - 1.0745) / .0012, 2.)));
  vec3 inc = (pend(b, h + bordi) + canale) * .9; inc *= min(1., 1.2 / max(length(inc), 1e-4)); N = normalize(N - inc);
  vec3 alb = mix(mix(uCanottaT[0], uCanottaT[1], w_), uBoxer * (1. + .12 * fascia), smoothstep(1.075, 1.074, vO.y));
  float nl = dot(N, uSole); float sh = ombra(vP, N, 1.);
  float riga = max(.0009, fwidth(d) * .8), ao = vAo * (1. - .40 * .0009 / riga * exp(-pow((d - .0098) / riga, 2.)) * (1. - sotto)) * (1. - .16 * k * (.5 - .5 * sin(f * 6.2831)));
  vec3 c = alb * neutro(uChiave * uPelleL * max(nl, 0.) * sh + cielo(N) * ao, .94);
  colore = vec4(stampa(c), bordo);
}`;

// capelli: una superficie sola, pettinata in strumenti/volto.mjs, nera e satinata
const CAPELLI_VERT = /* glsl */ `${COMUNE}${DEFORMA}
in vec4 pos; in vec3 nrm, rag; uniform float uSchiaccia, uRientra; out vec3 vP, vN; out float vAo;
void main() { // il cappuccio preme: prima il ciuffo si abbassa a un taglio corto, poi tutto rientra nel cranio
  vec3 giu = rag * uRientra; giu *= mix(max(0., 1. - .0095 / max(length(giu), 1e-4)) * min(1., uSchiaccia / .7), 1., max(0., uSchiaccia - .7) / .3);
  vec3 p = pos.xyz * ${LATO.toFixed(4)} + vec3(${LO.map((x) => x.toFixed(4)).join(',')}) + giu, n = nrm; vAo = pos.w; deforma(p, n, 1., 0.);
  vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; vN = mat3(modelMatrix) * n; gl_Position = projectionMatrix * viewMatrix * w;
}`;
const CAPELLI_FRAG = /* glsl */ `${COMUNE}${LUCE}${ARGILLA}
in vec3 vP, vN; in float vAo; out vec4 colore;
void main() {
  float w_ = accendi(); vec3 N = normalize(vN), V = normalize(uCamera - vP); float ao = vAo * vAo, sh = ombra(vP + N * .003, N, 1.);
  // nero satinato: riflesso largo e morbido; la luce di contorno stacca la sagoma dalla parete scura
  vec3 c = argilla(mix(uCapelliT[0], uCapelliT[1], w_), N, V, sh, ao, .5, 0.) + uChiave * uPelleL * sh * ao * (lucido(N, V, uSole, .46, .05) * 1.1 + lucido(N, V, uSole, .34, .05) * .12);
  float f = 1. - max(dot(N, V), 0.); c += (neutro(cielo(reflect(-V, N)), .9) * (.012 + .10 * pow(f, 4.)) + uBordo * pow(f, 3.4) * smoothstep(-.4, .5, N.y) * .7) * ao; colore = vec4(stampa(c), 1.);
}`;
export const matCapelli = (comuni, propri, ombra) => materiale(comuni, propri, CAPELLI_VERT, ombra ? OMBRA_FRAG : CAPELLI_FRAG, ombra ? { side: THREE.DoubleSide } : {});

export function matCorpo(comuni, propri, tipo) {
  const u = { uSporge: { value: tipo === 'intimo' ? 0.0016 : 0 }, ...propri };
  if (tipo === 'pelle') return materiale(comuni, u, CORPO_VERT, PELLE_FRAG);
  if (tipo === 'intimo') return materiale(comuni, u, CORPO_VERT, INTIMO_FRAG, { alphaToCoverage: true });
  return materiale(comuni, u, CORPO_VERT, OMBRA_FRAG, { side: THREE.DoubleSide });
}

// ================================================================ capi
const CAPO_VERT = /* glsl */ `${COMUNE}${DEFORMA}
in vec4 pos, arr; in vec4 nrm; in vec2 uv; in vec2 ds; in vec4 cu; in vec4 mi; in vec4 occ;
uniform vec3 uUv;                // origine e ampiezza delle coordinate di cartamodello (metri)
uniform float uSmax;
uniform vec4 uFase;              // volo, cucitura, uscita, seme
uniform vec2 uGesto;             // il cappuccio che si tira su: 0 sulla schiena, 1 in testa; radianti che fa (0 = capo senza)
uniform vec4 uPezzi[NPEZZI];     // sulla parete: x, y, ritardo, rotazione
uniform vec4 uCuore[NPEZZI];     // centro sul cartamodello, curvatura con cui avvolge il corpo (negativa: parte a rovescio), verso sulla parete
uniform vec3 uArrivo[NPEZZI];    // centro sul corpo
uniform vec4 uBase[NPEZZI];      // piano del centro sul corpo
uniform vec4 uVolo[NPEZZI];      // verso della punta, quanto è avvolto, quanto ha la forma del capo
uniform vec4 uPose[NPEZZI * 4];  // posizione e scala, poi l'orientamento di coda, centro e punta
uniform float uScalaP;           // scala dei pezzi quando sono sulla parete
uniform vec4 uOa;
out vec3 vP; centroid out vec3 vN; out vec2 vU; out vec4 vD; centroid out vec4 vC; centroid out vec4 vA; flat out int vZ; out float vTeso, vTaglio;
float dolce(float t) { t = clamp(t, 0., 1.); return t * t * t * (t * (t * 6. - 15.) + 10.); }
vec3 volta(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
float solleva(inout vec3 p, inout vec3 n) { // gira attorno al collo e davanti alla gola resta fermo: non attraversa la testa. Restituisce quanto la stoffa segue lo sguardo
  if (uGesto.y == 0. || p.y < 1.60) return 1.; const vec2 K = vec2(1.600, -.020); vec2 r = p.yz - K; float t = uGesto.x, w = smoothstep(0., .115, r.x - .6 * max(r.y, -.02)), a = uGesto.y * (1. - t) * w, c = cos(a), s = sin(a);
  r *= 1. + w * (.10 * sin(PI * t) - .18 * (1. - t) * (1. - t)); p = vec3(p.x * (1. + w * .10 * sin(PI * t * .74 + .81)* (1. - t * t * t)), K + vec2(r.x * c + r.y * s, r.y * c - r.x * s)); n.yz = vec2(n.y * c + n.z * s, n.z * c - n.y * s); return mix(1., t, w);
}
void main() {
  vec3 p = pos.xyz * ${LATO.toFixed(4)} + vec3(${LO.map((x) => x.toFixed(4)).join(',')}), a = arr.xyz * ${LATO.toFixed(4)} + vec3(${LO.map((x) => x.toFixed(4)).join(',')});
  vec3 n = normalize(nrm.xyz); vec2 q = uv * uUv.z + uUv.xy; int z = int(mi.x * 255. + .5), k = int(mi.y * 255. + .5);
  vU = q; vD = vec4(ds.x * 40., ds.y * uSmax * 1000., 0., 0.); vC = vec4(cu.x * 25.5, cu.y * 31.875, cu.z, cu.w); vZ = z;
  vec4 oc = mix(vec4(1.), occ, uOa); vA = vec4(mi.z * oc.x * oc.y * oc.z * oc.w, mi.w, step(uCuore[k].z, 0.), 0.);
  // cucitura: i lembi si chiudono dal basso verso l'alto
  float c = dolce(uFase.y * 1.75 - (p.y / 1.7) * .55 - .10); vTeso = c;
  vec3 g = mix(a, p, c), m = n;
  if (z == 5 || z == 6) g += n * .0028 * c; // la zip sta sopra i lembi: bordi dritti anche da vicino
  float segue = solleva(g, m); vTeso *= segue; deforma(g, m, pos.w * c * segue, arr.w * c); vec4 w = modelMatrix * vec4(g, 1.); vec3 M = mat3(modelMatrix) * m;
  vTaglio = 0.;
  if (uFase.x < 1.) { // il volo: un foglio piatto che si avvolge quando è arrivato
    vec4 z0 = uPezzi[k], c0 = uCuore[k], o = uVolo[k]; vTaglio = clamp((2.35 - q.y * uScalaP - z0.y) / 2.5, 0., 1.) * .75 + z0.z * .2;
    if (z == 5 || z == 6) q.x *= smoothstep(0., .4, o.w); vec2 s = (q - c0.xy) * vec2(c0.w, 1.); // sul foglio com'è appeso; sulla parete la zip non si vede ancora
    // il capo già addosso, srotolato su un raggio più largo
    vec4 Q = uBase[k] * vec4(-1., -1., -1., 1.); vec3 l = volta(Q, g - uArrivo[k]), nl = volta(Q, m); float G = c0.z, su = sign(G), te = s.x * G, kk = max(o.z, .002), d = te * (1. - kk);
    l.x += (sin(kk * te) / kk - sin(te)) / G; l.z += ((cos(kk * te) - 1.) / kk - cos(te) + 1.) / G; nl.xz = vec2(nl.x * cos(d) - nl.z * sin(d), nl.z * cos(d) + nl.x * sin(d));
    // sul foglio il risvolto degli orli (nrm.w) sta dietro al suo pezzo e la zip davanti
    float aria = o.w * (1. - o.z); l = mix(vec3(s, z == 5 || z == 6 ? .0025 : -.0015 * nrm.w), l, o.w); l.z += aria * .02 * sin(s.x * 9. + s.y * 6. + uFase.w + uFase.x * 9.); nl = normalize(mix(vec3(0., 0., su), nl, o.w));
    // orientamento diverso dalla coda alla punta: il foglio si flette mentre gira
    float la = clamp(dot(s, o.xy), -1., 1.); vec3 pe = vec3(la * (la - 1.) * .5, 1. - la * la, la * (la + 1.) * .5), v = vec3(0.); M = vec3(0.);
    vec4 A = uPose[k * 4]; for (int i = 0; i < 3; i++) { vec4 B = uPose[k * 4 + 1 + i]; v += pe[i] * volta(B, l); M += pe[i] * volta(B, nl); }
    w.xyz = A.xyz + A.w * v; M = normalize(M); vTeso = min(vTeso, o.z);
  }
  vP = w.xyz; vN = M; gl_Position = projectionMatrix * viewMatrix * w;
}`;

const CAPO_FRAG = /* glsl */ `${COMUNE}${LUCE}${RILIEVO}
in vec3 vP; centroid in vec3 vN; in vec2 vU; in vec4 vD; centroid in vec4 vC; centroid in vec4 vA; flat in int vZ; in float vTeso, vTaglio;
uniform vec4 uFase;
uniform vec3 uColA[9], uColB[9]; // per zona: tessuto, costina, cappuccio, cintura, linguetta, zip, metallo, fodera, filo
uniform vec4 uStoffa;            // tipo, ruvidezza, pelosità, macchia
uniform float uLinguetta;
out vec4 colore;
float tratto(float d, float s, float riga, float px, out float corsa) { // fila di punti a distanza "riga" dal bordo (mm)
  if (riga < .05) return 0.; float x = abs(d - riga), l = max(.42, px * .6); corsa = fract(s / 3.4);
  return smoothstep(l + px * .5, l - px * .5, x) * smoothstep(.0, .10, corsa) * smoothstep(1., .82, corsa) * min(1., .42 / l * 1.15);
}
void main() {
  float w_ = accendi();
  if (vTaglio > uFase.z && uFase.z < 1.) discard;
  vec3 N = normalize(vN), V = normalize(uCamera - vP);
  float vista = dot(N, V); bool dritto = gl_FrontFacing, fuori = vTeso < .5 ? vista > 0. : dritto || vista > -min(.18, 2. * fwidth(vista)); if (!fuori) N = -N; // sul filo del profilo i triangoli voltati contano ancora come dritto; più dentro è fodera. In volo decide la piega, non il triangolo
  int z = vZ; if (z == 1 && uLinguetta > 0. && abs(vU.x) > uLinguetta) z = 4; if (z == 4 && abs(vU.x) < uLinguetta) z = 1;
  int zc = (!fuori && z != 5 && z != 6) ? 7 : z;
  vec3 P = vP; Base b = base(P, N); vec3 gu = pend(b, vU.x), gv = pend(b, vU.y), gd = pend(b, vD.x) * .001; vec3 inc = vec3(0.);
  float px = max(length(vec2(dFdx(vU.x), dFdy(vU.x))), length(vec2(dFdx(vU.y), dFdy(vU.y)))) * 1000.; // millimetri per pixel
  vec3 k = uColA[zc]; vec3 kb = uColB[zc]; float tinta = 1., ruv = uStoffa.y, felpa = uStoffa.z, spec = .038; float dentro = vA.y * .9 + .05, ao = fuori ? mix(.95, dritto ? vA.x : max(vA.x, dentro), vTeso) : mix(.5, dentro, vTeso); float scava = 0.; float filo = 0.;
  if (!fuori && vA.z > .5) { float r = 1. - vTeso; k = mix(k, uColA[z], r); kb = mix(kb, uColB[z], r); ao = mix(ao, .95, r); } // fondo, cintura e colletto partono a rovescio: finché volano hanno la faccia del dritto
  if (z == 1 || z == 4) { // costina 2x2
    float f = vU.x / .0052; float fw = fwidth(f), a = smoothstep(.60, .16, fw); float s = sin(f * 6.2831), c = cos(f * 6.2831);
    inc += gu * c * (.62 * a); tinta *= 1. - a * .30 * smoothstep(.15, -.95, s); tinta *= 1. - (1. - a) * .10; ruv = .92; felpa = .25;
    float m = vU.y / .0011, mw = fwidth(m), ma = smoothstep(.5, .15, mw); inc += gv * cos(m * 6.2831) * .16 * ma;
  } else if (z == 5) { // zip: nastro e denti
    float x = vU.x * 1000., y = vU.y * 1000.; float dente = smoothstep(2.1, 1.8, abs(x)); float passo = 2.4, f = fract(y / passo + (x > 0. ? .5 : 0.)); float yw = fwidth(y / passo), a = smoothstep(.55, .15, yw);
    float t = smoothstep(.08, .22, f) * smoothstep(.92, .78, f); tinta = mix(.93, mix(.84, mix(.42, 1.06, t), a), dente); inc += gv * (cos(f * 6.2831) * .55 * a * dente); ruv = mix(.85, .34, dente); spec = .05; felpa = 0.;
  } else if (z == 6) { ruv = .26; spec = .6; felpa = 0.; }
  else {
    int tipo = int(uStoffa.x + .5); vec2 mm = vU * 1000.;
    if (tipo == 0) { // jersey: coste sottili
      float a = smoothstep(.6, .2, px / .9); inc += gu * cos(mm.x / .9 * 6.2831) * .20 * a + gv * cos(mm.y / .75 * 6.2831 + sin(mm.x / .9 * 6.2831) * 1.2) * .16 * a;
      tinta *= 1. + (rumore(mm * .9) - .5) * .06 * smoothstep(1.4, .4, px);
    } else if (tipo == 1) { // felpa: superficie compatta e morbida
      float a = smoothstep(.6, .2, px / 1.2); inc += gu * cos(mm.x / 1.2 * 6.2831) * .15 * a + gv * cos(mm.y / 1.0 * 6.2831) * .12 * a; float r = nuvole(mm * .22); tinta *= 1. + (r - .47) * .09;
    } else if (tipo == 2) { // nylon tecnico: mano secca, micro-increspature
      float a = smoothstep(2.6, .5, px); float e = .0012; vec2 q = vU * 95.; float h0 = nuvole(q), hx = nuvole(q + vec2(.12, 0.)), hy = nuvole(q + vec2(0., .12)); inc += (gu * (hx - h0) + gv * (hy - h0)) * 1.15 * a;
      vec2 r = abs(fract(vU / .0050) - .5); float g = smoothstep(.47, .5, max(r.x, r.y)) * smoothstep(1.6, .4, px); tinta *= 1. - g * .06;
    } else if (tipo == 3) { // lino: trama irregolare
      float a = smoothstep(.75, .2, px / .8); float fx = rumore(vec2(mm.x / .8, mm.y * .045)), fy = rumore(vec2(mm.x * .045, mm.y / .8)); tinta *= 1. + ((fx - .5) * .20 + (fy - .5) * .20) * mix(.35, 1., a) * smoothstep(3.2, .5, px);
      inc += (gu * cos(mm.x / .8 * 6.2831) + gv * cos(mm.y / .8 * 6.2831)) * .22 * a;
    } else { // tessuto della F.05.1: fondo appena marezzato
      float r = nuvole(vU * 60.), r2 = nuvole(vU * 210. + 9.); tinta *= 1. + (smoothstep(.40, .62, r) - .5) * .055 + (r2 - .47) * .08; float a = smoothstep(.6, .2, px / 1.); inc += (gu * cos(mm.x * 6.2831) + gv * cos(mm.y * 6.2831)) * .14 * a;
    }
  }
  if (uStoffa.w > 0.) tinta *= 1. + (nuvole(vU * 14.) - .47) * uStoffa.w;
  // cuciture: solco, impunture, filetto
  float d = max(vD.x, 0.), s = vD.y; float vicino = smoothstep(9., 1.5, px);
  if (fuori && z < 5) {
    float lar = max(1.15, px * .75); float g = exp(-pow(d / lar, 2.)) * vC.z * min(1., 1.4 / lar * 1.1); scava = g; inc += gd * (-2. * d / (1.9 * 1.9)) * -exp(-pow(d / 1.9, 2.)) * .85 * vC.z * vicino;
    // il tessuto tira appena accanto alla cucitura
    float tira = smoothstep(15., 3., d) * vC.z; float sf = s / 11.; inc += (gu * .5 + gv * .5) * (rumore(vec2(sf, d * .12)) - .5) * .20 * tira * vicino * (uStoffa.x == 0. ? .5 : 1.);
    float c1, c2; float t1 = tratto(d, s, vC.x, px, c1), t2 = tratto(d, s, vC.y, px, c2); filo = max(t1, t2) * smoothstep(3.2, 1.1, px);
    filo *= smoothstep(.06, .02, (fwidth(vC.x) + fwidth(vC.y)) / px); // dove due cuciture diverse si incontrano la distanza dal bordo non dice più niente: niente punti storti
    float fs = 0.; if (vC.x > .05) fs = exp(-pow((d - vC.x) / 1.1, 2.)); if (vC.y > .05) fs = max(fs, exp(-pow((d - vC.y) / 1.1, 2.))); scava = max(scava, fs * .30 * smoothstep(3.5, 1., px)); 
    if (vC.w > .5) { float f = smoothstep(1.5 + px * .5, 1.5 - px * .5, d) * min(1., 1.5 / max(1.5, px * .5)); k = mix(k, uColA[8], f); kb = mix(kb, uColB[8], f); scava *= 1. - f; inc += gd * sin(clamp(d / 1.5, 0., 1.) * PI) * .7 * f; }
  }
  float piega = length(inc); inc *= min(1., 1.1 / max(piega, 1e-4)) * smoothstep(.02, .30, dot(N, V)); N = normalize(N - inc);
  float w = w_; vec3 alb = mix(k, kb, w) * tinta; if (filo > 0.) alb = mix(alb, z == 1 || z == 4 ? alb * 1.35 + .004 : mix(uColA[8], uColB[8], w), filo * (1. - vC.w)); alb *= 1. - scava * .55; ao *= 1. - scava * .45;
  float nl = dot(N, uSole), nv = max(dot(N, V), 0.); float sh = ombra(vP, fuori ? normalize(vN) : -normalize(vN), 1.); if (!fuori) sh *= .92;
  float dif = max(nl, 0.); dif = mix(dif, dif * .82 + .18 * smoothstep(-.25, .6, nl), felpa);
  vec3 am = cielo(N); if (z == 5 || z == 6) am = neutro(am, .85); // la zip resta bianca anche davanti alla parete rossa
  vec3 c = alb * (uChiave * dif * sh + am * ao);
  if (z == 6) { vec3 R = reflect(-V, N); c = alb * (neutro(cielo(R), .85) * .9 * ao + uChiave * pow(max(dot(R, uSole), 0.), 24.) * 2.4 * sh + .06); }
  float davanti = fuori ? smoothstep(-.10, .0, vista) : 0.; c += uChiave * lucido(N, V, uSole, ruv, spec) * sh * (1. - felpa * .7) * davanti; // la fodera è opaca: dentro al cappuccio niente riflessi
  c += (alb * .55 + .004) * pow(1. - nv, 3.) * (felpa * .9 + .10) * (cielo(N) * ao + uChiave * sh * max(nl, 0.) * .6); // peluria in controluce
  c += uBordo * taglio(normalize(vN), V) * ao * (.4 + felpa * .6) * vTeso * davanti;
  // bagliore sottile del fronte che passa
  c += mix(kb, vec3(1.), .5) * orlo() * .16;
  colore = vec4(stampa(c), 1.);
}`;
export function matCapo(comuni, propri, n, ombra) {
  return materiale(comuni, propri, CAPO_VERT, ombra ? OMBRA_CAPO : CAPO_FRAG, { side: THREE.DoubleSide }, { NPEZZI: n });
}

// ================================================================ scarpe
const SCARPA_VERT = /* glsl */ `${COMUNE}${DEFORMA}
in vec4 pos; in vec4 nrm; in vec4 mi, cop; uniform float uLatoS; uniform vec3 uOs, uCs; out vec3 vP, vN, vO; out float vAo, vCop;
void main() {
  vec3 p = pos.xyz * ${LATO.toFixed(4)} + vec3(${LO.map((x) => x.toFixed(4)).join(',')}), n = normalize(nrm.xyz); vO = p; p.x *= uLatoS; n.x *= uLatoS;
  vec3 o = mix(vec3(1.), mi.yzw, uOs); float oc = o.x * o.y * o.z; vAo = mi.x * oc; vCop = max(max(cop.x * uCs.x, cop.y * uCs.y), cop.z * uCs.z); deforma(p, n, 0., 0.);
  vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; vN = mat3(modelMatrix) * n; gl_Position = projectionMatrix * viewMatrix * w;
}`;
const SCARPA_FRAG = /* glsl */ `${COMUNE}${LUCE}${RILIEVO}
in vec3 vP, vN, vO; in float vAo, vCop; uniform vec3 uCuoio, uSuola; out vec4 colore;
void main() {
  if (vCop > .82) discard; // sotto il pantalone
  float w_ = accendi();
  vec3 N = normalize(vN), V = normalize(uCamera - vP); float gomma = smoothstep(.0050, .0038, vO.y); Base b = base(vP, N); float mm = length(fwidth(vO)) * 1000.;
  float g = nuvole(vO.xz * 420. + vO.y * 300.); N = normalize(N - pend(b, g) * .00016 * smoothstep(1.2, .3, mm) * (1. - gomma));
  vec3 alb = mix(uCuoio, uSuola, gomma); float sh = ombra(vP, N, 1.), nl = max(dot(N, uSole), 0.); vec3 c = alb * (uChiave * nl * sh + neutro(cielo(N), .85) * vAo);
  c += uChiave * sh * (lucido(N, V, uSole, .34, .045) * (1. - gomma) + lucido(N, V, uSole, .7, .03) * gomma);
  vec3 R = reflect(-V, N); float f = .045 + .955 * pow(1. - max(dot(N, V), 0.), 5.); float cinta = smoothstep(.15, .55, R.y) * smoothstep(1., .75, R.y) * (.55 + .45 * smoothstep(-.2, .5, -R.x)); c += neutro(cielo(R), .85) * cinta * f * vAo * 1.5 * (1. - gomma); // cuoio nero anche davanti alla parete rossa
  colore = vec4(stampa(c), 1.);
}`;
export const matScarpa = (comuni, propri, ombra) => materiale(comuni, propri, SCARPA_VERT, ombra ? OMBRA_FRAG : SCARPA_FRAG, { side: THREE.DoubleSide });

// ================================================================ parete, pavimento, lettere
const PARETE_VERT = /* glsl */ `${COMUNE}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec3 position, normal; out vec3 vP, vN;
void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
const PARETE_FRAG = /* glsl */ `${COMUNE}${LUCE}
in vec3 vP, vN; uniform vec3 uMondoA, uMondoB; uniform float uZeta, uTerra, uStaccoP; uniform vec4 uPiedi; out vec4 colore;
void main() {
  float w_ = accendi();
  vec3 N = normalize(vN); vec3 alb = mix(uMondoA, uMondoB, w_); float sh = ombra(vP, N, uStaccoP);
  // intonaco: grana finissima e una sfumatura larga
  float g = (nuvole(vP.xy * 3.1 + vP.z) - .47) * .035 + (rumore(vP.xy * 700. + vP.z * 500.) - .5) * .018; alb *= 1. + g;
  float nl = max(dot(N, uSole), 0.); 
  // buio all'attacco fra parete e pavimento, e sotto le scarpe
  float ang = 1. - .20 * exp(-length(vec2(vP.z - uZeta, vP.y - uTerra)) * 3.2); float ao = ang;
  vec2 a = (vP.xz - uPiedi.xy) * vec2(1., .55), b = (vP.xz - uPiedi.zw) * vec2(1., .55); ao *= 1. - .62 * (exp(-dot(a, a) * 210.) + exp(-dot(b, b) * 210.)) * step(vP.y, uTerra + .02);
  float cade = mix(1.05, .86, smoothstep(-2.2, 2.6, vP.x)) * mix(.93, 1.04, smoothstep(0., 2.4, vP.y));
  vec3 c = alb * (uChiave * nl * sh * cade * uParete.x + cielo(N) * ao * uParete.y);
  c += mix(uMondoB, vec3(1.), .5) * orlo() * .10;
  colore = vec4(stampa(c), 1.);
}`.replace('uniform float uZeta', 'uniform vec2 uParete; uniform float uZeta');
export const matParete = (comuni, propri) => materiale(comuni, propri, PARETE_VERT, PARETE_FRAG);

const LETTERE_VERT = /* glsl */ `${COMUNE}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec3 position, normal; uniform vec3 uSole, uCamera; uniform float uZeta;
out vec3 vP, vN; out float vX;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.); vec3 n = normal; vX = position.x + .5;
#ifdef PROIEZIONE
  float d = max(w.z - uZeta, 0.); w.xyz -= uSole * (d / uSole.z); w.z = uZeta + .0015; n = vec3(0., 0., 1.);
  if (position.z < .5) { vec3 b = (modelMatrix * vec4(position.xy, 1., 1.)).xyz - uCamera; w.xyz = uCamera + b * ((w.z - uCamera.z) / b.z); } // l'ombra parte dal bordo della faccia così come lo si vede, senza spuntare dal lato della luce
#endif
  vP = w.xyz; vN = n; gl_Position = projectionMatrix * viewMatrix * w;
}`;
const LETTERE_FRAG = /* glsl */ `${COMUNE}${LUCE}
in vec3 vP, vN; in float vX; uniform vec3 uSegnoA, uSegnoB, uMondoA, uMondoB; uniform float uStaccoP, uArrivo; uniform vec2 uParete; out vec4 colore;
void main() {
  float w_ = accendi(); if (vX > uArrivo) discard; // fin dove il simbolo è già entrato
  vec3 N = normalize(vN);
#ifdef PROIEZIONE
  colore = vec4(stampa(mix(uMondoA, uMondoB, w_) * cielo(N) * uParete.y), 1.);
#else
  vec3 alb = mix(uSegnoA, uSegnoB, w_); alb *= 1. + (nuvole(vP.xy * 5.) - .47) * .03; float sh = ombra(vP, N, uStaccoP), nl = max(dot(N, uSole), 0.);
  float cade = mix(1.05, .86, smoothstep(-2.2, 2.6, vP.x)) * mix(.93, 1.04, smoothstep(0., 2.4, vP.y));
  vec3 am = neutro(cielo(N), .85), c = alb * (uChiave * nl * sh * cade * uParete.x + am * uParete.y); c += mix(uSegnoB, vec3(1.), .5) * orlo() * .14; colore = vec4(stampa(c), 1.);
#endif
}`;
export const matLettere = (comuni, propri, proietta) => materiale(comuni, propri, LETTERE_VERT, LETTERE_FRAG,
  proietta ? { depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, side: THREE.DoubleSide } : {}, proietta ? { PROIEZIONE: 1 } : {});

// ================================================================ metro da sarto
const METRO_VERT = /* glsl */ `${COMUNE}${DEFORMA}
in vec3 position, normal; in vec2 uv; uniform float uSegue; out vec3 vP, vN; out vec2 vU;
void main() {
  vec3 p = position, n = normal; if (uSegue > .5) deforma(p, n, 0., 0.);
  vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; vN = mat3(modelMatrix) * n; vU = uv; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z -= .00012 * gl_Position.w;
}`;
const METRO_FRAG = /* glsl */ `${COMUNE}${LUCE}
in vec3 vP, vN; in vec2 vU; uniform sampler2D uNastro; uniform float uCorsa, uLungo; out vec4 colore;
void main() {
  float w_ = accendi();
  if (vU.x > uCorsa) discard; vec3 N = normalize(vN); if (!gl_FrontFacing) N = N * sign(dot(N, normalize(uCamera - vP)) + 1e-4);
  vec3 alb = texture(uNastro, vec2(vU.x * uLungo / 220., vU.y)).rgb; float bordo = smoothstep(.0, .05, vU.y) * smoothstep(1., .95, vU.y); alb *= .82 + .18 * bordo;
  // il rosso resta rosso anche nei toni scuri
  vec3 k = uChiave * mix(1., uPelleL, .9); float sh = mix(.45, 1., ombra(vP, N, 1.)); vec3 c = alb * (k * (max(dot(N, uSole), 0.) * .7 + .3) * sh + cielo(N) * .9); colore = vec4(stampa(c), 1.);
}`;
export const matMetro = (comuni, propri) => materiale(comuni, propri, METRO_VERT, METRO_FRAG, { side: THREE.DoubleSide });

// ================================================================ filo della cucitura
const FILO_VERT = CAPO_VERT.replace('in vec4 occ;', 'in vec4 occ; in vec4 altro, altroArr; in vec2 lato; uniform vec2 uQuadroF; uniform float uSpesso;')
  .replace(/void main\(\) \{[\s\S]*$/, /* glsl */ `
vec4 punto(vec4 P, vec4 A, out float c) {
  vec3 p = P.xyz * ${LATO.toFixed(4)} + vec3(${LO.map((x) => x.toFixed(4)).join(',')}), a = A.xyz * ${LATO.toFixed(4)} + vec3(${LO.map((x) => x.toFixed(4)).join(',')});
  c = dolce(uFase.y * 1.75 - (p.y / 1.7) * .55 - .10); vec3 m = normalize(nrm.xyz), g = mix(a, p, c); float segue = solleva(g, m); deforma(g, m, P.w * c * segue, A.w * c); vec4 w = modelMatrix * vec4(g, 1.); w.xyz += normalize(mat3(modelMatrix) * m) * .0022; return w;
}
out float vVivo;
void main() {
  float c, c2; vec4 a = punto(pos, arr, c), b = punto(altro, altroArr, c2); vec4 A = projectionMatrix * viewMatrix * a, B = projectionMatrix * viewMatrix * b;
  vec2 d = (B.xy / B.w - A.xy / A.w) * uQuadroF; float l = length(d); vec2 n = l > 1e-4 ? vec2(-d.y, d.x) / l : vec2(0., 1.);
  // il filo compare quando il volo è finito e sparisce quando la cucitura è chiusa
  float su = smoothstep(.0, .16, uFase.y * 1.75 - (vec3(pos.xyz * ${LATO.toFixed(4)} + vec3(${LO.map((x) => x.toFixed(4)).join(',')})).y / 1.7) * .55 + .12); vVivo = su * (1. - smoothstep(.965, 1., c)) * smoothstep(.92, 1., uFase.x);
  gl_Position = A; gl_Position.xy += n * lato.x * uSpesso / uQuadroF * 2. * A.w; gl_Position.z -= .0004 * A.w;
}`);
const FILO_FRAG = `${COMUNE} in float vVivo; uniform vec3 uFilo; out vec4 colore; void main(){ if(vVivo<.02) discard; colore=vec4(uFilo,vVivo); }`;
export const matFilo = (comuni, propri, n) => materiale(comuni, propri, FILO_VERT, FILO_FRAG, { transparent: true, depthWrite: false, side: THREE.DoubleSide }, { NPEZZI: n });

// ================================================================ righe del cartamodello sulla parete
const TRACCIA_VERT = /* glsl */ `${COMUNE}
uniform mat4 viewMatrix, projectionMatrix; in vec3 position; in vec4 altro; uniform vec4 uPezzi[NPEZZI]; uniform float uZeta, uSpesso, uScalaP; uniform vec2 uQuadroF; uniform float uForbici; out float vS; flat out float vT, vTagliato;
// position: x,y del punto (metri, cartamodello) e pannello; altro: punto successivo, lato, ascissa lungo la linea
vec3 posa(vec2 q, int k) { vec4 z = uPezzi[k]; if (z.w > 50.) { z.w -= 100.; q.x = -q.x; } float c = cos(z.w), s = sin(z.w); return vec3(mat2(c, s, -s, c) * q * uScalaP + z.xy, uZeta + .002); }
void main() { int k = int(position.z + .5); vec4 A = projectionMatrix * viewMatrix * vec4(posa(position.xy, k), 1.), B = projectionMatrix * viewMatrix * vec4(posa(altro.xy, k), 1.);
  vec2 d = (B.xy / B.w - A.xy / A.w) * uQuadroF; float l = length(d); vec2 n = l > 1e-4 ? vec2(-d.y, d.x) / l : vec2(0.); vS = altro.w; vT = uPezzi[k].z;
  vTagliato = step(altro.w, uForbici * 1.6 - vT * .5 - .02); gl_Position = A; gl_Position.xy += n * altro.z * uSpesso * (1. + vTagliato) / uQuadroF * 2. * A.w; }`;
const TRACCIA_FRAG = /* glsl */ `${COMUNE} in float vS; flat in float vT, vTagliato; uniform vec3 uInchiostro; uniform vec2 uTraccia; uniform float uRighe; out vec4 colore; // comparsa, opacità
void main() { float t = clamp(uTraccia.x * 1.5 - vT * .5, 0., 1.); if (vS > t) discard; colore = vec4(uInchiostro, uTraccia.y * uRighe * (1. + vTagliato * .8)); }`; // dove sono passate le forbici la riga è piena
export const matTraccia = (comuni, propri, n) => materiale(comuni, propri, TRACCIA_VERT, TRACCIA_FRAG, { transparent: true, depthWrite: false, side: THREE.DoubleSide }, { NPEZZI: n });
