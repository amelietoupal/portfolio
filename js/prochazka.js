/* Procházka záchodem: papírový model se světlem a stíny, textury z akvarelů. Šest zastavení, tvar podle stavba.js. */
import * as T from './three-0.188.0.min.js';
import * as S from './stavba.js';

const INK = 0x1b1b20, MODRA = 0x3e489e;
const omez = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const hladce = (x, a, b) => { const t = omez((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const KONEC = 5.7;               // 5 = poslední zastavení, zbytek je prolnutí do akvarelu
const KRUH = S.m([890, 968]);    // střed kruhu pro otočení vozíku, z půdorysu

export async function vytvor({ platno, tah, mapka, kota, malba, zmena }) {
  const r = new T.WebGLRenderer({ canvas: platno, antialias: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false;
  const scena = new T.Scene(), DEN = new T.Color(0xffffff), NOC = new T.Color(0x1e1f20);
  scena.background = DEN.clone(); scena.fog = new T.Fog(DEN.clone(), 15, 34);
  const kamera = new T.PerspectiveCamera(50, 1, .08, 80);

  const zavadec = new T.TextureLoader();
  const nahraj = async (n, opak) => {
    const t = await zavadec.loadAsync(`img/${n}.webp`);
    t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    if (opak) t.wrapS = t.wrapT = T.MirroredRepeatWrapping;
    return t;
  };
  const [tStena, tUvnitr, tStrecha, tPud, tSit, tStrom, tStoji, tVozik] = await Promise.all([
    nahraj('t-stena', 1), nahraj('t-uvnitr', 1), nahraj('t-strecha', 1), nahraj('t-pudorys'), nahraj('t-situace'), nahraj('t-strom'), nahraj('t-stojici'), nahraj('t-vozik')]);

  /* ----- světlo: slunce od jihu, v noci lampa v každé kabině ----- */
  const obloha = new T.HemisphereLight(0xffffff, 0xf0ece2, 1); scena.add(obloha);
  const slunce = new T.DirectionalLight(0xfff6e6, 1); slunce.position.set(-3.4, 7, 8.5); scena.add(slunce);
  slunce.castShadow = true; slunce.shadow.mapSize.set(2048, 2048); slunce.shadow.radius = 2.5; slunce.shadow.bias = -.0006; slunce.shadow.normalBias = .02;
  Object.assign(slunce.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 22 });
  const lampy = [1, -1].map(k => {
    const l = new T.PointLight(0xffe2a0, 0, 11, 1.25); l.position.set(.75 * k, 1.75, 1.35 * k); scena.add(l);
    l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.radius = 2; l.shadow.bias = -.004; l.shadow.normalBias = .03; l.shadow.camera.near = .1; return l;
  });

  const plocha = (barva, dal = {}) => new T.MeshLambertMaterial({ color: barva, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, ...dal });
  const oboje = { side: T.DoubleSide };
  const mVen = plocha(0xffffff, { map: tStena, vertexColors: true, ...oboje });
  const mIn = plocha(0xffffff, { map: tUvnitr, vertexColors: true, ...oboje });
  const mRez = plocha(0xa3aa92, oboje);
  const mSklo = plocha(0xf4f8fa, { transparent: true, opacity: .82, ...oboje, emissive: 0xffe9b8, emissiveIntensity: 0, depthWrite: false });
  const mStrecha = plocha(0xffffff, { map: tStrecha }), mPodhled = plocha(0xeceae4);
  const mBila = plocha(0xffffff), mSeda = plocha(0xe4e3de), mDil = plocha(0xa3aa92), mKov = plocha(0x55565c), mUvnitrMisy = plocha(0xd9dadc, oboje);
  const cara = new T.LineBasicMaterial({ color: INK, transparent: true, opacity: .5 });
  const caraJemna = new T.LineBasicMaterial({ color: INK, transparent: true, opacity: .22 });
  const caraStrecha = cara.clone();

  const stinuj = o => { o.castShadow = o.receiveShadow = true; return o; };
  const obkresli = (mesh, mat = cara, uhel = 30) => { mesh.add(new T.LineSegments(new T.EdgesGeometry(mesh.geometry, uhel), mat)); return stinuj(mesh); };
  const krabice = (w, h, d, mat, cary = cara) => obkresli(new T.Mesh(new T.BoxGeometry(w, h, d), mat), cary);

  /* ----- zeď ----- */
  const dum = new T.Group(); scena.add(dum);
  const radky = [0, .12, .6, 1.6, 2.2, S.STROP];
  function pas(s0, s1, tl, strana, mat, stin) {
    const n = Math.max(1, Math.ceil((s1 - s0) / .05)), pos = [], uv = [], bar = [], nor = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const s = s0 + (s1 - s0) * i / n, p = S.bod(s), nx = p.tz * strana, nz = -p.tx * strana;
      for (const y of radky) {
        pos.push(p.x + nx * tl / 2, y, p.z + nz * tl / 2); uv.push(s / 1.7, y / S.STROP); nor.push(nx, 0, nz);
        const k = stin ? (y > 2.3 ? .8 : y === 0 ? .8 : 1) : 1; bar.push(k, k, k);
      }
    }
    const R = radky.length;
    for (let i = 0; i < n; i++) for (let j = 0; j < R - 1; j++) {
      const a = i * R + j, b = a + R;
      strana > 0 ? idx.push(a, a + 1, b, b, a + 1, b + 1) : idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const g = new T.BufferGeometry();
    for (const [n2, d, k] of [['position', pos, 3], ['uv', uv, 2], ['color', bar, 3], ['normal', nor, 3]]) g.setAttribute(n2, new T.Float32BufferAttribute(d, k));
    /* pořadí bodů srovnat s normálou, jinak by světlo dopadalo na rub */
    const [a, b, c] = idx, P = i => new T.Vector3(...pos.slice(i * 3, i * 3 + 3)), kolmo = P(b).sub(P(a)).cross(P(c).sub(P(a)));
    if (kolmo.dot(new T.Vector3(nor[0], 0, nor[2])) < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    g.setIndex(idx);
    const o = new T.Mesh(g, mat); if (stin) stinuj(o); dum.add(o); return o;
  }
  const usecky = [], cela = [], celaIdx = [];
  const kraj = s => { const p = S.bod(s), h = S.ZED_TL / 2; return [[p.x + p.tz * h, p.z - p.tx * h], [p.x - p.tz * h, p.z + p.tx * h]]; };
  for (const [a0, b0] of S.ZDIVO) {
    const rezy = [a0, ...[S.ZLOM, S.DELKA - S.ZLOM].filter(z => z > a0 && z < b0), b0];
    for (let i = 0; i < rezy.length - 1; i++) {
      const [a, b] = [rezy[i], rezy[i + 1]], st = (a + b) / 2;
      /* vně je do zlomu strana -1, za druhým zlomem +1 */
      pas(a, b, S.ZED_TL, -1, st < S.ZLOM ? mVen : mIn, 1);
      pas(a, b, S.ZED_TL, 1, st > S.DELKA - S.ZLOM ? mVen : mIn, 1);
    }
    for (const s of [a0, b0]) {
      const [L, P] = kraj(s), k = cela.length / 3;
      cela.push(L[0], 0, L[1], P[0], 0, P[1], P[0], S.STROP, P[1], L[0], S.STROP, L[1]); celaIdx.push(k, k + 1, k + 2, k, k + 2, k + 3);
      for (const q of [L, P]) usecky.push(q[0], 0, q[1], q[0], S.STROP, q[1]);
    }
    const n = Math.max(1, Math.ceil((b0 - a0) / .08));
    for (let i = 0; i < n; i++) { const A = kraj(a0 + (b0 - a0) * i / n), B = kraj(a0 + (b0 - a0) * (i + 1) / n); const k = cela.length / 3; for (const q of [A[0], A[1], B[1], B[0]]) cela.push(q[0], S.STROP - .002, q[1]); celaIdx.push(k, k + 1, k + 2, k, k + 2, k + 3); for (const j of [0, 1]) for (const y of [.006, S.STROP]) usecky.push(A[j][0], y, A[j][1], B[j][0], y, B[j][1]); }
  }
  for (const [a, b] of S.SKLO) pas(a, b, .04, 1, mSklo, 0);
  {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(cela, 3)); g.setIndex(celaIdx); g.computeVertexNormals();
    dum.add(stinuj(new T.Mesh(g, mRez)));
    const l = new T.BufferGeometry(); l.setAttribute('position', new T.Float32BufferAttribute(usecky, 3)); dum.add(new T.LineSegments(l, caraJemna));
  }


  /* ----- střecha, při pohledu shora se zvedne ----- */
  const strecha = new T.Group(); dum.add(strecha);
  {
    const tvar = new T.Shape(); S.obrysStrechy().forEach(([x, z], i) => i ? tvar.lineTo(x, -z) : tvar.moveTo(x, -z)); tvar.closePath();
    const g = new T.ExtrudeGeometry(tvar, { depth: S.STRECHA_TL, bevelEnabled: false }); g.rotateX(-Math.PI / 2);
    tStrecha.repeat.set(.45, 1 / S.STRECHA_TL);
    const st = obkresli(new T.Mesh(g, [mPodhled, mStrecha]), caraStrecha); st.position.y = S.STROP; strecha.add(st);
  }

  /* ----- co je v každé kabině; druhá je tatáž otočená o 180° ----- */
  const profil = (b, mat) => { const o = new T.Mesh(new T.LatheGeometry(b.map(p => new T.Vector2(...p)), 32), mat); return stinuj(o); };
  function kabina() {
    const g = new T.Group(), poloz = (o, bod, y, uhel) => { const [x, z] = S.m(bod); o.position.set(x, y, z); o.rotation.y = uhel; g.add(o); return o; };
    const [zx, zz] = S.ZAVES, [kx, kz] = S.KRIDLO, [dx, dz] = S.DIL;
    const mezi = (a, b, y0, y1, tl, mat) => { const o = krabice(Math.hypot(b[0] - a[0], b[1] - a[1]), y1 - y0, tl, mat); o.position.set((a[0] + b[0]) / 2, (y0 + y1) / 2, (a[1] + b[1]) / 2); o.rotation.y = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); g.add(o); };
    /* pověsí věc na zeď v místě, kde je na půdorysu, čelem do kabiny */
    const nazed = (o, bod, y, od) => {
      const [x, z] = S.m(bod), q = S.OSA.reduce((a, b) => Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b), p = S.bod(q.s);
      const n = [p.tz, -p.tx], k = (.53 - p.x) * n[0] + (1.02 - p.z) * n[1] > 0 ? 1 : -1, d = S.ZED_TL / 2 + od;
      o.position.set(p.x + n[0] * k * d, y, p.z + n[1] * k * d); o.rotation.y = Math.atan2(n[0] * k, n[1] * k); g.add(o);
    };
    const tyc = (d, rad = .017) => { const o = stinuj(new T.Mesh(new T.CylinderGeometry(rad, rad, d, 12), mKov)); o.rotation.z = Math.PI / 2; const s = new T.Group(); s.add(o); return s; };
    mezi([kx, kz], [dx, dz], 0, S.DVERE.vyska, .06, mDil);
    mezi([zx, zz], [dx, dz], S.DVERE.vyska, S.STROP, .08, mDil);
    /* dveřní křídlo se závěsem, klika a madlo */
    const zaves = new T.Group(); zaves.position.set(zx, 0, zz); zaves.rotation.y = S.UHEL_ZAVRENO; g.add(zaves);
    const kr = krabice(S.DVERE.sirka - .02, S.DVERE.vyska - .015, .05, mBila); kr.position.set(S.DVERE.sirka / 2, S.DVERE.vyska / 2, 0); zaves.add(kr);
    for (const z of [-.06, .06]) {
      const klika = tyc(.12, .012), madlo = tyc(.8, .014); klika.position.set(.95, 1.03, z); madlo.position.set(.55, .86, z); zaves.add(klika, madlo);
    }
    /* mísa, nádržka, madla */
    const osa = Math.atan2(-30, 50);
    poloz(krabice(.36, 1.02, .19, mBila), [1083, 821], .51, osa);
    const misa = profil([[0, 0], [.12, 0], [.125, .06], [.11, .2], [.15, .34], [.185, .43], [.19, .455], [.14, .46], [.125, .42]], mBila); misa.scale.z = 1.32; poloz(misa, [1052, 872], 0, osa);
    const dno = profil([[.14, .458], [.12, .36], [.05, .29], [0, .28]], mUvnitrMisy); dno.scale.z = 1.32; poloz(dno, [1052, 872], 0, osa);
    for (const [a, b] of [[[1040, 787], [973, 901]], [[1133, 840], [1067, 955]]]) {
      const A = S.m(a), B = S.m(b), t = tyc(Math.hypot(B[0] - A[0], B[1] - A[1]), .02); t.position.set((A[0] + B[0]) / 2, .8, (A[1] + B[1]) / 2); t.rotation.y = Math.atan2(-(B[1] - A[1]), B[0] - A[0]); g.add(t);
      const noha = stinuj(new T.Mesh(new T.CylinderGeometry(.02, .02, .8, 12), mKov)); noha.position.set(A[0], .4, A[1]); g.add(noha);
    }
    /* umyvadlo s prohlubní, zrcadlo 90 až 180 cm, složený přebalovací pult */
    const um = poloz(krabice(.46, .13, .46, mBila), [835, 849], .765, -.39);
    const prohl = new T.Mesh(new T.CircleGeometry(.165, 36), mUvnitrMisy); prohl.rotation.x = -Math.PI / 2; prohl.position.y = .068; prohl.scale.y = .85; prohl.receiveShadow = true; um.add(prohl); prohl.add(new T.LineSegments(new T.EdgesGeometry(prohl.geometry), cara));
    const zr = new T.Mesh(new T.CircleGeometry(.45, 48), plocha(0xe9f0f5, { ...oboje, emissive: 0xdfeaf2, emissiveIntensity: .12 })); zr.scale.x = .45; nazed(zr, [806, 829], 1.35, .012);
    zr.add(new T.LineSegments(new T.EdgesGeometry(zr.geometry), cara));
    nazed(krabice(.9, .56, .1, mSeda), [752, 936], 1.05, .075);
    return { g, zaves };
  }
  const zapad = kabina(), vychod = kabina(); vychod.g.rotation.y = Math.PI; dum.add(zapad.g, vychod.g);

  /* ----- zem: situace, dlažba z půdorysu a čistá podlaha s kruhem pro vozík ----- */
  const lezi = (w, h, mat, x, y, z) => { const o = new T.Mesh(new T.PlaneGeometry(w, h), mat); o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); o.receiveShadow = true; scena.add(o); return o; };
  const sm = 60; /* bodů obrázku situace na metr */
  lezi(160, 160, plocha(0xffffff), 0, -.03, 0);
  lezi(2768 / sm, 2700 / sm, plocha(0xffffff, { map: tSit }), (1384 - 1292) / sm, -.012, (1350 - 1255) / sm);
  lezi(1608 / S.M, 1608 / S.M, plocha(0xffffff, { map: tPud, transparent: true, depthWrite: false }), (804 - S.STRED[0]) / S.M, 0, (804 - S.STRED[1]) / S.M).renderOrder = 1;
  {
    const N = 1536, k = N / 8, obr = document.createElement('canvas'); obr.width = obr.height = N;
    const c = obr.getContext('2d'), pudorys = S.OSA.filter(o => o.s >= S.ZLOM - .02).map(o => [o.x, o.z]);
    c.translate(N / 2, N / 2); c.scale(k, k); c.lineJoin = c.lineCap = 'round';
    for (const zn of [1, -1]) {
      c.save(); c.beginPath(); [...pudorys, S.ZAVES, S.KRIDLO, S.DIL].forEach(([x, z]) => c.lineTo(x * zn, z * zn)); c.closePath(); c.fillStyle = '#efeee9'; c.fill(); c.clip();
      c.strokeStyle = 'rgba(74,76,88,.028)'; /* přítmí u paty zdi */
      for (let w = .06; w < .75; w += .05) { c.lineWidth = w; c.beginPath(); pudorys.forEach(([x, z]) => c.lineTo(x * zn, z * zn)); c.stroke(); }
      c.strokeStyle = '#3E489E'; c.lineWidth = .016; c.setLineDash([.07, .05]); c.beginPath(); c.arc(KRUH[0] * zn, KRUH[1] * zn, .75, 0, 7); c.stroke(); c.restore();
    }
    const t = new T.CanvasTexture(obr); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    lezi(8, 8, plocha(0xffffff, { map: t, transparent: true, depthWrite: false }), 0, .004, 0).renderOrder = 2;
  }

  /* ----- papírové siluety ----- */
  const siluety = [];
  const silueta = (t, w, h, alfa = .12) => { const g = new T.PlaneGeometry(w, h); g.translate(0, h / 2, 0); const m = new T.MeshBasicMaterial({ map: t, transparent: true, side: T.DoubleSide, alphaTest: alfa }); siluety.push(m); const o = new T.Mesh(g, m); o.renderOrder = 4; scena.add(o); return o; };
  const stromy = [[1104, 568], [1107, 860], [1077, 1169], [421, 425]].map(([x, y], i) => {
    const o = silueta(tStrom, 7.97 * (i % 2 ? -1 : 1), 8.11, .02); o.position.set((x - 911) / 42.3, 0, (y - 885) / 42.3); o.renderOrder = 3; return o;
  });
  const stoji = silueta(tStoji, .535, 1.65); stoji.position.set(-2.9, 0, -.25);
  const vozik = silueta(tVozik, 1.05, 1.32);
  const vCesta = new T.CatmullRomCurve3([[-4.6, 2.75], [-3.2, 1.95], [-1.9, 1.85], [-.7, 1.75], [.55, 1.15]].map(([x, z]) => new T.Vector3(x, .008, z)));

  /* ----- malý půdorys ----- */
  const cesta = p => p.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(2) + ' ' + q[1].toFixed(2)).join('');
  mapka.innerHTML = `<path d="${cesta(S.obrysStrechy(60))}Z" fill="none" stroke="#1B1B20" stroke-width=".05" stroke-dasharray=".2 .14"/>
    <path d="${cesta(S.OSA.filter((_, i) => i % 8 === 0).map(o => [o.x, o.z]))}" fill="none" stroke="#7F8670" stroke-width=".22"/>
    <g id="jsem"><path d="M0 0L.95-1.35H-.95Z" fill="#3E489E" opacity=".28"/><circle r=".27" fill="#3E489E"/></g>`;
  const jsem = mapka.querySelector('#jsem');

  /* ----- pohyb: kde stojím a kam se dívám na každém zastavení, mezi tím oblouk ----- */
  const V = (...p) => new T.Vector3(...p);
  const kde = [
    [V(-8.6, 1.62, 5.6), V(-6.6, 1.6, 4.5), V(-4.7, 1.6, 3.5)],
    [V(-4.7, 1.6, 3.5), V(-4, 1.58, 2.6), V(-3.75, 1.55, 2.12)],
    [V(-3.75, 1.55, 2.12), V(-2.4, 1.55, 1.78), V(-1.05, 1.55, 1.86), V(-.1, 1.55, 1.8), V(1.22, 1.6, 1.78)],
    [V(1.22, 1.6, 1.78), V(1.1, 4.5, 1.7), V(.3, 11.4, 1.3)],
    [V(.3, 11.4, 1.3), V(-5.6, 9, 4.6), V(-8.2, 3.6, 4.4), V(-7.1, 1.6, 3.7)]
  ].map(b => new T.CatmullRomCurve3(b, false, 'centripetal'));
  const kam = [
    [V(-.2, 1.5, .2), V(-.9, 1.42, .6)],
    [V(-.9, 1.42, .6), V(.35, .82, 1.45)],
    [V(.35, .82, 1.45), V(1.5, .9, .7), V(1.45, .85, .1), V(.62, .98, .2)],
    [V(.62, .98, .2), V(.3, .3, .5), V(0, 0, 0)],
    [V(0, 0, 0), V(-.2, .8, .3), V(-.4, 1.35, .5)]
  ].map(b => new T.CatmullRomCurve3(b, false, 'centripetal'));
  const zorne = [50, 54, 56, 74, 40, 46];
  const popisky = [
    { text: '1,1\u00a0m', bod: V((S.ZAVES[0] + S.KRIDLO[0]) / 2 - .12, 0, (S.ZAVES[1] + S.KRIDLO[1]) / 2), kdy: u => hladce(u, 1.75, 1.95) * (1 - hladce(u, 2.1, 2.3)) },
    { text: '1,5\u00a0m', bod: V(KRUH[0] - .1, .01, KRUH[1] - .38), kdy: u => hladce(u, 2.85, 2.98) * (1 - hladce(u, 3.05, 3.2)) + hladce(u, 3.85, 3.98) * (1 - hladce(u, 4.05, 4.2)) }
  ];
  let chci = 0, je = -1, bezi = false, skok = false, snimek = 0, w = 0, h = 0, natoc = 0, chciNatoc = 0, noc = 0, prepnuto = null, stav = '', posledni = -1;
  const smer = V(), pr = V(), osaY = V(0, 1, 0);
  /* na zastavení se pohled chvíli drží, ať je čas číst */
  const drz = x => { const i = Math.min(5, Math.floor(x)); return i >= 5 ? x : i + hladce(x - i, .1, .9); };

  function postav(x) {
    const u = drz(x), i = Math.min(4, Math.floor(u)), f = Math.min(1, u - i);
    kde[i].getPoint(f, kamera.position); kam[i].getPoint(f, smer);
    const na = w < h ? 1.24 : 1, zu = zorne[i] + (zorne[i + 1] - zorne[i]) * f; kamera.fov = Math.min(84, zu * na); kamera.updateProjectionMatrix();
    kamera.lookAt(smer); if (natoc && u < 3.4) kamera.rotateOnWorldAxis(osaY, natoc);
    /* střecha se zvedne dřív, než kamera vyjede nahoru */
    const zved = hladce(u, 3.02, 3.3) * (1 - hladce(u, 4.25, 4.62)); strecha.visible = zved < .98; strecha.position.y = zved * 5;
    zapad.zaves.rotation.y = S.UHEL_ZAVRENO + (S.UHEL_OTEVRENO - S.UHEL_ZAVRENO) * hladce(u, 1.15, 1.7);
    vCesta.getPoint(hladce(u, .1, 1.95), vozik.position);
    const vid = 1 - hladce(u, 2.02, 2.25); vozik.material.opacity = vid; vozik.visible = vid > .01; stoji.visible = u < 3.5 || u > 4.6;
    const ke = o => Math.atan2(kamera.position.x - o.position.x, kamera.position.z - o.position.z);
    const shora = 1 - hladce(kamera.position.y, 2.4, 5);
    stromy.forEach(o => { o.rotation.y = ke(o); o.visible = shora > .01; }); stromy[0].material.opacity = shora; stromy.forEach(o => { o.material.opacity = shora; });
    stoji.rotation.y = ke(stoji); vozik.rotation.y = ke(vozik) + .4;
    /* den a noc */
    const n = noc;
    scena.background.copy(DEN).lerp(NOC, n); scena.fog.color.copy(scena.background);
    scena.fog.near = 15 + hladce(kamera.position.y, 3, 9) * 20; scena.fog.far = scena.fog.near + 19;
    obloha.intensity = Math.PI * (.8 - .69 * n); slunce.intensity = Math.PI * .5 * (1 - n);
    lampy.forEach(l => { l.intensity = 9 * n; }); mSklo.emissiveIntensity = 1.15 * n; mSklo.opacity = .82 + .1 * n;
    siluety.forEach(m => m.color.setScalar(1 - .8 * n));
    kamera.updateMatrixWorld();
    const novy = [zapad.zaves.rotation.y.toFixed(3), strecha.visible && strecha.position.y.toFixed(2)].join();
    if (novy !== stav) { stav = novy; r.shadowMap.needsUpdate = true; }
    /* popisky rozměrů */
    let kv = 0; for (const p of popisky) { const v = p.kdy(u); if (v > kv) { kv = v; if (kota.textContent !== p.text) kota.textContent = p.text; pr.copy(p.bod).project(kamera); } }
    kota.style.opacity = kv; if (kv) kota.style.transform = `translate(${((pr.x + 1) / 2 * w).toFixed(1)}px,${((1 - pr.y) / 2 * h).toFixed(1)}px) translate(-50%,-50%)`;
    malba.style.opacity = hladce(x, 5.2, 5.6);
    smer.sub(kamera.position);
    jsem.setAttribute('transform', `translate(${omez(kamera.position.x, -3.55, 3.55)} ${omez(kamera.position.z, -3.35, 3.35)}) rotate(${(Math.atan2(smer.x, -smer.z) - natoc) * 180 / Math.PI})`);
    r.render(scena, kamera);
    const z = Math.min(5, Math.round(u)); if (z !== posledni) { posledni = z; prepnuto = null; zmena(z, jeNoc()); }
  }
  const jeNoc = () => prepnuto ?? posledni === 5;
  function velikost() {
    const b = platno.parentElement; w = b.clientWidth; h = b.clientHeight; if (!w || !h) return;
    r.setSize(w, h, false); kamera.aspect = w / h; je = -1; popozen();
  }
  /* pohyb se řídí časem, ne počtem snímků; na pomalém zařízení se sníží jemnost obrazu */
  let minule = 0, pomale = 0;
  function krok(cas) {
    snimek = 0; if (!bezi) return;
    const dt = Math.min(.25, minule ? (cas - minule) / 1000 : .016), z = k => 1 - Math.exp(-dt * k);
    if (minule && dt > .045 && dt < .25) { if (++pomale === 10) r.setPixelRatio(1); if (pomale === 40) { r.setPixelRatio(.75); } }
    minule = cas;
    const cn = jeNoc() ? 1 : 0, dal = je !== chci || natoc !== chciNatoc || noc !== cn;
    if (!dal) { minule = 0; return; }
    const blizko = (a, b, k, e) => skok || Math.abs(b - a) < e ? b : a + (b - a) * k;
    je = je < 0 ? chci : blizko(je, chci, z(7), .0006); natoc = blizko(natoc, chciNatoc, z(12), .001); noc = blizko(noc, cn, z(3.2), .004);
    postav(je); popozen();
  }
  const popozen = () => { if (bezi && !snimek) snimek = requestAnimationFrame(krok); };
  const cesty = () => tah.scrollHeight - tah.clientHeight;
  const zPosunu = () => { chci = omez(tah.scrollTop / Math.max(1, cesty())) * KONEC; chciNatoc = 0; popozen(); };
  tah.addEventListener('scroll', zPosunu, { passive: true });
  /* rozhlížení tažením do stran */
  let drzim = null;
  tah.addEventListener('pointerdown', e => { drzim = [e.clientX, chciNatoc]; });
  addEventListener('pointermove', e => { if (drzim && bezi) { chciNatoc = omez(drzim[1] + (e.clientX - drzim[0]) * .0035, -.8, .8); popozen(); } });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { drzim = null; });
  new ResizeObserver(velikost).observe(platno.parentElement);
  const jdi = i => tah.scrollTo({ top: cesty() * omez(i, 0, KONEC) / KONEC, behavior: skok ? 'instant' : 'smooth' });

  return {
    bez(bezPohybu) { bezi = true; skok = !!bezPohybu; velikost(); zPosunu(); },
    pauza() { bezi = false; },
    jdi, posun(k) { const ted = Math.round(chci * 100) / 100; jdi(k > 0 ? (ted >= 4.99 ? KONEC : Math.floor(ted + 1.01)) : Math.ceil(ted - 1.01)); },
    prepni() { prepnuto = !jeNoc(); popozen(); return prepnuto; },
    /* pro kontrolu */
    ukaz(x, n) { bezi = false; je = chci = x; noc = n ?? (drz(x) >= 4.5 ? 1 : 0); postav(x); }, kde, kamera, drz
  };
}
