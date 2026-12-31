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
    uTesta: v(), uPerno: v(0, 1.615, 0.015), uRespiro: v(), uInerzia: { value: new THREE.Vector2() },
    uSole: v(-0.6, 0.5, 0.72), uCamera: v(), uChiaveT: due(), uCieloT: due(), uSuoloT: due(), uBordoT: due(), uPelleT: { value: new THREE.Vector2(1, 1) }, uCalaT: { value: new THREE.Vector2(0, 0) },
    uOmbraM: { value: new THREE.Matrix4() }, uOmbra: { value: null }, uOmbraP: { value: new THREE.Vector4(1 / 2048, 1, 0.0035, 1) },
    uOnda: { value: new THREE.Vector4(0, 0, 0.94, 0.34) }, uQuadro: { value: new THREE.Vector2(1, 1) }, uTempo: { value: 0 },
  };
}

export function materiale(comuni, propri, vert, frag, opz = {}, def = {}) {
  return new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { ...comuni, ...propri }, defines: { CAMPIONI: 12, ...def },
    vertexShader: vert, fragmentShader: frag, ...opz,
  });
}
const OMBRA_FRAG = `${COMUNE}\nout vec4 colore;\nvoid main(){ colore = vec4(1.); }`;
const OMBRA_CAPO = `${COMUNE}\nin float vTaglio; uniform vec4 uFase; out vec4 colore;\nvoid main(){ if (vTaglio > uFase.z && uFase.z < 1.) discard; colore = vec4(1.); }`;

// ================================================================ corpo
const CORPO_VERT = /* glsl */ `${COMUNE}${DEFORMA}
in vec4 pos; in vec4 nrm; in vec2 uv; in vec4 bl; in vec4 mi; in vec4 ca, cb, oa, ob;
uniform float uBatti;            // ammiccamento
uniform vec4 uCa, uCb;           // quanto ogni capo copre il corpo
uniform vec4 uOa, uOb;           // quanto ogni capo lo mette in ombra
uniform float uSporge;           // strato intimo: scostamento dalla pelle
out vec3 vP, vN, vO; out vec2 vU; out float vAo, vTesta, vCop, vDens;
#ifdef GUSCI
out float vStrato, vLung;
#endif
void main() {
  vec3 p = pos.xyz * ${LATO.toFixed(4)} + vec3(${LO.map((x) => x.toFixed(4)).join(',')}); vec3 n = normalize(nrm.xyz);
  vO = p; vTesta = nrm.w; vDens = mi.y;
  p += bl.xyz * .016 * uBatti;
  // ogni capo per conto suo: il corpo rientra sotto il tessuto
  vec4 a = ca * uCa, b = cb * uCb; float cop = max(max(max(a.x, a.y), max(a.z, a.w)), max(max(b.x, b.y), max(b.z, b.w)));
  vCop = cop;
  vec4 c = mix(vec4(1.), oa, uOa), d = mix(vec4(1.), ob, uOb);
  vAo = mi.x * c.x * c.y * c.z * c.w * d.x * d.y * d.z * d.w;
  p += n * (uSporge - cop * .013);
#ifdef GUSCI
  float s = (float(gl_InstanceID) + 1.) / float(GUSCI); vStrato = s; vLung = mi.z;
  p += n * (.0008 + .0052 * mi.z) * s * (1. - cop); p.y -= .0010 * s * s * mi.z;
#endif
  deforma(p, n, pos.w, 0.);
  vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; vN = mat3(modelMatrix) * n; vU = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const PELLE_FRAG = /* glsl */ `${COMUNE}${LUCE}${RILIEVO}
