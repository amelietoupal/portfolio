/* Úvod, menu a otevírání procházky. 3D (js/prochazka.js) se načte až při otevření projektu. */
(() => {
  const $ = id => document.getElementById(id);
  const klid = matchMedia('(prefers-reduced-motion: reduce)');
  document.documentElement.classList.add('js');

  /* ---------- hledání: 11 míst, 6 záchodů, 2 celoročně, 0 v noci ---------- */
  const hl = $('hledani');
  const faze = () => {
    const r = hl.getBoundingClientRect(), t = -r.top / (r.height - innerHeight || 1);
    const f = String(Math.min(3, Math.max(0, Math.floor(t * 3.8))));
    if (hl.dataset.faze !== f) hl.dataset.faze = f;
    document.documentElement.classList.toggle('tma', f > 2 && r.bottom > 30);
  };
  $('zachod').addEventListener('scroll', faze, { passive: true }); addEventListener('resize', faze); faze();

  const vrstvy = [...document.querySelectorAll('.vrstva')];
  vrstvy.forEach(v => { v.hidden = true; });

  /* ---------- vrstvy: O mně a procházka ---------- */
  let otevrena = null, odkud = null, chod = null;
  function otevri(el, nadpis) {
    if (otevrena === el) return;
    if (otevrena) schovej();
    else if (document.activeElement !== document.body) odkud = document.activeElement;
    otevrena = el; el.hidden = false; $('web').inert = true;
    document.documentElement.classList.toggle('o-mne', el.id === 'o-mne');
    $('hlava').inert = el.id !== 'o-mne'; /* nad stránkou O mně menu zůstává */
    document.documentElement.style.overflow = 'hidden';
    requestAnimationFrame(() => { el.classList.add('je'); el.dispatchEvent(new Event('scroll')); });
    $(nadpis).focus({ preventScroll: true });
  }
  function schovej() {
    const el = otevrena; if (!el) return;
    otevrena = null; el.classList.remove('je'); document.documentElement.classList.remove('o-mne'); $('web').inert = $('hlava').inert = false;
    document.documentElement.style.overflow = '';
    if (el === $('prochazka')) chod?.pauza();
    if ($('lupa').open) $('lupa').close();
    setTimeout(() => { if (otevrena !== el) el.hidden = true; }, klid.matches ? 0 : 600);
  }

  /* ---------- procházka ---------- */
  let rezim = null;
  function nastav(novy) {
    rezim = novy;
    const obr = novy === 'obrazky';
    $('obrazky').hidden = !obr; $('scena').hidden = $('tah').hidden = $('mapka').style.display = '';
    $('scena').hidden = $('tah').hidden = obr;
    for (const n of ['body', 'dal', 'noc', 'veta']) $(n).hidden = obr;
    if (obr) { $('zast-n').textContent = 'Procházka v obrázcích'; $('prochazka').classList.remove('po-tme'); } else zmena(0, false);
    if (obr) $('mapka').style.display = 'none';
    $('rezim').textContent = obr ? 'Ukázat model' : 'Ukázat obrázky';
    if (obr) chod?.pauza(); else spust3D();
  }
  async function spust3D() {
    try {
      if (!chod) {
        const m = await import('./prochazka.js');
        chod = await m.vytvor({ platno: $('platno'), tah: $('tah'), mapka: $('mapka'), kota: $('kota'), malba: $('malba'), zmena });
        $('nacitam').hidden = true;
        $('platno').addEventListener('webglcontextlost', () => { chod = null; bez3D(); });
      }
      if (rezim === 'model' && otevrena === $('prochazka')) chod.bez(klid.matches);
    } catch (e) { console.warn('3D nejde spustit, ukazuju obrázky.', e); bez3D(); }
  }
  function bez3D() { nastav('obrazky'); $('rezim').hidden = true; }
  function otevriProchazku() {
    otevri($('prochazka'), 'zast-n');
    const slaby = navigator.connection?.saveData || (navigator.deviceMemory && navigator.deviceMemory < 2);
    nastav(rezim || (klid.matches || slaby ? 'obrazky' : 'model'));
  }
  $('rezim').addEventListener('click', () => nastav(rezim === 'obrazky' ? 'model' : 'obrazky'));
  /* zastavení: věta, tečky, tlačítka */
  const tecky = [...$('body').querySelectorAll('button')];
  function zmena(i, noc) {
    tecky.forEach((t, k) => k === i ? t.setAttribute('aria-current', 'step') : t.removeAttribute('aria-current'));
    $('zast-n').textContent = tecky[i].textContent; $('veta').textContent = tecky[i].dataset.v;
    $('dal').hidden = i === tecky.length - 1; tlNoc(noc);
  }
  const tlNoc = noc => { $('noc').textContent = noc ? 'Den' : 'Noc'; $('prochazka').classList.toggle('po-tme', noc); };
  tecky.forEach((t, i) => t.addEventListener('click', () => chod?.jdi(i)));
  $('dal').addEventListener('click', () => chod?.posun(1));
  $('noc').addEventListener('click', () => { if (chod) tlNoc(chod.prepni()); });

  /* ---------- adresy: #projekty #kresby #zachod #dum #o-mne #dvere #p-… ---------- */
  const mista = { projekty: 'p-zachod', kresby: 'p-cesta' };
  let byl = '';
  function trasa(prvni) {
    const h = decodeURIComponent(location.hash.slice(1));
    const vrstva = vrstvy.find(v => v.id === h);
    const zProchazky = otevrena === $('prochazka');
    if (vrstva) {
      const stejna = byl === h && zProchazky; /* z procházky zpět na stejné místo projektu */
      if (!stejna && otevrena !== vrstva) vrstva.scrollTop = 0;
      return otevri(vrstva, h + '-n');
    }
    if (h === 'dvere') { byl = otevrena?.id || ''; return otevriProchazku(); }
    const zavrena = otevrena; schovej();
    const cil = $(mista[h] || h);
    if (!cil || prvni && !h) return;
    if (zavrena && odkud?.isConnected && odkud !== document.body) return odkud.focus({ preventScroll: true });
    cil.scrollIntoView({ behavior: klid.matches || zavrena || prvni ? 'instant' : 'smooth' });
    if (!prvni) cil.querySelector('h2')?.focus({ preventScroll: true });
  }
  document.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    const o = e.target.closest('a.zv');
    if (o) { e.preventDefault(); return zvetsi(o); }
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    if (a.dataset.kap !== undefined) { /* část uvnitř projektu */
      e.preventDefault(); const c = $(a.hash.slice(1)), v = $('zachod');
      v.scrollTo({ top: c.getBoundingClientRect().top + v.scrollTop - 90, behavior: klid.matches ? 'instant' : 'smooth' });
      return c.focus({ preventScroll: true });
    }
    if (otevrena && $(a.hash.slice(1))?.classList.contains('detail') && otevrena !== $('prochazka')) odkud = null; /* přechod na další projekt */
    if (!otevrena) odkud = a; /* kam se po zavření vrátí fokus */
    e.preventDefault();
    if (location.hash !== a.hash) location.hash = a.hash;
    else trasa();
    if (a.className === 'preskok') $('projekty').focus({ preventScroll: true });
  });
  addEventListener('hashchange', () => { zavriMenu(); trasa(); oznac(); });

  /* ---------- menu na mobilu ---------- */
  const zavriMenu = () => { document.documentElement.classList.remove('je-menu'); $('menu').setAttribute('aria-expanded', 'false'); $('menu').textContent = '( Menu )'; };
  $('menu').addEventListener('click', () => {
    if ($('menu').getAttribute('aria-expanded') === 'true') return zavriMenu();
    document.documentElement.classList.add('je-menu'); $('menu').setAttribute('aria-expanded', 'true'); $('menu').textContent = '( × )';
  });
  for (const n of ['nav', 'seznam']) $(n).addEventListener('click', zavriMenu);

  /* ---------- kde právě jsem: projekt v seznamu, část v projektu ---------- */
  const kdeJsem = (odkazy, koren) => {
    const kdo = new Map(odkazy.map(a => [$(a.hash.slice(1)), a]));
    const pocitej = () => {
      let ted = null; for (const [el, a] of kdo) if (el.getBoundingClientRect().top < innerHeight * .5) ted = a;
      odkazy.forEach(a => a === ted ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    };
    koren.addEventListener('scroll', pocitej, { passive: true }); addEventListener('resize', pocitej); pocitej();
  };
  kdeJsem([...document.querySelectorAll('#seznam a')], window);
  kdeJsem([...document.querySelectorAll('.kapitoly a')], $('zachod'));
  $('tah').addEventListener('scroll', () => $('rada').classList.toggle('pryc', $('tah').scrollTop > 60), { passive: true });
  const oznac = () => document.querySelectorAll('#nav a').forEach(a => { if (a.hash === '#o-mne' && location.hash === '#o-mne') a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  vrstvy.forEach(v => v.addEventListener('scroll', () => {
    v.classList.toggle('dole', v.scrollTop > 60);
  }, { passive: true }));

  /* ---------- zvětšení obrázku ---------- */
  function zvetsi(o) {
    const l = $('lupa'), im = l.querySelector('img'), maly = o.querySelector('img');
    im.src = o.href; im.alt = maly.alt;
    im.width = maly.getAttribute('width'); im.height = maly.getAttribute('height');
    im.style.setProperty('--r', im.width / im.height || 1);
    l.showModal(); const d = l.querySelector('div');
    d.scrollTo((d.scrollWidth - d.clientWidth) / 2, 0);
  }
  $('lupa').addEventListener('click', e => { if (e.target.tagName !== 'BUTTON') $('lupa').close(); });

  addEventListener('keydown', e => {
    if (e.key === 'Escape' && document.documentElement.classList.contains('je-menu')) { zavriMenu(); return $('menu').focus(); }
    if (!otevrena || $('lupa').open) return;
    if (e.key === 'Escape') location.hash = (otevrena.querySelector('[data-zpet],.zpet')).hash;
    if (otevrena === $('prochazka') && rezim === 'model' && ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) {
      e.preventDefault(); chod?.posun(/Right|Down/.test(e.key) ? 1 : -1);
    }
  });
  trasa(true); oznac();
})();
