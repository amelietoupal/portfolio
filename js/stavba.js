/* Rozměry stavby. Jediné místo, kde se mění. Metry, x = vpravo na půdorysu, z = dolů na půdorysu.
   Obrys zdi je odečtený z výkresu Půdorys 1 : 50 (1 m = 160,9 bodu obrázku). */
export const M = 160.9, STRED = [804.5, 803.5];
export const m = ([x, y]) => [(x - STRED[0]) / M, (y - STRED[1]) / M];

export const VYSKA = 2.8;            // celkem i se střechou, kóta v řezu
export const STRECHA_TL = 0.26;      // odečteno z řezu
export const STROP = VYSKA - STRECHA_TL;
export const ZED_TL = 0.16;          // odečteno z půdorysu
export const DVERE = { sirka: 1.1, vyska: 2.1 };
/* Střecha: výkresy ukazují ovál 6,4 × 5,9 m. Pro kruh nastav { x: 3.2, z: 3.2, n: 2 }. */
export const STRECHA = { x: 3.19, z: 2.95, n: 2.5 };

const pul = [[994,384],[960,384],[919,386],[880,388],[839,391],[799,395],[759,401],[720,408],[681,417],[643,430],[606,445],[570,463],[537,485],[506,509],[480,539],[459,572],[443,607],[434,645],[430,685],[432,730],[440,780],[455,828],[480,872],[512,903],[547,921],[571,933],[609,944],[640,948],[672,947],[705,938],[735,921],[762,895],[781,862],[794,830]];
const vsechny = [...pul, STRED, ...pul.map(([x, y]) => [2 * STRED[0] - x, 2 * STRED[1] - y]).reverse()].map(m);

/* hladká osa zdi: Catmull-Rom, body po ~1 cm */
export const OSA = [];
const uzly = [];
{
  const N = 24, P = vsechny, cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  let s = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i - 1] || P[i], b = P[i], c = P[i + 1], d = P[i + 2] || c;
    uzly.push(s);
    for (let k = 0; k < N; k++) {
      const p = [cr(a[0], b[0], c[0], d[0], k / N), cr(a[1], b[1], c[1], d[1], k / N)];
      const q = OSA.at(-1);
      if (q) s += Math.hypot(p[0] - q.x, p[1] - q.z);
      if (k === 0) uzly[i] = s;
      OSA.push({ x: p[0], z: p[1], s });
    }
  }
  const q = OSA.at(-1), e = P.at(-1); s += Math.hypot(e[0] - q.x, e[1] - q.z);
  uzly.push(s); OSA.push({ x: e[0], z: e[1], s });
}
export const DELKA = OSA.at(-1).s;
const px = n => n / M;

/* kusy zdi: zdivo a mezi ním matné sklo. Druhá polovina je první otočená o 180°. */
const S = uzly, prvni = [];
prvni.push([0, S[0] + px(7)]);
for (let i = 1; i < 18; i++) prvni.push([S[i] - px(13), S[i] + px(13)]);
prvni.push([S[18] - px(12), S[24] + px(4)], [S[25] - px(13), S[25] + px(13)], [S[26] - px(13), S[26] + px(13)]);
const stredni = [S[27] - px(5), DELKA - S[27] + px(5)];
export const ZDIVO = [...prvni, stredni, ...prvni.map(([a, b]) => [DELKA - b, DELKA - a]).reverse()];
export const SKLO = ZDIVO.slice(1).map((z, i) => [ZDIVO[i][1], z[0]]);
/* tady se vnější strana zdi mění ve vnitřní (napojení pevného dílu u dveří) */
export const ZLOM = S[28];

export function bod(s) {
  let a = 0, b = OSA.length - 1;
  while (b - a > 1) { const c = (a + b) >> 1; OSA[c].s <= s ? a = c : b = c; }
  const A = OSA[a], B = OSA[b], t = (s - A.s) / (B.s - A.s || 1), d = Math.hypot(B.x - A.x, B.z - A.z) || 1;
  return { x: A.x + (B.x - A.x) * t, z: A.z + (B.z - A.z) * t, tx: (B.x - A.x) / d, tz: (B.z - A.z) / d };
}
export function obrysStrechy(n = 120) {
  const f = (c, r) => r * Math.sign(c) * Math.abs(c) ** (2 / STRECHA.n);
  return Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [f(Math.cos(a), STRECHA.x), f(Math.sin(a), STRECHA.z)]; });
}
/* západní dveře (z náměstí), východní jsou totéž otočené o 180° */
export const ZAVES = m([618, 1210]), KRIDLO = m([658, 1036]), DIL = m([672, 960]);
export const UHEL_ZAVRENO = Math.atan2(174, 40), UHEL_OTEVRENO = Math.atan2(40, -167);