in vec3 vP, vN, vO; in vec2 vU; in float vAo, vTesta, vCop, vDens;
uniform sampler2D uTexTesta, uTexPelle;
uniform vec3 uCalza, uCanotta, uBoxer;
out vec4 colore;
void main() {
  if (vCop > .985) discard; // tutto sotto i capi: non si disegna
  float w_ = accendi();
  vec3 N = normalize(vN), V = normalize(uCamera - vP);
  vec3 alb = vTesta > .5 ? texture(uTexTesta, vU).rgb : texture(uTexPelle, vU).rgb;
  // pori e grana fine, solo da vicino
  float mm = length(fwidth(vO)) * 1000.; float vicino = smoothstep(.9, .25, mm);
  float capelli = vTesta > .5 ? smoothstep(.25, .8, vDens) : 0.;
  if (vicino > 0.) {
    Base b = base(vP, N); vec3 q = vO * 1400.;
    float h = rumore(q.xy + q.z * .7) * .6 + rumore(q.zy * 1.9 + q.x) * .4; float r = rumore(vO.xy * 420. + vO.z * 300.);
    N = normalize(N - (pend(b, h) * .000055 + pend(b, r) * .00012) * vicino * (1. - capelli) );
    alb *= 1. + (h - .5) * .05 * vicino;
  }
  float calza = smoothstep(.1385, .1375, vO.y); // calze nere fin sopra la caviglia
  // sotto canotta e boxer il corpo prende il loro colore: dalle fessure fra i pezzi si vede stoffa, non pelle
  float x = abs(vO.x); bool coperto = vO.y > .784 + x * .05 && x < (vO.y < 1.18 ? .25 : vO.y < 1.30 ? .185 : vO.y < 1.40 ? .112 : 0.);
  alb = mix(alb, uCalza, calza); if (coperto) { alb = vO.y < 1.0745 ? uBoxer : uCanotta; calza = 1.; }
  float nl = dot(N, uSole); float sh = ombra(vP + N * .001, N, 1.);
  // diffusione sotto pelle: il terminatore vira al rosso
  vec3 av = mix(vec3(.34, .13, .07), vec3(0.), max(calza, capelli)); vec3 d = clamp((nl + av) / (1. + av), 0., 1.); d = d * d * (.35) + d * .65;
  vec3 s3 = mix(vec3(sh), pow(vec3(sh), vec3(.62, .95, 1.08)), 1. - calza);
  vec3 ao = mix(pow(vec3(vAo), vec3(.72, 1.05, 1.18)), vec3(vAo), max(calza, capelli));
  vec3 kp = uChiave * uPelleL; vec3 c = alb * (kp * d * s3 + cielo(N) * ao * 1.05);
  float ruv = mix(.46, .60, smoothstep(.02, .09, abs(vO.x))) + capelli * .12; ruv = vTesta > .5 ? ruv : .58;
  float sp = lucido(N, V, uSole, ruv, .030) * .85 + lucido(N, V, uSole, .27, .028) * .16; sp *= 1. - calza * .9;
  c += kp * sp * sh * (1. - capelli * .55);
  c += uBordo * taglio(N, V) * vAo * (1. - calza * .6);
  colore = vec4(stampa(c), 1.);
}`;

// strato intimo: canotta a costine e boxer, ritagliati sul corpo da una linea, non dalla maglia
const INTIMO_FRAG = /* glsl */ `${COMUNE}${LUCE}${RILIEVO}
in vec3 vP, vN, vO; in vec2 vU; in float vAo, vTesta, vCop, vDens;
uniform vec3 uCanotta, uBoxer; out vec4 colore;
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
  vec3 alb = mix(uCanotta, uBoxer * (1. + .12 * fascia), smoothstep(1.075, 1.074, vO.y));
  float nl = dot(N, uSole); float sh = ombra(vP, N, 1.);
  float riga = max(.0009, fwidth(d) * .8), ao = vAo * (1. - .40 * .0009 / riga * exp(-pow((d - .0098) / riga, 2.)) * (1. - sotto)) * (1. - .16 * k * (.5 - .5 * sin(f * 6.2831)));
  vec3 c = alb * (uChiave * uPelleL * max(nl, 0.) * sh + cielo(N) * ao);
  colore = vec4(stampa(c), bordo);
}`;

const CAPELLI_FRAG = /* glsl */ `${COMUNE}${LUCE}
in vec3 vP, vN, vO; in vec2 vU; in float vAo, vTesta, vCop, vDens, vStrato, vLung; out vec4 colore;
float dado(ivec2 p) { uvec2 q = uvec2(p) * uvec2(1597334677u, 3812015801u); uint n = (q.x ^ q.y) * 1597334677u; n ^= n >> 15; n *= 2246822519u; return float(n >> 8) / 16777215.; }
void main() {
  float w_ = accendi();
  if (vCop > .4 || vDens < .03) discard;
  vec3 N = normalize(vN), V = normalize(uCamera - vP); float nv = max(dot(N, V), 0.);
  vec2 q = vU * vec2(640., 1190.); ivec2 i = ivec2(floor(q)); vec2 f = fract(q) - .5; float r = dado(i);
  vec2 g = f - (vec2(dado(i + 71), dado(i + 133)) - .5) * .55 - vec2(.10, -.05) * vStrato;
  float raggio = .50 * (1. - vStrato * .62), w = max(length(dFdx(q)), length(dFdy(q)));
  float vicino = r < vDens * (1. - vStrato * .35) ? smoothstep(raggio + w * .5, raggio - w * .5 - .08, length(g)) : 0.;
  float lontano = vDens * mix(.95, .30, vStrato) * (.82 + .36 * r);
  float cop = mix(vicino, lontano, smoothstep(.45, 1.1, w)); cop *= mix(1., smoothstep(.0, .42, nv), vStrato * .9);
  if (cop < .06) discard;
  float sh = ombra(vP, N, 1.4); vec3 alb = vec3(.0118, .0094, .0083) * (.40 + 1.15 * vStrato) * (.75 + .5 * r);
  vec3 T = normalize(N + vec3(.1, -.25, .2)); float th = dot(T, normalize(uSole + V)), s = pow(sqrt(max(0., 1. - th * th)), 26.);
  vec3 c = alb * (uChiave * uPelleL * max(dot(N, uSole) * .8 + .2, 0.) * sh * 1.25 + cielo(N) * vAo * (.35 + .65 * vStrato)) + vec3(.020, .018, .017) * s * sh * vStrato * nv;
  colore = vec4(stampa(c), cop);
}`;

export function matCorpo(comuni, propri, tipo) {
  const u = { uSporge: { value: tipo === 'intimo' ? 0.0016 : 0 }, ...propri };
  if (tipo === 'pelle') return materiale(comuni, u, CORPO_VERT, PELLE_FRAG);
  if (tipo === 'intimo') return materiale(comuni, u, CORPO_VERT, INTIMO_FRAG, { alphaToCoverage: true });
  if (tipo === 'capelli') return materiale(comuni, u, CORPO_VERT, CAPELLI_FRAG, { alphaToCoverage: true }, { GUSCI: 12 });
  return materiale(comuni, u, CORPO_VERT, OMBRA_FRAG, { side: THREE.DoubleSide });
}

// ================================================================ occhi, ciglia, sopracciglia
const OCCHIO_VERT = /* glsl */ `${COMUNE}${DEFORMA}
in vec3 position; uniform vec3 uCentro; uniform float uRaggio; uniform vec2 uSguardo;
out vec3 vP, vN, vL, vH;
void main() {
  vec3 d = normalize(position); mat3 r = ruota(vec3(uSguardo, 0.)); vL = d; vec3 g = r * d; vH = g;
  // la cornea sporge appena
  float c = smoothstep(.93, 1., d.z); vec3 p = uCentro + g * uRaggio * (1. + c * .055); vec3 n = g;
  deforma(p, n, 1., 0.); vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; vN = mat3(modelMatrix) * n; gl_Position = projectionMatrix * viewMatrix * w;
}`;
const OCCHIO_FRAG = /* glsl */ `${COMUNE}${LUCE}
in vec3 vP, vN, vL, vH; uniform sampler2D uTexOcchio; uniform float uBatti; out vec4 colore;
void main() {
  float w_ = accendi();
  vec3 N = normalize(vN), V = normalize(uCamera - vP), l = normalize(vL); vec2 u = l.xy;
  float r = length(u); u *= mix(1., .90, smoothstep(.42, .30, r)); // l'iride pare più dentro
  vec3 a = texture(uTexOcchio, u * .5 * vec2(1., 1.) + .5).rgb; if (l.z < 0.) a = vec3(.6);
  float pal = smoothstep(.62, -.10, vH.y) * smoothstep(-1.05, -.55, vH.y) * (1. - .45 * smoothstep(.35, .85, abs(vH.x))); // ombra delle palpebre
  float sh = ombra(vP + N * .0025, N, 1.2); float nl = max(dot(N, uSole) * .75 + .25, 0.);
  vec3 c = a * (uChiave * uPelleL * nl * sh * .82 + cielo(N) * .95) * mix(.30, 1., pal);
  vec3 R = reflect(-V, N); float s = smoothstep(.9935, .9965, dot(R, normalize(uSole + vec3(0., .16, 0.))));
  vec3 F = vec3(dot(R, normalize(vec3(.75, .35, .6))), dot(R, vec3(0., 1., 0.)), 0.); float fin = smoothstep(.93, .97, F.x) * .22;
  c += vec3(.95) * s * (.35 + .65 * sh) + fin * vec3(.8, .85, .9) * .5;
  c += lucido(N, V, uSole, .16, .035) * uChiave * sh * .25;
  colore = vec4(stampa(c), 1.);
}`;
export const matOcchio = (comuni, propri) => materiale(comuni, propri, OCCHIO_VERT, OCCHIO_FRAG);

const PELI_VERT = /* glsl */ `${COMUNE}${DEFORMA}
in vec4 pos; in vec2 uv; in vec4 bl; in float k; uniform float uBatti; out vec2 vU; out float vK; out vec3 vP;
void main() {
  vec3 p = pos.xyz * ${LATO.toFixed(4)} + vec3(${LO.map((x) => x.toFixed(4)).join(',')}); p += bl.xyz * .016 * uBatti; p.z += .0006; vec3 n = vec3(0., 0., 1.);
  deforma(p, n, 1., 0.); vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; vU = uv; vK = k; gl_Position = projectionMatrix * viewMatrix * w;
}`;
const PELI_FRAG = /* glsl */ `${COMUNE}${LUCE}
in vec2 vU; in float vK; in vec3 vP; uniform sampler2D uTexPeli; out vec4 colore;
void main() {
  float w_ = accendi(); float a = texture(uTexPeli, vU).r; a = mix(clamp(a * 1.75, 0., .96), clamp(a * 1.25, 0., .9), vK); if (a < .02) discard;
  float sh = ombra(vP, vec3(0., 0., 1.), 1.); vec3 c = mix(vec3(.022, .015, .012), vec3(.008), vK) * (.6 + 1.3 * sh); colore = vec4(stampa(c), a); }`;
export const matPeli = (comuni, propri) => materiale(comuni, propri, PELI_VERT, PELI_FRAG, { transparent: true, depthWrite: false, side: THREE.DoubleSide });

// ================================================================ capi
const CAPO_VERT = /* glsl */ `${COMUNE}${DEFORMA}
in vec4 pos, arr; in vec4 nrm; in vec2 uv; in vec2 ds; in vec4 cu; in vec4 mi; in vec4 occ;
uniform vec3 uUv;                // origine e ampiezza delle coordinate di cartamodello (metri)
uniform float uSmax;
uniform vec4 uFase;              // volo, cucitura, uscita, seme
uniform vec4 uPezzi[NPEZZI];     // sulla parete: x, y, ritardo, rotazione
uniform float uZeta;             // parete
uniform float uScalaP;           // scala dei pezzi quando sono sulla parete
uniform float uMano;             // quanto si toglie l'ombra della mano sulla coscia
uniform vec4 uOa;
out vec3 vP; centroid out vec3 vN; out vec2 vU; out vec4 vD; centroid out vec4 vC; centroid out vec4 vA; flat out int vZ; out float vTeso, vTaglio;
float dolce(float t) { t = clamp(t, 0., 1.); return t * t * t * (t * (t * 6. - 15.) + 10.); }
void main() {
  vec3 p = pos.xyz * ${LATO.toFixed(4)} + vec3(${LO.map((x) => x.toFixed(4)).join(',')}), a = arr.xyz * ${LATO.toFixed(4)} + vec3(${LO.map((x) => x.toFixed(4)).join(',')});
  vec3 n = normalize(nrm.xyz); vec2 q = uv * uUv.z + uUv.xy; int z = int(mi.x * 255. + .5), k = int(mi.y * 255. + .5);
  vU = q; vD = vec4(ds.x * 40., ds.y * uSmax * 1000., uMano * smoothstep(-.10, -.13, p.x) * smoothstep(-.24, -.22, p.x) * smoothstep(.60, .68, p.y) * smoothstep(.96, .93, p.y), 0.); vC = vec4(cu.x * 25.5, cu.y * 31.875, cu.z, cu.w); vZ = z;
  vec4 oc = mix(vec4(1.), occ, uOa); vA = vec4(mi.z * oc.x * oc.y * oc.z * oc.w, mi.w, 0., 0.);
  // cucitura: i lembi si chiudono dal basso verso l'alto
  float c = dolce(uFase.y * 1.75 - (p.y / 1.7) * .55 - .10); vTeso = c;
  vec3 g = mix(a, p, c); vec3 m = n;
  deforma(g, m, pos.w * c, arr.w * c); vec4 w = modelMatrix * vec4(g, 1.); vec3 M = mat3(modelMatrix) * m;
  vTaglio = 0.;
  if (uFase.x < 1.) { // volo dal cartamodello sulla parete all'intorno del corpo
    vec4 z0 = uPezzi[k]; float t = clamp((uFase.x * 1.6 - z0.z * .6), 0., 1.); float onda = q.y * .35 + q.x * .12; t = dolce(clamp(t * 1.25 - onda * .22, 0., 1.));
    float sp = 1.; if (z0.w > 50.) { z0.w -= 100.; sp = -1.; } float cs = cos(z0.w), sn = sin(z0.w); vec2 piano = q; if (z == 5 || z == 6) piano.x -= .034; vec3 f = vec3(mat2(cs, sn, -sn, cs) * vec2(piano.x * sp, piano.y) * uScalaP + z0.xy, uZeta + (z == 5 || z == 6 ? .0025 : 0.));
    vTaglio = clamp((2.35 - f.y) / 2.5, 0., 1.) * .75 + z0.z * .2;
    float arco = sin(t * PI); vec3 v = mix(f, w.xyz, t); v.z += arco * .42; v.y += arco * .06; v.x += arco * .05 * sin(q.y * 7. + uFase.w); v.z += arco * .05 * sin(q.x * 9. + q.y * 6. + uFase.w * 2. + t * 5.);
    w.xyz = v; M = normalize(mix(vec3(0., 0., 1.), M, t)); vTeso = min(vTeso, t);
  }
  vP = w.xyz; vN = M; vec4 o = viewMatrix * w; gl_Position = projectionMatrix * o;
#ifndef OMBRA
  // la zip sta sopra il tessuto: le pieghe accanto, alte qualche millimetro, le mangerebbero i bordi
  if (z == 5 || z == 6) { o.z += .006; o = projectionMatrix * o; gl_Position.z = o.z / o.w * gl_Position.w; }
#endif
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
  // sul profilo, per un paio di pixel, i triangoli voltati contano come il lato all'aperto: il dritto quasi dappertutto, la fodera dov'è rivoltata
  float fv = dot(N, V), lembo = min(.18, fwidth(fv) * 2.); bool fuori = fv > lembo || (vA.x >= vA.y ? gl_FrontFacing || fv > -lembo : gl_FrontFacing && fv > 0.); if (!fuori) N = -N;
  int z = vZ; if (z == 1 && uLinguetta > 0. && abs(vU.x) > uLinguetta) z = 4; if (z == 4 && abs(vU.x) < uLinguetta) z = 1;
  int zc = (!fuori && z != 5 && z != 6) ? 7 : z;
  vec3 P = vP; Base b = base(P, N); vec3 gu = pend(b, vU.x), gv = pend(b, vU.y), gd = pend(b, vD.x) * .001; vec3 inc = vec3(0.);
  float px = max(length(vec2(dFdx(vU.x), dFdy(vU.x))), length(vec2(dFdx(vU.y), dFdy(vU.y)))) * 1000.; // millimetri per pixel
  vec3 k = uColA[zc]; vec3 kb = uColB[zc]; float tinta = 1., ruv = uStoffa.y, felpa = uStoffa.z, spec = .038; float ao = z == 5 ? .92 : fuori ? mix(.95, vA.x, vTeso) : mix(.5, vA.y * .9 + .05, vTeso); float scava = 0.; float filo = 0.;
  if (z == 1 || z == 4) { // costina 2x2
    float f = vU.x / .0052; float fw = fwidth(f), a = smoothstep(.60, .16, fw); float s = sin(f * 6.2831), c = cos(f * 6.2831);
    inc += gu * c * (.62 * a); tinta *= 1. - a * .30 * smoothstep(.15, -.95, s); tinta *= 1. - (1. - a) * .10; ruv = .92; felpa = .25;
    float m = vU.y / .0011, mw = fwidth(m), ma = smoothstep(.5, .15, mw); inc += gv * cos(m * 6.2831) * .16 * ma;
  } else if (z == 5) { // zip: nastro e denti
    float x = vU.x * 1000., y = vU.y * 1000.; float dente = smoothstep(2.1, 1.8, abs(x)); float passo = 2.4, f = fract(y / passo + (x > 0. ? .5 : 0.)); float yw = fwidth(y / passo), a = smoothstep(.55, .15, yw);
    float t = smoothstep(.08, .22, f) * smoothstep(.92, .78, f); tinta = mix(.93 - .22 * smoothstep(4.6, 5.5, abs(x)), mix(.84, mix(.42, 1.06, t), a), dente); inc += gv * (cos(f * 6.2831) * .55 * a * dente); ruv = mix(.85, .34, dente); spec = .05; felpa = 0.;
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
    } else if (tipo == 4) { // saia: diagonale
      float a = smoothstep(.6, .2, px / 1.3); float f = (mm.x + mm.y * 1.4) / 1.3 * 3.6; inc += (gu + gv * 1.2) * cos(f) * .12 * a; tinta *= 1. + (rumore(mm * .5) - .5) * .05;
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
    float fs = 0.; if (vC.x > .05) fs = exp(-pow((d - vC.x) / 1.1, 2.)); if (vC.y > .05) fs = max(fs, exp(-pow((d - vC.y) / 1.1, 2.))); scava = max(scava, fs * .30 * smoothstep(3.5, 1., px)); 
    if (vC.w > .5) { float f = smoothstep(1.5 + px * .5, 1.5 - px * .5, d) * min(1., 1.5 / max(1.5, px * .5)); k = mix(k, uColA[8], f); kb = mix(kb, uColB[8], f); scava *= 1. - f; inc += gd * sin(clamp(d / 1.5, 0., 1.) * PI) * .7 * f; }
  }
  float piega = length(inc); inc *= min(1., 1.1 / max(piega, 1e-4)) * smoothstep(.02, .30, dot(N, V)); N = normalize(N - inc);
  float w = w_; vec3 alb = mix(k, kb, w) * tinta; if (filo > 0.) alb = mix(alb, z == 1 || z == 4 ? alb * 1.35 + .004 : mix(uColA[8], uColB[8], w), filo * (1. - vC.w)); alb *= 1. - scava * .55; ao *= 1. - scava * .45;
  float nl = dot(N, uSole), nv = max(dot(N, V), 0.); float sh = mix(ombra(z == 5 || z == 6 ? vP + V * .006 : vP, fuori ? normalize(vN) : -normalize(vN), 1.), 1., vD.z); if (!fuori) sh *= .92;
  float dif = max(nl, 0.); dif = mix(dif, dif * .82 + .18 * smoothstep(-.25, .6, nl), felpa);
  vec3 c = alb * (uChiave * dif * sh + cielo(N) * ao);
  if (z == 6) { vec3 R = reflect(-V, N); c = alb * (cielo(R) * .9 * ao + uChiave * pow(max(dot(R, uSole), 0.), 24.) * 2.4 * sh + .06); }
  c += uChiave * lucido(N, V, uSole, ruv, spec) * sh * (1. - felpa * .7);
  c += (alb * .55 + .004) * pow(1. - nv, 3.) * (felpa * .9 + .10) * (cielo(N) * ao + uChiave * sh * max(nl, 0.) * .6); // peluria in controluce
  c += uBordo * taglio(normalize(fuori ? vN : -vN), V) * ao * (.4 + felpa * .6) * vTeso;
  // bagliore sottile del fronte che passa
  c += mix(kb, vec3(1.), .5) * orlo() * .16;
  colore = vec4(stampa(c), 1.);
}`;
export function matCapo(comuni, propri, n, ombra) {
  return materiale(comuni, propri, CAPO_VERT, ombra ? OMBRA_CAPO : CAPO_FRAG, { side: THREE.DoubleSide }, { NPEZZI: n, ...(ombra ? { OMBRA: 1 } : {}) });
}

// ================================================================ scarpe
const SCARPA_VERT = /* glsl */ `${COMUNE}${DEFORMA}
in vec4 pos; in vec4 nrm; in vec4 mi, cop; uniform float uLatoS; uniform vec3 uOs, uCs; uniform vec4 uEntra; out vec3 vP, vN, vO; out float vAo, vCop;
void main() {
  vec3 p = pos.xyz * ${LATO.toFixed(4)} + vec3(${LO.map((x) => x.toFixed(4)).join(',')}), n = normalize(nrm.xyz); vO = p; p.x *= uLatoS; n.x *= uLatoS;
  vec3 o = mix(vec3(1.), mi.yzw, uOs); float oc = o.x * o.y * o.z; vAo = mi.x * oc; vCop = max(max(cop.x * uCs.x, cop.y * uCs.y), cop.z * uCs.z); deforma(p, n, 0., 0.);
  vec4 w = modelMatrix * vec4(p, 1.); w.xyz += uEntra.xyz; vP = w.xyz; vN = mat3(modelMatrix) * n; gl_Position = projectionMatrix * viewMatrix * w;
}`;
const SCARPA_FRAG = /* glsl */ `${COMUNE}${LUCE}${RILIEVO}
in vec3 vP, vN, vO; in float vAo, vCop; uniform vec3 uCuoioA, uCuoioB; out vec4 colore;
void main() {
  if (vCop > .82) discard; // sotto il pantalone
  float w_ = accendi();
  vec3 N = normalize(vN), V = normalize(uCamera - vP); float gomma = smoothstep(.0050, .0038, vO.y); Base b = base(vP, N); float mm = length(fwidth(vO)) * 1000.;
  float g = nuvole(vO.xz * 420. + vO.y * 300.); N = normalize(N - pend(b, g) * .00016 * smoothstep(1.2, .3, mm) * (1. - gomma));
  vec3 alb = mix(uCuoioA, uCuoioB, w_) * mix(1., .55, gomma); float sh = ombra(vP, N, 1.), nl = max(dot(N, uSole), 0.); vec3 c = alb * (uChiave * nl * sh + cielo(N) * vAo);
  c += uChiave * sh * (lucido(N, V, uSole, .34, .045) * (1. - gomma) + lucido(N, V, uSole, .7, .03) * gomma);
  vec3 R = reflect(-V, N); float f = .045 + .955 * pow(1. - max(dot(N, V), 0.), 5.); float cinta = smoothstep(.15, .55, R.y) * smoothstep(1., .75, R.y) * (.55 + .45 * smoothstep(-.2, .5, -R.x)); c += cielo(R) * cinta * f * vAo * 1.5 * (1. - gomma);
  colore = vec4(stampa(c), 1.);
}`;
export const matScarpa = (comuni, propri, ombra) => materiale(comuni, propri, SCARPA_VERT, ombra ? OMBRA_FRAG : SCARPA_FRAG, { side: THREE.DoubleSide });

// ================================================================ parete, pavimento, lettere
const PARETE_VERT = /* glsl */ `${COMUNE}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec3 position, normal; out vec3 vP, vN;
void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
const PARETE_FRAG = /* glsl */ `${COMUNE}${LUCE}
in vec3 vP, vN; uniform vec3 uMondoA, uMondoB; uniform float uZeta, uTerra, uRaggio, uStaccoP; uniform vec4 uPiedi; out vec4 colore;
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
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec3 position, normal; in vec4 fetta; // fetta: indice, lettera, x e y del centro
uniform vec4 uArrivo;            // avanzamento, scatto, seme, appiattito
uniform vec3 uSole; uniform float uZeta; uniform vec2 uQuadro; uniform vec4 uOnda;
out vec3 vP, vN; out float vF;
float caso(float n) { return fract(sin(n * 91.3458 + uArrivo.z) * 47453.5453); }
void main() {
  vec4 w = modelMatrix * vec4(position, 1.); vec3 n = normal; float r = caso(fetta.x * 3.1 + fetta.y * 17.7), r2 = caso(fetta.x * 7.7 + fetta.y * 5.3);
  // arrivo: ogni fetta vola in posizione con il suo ritardo
  float t = clamp(uArrivo.x * 2.0 - (fetta.y * .22 + r * .45), 0., 1.); t = 1. - pow(1. - t, 4.); w.z += (1. - t) * (1.1 + r * .9); w.x += (1. - t) * (r2 - .5) * 1.6; 
  // scatto: le fette slittano in orizzontale mentre passa l'onda
  float s = uArrivo.y * (caso(fetta.x + floor(uArrivo.y * 9.) * 13.) - .5); w.x += s * .55 * step(.35, r2);
  vF = t; 
#ifdef PROIEZIONE
  float d = max(w.z - uZeta, 0.); w.xyz -= uSole * (d / uSole.z); w.z = uZeta + .0015; n = vec3(0., 0., 1.);
#endif
  vP = w.xyz; vN = n; gl_Position = projectionMatrix * viewMatrix * w;
}`;
const LETTERE_FRAG = /* glsl */ `${COMUNE}${LUCE}
in vec3 vP, vN; in float vF; uniform vec3 uSegnoA, uSegnoB, uMondoA, uMondoB; uniform float uStaccoP; uniform vec2 uParete; out vec4 colore;
void main() {
  float w_ = accendi();
  if (vF < .02) discard; vec3 N = normalize(vN); float o = w_; 
#ifdef PROIEZIONE
  vec3 alb = mix(uMondoA, uMondoB, o); vec3 c = alb * cielo(N) * uParete.y; colore = vec4(stampa(c), smoothstep(.0, .4, vF));
#else
  vec3 alb = mix(uSegnoA, uSegnoB, o); alb *= 1. + (nuvole(vP.xy * 5.) - .47) * .03; float sh = ombra(vP, N, uStaccoP), nl = max(dot(N, uSole), 0.);
  float cade = mix(1.05, .86, smoothstep(-2.2, 2.6, vP.x)) * mix(.93, 1.04, smoothstep(0., 2.4, vP.y));
  vec3 c = alb * (uChiave * nl * sh * cade * uParete.x + cielo(N) * uParete.y * (N.z > .5 ? 1. : .8)); c += mix(uSegnoB, vec3(1.), .5) * orlo() * .14; colore = vec4(stampa(c), 1.);
#endif
}`;
export const matLettere = (comuni, propri, proietta) => materiale(comuni, propri, LETTERE_VERT, LETTERE_FRAG,
  proietta ? { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, side: THREE.DoubleSide } : {}, proietta ? { PROIEZIONE: 1 } : {});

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

