// Pezzi di shader condivisi da corpo, capi, parete.
// Tutti i materiali usano la stessa luce, la stessa ombra e la stessa onda di colore.

export const COMUNE = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler3D;
precision highp sampler2DShadow;
#define PI 3.14159265
`;

// ---------------------------------------------------------------- deformazione del corpo e dei capi
export const DEFORMA = /* glsl */ `
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
uniform sampler3D uMis;          // spostamento "su misura", già sommato per tutte le misure
uniform vec3 uMisLo, uMisHi, uMisN;
uniform vec3 uTesta;             // imbardata, beccheggio, rollio
uniform vec3 uPerno;             // centro di rotazione del collo
uniform vec3 uRespiro;           // respiro, dondolio x, dondolio z
uniform vec2 uInerzia;           // ritardo angolare e velocità del giro

vec3 misura(vec3 p) {
  vec3 t = clamp((p - uMisLo) / (uMisHi - uMisLo), 0., 1.);
  return texture(uMis, (t * (uMisN - 1.) + .5) / uMisN).xyz;
}
mat3 ruota(vec3 a) {
  float cy = cos(a.x), sy = sin(a.x), cx = cos(a.y), sx = sin(a.y), cz = cos(a.z), sz = sin(a.z);
  mat3 Y = mat3(cy, 0., -sy, 0., 1., 0., sy, 0., cy);
  mat3 X = mat3(1., 0., 0., 0., cx, sx, 0., -sx, cx);
  mat3 Z = mat3(cz, sz, 0., -sz, cz, 0., 0., 0., 1.);
  return Y * X * Z;
}
// p e n nello spazio del modello; w = quanto segue la testa; molle = quanto resta indietro nel giro
void deforma(inout vec3 p, inout vec3 n, float w, float molle) {
  vec3 q = p + misura(p);
  // respiro: torace in avanti e in fuori, spalle appena in su
  float t = exp(-pow((p.y - 1.33) / .13, 2.)) * smoothstep(.30, .16, abs(p.x));
  q.z += t * uRespiro.x * smoothstep(-.06, .12, p.z);
  q.x += t * uRespiro.x * .35 * sign(p.x) * smoothstep(0., .15, abs(p.x));
  q.y += uRespiro.x * .45 * smoothstep(1.25, 1.5, p.y);
  // dondolio: il peso passa da un piede all'altro
  float h = q.y * q.y * .29;
  q.x += uRespiro.y * h; q.z += uRespiro.z * h;
  if (w > .001) {
    mat3 r = ruota(uTesta * w);
    q = uPerno + r * (q - uPerno); n = r * n;
  }
  if (molle > .001) {
    float a = uInerzia.x * molle, c = cos(a), s = sin(a);
    q.xz = mat2(c, -s, s, c) * q.xz; n.xz = mat2(c, -s, s, c) * n.xz;
    q.xz *= 1. + min(uInerzia.y * uInerzia.y * .0022, .05) * molle;
  }
  p = q;
}
`;

// ---------------------------------------------------------------- luce, ombra, onda
export const LUCE = /* glsl */ `
uniform vec3 uSole;              // verso la luce
uniform vec3 uCamera;
// ogni tono ha la sua luce: x = prima dell'onda, y = dopo. Il fronte le separa punto per punto
uniform vec3 uChiaveT[2];        // luce dura
uniform vec3 uCieloT[2];         // diffusa dall'alto
uniform vec3 uSuoloT[2];         // diffusa dal basso
uniform vec3 uBordoT[2];         // taglio da dietro
uniform vec2 uPelleT;            // quanto della luce dura arriva alla pelle
uniform vec2 uContornoT;         // quanto l'argilla si scurisce verso il contorno: stacca il viso dai fondi bianchi
uniform mat4 uOmbraM;
uniform sampler2DShadow uOmbra;
uniform vec4 uOmbraP;            // 1/lato, raggio penombra (uv), scostamento, intensità
uniform vec4 uOnda;              // avanzamento, seme, direzione x, direzione y
uniform vec2 uQuadro;            // dimensioni del quadro in pixel
uniform float uTempo;

float caso(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float rumore(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(caso(i), caso(i + vec2(1, 0)), f.x), mix(caso(i + vec2(0, 1)), caso(i + vec2(1, 1)), f.x), f.y);
}
float nuvole(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * rumore(p); p = p * 2.03 + 17.1; a *= .5; } return s; }