// ================================================================ filo rosso della cucitura
export const VERT_CAPO = CAPO_VERT;
const FILO_VERT = CAPO_VERT.replace('in vec4 occ;', 'in vec4 occ; in vec4 altro, altroArr; in vec2 lato; uniform vec2 uQuadroF; uniform float uSpesso;')
  .replace(/void main\(\) \{[\s\S]*$/, /* glsl */ `
vec4 punto(vec4 P, vec4 A, int k, vec2 q, out float c) {
  vec3 p = P.xyz * ${LATO.toFixed(4)} + vec3(${LO.map((x) => x.toFixed(4)).join(',')}), a = A.xyz * ${LATO.toFixed(4)} + vec3(${LO.map((x) => x.toFixed(4)).join(',')});
  c = dolce(uFase.y * 1.75 - (p.y / 1.7) * .55 - .10); vec3 m = normalize(nrm.xyz), g = mix(a, p, c); deforma(g, m, P.w * c, A.w * c); vec4 w = modelMatrix * vec4(g, 1.); w.xyz += normalize(mat3(modelMatrix) * m) * .0022; return w;
}
out float vVivo;
void main() {
  float c, c2; vec4 a = punto(pos, arr, 0, uv, c), b = punto(altro, altroArr, 0, uv, c2); vec4 A = projectionMatrix * viewMatrix * a, B = projectionMatrix * viewMatrix * b;
  vec2 d = (B.xy / B.w - A.xy / A.w) * uQuadroF; float l = length(d); vec2 n = l > 1e-4 ? vec2(-d.y, d.x) / l : vec2(0., 1.);
  // il filo compare quando il volo è finito e sparisce quando la cucitura è chiusa
  float su = smoothstep(.0, .16, uFase.y * 1.75 - (vec3(pos.xyz * ${LATO.toFixed(4)} + vec3(${LO.map((x) => x.toFixed(4)).join(',')})).y / 1.7) * .55 + .12); vVivo = su * (1. - smoothstep(.965, 1., c)) * smoothstep(.92, 1., uFase.x);
  gl_Position = A; gl_Position.xy += n * lato.x * uSpesso / uQuadroF * 2. * A.w; gl_Position.z -= .0004 * A.w;
}`);
const FILO_FRAG = `${COMUNE} in float vVivo; uniform vec3 uRosso; out vec4 colore; void main(){ if(vVivo<.02) discard; colore=vec4(uRosso,vVivo); }`;
export const matFilo = (comuni, propri, n) => materiale(comuni, propri, FILO_VERT, FILO_FRAG, { transparent: true, depthWrite: false, side: THREE.DoubleSide }, { NPEZZI: n });

// ================================================================ righe del cartamodello sulla parete
const TRACCIA_VERT = /* glsl */ `${COMUNE}
uniform mat4 viewMatrix, projectionMatrix; in vec3 position; in vec4 altro; uniform vec4 uPezzi[NPEZZI]; uniform float uZeta, uSpesso, uScalaP; uniform vec2 uQuadroF; out float vS; flat out float vT;
// position: x,y del punto (metri, cartamodello) e pannello; altro: punto successivo, lato, ascissa lungo la linea
vec3 posa(vec2 q, int k) { vec4 z = uPezzi[k]; if (z.w > 50.) { z.w -= 100.; q.x = -q.x; } float c = cos(z.w), s = sin(z.w); return vec3(mat2(c, s, -s, c) * q * uScalaP + z.xy, uZeta + .002); }
void main() { int k = int(position.z + .5); vec4 A = projectionMatrix * viewMatrix * vec4(posa(position.xy, k), 1.), B = projectionMatrix * viewMatrix * vec4(posa(altro.xy, k), 1.);
  vec2 d = (B.xy / B.w - A.xy / A.w) * uQuadroF; float l = length(d); vec2 n = l > 1e-4 ? vec2(-d.y, d.x) / l : vec2(0.); vS = altro.w; vT = uPezzi[k].z;
  gl_Position = A; gl_Position.xy += n * altro.z * uSpesso / uQuadroF * 2. * A.w; }`;
const TRACCIA_FRAG = /* glsl */ `${COMUNE} in float vS; flat in float vT; uniform vec3 uInchiostro; uniform vec2 uTraccia; out vec4 colore; // comparsa, opacità
void main() { float t = clamp(uTraccia.x * 1.5 - vT * .5, 0., 1.); if (vS > t) discard; colore = vec4(uInchiostro, uTraccia.y); }`;
export const matTraccia = (comuni, propri, n) => materiale(comuni, propri, TRACCIA_VERT, TRACCIA_FRAG, { transparent: true, depthWrite: false, side: THREE.DoubleSide }, { NPEZZI: n });