// quanto è già passata l'onda in questo punto dello schermo (0 = colore vecchio, 1 = nuovo)
float distanzaOnda() {
  vec2 u = gl_FragCoord.xy / uQuadro.y; float k = uQuadro.x / uQuadro.y;
  vec2 c = u - vec2(k, 1.) * .5; float lungo = .5 * (abs(uOnda.z) * k + abs(uOnda.w));
  float d = dot(c, uOnda.zw);
  float r = nuvole(u * 1.7 + uOnda.y) - .47, f = nuvole(u * 6.5 + uOnda.y * 3.1) - .47;
  float fronte = mix(-lungo - .42, lungo + .42, uOnda.x);
  return fronte - d + r * .55 + f * .10;
}
float onda() {
  if (uOnda.x <= 0.) return 0.; if (uOnda.x >= 1.) return 1.;
  float d = distanzaOnda(); float a = max(fwidth(d), .0015);
  return smoothstep(-a, a, d);
}
float orlo() { // linea sottile lungo il fronte
  if (uOnda.x <= 0. || uOnda.x >= 1.) return 0.;
  float d = distanzaOnda(); return smoothstep(.030, .0, abs(d - .004));
}

vec3 uChiave, uCieloA, uCieloB, uBordo; float uPelleL, uContorno;
float accendi() {
  float w = onda();
  uChiave = mix(uChiaveT[0], uChiaveT[1], w); uCieloA = mix(uCieloT[0], uCieloT[1], w); uCieloB = mix(uSuoloT[0], uSuoloT[1], w);
  uBordo = mix(uBordoT[0], uBordoT[1], w); uPelleL = mix(uPelleT.x, uPelleT.y, w); uContorno = mix(uContornoT.x, uContornoT.y, w);
  return w;
}

const vec2 DISCO[12] = vec2[12](vec2(-.326,-.406),vec2(-.840,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.480),
  vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.792,-.598));
float ombra(vec3 p, vec3 n, float raggio) {
  float nl = dot(n, uSole);
  vec4 q = uOmbraM * vec4(p + n * uOmbraP.z * (1.4 - clamp(nl, 0., 1.)), 1.);
  vec3 s = q.xyz / q.w * .5 + .5;
  if (s.x < 0. || s.y < 0. || s.x > 1. || s.y > 1. || s.z > 1.) return 1.;
  float a = 6.2831 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  mat2 r = mat2(cos(a), sin(a), -sin(a), cos(a)) * raggio * uOmbraP.y;
  float t = 0.;
  for (int i = 0; i < CAMPIONI; i++) t += texture(uOmbra, vec3(s.xy + r * DISCO[i], s.z - .0006));
  return mix(1., t / float(CAMPIONI), uOmbraP.w);
}
float ggx(float nh, float a) { float a2 = a * a; float d = nh * nh * (a2 - 1.) + 1.; return a2 / (PI * d * d); }
float lucido(vec3 n, vec3 v, vec3 l, float ruv, float f0) {
  vec3 h = normalize(l + v); float nl = max(dot(n, l), 0.), nv = max(dot(n, v), 1e-3), nh = max(dot(n, h), 0.), vh = max(dot(v, h), 0.);
  float a = ruv * ruv, k = a * .5; float g = nl / (nl * (1. - k) + k) / (nv * (1. - k) + k) * .25;
  return ggx(nh, a) * g * nv * (f0 + (1. - f0) * pow(1. - vh, 5.)) * 1. / max(nv, 1e-3) * nl;
}
float taglio(vec3 n, vec3 v) { float f = pow(1. - max(dot(n, v), 0.), 3.); return f * (smoothstep(.1, .9, dot(n, vec3(.86, .22, -.46))) + .55 * smoothstep(.25, .95, dot(n, vec3(-.80, .30, -.52)))); }
vec3 cielo(vec3 n) { return mix(uCieloB, uCieloA, n.y * .5 + .5); }
vec3 neutro(vec3 c, float q) { return mix(c, vec3(dot(c, vec3(.3, .5, .2))), q); } // quanto una materia ignora il colore della stanza: il bianco resta bianco davanti al rosso
vec3 stampa(vec3 c) { // da lineare a schermo, con spalla morbida sulle alte luci e grana minima
  c = max(c, 0.); vec3 h = max(c - .78, 0.); c = min(c, .78) + h / (1. + h * 2.6);
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
  return c + (caso(gl_FragCoord.xy + fract(uTempo) * 61.) - .5) * .011;
}
`;

// gradiente di una funzione dello schermo riportato sulla superficie (per i rilievi)
export const RILIEVO = /* glsl */ `
struct Base { vec3 r1, r2; float d; };
Base base(vec3 p, vec3 n) { vec3 a = dFdx(p), b = dFdy(p); vec3 r1 = cross(b, n), r2 = cross(n, a); return Base(r1, r2, dot(a, r1)); }
vec3 pend(Base b, float f) { return (dFdx(f) * b.r1 + dFdy(f) * b.r2) / (abs(b.d) < 1e-12 ? 1e-12 : b.d); }
`;
