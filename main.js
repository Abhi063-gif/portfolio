(async () => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ARROW = '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 13 13 5M6 5h7v7"/></svg>';

  /* ============ DATA (from /api/content, falls back to content.seed.json) ============ */
  const GL = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } })();
  async function loadContent() {
    for (const u of ['/api/content', 'content.seed.json']) { try { const r = await fetch(u, { cache: 'no-store' }); if (r.ok) return await r.json(); } catch {} }
    return { projects: [], skills: [], certificates: [] };
  }
  const DATA = await loadContent();
  const safe = u => /^https?:\/\//i.test(u || '') ? u : '';
  const projs = (DATA.projects || []).map(p => ({ ...p, tone: /^#[0-9a-f]{6}$/i.test(p.tone) ? p.tone : '#c4ff32', tech: p.tech || [], images: p.images || [], github: safe(p.github), live: safe(p.live), figma: safe(p.figma) }));
  let PROJECTS = projs.filter(p => p.featured); if (!PROJECTS.length) PROJECTS = projs.slice();
  const MORE = projs.filter(p => !PROJECTS.includes(p));
  const figmaEmbed = u => 'https://www.figma.com/embed?embed_host=share&url=' + encodeURIComponent(u);
  const EXT_ARROW = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 9 9 3M4 3h5v5"/></svg>';
  const bestLink = p => p.live || p.github || p.figma || '';

  /* ============ TOOL SKY ============ */
  const I = {
    react: '<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor"><ellipse cx="12" cy="12" rx="10" ry="4" stroke="url(#tool-green)" stroke-width="1.4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)" stroke="url(#tool-green)" stroke-width="1.4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)" stroke="url(#tool-green)" stroke-width="1.4"/></g><circle cx="12" cy="12" r="1.9"/></svg>',
    js: '<svg viewBox="0 0 24 24"><rect x="1" y="1" width="22" height="22" rx="3"/><text x="12.5" y="19" font-family="Poppins,sans-serif" font-weight="800" font-size="12" fill="#0a0a0a" text-anchor="middle">JS</text></svg>',
    ts: '<svg viewBox="0 0 24 24"><rect x="1" y="1" width="22" height="22" rx="3"/><text x="12.5" y="19" font-family="Poppins,sans-serif" font-weight="800" font-size="12" fill="#0a0a0a" text-anchor="middle">TS</text></svg>',
    github: '<svg viewBox="0 0 24 24"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61-.546-1.385-1.335-1.755-1.335-1.755-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23a11.5 11.5 0 0 1 3-.405c1.02.005 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>',
    figma: '<svg viewBox="0 0 24 36"><path d="M6 0h6v12H6a6 6 0 0 1 0-12zm6 0h6a6 6 0 0 1 0 12h-6zM6 12h6v12H6a6 6 0 0 1 0-12zm12 6a6 6 0 1 1-12 0 6 6 0 0 1 12 0zM6 24h6v6a6 6 0 1 1-6-6z" transform="scale(.95)"/></svg>',
    vite: '<svg viewBox="0 0 24 24"><path d="M13.5 1 3 13.5h7L8.5 23 21 9.5h-7.5z"/></svg>',
    db: '<svg viewBox="0 0 24 24"><path d="M12 2C6.5 2 3 3.6 3 5.5v13C3 20.4 6.500 22 12 22s9-1.600 9-3.500v-13C21 3.600 17.500 2 12 2zm0 2c4.200 0 6.800 1 7 1.500-.2.500-2.800 1.500-7 1.500S5.200 6 5 5.500C5.200 5 7.800 4 12 4zm7 14.500c-.2.500-2.800 1.500-7 1.500s-6.800-1-7-1.500V15c1.700.8 4.100 1.200 7 1.200s5.300-.4 7-1.200zm0-5c-.2.500-2.800 1.500-7 1.500s-6.800-1-7-1.500V10c1.700.8 4.100 1.200 7 1.200s5.300-.4 7-1.200z"/></svg>',
    tailwind: '<svg viewBox="0 0 24 24"><path d="M12.001 4.8c-3.2 0-5.2 1.6-6 4.8 1.2-1.6 2.6-2.2 4.2-1.8.913.228 1.565.89 2.288 1.624C13.666 10.618 15.027 12 18.001 12c3.2 0 5.2-1.6 6-4.8-1.2 1.6-2.6 2.2-4.2 1.8-.913-.228-1.565-.89-2.288-1.624C16.337 6.182 14.976 4.8 12.001 4.8zm-6 7.2c-3.2 0-5.2 1.6-6 4.8 1.2-1.6 2.6-2.2 4.2-1.8.913.228 1.565.89 2.288 1.624 1.177 1.194 2.538 2.576 5.512 2.576 3.2 0 5.2-1.6 6-4.8-1.2 1.6-2.6 2.2-4.2 1.8-.913-.228-1.565-.89-2.288-1.624C10.337 13.382 8.976 12 6.001 12z"/></svg>',
    node: '<svg viewBox="0 0 24 24"><path d="M12 1.5 21.200 6.800v10.400L12 22.500 2.800 17.200V6.800zm0 3.200L5.600 8.400v7.200l6.400 3.700 6.400-3.700V8.400z" fill-rule="evenodd"/><text x="12" y="15" font-family="Poppins,sans-serif" font-weight="800" font-size="7" fill="currentColor" text-anchor="middle" style="fill:#c4ff32">JS</text></svg>',
    next: '<svg viewBox="0 0 24 24"><path d="M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm-1.700 7.500h1.500v7l5.500 7.100L18 21 10.300 11zM15 8.500h1.500v7H15z" fill-rule="evenodd"/></svg>'
  };
  const sky = [
    ['t1', 'react', 'g', 1.0, '-8deg', '9s', '-1s'], ['t2', 'js', 'blur', .78, '10deg', '11s', '-5s'], ['t3', 'ts', '', .9, '-12deg', '10s', '-3s'], ['t4', 'github', 'hi', 1.0, '0deg', '12s', '-7s'],
    ['t5', 'figma', 'hi rev', 1.12, '-6deg', '8s', '-2s'], ['t6', 'vite', 'g', .95, '14deg', '9s', '-6s'], ['t7', 'db', '', .85, '-10deg', '11s', '-4s'], ['t8', 'tailwind', '', .9, '8deg', '10s', '-8s'],
    ['t9', 'node', 'g rev', 1.0, '0deg', '9s', '-2s'], ['t10', 'next', 'blur', .85, '-8deg', '12s', '-5s']
  ];
  $('#toolSky').innerHTML = sky.map(([c, k, f, d, a, p, ph]) => `<div class="tool-anchor ${c} ${f}" style="--depth:${d};--angle:${a};--period:${p};--phase:${ph}"><div>${I[k]}</div></div>`).join('');

  /* ============ HERO DISTORTION CANVAS ============ */
  const dc = $('#distort'), dg = dc.getContext('2d'), hero = $('.hero');
  let dw = 0, dh = 0, dpr = 1, mouse = { x: -999, y: -999 }, heroVisible = true;
  const sizeD = () => { dpr = Math.min(devicePixelRatio || 1, 1.5); dw = hero.clientWidth; dh = hero.clientHeight; dc.width = dw * dpr; dc.height = dh * dpr; dg.setTransform(dpr, 0, 0, dpr, 0, 0); };
  sizeD(); addEventListener('resize', sizeD);
  hero.addEventListener('pointermove', e => { const r = hero.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; });
  hero.addEventListener('pointerleave', () => { mouse.x = mouse.y = -999; });
  new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; if (heroVisible) loopD(); }).observe(hero);
  function drawD(t) {
    dg.clearRect(0, 0, dw, dh);
    const rows = 56, step = 14;
    for (let i = 0; i < rows; i++) {
      const base = (i / rows) * dh * 1.25 - dh * .1;
      dg.beginPath();
      for (let x = -20; x <= dw + 20; x += step) {
        const nx = x / dw;
        let y = base + Math.sin(nx * 5.5 + t * .00045 + i * .11) * (10 + i * .55) + Math.sin(nx * 11 - t * .0003 + i * .2) * 4 + nx * nx * i * 2.2;
        const dx = x - mouse.x, dy = y - mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < 22500) y += (1 - d2 / 22500) * 18 * Math.sign(dy || 1);
        x === -20 ? dg.moveTo(x, y) : dg.lineTo(x, y);
      }
      dg.strokeStyle = `rgba(255,255,255,${.035 + (i / rows) * .06})`; dg.lineWidth = 1; dg.stroke();
    }
  }
  const rings = []; let lastRing = 0, waterT = 0, amp = 0, ampTarget = 0, moveAt = 0, waterOn = false;
  const word = $('.word'), wd = $('#wd'), wt = $('#wt');
  hero.addEventListener('pointermove', e => {
    const r = word.getBoundingClientRect();
    if (e.clientX > r.left && e.clientX < r.right && e.clientY > r.top - 10 && e.clientY < r.bottom + 10) {
      ampTarget = 1; moveAt = performance.now();
      if (!reduce && moveAt - lastRing > 110) { lastRing = moveAt; const h = hero.getBoundingClientRect(); rings.push({ x: e.clientX - h.left, y: e.clientY - h.top, t: moveAt }); if (rings.length > 14) rings.shift(); }
    }
  });
  function water(now) {
    if (now - moveAt > 260) ampTarget = 0;
    amp += (ampTarget - amp) * .1;
    if (amp > .01) {
      if (!waterOn) { word.style.filter = 'url(#water)'; waterOn = true; }
      waterT += .016; wd.setAttribute('scale', (amp * 30).toFixed(2));
      wt.setAttribute('baseFrequency', (.009 + Math.sin(waterT * 1.7) * .003).toFixed(4) + ' ' + (.02 + Math.cos(waterT * 1.3) * .006).toFixed(4));
    } else if (waterOn) { word.style.filter = ''; waterOn = false; }
  }
  function drawRings(now) {
    for (let i = rings.length - 1; i >= 0; i--) {
      const a = (now - rings[i].t) / 1400; if (a >= 1) { rings.splice(i, 1); continue; }
      for (let k = 0; k < 2; k++) { const rr = a * 150 - k * 16; if (rr <= 0) continue; dg.beginPath(); dg.arc(rings[i].x, rings[i].y, rr, 0, 6.3); dg.strokeStyle = `rgba(${k ? '255,255,255' : '196,255,50'},${(1 - a) * .38})`; dg.lineWidth = 1.4; dg.stroke(); }
    }
  }
  let rafD;
  function loopD(t = 0) { cancelAnimationFrame(rafD); drawD(t); drawRings(performance.now()); water(performance.now()); if (heroVisible && !reduce) rafD = requestAnimationFrame(loopD); }
  loopD();

  /* ============ CHROME KNOT: three.js in hero3d.js; 2D fallback below when WebGL is unavailable ============ */
  /* runs when WebGL is missing, or when hero3d.js fails to load (e.g. a host that does not serve /vendor) */
  const startKnot2D = () => {
  if (startKnot2D.on || window.__hero3d) return; startKnot2D.on = true;
  const kc = $('#knot'), kg = kc.getContext('2d'), S = 260; if (!kg) return;
  let spin = 0, spinV = .5, tiltX = 0, tiltY = 0, kVisible = true;
  const pts = [];
  for (let i = 0; i < 260; i++) { const t = (i / 260) * Math.PI * 2; pts.push([Math.sin(t) + 2 * Math.sin(2 * t), Math.cos(t) - 2 * Math.cos(2 * t), -Math.sin(3 * t)]); }
  function drawKnot() {
    kg.clearRect(0, 0, S, S);
    const ca = Math.cos(spin), sa = Math.sin(spin), cb = Math.cos(tiltX + .5), sb = Math.sin(tiltX + .5);
    const P = pts.map(([x, y, z]) => {
      let X = x * ca + z * sa, Z = -x * sa + z * ca, Y = y * cb - Z * sb; Z = y * sb + Z * cb; return [X, Y, Z];
    }).sort((a, b) => a[2] - b[2]);
    for (const [x, y, z] of P) {
      const sc = S / 7.2, r = 17 + z * 2.2, px = S / 2 + x * sc, py = S / 2 + y * sc;
      const g = kg.createRadialGradient(px - r * .35, py - r * .4, 1, px, py, r);
      const lime = clamp((y + 3) / 6, 0, 1) * .55;
      g.addColorStop(0, '#fff'); g.addColorStop(.28, '#d9d9d9'); g.addColorStop(.62, lime > .3 ? '#8fb82a' : '#6b6b6b'); g.addColorStop(1, '#141414');
      kg.fillStyle = g; kg.beginPath(); kg.arc(px, py, r, 0, 6.3); kg.fill();
    }
  }
  new IntersectionObserver(([e]) => { kVisible = e.isIntersecting; }).observe(kc);
  (function loopK() { if (kVisible) { spin += spinV * .012; spinV += (.5 - spinV) * .03; if (reduce) spin = .6; drawKnot(); } if (!reduce) requestAnimationFrame(loopK); else drawKnot(); })();
  $('#sculpture').addEventListener('pointerenter', () => { spinV = 3; });
  $('#sculpture').addEventListener('click', () => { spinV = 9; });
  hero.addEventListener('pointermove', e => { const r = kc.getBoundingClientRect(); tiltX = clamp(((e.clientY - r.top) / innerHeight - .5) * .6, -.4, .4); });
  };
  if (!GL || window.__hero3dFailed) startKnot2D();
  else { addEventListener('hero3d-failed', startKnot2D); setTimeout(startKnot2D, 4000); }

  /* ============ SELECTION FRAME (drag + grips) ============ */
  const sel = $('#selection');
  let drag = null;
  sel.addEventListener('pointerdown', e => {
    if (e.target.closest('.signature')) return;
    const grip = e.target.closest('.grip');
    drag = { x: e.clientX, y: e.clientY, grip: !!grip, w: sel.offsetWidth };
    sel.classList.add('dragging'); sel.setPointerCapture(e.pointerId);
  });
  sel.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    sel.style.transform = drag.grip ? `scale(${clamp(1 + (dx + dy) / drag.w * .5, .92, 1.12)})` : `translate(${dx * .6}px,${dy * .6}px)`;
  });
  const endDrag = () => { if (!drag) return; drag = null; sel.classList.remove('dragging'); sel.style.transform = ''; };
  sel.addEventListener('pointerup', endDrag); sel.addEventListener('pointercancel', endDrag);
  $('#signature').addEventListener('click', () => {
    const s = $('#signature'); s.style.animation = 'none'; $('span', s).style.animation = 'none'; $('path', s).style.animation = 'none';
    void s.offsetWidth; s.style.animation = ''; $('span', s).style.animation = ''; $('path', s).style.animation = '';
    $('span', s).style.animationDelay = '.1s'; $('path', s).style.animationDelay = '1.3s';
  });

  /* ============ HEADER ============ */
  const header = $('#top'), prog = $('#progress');
  const navLinks = $$('#nav a'), secIds = navLinks.map(a => a.getAttribute('href'));
  function onScroll() {
    header.classList.toggle('filled', scrollY > 40);
    const max = document.documentElement.scrollHeight - innerHeight; prog.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    let cur = secIds[0]; secIds.forEach(id => { const el = $(id); if (el && el.getBoundingClientRect().top < innerHeight * .45) cur = id; });
    navLinks.forEach(a => a.getAttribute('href') === cur ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  }
  addEventListener('scroll', onScroll, { passive: true });

  /* ============ PROJECTS CAROUSEL ============ */
  const track = $('#track'), N = PROJECTS.length;
  const figmaArt = p => `<div class="work-art" style="--tone:${p.tone}"><div class="cover fig"><div class="cb"><i></i><i></i><i></i></div><div class="cbody"><svg class="flogo" viewBox="0 0 24 36" width="26" height="39"><path fill="#f24e1e" d="M6 0h6v12H6a6 6 0 0 1 0-12z"/><path fill="#ff7262" d="M12 0h6a6 6 0 0 1 0 12h-6z"/><path fill="#a259ff" d="M6 12h6v12H6a6 6 0 0 1 0-12z"/><circle fill="#1abcfe" cx="18" cy="18" r="6"/><path fill="#0acf83" d="M6 24h6v6a6 6 0 1 1-6-6z"/></svg><h4>${esc(p.title)}</h4><div class="ln"></div><div class="ln s"></div><div class="btns"><u></u><u></u></div></div><div class="tiles"><i></i><i></i><i></i><i></i><i></i><i></i></div></div></div>`;
  const tilesArt = p => `<div class="work-art" style="--tone:${p.tone}"><div class="cover"><div class="cb"><i></i><i></i><i></i></div><div class="cbody"><h4>${esc(p.title)}</h4><div class="ln"></div><div class="ln s"></div><div class="btns"><u></u><u></u></div></div><div class="tiles"><i></i><i></i><i></i><i></i><i></i><i></i></div></div></div>`;
  /* poster art for projects with no images: index, stack and a tone-lit grid, never the title twice */
  const posterArt = (p, i = 0) => { const t = (p.tech || []).slice(0, 4); const ini = (p.title || '?').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
    return `<div class="work-art poster" style="--tone:${p.tone}"><span class="pst-grid"></span><span class="pst-glow"></span><span class="pst-ini" aria-hidden="true">${esc(ini)}</span>${p.figma ? `<svg class="pst-fig" viewBox="0 0 24 36" width="22" height="33" aria-hidden="true"><path fill="#f24e1e" d="M6 0h6v12H6a6 6 0 0 1 0-12z"/><path fill="#ff7262" d="M12 0h6a6 6 0 0 1 0 12h-6z"/><path fill="#a259ff" d="M6 12h6v12H6a6 6 0 0 1 0-12z"/><circle fill="#1abcfe" cx="18" cy="18" r="6"/><path fill="#0acf83" d="M6 24h6v6a6 6 0 1 1-6-6z"/></svg>` : ""}<span class="pst-num">${String(i + 1).padStart(2, '0')}</span>${t.length ? `<ul class="pst-tech">${t.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>`; };
  const cardArt = (p, i) => p.images[0] ? `<div class="work-art" style="--tone:${p.tone}"><img src="${esc(p.images[0])}" alt="" loading="lazy" draggable="false" style="width:100%;height:100%;object-fit:cover"></div>` : posterArt(p, i);
  track.innerHTML = PROJECTS.map((p, i) => `<div class="page-position" data-i="${i}"><a class="card" href="#project-${i}" draggable="false" style="--tone:${p.tone};--phase:${-i * 1.3}s" aria-label="${esc(p.title)}, open details">
      <div class="floating-page"><div class="project-page">${cardArt(p, i)}
        <p class="page-label"><svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor"><path d="M6 0 7.400 4.600 12 6 7.400 7.400 6 12 4.600 7.400 0 6l4.600-1.400z"/></svg>${esc(p.label)}${p.year ? ' · ' + esc(p.year) : ''}</p>
        <div class="project-caption"><h3>${esc(p.title)}</h3><p>${esc(p.desc)}</p></div>
        <span class="enter-button">${ARROW}</span></div><div class="page-outline"></div></div></a></div>`).join('');
  if (!N) $('#projects').hidden = true;
  const pages = $$('.page-position', track);
  const markers = $('#markers'), count = $('#count');
  markers.innerHTML = PROJECTS.map((p, i) => `<button type="button" aria-label="Go to ${esc(p.title)}" data-i="${i}"></button>`).join('');
  let pos = 0, target = 0, vel = 0, dragC = null, moved = 0, rafC, startPage = null;
  function renderC() {
    if (!N) return;
    const W = pages[0].offsetWidth;
    pages.forEach((el, i) => {
      let d = (((i - pos) % N) + N) % N; if (d > N / 2) d -= N;
      const a = Math.abs(d), bend = clamp(a, 0, 1);
      el.style.setProperty('--bend', bend.toFixed(3));
      el.style.transform = `translateX(${d * W * .88}px) translateZ(${-a * 160}px) rotateY(${clamp(-d, -1.6, 1.6) * 24}deg) scale(${1 - Math.min(a, 2) * .06})`;
      el.style.zIndex = 20 - Math.round(a * 4); el.style.opacity = a > 1.9 ? 0 : 1; el.style.pointerEvents = a > 1.9 ? 'none' : '';
      const card = $('.card', el); card.tabIndex = a < .5 ? 0 : -1;
    });
    const idx = ((Math.round(pos) % N) + N) % N;
    $$('button', markers).forEach((b, i) => i === idx ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
    count.innerHTML = `<b>${String(idx + 1).padStart(2, '0')}</b> / ${String(N).padStart(2, '0')}`;
  }
  function stepC() {
    if (!dragC) { const f = (target - pos); vel = vel * .78 + f * .12; pos += vel * (reduce ? 3 : 1); if (Math.abs(f) < .001 && Math.abs(vel) < .001) { pos = target; renderC(); return; } }
    renderC(); rafC = requestAnimationFrame(stepC);
  }
  const near = i => { const c = Math.round(pos); let d = (((i - c) % N) + N) % N; if (d > N / 2) d -= N; return c + d; };
  const goIdx = i => goC(near(i));
  const goC = i => { target = Math.round(i); cancelAnimationFrame(rafC); rafC = requestAnimationFrame(stepC); };
  const wrapT = () => { target = clamp(target, 0, N - 1); };
  $('#prev').addEventListener('click', () => { goC(Math.round(pos) - 1); });
  $('#next').addEventListener('click', () => { goC(Math.round(pos) + 1); });
  markers.addEventListener('click', e => { const b = e.target.closest('button'); if (b) goIdx(+b.dataset.i); });
  track.addEventListener('pointerdown', e => {
    startPage = e.target.closest('.page-position');
    dragC = { x: e.clientX, p: pos, t: performance.now(), lx: e.clientX, id: e.pointerId, cap: false };
    moved = 0; cancelAnimationFrame(rafC); rafC = requestAnimationFrame(stepC);
  });
  track.addEventListener('pointermove', e => {
    if (!dragC) return; const W = pages[0].offsetWidth * .88; const dx = e.clientX - dragC.x; moved = Math.max(moved, Math.abs(dx));
    if (moved > 5) {
      track.setAttribute('data-dragging', '');
      if (!dragC.cap) { dragC.cap = true; try { track.setPointerCapture(dragC.id); } catch {} }
    }
    if (moved > 5) { pos = dragC.p - dx / W; vel = (dragC.lx - e.clientX) / W; dragC.lx = e.clientX; }
  });
  const endC = () => {
    if (!dragC) return;
    const wasDrag = moved > 5, v = vel, baseP = dragC.p;
    if (dragC.cap) { try { track.releasePointerCapture(dragC.id); } catch {} }
    dragC = null; track.removeAttribute('data-dragging');
    target = wasDrag ? Math.round(pos + v * 6) : Math.round(baseP);
    vel = 0; cancelAnimationFrame(rafC); rafC = requestAnimationFrame(stepC);
  };
  track.addEventListener('pointerup', endC); track.addEventListener('pointercancel', endC);
  track.addEventListener('click', e => {
    const pg = e.target.closest('.page-position') || startPage; startPage = null; if (!pg) return;
    const i = +pg.dataset.i;
    e.preventDefault();
    if (moved > 5) { moved = 0; return; }
    const active = ((Math.round(pos) % N) + N) % N;
    if (i !== active) goIdx(i);
    openDetail(i, pg.querySelector('.card'));
  });
  track.addEventListener('keydown', e => { if (e.key === 'ArrowRight') goC(Math.round(pos) + 1); if (e.key === 'ArrowLeft') goC(Math.round(pos) - 1); });
  /* ============ PROJECT DETAIL OVERLAY ============ */
  const M = window.Motion, dEl = $('#detail'), dBody = $('#dBody'), DETAIL_LIST = [...PROJECTS, ...MORE], DN = DETAIL_LIST.length;
  let dIdx = 0, dOpener = null, dOpen = false;
  const pad2 = n => String(n).padStart(2, '0');
  function detailHTML(p, idx) {
    const imgs = p.images;
    const stage = imgs.length
      ? `<div class="d-stage"><img id="dMain" src="${esc(imgs[0])}" alt="${esc(p.title)}, image 1 of ${imgs.length}"></div>` + (imgs.length > 1 ? `<div class="d-thumbs">${imgs.map((u, i) => `<button type="button" class="d-thumb" data-i="${i}" aria-label="Show image ${i + 1}" ${i ? '' : 'aria-current="true"'}><img src="${esc(u)}" alt=""></button>`).join('')}</div>` : '')
      : p.figma ? `<div class="d-stage"><iframe title="${esc(p.title)} in Figma" src="${esc(figmaEmbed(p.figma))}" allowfullscreen loading="lazy"></iframe></div>`
      : `<div class="d-stage d-art">${posterArt(p, idx)}</div>`;
    const paras = (p.desc || '').split(/\n{2,}/).filter(Boolean).map(t => `<p>${esc(t)}</p>`).join('');
    const links = [
      p.live && `<a class="pill primary" href="${esc(p.live)}" target="_blank" rel="noopener noreferrer">Live site ${EXT_ARROW}</a>`,
      p.github && `<a class="pill d-ghost" href="${esc(p.github)}" target="_blank" rel="noopener noreferrer">GitHub ${EXT_ARROW}</a>`,
      p.figma && `<a class="pill d-ghost" href="${esc(p.figma)}" target="_blank" rel="noopener noreferrer">Open in Figma ${EXT_ARROW}</a>`
    ].filter(Boolean).join('');
    return `<div class="d-media" style="--tone:${p.tone}">${stage}</div><div class="d-info" style="--tone:${p.tone}"><div class="d-head"><p class="meta">${esc(p.label)}${p.year ? ' · ' + esc(p.year) : ''}</p><h2 id="dTitle">${esc(p.title)}</h2></div><section class="d-section" aria-labelledby="dDescLabel"><h3 class="d-sec-title" id="dDescLabel">Description</h3><div class="d-desc">${paras || '<p>No description provided.</p>'}</div></section><section class="d-section" aria-labelledby="dStackLabel"><h3 class="d-sec-title" id="dStackLabel">Tech stack</h3>${p.tech.length ? `<ul class="d-tech" aria-label="Tech used">${p.tech.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p class="d-empty">Not specified.</p>'}</section>${links ? `<section class="d-section" aria-labelledby="dLinksLabel"><h3 class="d-sec-title" id="dLinksLabel">Links</h3><div class="d-links">${links}</div></section>` : ''}</div>`;
  }
  function fillDetail(i, animate) {
    if (!DN) return;
    dIdx = ((i % DN) + DN) % DN; dBody.innerHTML = detailHTML(DETAIL_LIST[dIdx], dIdx);
    $('#dCount').innerHTML = `<b>${pad2(dIdx + 1)}</b> / ${pad2(DN)}`; dBody.scrollTop = 0;
    if (animate && M && !reduce) M.animate([...dBody.children], { opacity: [0, 1], y: [24, 0] }, { duration: .5, delay: M.stagger(.08), ease: [.16, 1, .3, 1] });
  }
  function openDetail(i, opener, fromPop = false) {
    if (!DN) return;
    if (dOpen) { fillDetail(i, true); return; }
    dOpen = true; dOpener = opener || document.activeElement; fillDetail(i, true);
    dEl.hidden = false; document.documentElement.style.overflow = 'hidden';
    if (M && !reduce) M.animate(dEl, { opacity: [0, 1] }, { duration: .28 });
    $('#dClose').focus({ preventScroll: true });
    if (!fromPop && location.hash !== '#project-' + dIdx) history.pushState({ detail: dIdx }, '', '#project-' + dIdx);
  }
  function closeDetail(fromPop = false) {
    if (!dOpen) return; dOpen = false;
    const done = () => { dEl.hidden = true; dBody.innerHTML = ''; document.documentElement.style.overflow = ''; dOpener?.focus?.({ preventScroll: true }); };
    if (!fromPop) {
      if (history.state && typeof history.state.detail === 'number') history.back();
      else history.replaceState(null, '', location.pathname + location.search);
    }
    if (M && !reduce) M.animate(dEl, { opacity: [1, 0] }, { duration: .22 }).finished.then(done, done); else done();
  }
  const stepDetail = d => {
    if (!dOpen) return;
    fillDetail(dIdx + d, true);
    if (dIdx < N) goIdx(dIdx);
    history.replaceState({ detail: dIdx }, '', '#project-' + dIdx);
  };
  $('#dClose').addEventListener('click', () => closeDetail(false));
  $('#dPrev').addEventListener('click', () => stepDetail(-1)); $('#dNext').addEventListener('click', () => stepDetail(1));
  dBody.addEventListener('click', e => {
    const b = e.target.closest('.d-thumb'); if (!b) return; const main = $('#dMain', dBody), imgs = DETAIL_LIST[dIdx].images;
    $$('.d-thumb', dBody).forEach(t => t === b ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current'));
    main.src = imgs[+b.dataset.i]; main.alt = DETAIL_LIST[dIdx].title + ', image ' + (+b.dataset.i + 1) + ' of ' + imgs.length;
    if (M && !reduce) M.animate(main, { opacity: [0, 1], scale: [.985, 1] }, { duration: .4, ease: [.16, 1, .3, 1] });
  });
  addEventListener('popstate', () => {
    const m = location.hash.match(/^#project-(\d+)$/);
    if (m && +m[1] < DN) openDetail(+m[1], null, true);
    else if (dOpen) closeDetail(true);
  });
  document.addEventListener('keydown', e => {
    if (!dOpen) return;
    if (e.key === 'Escape') closeDetail(false);
    else if (e.key === 'ArrowRight') stepDetail(1); else if (e.key === 'ArrowLeft') stepDetail(-1);
    else if (e.key === 'Tab') { const f = $$('a[href],button,iframe', dEl).filter(x => !x.disabled && x.offsetParent !== null); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  });
  { const m = location.hash.match(/^#project-(\d+)$/); if (m && +m[1] < DN) { if (+m[1] < N) goIdx(+m[1]); requestAnimationFrame(() => openDetail(+m[1], null, true)); } }
  renderC(); addEventListener('resize', renderC);

  /* ============ ASCII PORTRAIT (identical Let's talk dot assembly + cursor physics) ============ */
  const A = window.ASCII_PORTRAIT, portrait = $('#portrait'), base = $('#asciiBase'), lit = $('#asciiLit'), aboutSec = $('#about');
  const fx = document.createElement('canvas'); fx.id = 'asciiFx'; fx.setAttribute('aria-hidden', 'true'); portrait.appendChild(fx);
  const APAD = 170, ADUR = 1150;
  const AG = { gl: [], w: 0, h: 0, cw: 0, ch: 0, dp: 1, cb: null, cl: null, cf: null, active: new Set(), mx: -9999, my: -9999, raf: 0, dirty: false, R: 140, shown: false, asm: false, t0: 0, inView: false };
  const colBase = l => 'rgba(240,240,240,' + (.2 + l * .75).toFixed(3) + ')', colLit = l => 'rgba(196,255,50,' + (.6 + l * .4).toFixed(3) + ')';
  function drawAscii() {
    const r = portrait.getBoundingClientRect(); if (!r.width) return;
    const w = Math.ceil(r.width), h = Math.ceil(r.height), dp = Math.min(devicePixelRatio || 1, 2);
    if (w === AG.w && h === AG.h && dp === AG.dp && AG.gl.length) return;
    const cw = w / A.cols, ch = h / A.rows;
    AG.w = w; AG.h = h; AG.cw = cw; AG.ch = ch; AG.dp = dp; AG.active.clear(); AG.gl = []; AG.R = Math.max(100, w * .28);
    [base, lit].forEach(c => { c.width = w * dp; c.height = h * dp; });
    fx.width = (w + APAD * 2) * dp; fx.height = (h + APAD * 2) * dp;
    fx.style.cssText = `position:absolute;left:${-APAD}px;top:${-APAD}px;width:${w + APAD * 2}px;height:${h + APAD * 2}px;pointer-events:none`;
    const [cb, cl] = [base, lit].map(c => {
      const g = c.getContext('2d'); g.setTransform(dp, 0, 0, dp, 0, 0);
      g.font = '500 ' + ch * .95 + 'px "IBM Plex Mono",monospace'; g.textBaseline = 'top'; g.textAlign = 'center'; return g;
    });
    const cf = fx.getContext('2d');
    cf.setTransform(dp, 0, 0, dp, APAD * dp, APAD * dp);
    cf.font = '500 ' + ch * .95 + 'px "IBM Plex Mono",monospace'; cf.textBaseline = 'top'; cf.textAlign = 'center';
    AG.cb = cb; AG.cl = cl; AG.cf = cf;
    for (let y = 0; y < A.rows; y++) for (let x = 0; x < A.cols; x++) {
      const c = A.text[y][x]; if (c === ' ') continue;
      const l = +A.lum[y][x] / 9, hx = x * cw + cw / 2, hy = y * ch + ch / 2;
      AG.gl.push({ c, l, hx, hy, x: hx, y: hy, vx: 0, vy: 0, n: 0, a: 1, act: false });
      if (reduce) { cb.fillStyle = colBase(l); cb.fillText(c, hx, hy - ch / 2); cl.fillStyle = colLit(l); cl.fillText(c, hx, hy - ch / 2); }
    }
    if (!reduce) {
      AG.shown = false; AG.asm = false; cancelAnimationFrame(AG.raf); AG.raf = 0;
      cb.clearRect(0, 0, w, h); cl.clearRect(0, 0, w, h); cf.clearRect(-APAD, -APAD, w + APAD * 2, h + APAD * 2);
      if (AG.inView) assembleA();
    } else AG.shown = true;
  }
  /* entrance: glyphs fly in from a scattered cloud, lime & scaled down as they land left to right */
  function assembleA() {
    if (reduce || !AG.cf || !AG.gl.length) return;
    cancelAnimationFrame(AG.raf); AG.raf = 0; AG.active.clear();
    const { w, h, cb, cl } = AG;
    cb.clearRect(0, 0, w, h); cl.clearRect(0, 0, w, h);
    for (const g of AG.gl) {
      const a = Math.random() * 6.2832, rad = 40 + Math.random() * APAD * 1.4;
      g.sx = Math.max(-APAD, Math.min(w + APAD, g.hx + Math.cos(a) * rad + (Math.random() - .5) * w * .5));
      g.sy = Math.max(-APAD, Math.min(h + APAD, g.hy + Math.sin(a) * rad));
      g.dl = (g.hx / w) * 650 + Math.random() * 380;
      g.a = 0; g.x = g.sx; g.y = g.sy; g.vx = g.vy = 0; g.n = 0; g.act = false;
    }
    AG.shown = true; AG.asm = true; AG.t0 = performance.now(); kickA();
  }
  function tickA() {
    const { w, h, cw, ch, cb, cl, cf, mx, my, R } = AG; if (!cf || !AG.shown) { AG.raf = 0; return; }
    let moving = false;
    if (AG.asm) {
      const t = performance.now() - AG.t0; let flying = false;
      cf.clearRect(-APAD, -APAD, w + APAD * 2, h + APAD * 2);
      const bk = [[], [], [], []];
      for (const g of AG.gl) {
        if (g.a >= 1) continue;
        const k = (t - g.dl) / ADUR; flying = true; moving = true;
        if (k <= 0) continue;
        if (k >= 1) {
          g.a = 1; g.x = g.hx; g.y = g.hy; g.vx = g.vy = 0;
          cb.fillStyle = colBase(g.l); cb.fillText(g.c, g.hx, g.hy - ch / 2);
          cl.fillStyle = colLit(g.l); cl.fillText(g.c, g.hx, g.hy - ch / 2);
          continue;
        }
        const e = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
        g.a = k; g.x = g.sx + (g.hx - g.sx) * e; g.y = g.sy + (g.hy - g.sy) * e;
        bk[Math.min(3, (k * 4) | 0)].push(g);
      }
      const baseF = '500 ' + ch * .95 + 'px "IBM Plex Mono",monospace';
      bk.forEach((b, i) => {
        if (!b.length) return;
        const sc = 1.6 - ((i + .5) / 4) * .6;
        cf.font = '500 ' + (ch * .95 * sc).toFixed(2) + 'px "IBM Plex Mono",monospace';
        cf.fillStyle = 'rgba(196,255,50,' + ((i + 1) * .25) + ')';
        for (const g of b) cf.fillText(g.c, g.x, g.y - (ch * sc) / 2);
      });
      cf.font = baseF;
      if (!flying) { AG.asm = false; cf.clearRect(-APAD, -APAD, w + APAD * 2, h + APAD * 2); AG.dirty = true; }
    }
    if (!AG.asm) {
      if (AG.dirty) {
        AG.dirty = false;
        if (mx > -999) for (const g of AG.gl) {
          if (g.act) continue;
          const dx = mx - g.hx, dy = my - g.hy;
          if (dx * dx + dy * dy < R * R) {
            g.act = true; AG.active.add(g);
            cb.clearRect(g.hx - cw / 2 - .5, g.hy - ch / 2 - .5, cw + 1, ch + 1);
            cl.clearRect(g.hx - cw / 2 - .5, g.hy - ch / 2 - .5, cw + 1, ch + 1);
          }
        }
      }
      cf.clearRect(-APAD, -APAD, w + APAD * 2, h + APAD * 2);
      for (const g of AG.active) {
        let tx = g.hx, ty = g.hy, n = 0;
        const dx = mx - g.hx, dy = my - g.hy, d2 = dx * dx + dy * dy;
        if (d2 < R * R) { n = 1 - Math.sqrt(d2) / R; const f = n * n * .6; tx += dx * f; ty += dy * f; }
        g.vx = (g.vx + (tx - g.x) * .15) * .74; g.vy = (g.vy + (ty - g.y) * .15) * .74;
        g.x += g.vx; g.y += g.vy; g.n = n;
        if (n === 0 && Math.abs(g.x - g.hx) < .06 && Math.abs(g.y - g.hy) < .06 && Math.abs(g.vx) < .02 && Math.abs(g.vy) < .02) {
          g.act = false; AG.active.delete(g); g.x = g.hx; g.y = g.hy;
          cb.fillStyle = colBase(g.l); cb.fillText(g.c, g.hx, g.hy - ch / 2);
          cl.fillStyle = colLit(g.l); cl.fillText(g.c, g.hx, g.hy - ch / 2);
          continue;
        }
        moving = true;
        cf.fillStyle = n > .05 ? 'rgba(196,255,50,' + (.4 + n * .6).toFixed(2) + ')' : colBase(g.l);
        if (n > .05) {
          const sc = 1 + n * .7;
          cf.save(); cf.translate(g.x, g.y); cf.scale(sc, sc);
          cf.fillText(g.c, 0, -ch / 2);
          cf.restore();
        } else cf.fillText(g.c, g.x, g.y - ch / 2);
      }
    }
    AG.raf = moving || AG.dirty || AG.asm ? requestAnimationFrame(tickA) : 0;
  }
  const kickA = () => { if (!AG.raf && !reduce) AG.raf = requestAnimationFrame(tickA); };
  if (!reduce) {
    new IntersectionObserver(es => {
      const e = es[0];
      AG.inView = e.isIntersecting && e.intersectionRatio >= .45;
      if (AG.inView && !AG.shown) assembleA();
      else if (!e.isIntersecting && AG.shown) {
        AG.shown = false; AG.asm = false; AG.active.clear(); cancelAnimationFrame(AG.raf); AG.raf = 0;
        AG.cb?.clearRect(0, 0, AG.w, AG.h); AG.cl?.clearRect(0, 0, AG.w, AG.h);
        AG.cf?.clearRect(-APAD, -APAD, AG.w + APAD * 2, AG.h + APAD * 2);
      }
    }, { threshold: [0, .45] }).observe(portrait);
  } else AG.shown = true;
  (document.fonts?.ready || Promise.resolve()).then(drawAscii);
  let rtA = 0; addEventListener('resize', () => { clearTimeout(rtA); rtA = setTimeout(drawAscii, 160); });
  aboutSec.addEventListener('pointermove', e => {
    const r = portrait.getBoundingClientRect();
    portrait.style.setProperty('--mx', e.clientX - r.left + 'px');
    portrait.style.setProperty('--my', e.clientY - r.top + 'px');
    AG.mx = e.clientX - r.left; AG.my = e.clientY - r.top;
    if (AG.asm || !AG.shown) return;
    AG.dirty = true; kickA();
  });
  aboutSec.addEventListener('pointerleave', () => { AG.mx = AG.my = -9999; if (!AG.asm && AG.shown) kickA(); });

  /* ============ ABOUT SECTIONS (clean grid + 3D/glow/zoom animations) ============ */
  const aboutBlocks = $('#aboutBlocks'), blockList = [];
  const blockHead = (note, title) => `<div class="about-block-head"><span class="note">${esc(note)}</span><h2>${esc(title)}<span>.</span></h2></div>`;
  if (DATA.skills?.length) {
    blockList.push(`<section class="about-block" aria-label="Skills">${blockHead('My toolkit', 'Skills')}<div class="skills-grid">${DATA.skills.map((g, i) => `<div class="skill-card" style="--i:${i}"><div class="card-top"><span class="card-num">${pad2(i + 1)}</span><span class="card-dot" aria-hidden="true"></span></div><h3>${esc(g.category)}</h3><ul class="skill-chips">${(g.items || []).map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`).join('')}</div></section>`);
  }
  if (DATA.certificates?.length) {
    blockList.push(`<section class="about-block" aria-label="Certificates">${blockHead('Training', 'Certificates')}<div class="certs-grid">${DATA.certificates.map((c, i) => {
      const href = safe(c.link) || (c.image ? c.image : '');
      const meta = [c.issuer, c.year].filter(Boolean).join(' · ');
      const media = c.image ? `<div class="cert-media"><img class="cert-img" src="${esc(c.image)}" alt="${esc(c.title)}" loading="lazy"></div>` : '';
      const inner = `${media}<div class="cert-body"><div class="cert-t"><b>${esc(c.title)}</b>${meta ? `<span>${esc(meta)}</span>` : ''}</div>${href ? `<span class="cert-go">${c.link ? 'View certificate' : 'View image'} ${EXT_ARROW}</span>` : ''}</div>`;
      return href ? `<a class="cert-card" style="--i:${i}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${inner}</a>` : `<div class="cert-card" style="--i:${i}">${inner}</div>`;
    }).join('')}</div></section>`);
  }
  {
    const w = projs.filter(bestLink).slice(0, 4);
    if (w.length) {
      blockList.push(`<section class="about-block" aria-label="Selected work">${blockHead('Built so far', 'Work')}<div class="work-grid">${w.map((p, i) => {
        const pIdx = DETAIL_LIST.indexOf(p);
        const meta = [p.label, p.year].filter(Boolean).join(' · ');
        return `<button type="button" class="work-card" data-work-proj="${pIdx}" style="--tone:${p.tone};--i:${i}"><div class="work-card-top"><span class="meta">${esc(meta || 'Project')}</span><span class="work-badge" aria-hidden="true">${EXT_ARROW}</span></div><h3>${esc(p.title)}</h3>${p.desc ? `<p>${esc(p.desc)}</p>` : ''}${p.tech.length ? `<ul class="skill-chips">${p.tech.slice(0, 4).map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}</button>`;
      }).join('')}</div></section>`);
    }
  }
  const infoCards = (items, map) => `<div class="info-grid">${items.map((o, i) => {
    const r = map(o);
    const body = `<div class="info-card-top"><b>${esc(r.t)}</b>${r.href ? `<span class="work-badge" aria-hidden="true">${EXT_ARROW}</span>` : ''}</div>${r.s ? `<span class="info-sub">${esc(r.s)}</span>` : ''}${r.n ? `<p class="info-note">${esc(r.n)}</p>` : ''}`;
    return r.href ? `<a class="info-card" style="--i:${i}" href="${esc(r.href)}" target="_blank" rel="noopener noreferrer">${body}</a>` : `<div class="info-card" style="--i:${i}">${body}</div>`;
  }).join('')}</div>`;
  if (DATA.education?.length) blockList.push(`<section class="about-block" aria-label="Education">${blockHead('Studies', 'Education')}${infoCards(DATA.education, o => ({ t: o.degree, s: [o.school, o.period].filter(Boolean).join(' · '), n: o.notes }))}</section>`);
  if (DATA.content?.length) blockList.push(`<section class="about-block" aria-label="Content">${blockHead('On camera', 'Content')}${infoCards(DATA.content, o => ({ t: o.platform, s: o.handle, n: o.desc, href: safe(o.link) }))}</section>`);
  if (DATA.events?.length) blockList.push(`<section class="about-block" aria-label="Events">${blockHead('Out and about', 'Events')}${infoCards(DATA.events, o => ({ t: o.title, s: [o.place, o.date].filter(Boolean).join(' · '), n: o.desc, href: safe(o.link) }))}</section>`);
  aboutBlocks.innerHTML = blockList.join('');
  aboutBlocks.addEventListener('click', e => {
    const btn = e.target.closest('[data-work-proj]');
    if (btn) openDetail(+btn.dataset.workProj, btn);
  });
  if (!reduce && matchMedia('(hover:hover) and (pointer:fine)').matches) {
    let activeCard = null;
    const resetCard = c => { if (!c) return; c.classList.remove('tilting'); c.style.removeProperty('--rx'); c.style.removeProperty('--ry'); c.style.removeProperty('--mx'); c.style.removeProperty('--my'); };
    aboutBlocks.addEventListener('pointermove', e => {
      const card = e.target.closest('.skill-card,.cert-card,.work-card,.info-card');
      if (activeCard && activeCard !== card) resetCard(activeCard);
      activeCard = card;
      if (!card) return;
      const r = card.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - .5;
      const ny = (e.clientY - r.top) / r.height - .5;
      card.classList.add('tilting');
      card.style.setProperty('--mx', (e.clientX - r.left).toFixed(1) + 'px');
      card.style.setProperty('--my', (e.clientY - r.top).toFixed(1) + 'px');
      card.style.setProperty('--rx', (-ny * 13).toFixed(2) + 'deg');
      card.style.setProperty('--ry', (nx * 14).toFixed(2) + 'deg');
    });
    aboutBlocks.addEventListener('pointerleave', () => { resetCard(activeCard); activeCard = null; });
  }

  /* ============ MORE WORK ROWS ============ */
  if (!MORE.length) $('#more').hidden = true;
  $('#rows').innerHTML = MORE.map((m, i) => {
    const meta = [m.label, m.year].filter(Boolean).join(' · ');
    const links = [m.live && ['Live project', m.live], m.github && ['GitHub', m.github], m.figma && ['Figma', m.figma]].filter(Boolean).map(([t, u]) => `<a class="text-link" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${t} ${EXT_ARROW}</a>`).join('');
    const pIdx = DETAIL_LIST.indexOf(m);
    return `<div class="row"><button class="row-head" type="button" aria-expanded="false" aria-controls="rb${i}"><span class="meta">${esc(meta)}</span><span class="ttl">${esc(m.title)}</span><svg class="plus" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 2v14M2 9h14"/></svg></button><div class="row-body" id="rb${i}"><div><p>${esc(m.desc)}</p>${m.tech.length ? `<ul class="row-tech">${m.tech.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}<div class="row-links"><button class="text-link row-open" type="button" data-proj="${pIdx}">View details ${EXT_ARROW}</button>${links}</div></div></div></div>`;
  }).join('');
  $('#rows').addEventListener('click', e => {
    const openBtn = e.target.closest('.row-open');
    if (openBtn) { openDetail(+openBtn.dataset.proj, openBtn); return; }
    const b = e.target.closest('.row-head'); if (!b) return; const row = b.parentElement, open = !row.classList.contains('open');
    $$('.row.open').forEach(r => { r.classList.remove('open'); $('.row-head', r).setAttribute('aria-expanded', 'false'); });
    if (open) { row.classList.add('open'); b.setAttribute('aria-expanded', 'true'); }
  });

  /* ============ EMAIL ACTIONS & CONTACT COPY ============ */
  const EMAIL = 'a4abhi078@gmail.com';
  async function copyEmail() {
    try { await navigator.clipboard.writeText(EMAIL); return true; } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = EMAIL; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch { return false; }
  }
  $('#copy').addEventListener('click', async () => {
    const out = $('#copied');
    out.textContent = (await copyEmail()) ? 'Email copied' : 'Copy failed. Select the address instead.';
    setTimeout(() => out.textContent = '', 2200);
  });
  const mailDlg = $('#mailDlg'), mailGmail = $('#mailGmail'), mailApp = $('#mailApp'), mailStatus = $('#mailStatus');
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="mailto:"]');
    if (!a || a === mailApp) return;
    e.preventDefault();
    const raw = a.getAttribute('href') || '';
    const q = raw.includes('?') ? new URLSearchParams(raw.split('?')[1]) : null;
    const su = q?.get('subject') || '';
    mailGmail.href = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(EMAIL)}${su ? '&su=' + encodeURIComponent(su) : ''}`;
    mailApp.href = raw;
    mailStatus.textContent = '';
    if (mailDlg.showModal) mailDlg.showModal();
    else location.href = mailGmail.href;
  });
  $('#mailClose').addEventListener('click', () => mailDlg.close());
  mailDlg.addEventListener('click', e => { if (e.target === mailDlg) mailDlg.close(); });
  $('#mailCopy').addEventListener('click', async () => {
    mailStatus.textContent = (await copyEmail()) ? 'Copied a4abhi078@gmail.com to clipboard.' : 'Copy failed — select a4abhi078@gmail.com above.';
  });

  /* ============ SOUND ============ */
  const sb = $('#sound'); let ac = null;
  sb.addEventListener('click', () => {
    const on = sb.getAttribute('aria-pressed') !== 'true'; sb.setAttribute('aria-pressed', on); $('#soundLabel').textContent = on ? 'Sound on' : 'Sound off';
    if (on && !ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (on) blip(520);
  });
  function blip(f) {
    if (!ac || sb.getAttribute('aria-pressed') !== 'true') return; const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; o.type = 'sine';
    g.gain.setValueAtTime(.0001, ac.currentTime); g.gain.exponentialRampToValueAtTime(.05, ac.currentTime + .01); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + .12); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + .13);
  }
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) document.addEventListener('pointerover', e => { if (e.target.closest('.pill,nav a,.card,.circle')) blip(740); });

  /* ============ DOT TEXT: the dots follow the cursor (Let's talk + email) ============ */
  if (!reduce) {
    const contact = $('#contact'), PAD = 170, R = 140, DUR = 1150;
    const items = $$('.dotted', contact).map(el => ({ el, cv: null, dots: [], pitch: 6, on: false, shown: false, asm: false, t0: 0 }));
    let mx = -9999, my = -9999, raf = 0, rt = 0;
    const draw = (it, r) => {
      const g = it.cv.getContext('2d'), d = it.cv.width / (r.width + PAD * 2), hov = it.el.matches(':hover');
      g.setTransform(d, 0, 0, d, PAD * d, PAD * d); g.clearRect(-PAD, -PAD, r.width + PAD * 2, r.height + PAD * 2);
      if (!it.shown) return;
      const base = it.pitch * .27; g.fillStyle = hov ? '#c4ff32' : '#e8e8e8'; g.beginPath();
      for (const p of it.dots) if (p.a >= 1 && p.n < .06) { g.moveTo(p.x + base, p.y); g.arc(p.x, p.y, base, 0, 6.2832); }
      g.fill();
      if (it.asm) for (let b = 1; b <= 4; b++) { g.fillStyle = 'rgba(196,255,50,' + (b * .25) + ')'; g.beginPath(); for (const p of it.dots) if (p.a > 0 && p.a < 1 && Math.min(4, 1 + (p.a * 4) | 0) === b) { const rr = base * (1.6 - p.a * .6); g.moveTo(p.x + rr, p.y); g.arc(p.x, p.y, rr, 0, 6.2832); } g.fill(); }
      for (const p of it.dots) if (p.n >= .06) { g.fillStyle = 'rgba(196,255,50,' + (.4 + p.n * .6).toFixed(2) + ')'; g.beginPath(); g.arc(p.x, p.y, base * (1 + p.n * .9), 0, 6.2832); g.fill(); }
    };
    const stepItem = it => {
      const r = it.el.getBoundingClientRect(), px = mx - r.left, py = my - r.top; let moving = false;
      if (!it.shown) return false;
      const t = performance.now() - it.t0; let flying = false;
      for (const p of it.dots) {
        if (it.asm && p.a < 1) {
          const k = (t - p.dl) / DUR; flying = true; moving = true;
          if (k <= 0) { p.a = 0; continue; }
          if (k < 1) { const e = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2); p.a = k; p.x = p.sx + (p.hx - p.sx) * e; p.y = p.sy + (p.hy - p.sy) * e; continue; }
          p.a = 1; p.x = p.hx; p.y = p.hy; p.vx = p.vy = 0;
        }
        let tx = p.hx, ty = p.hy, n = 0; const dx = px - p.hx, dy = py - p.hy, d2 = dx * dx + dy * dy;
        if (d2 < R * R) { const dist = Math.sqrt(d2); n = 1 - dist / R; const f = n * n * .6; tx += dx * f; ty += dy * f; }
        p.vx = (p.vx + (tx - p.x) * .15) * .74; p.vy = (p.vy + (ty - p.y) * .15) * .74; p.x += p.vx; p.y += p.vy; p.n = n;
        if (n > 0 || Math.abs(p.vx) > .015 || Math.abs(p.vy) > .015 || Math.abs(tx - p.x) > .04 || Math.abs(ty - p.y) > .04) moving = true;
      }
      if (it.asm && !flying) it.asm = false;
      draw(it, r); return moving;
    };
    const tick = () => { let live = false; for (const it of items) if (it.on && stepItem(it)) live = true; raf = live ? requestAnimationFrame(tick) : 0; };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    function build(it) {
      const el = it.el, cs = getComputedStyle(el), r = el.getBoundingClientRect();
      if (it.cv) it.cv.remove(); it.cv = null; it.on = false; it.dots = []; el.classList.remove('dots-live');
      const node = [...el.childNodes].find(n => n.nodeType === 3 && n.textContent.trim()); if (!node || !r.width) return;
      const rg = document.createRange(); rg.selectNodeContents(node); const tr = rg.getClientRects(); if (tr.length !== 1) return; // wrapped: keep the CSS dots
      const text = node.textContent.trim(), pitch = parseFloat(cs.backgroundSize) || 6, w = Math.ceil(r.width), h = Math.ceil(r.height);
      const off = document.createElement('canvas'); off.width = w; off.height = h; const g = off.getContext('2d', { willReadFrequently: true });
      g.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily; if ('letterSpacing' in g) g.letterSpacing = cs.letterSpacing;
      const m = g.measureText(text); if (Math.abs(m.width - tr[0].width) > tr[0].width * .04) return; // can't match the CSS text: keep the CSS dots
      g.fillStyle = '#000'; g.fillText(text, tr[0].left - r.left, tr[0].top - r.top + (m.fontBoundingBoxAscent ?? parseFloat(cs.fontSize) * .9));
      const data = g.getImageData(0, 0, w, h).data;
      for (let y = pitch / 2; y < h; y += pitch) for (let x = pitch / 2; x < w; x += pitch) if (data[((y | 0) * w + (x | 0)) * 4 + 3] > 110) it.dots.push({ hx: x, hy: y, x, y, vx: 0, vy: 0, n: 0, a: 1 });
      const dp = Math.min(devicePixelRatio || 1, 2), cv = document.createElement('canvas'); cv.width = (w + PAD * 2) * dp; cv.height = (h + PAD * 2) * dp;
      cv.style.cssText = 'position:absolute;left:' + -PAD + 'px;top:' + -PAD + 'px;width:' + (w + PAD * 2) + 'px;height:' + (h + PAD * 2) + 'px;pointer-events:none'; cv.setAttribute('aria-hidden', 'true');
      el.appendChild(cv); it.cv = cv; it.pitch = pitch; it.on = true; it.asm = false; el.classList.add('dots-live'); draw(it, { width: w, height: h }); if (it.inView && !it.shown) assembleD(it);
    }
    /* entrance: dots fly in from a scattered cloud, lime while moving, and land left to right */
    function assembleD(it) {
      if (!it.on) return; const r = it.el.getBoundingClientRect(), w = r.width, h = r.height;
      for (const p of it.dots) { const a = Math.random() * 6.2832, rad = 40 + Math.random() * PAD * 1.4; p.sx = Math.max(-PAD, Math.min(w + PAD, p.hx + Math.cos(a) * rad + (Math.random() - .5) * w * .5)); p.sy = Math.max(-PAD, Math.min(h + PAD, p.hy + Math.sin(a) * rad)); p.dl = (p.hx / w) * 650 + Math.random() * 380; p.a = 0; p.x = p.sx; p.y = p.sy; p.vx = p.vy = 0; }
      it.shown = true; it.asm = true; it.t0 = performance.now(); kick();
    }
    const io = new IntersectionObserver(es => es.forEach(e => { const it = items.find(i => i.el === e.target); if (!it) return; it.inView = e.isIntersecting && e.intersectionRatio >= .5;
      if (e.isIntersecting && e.intersectionRatio >= .5 && !it.shown) assembleD(it);
      else if (!e.isIntersecting && it.shown) { it.shown = false; it.asm = false; if (it.cv) it.cv.getContext('2d').clearRect(0, 0, it.cv.width, it.cv.height); } }), { threshold: [0, .5] });
    items.forEach(it => io.observe(it.el));
    const buildAll = () => items.forEach(build);
    (document.fonts?.ready || Promise.resolve()).then(buildAll);
    addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(buildAll, 180); });
    contact.addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; kick(); });
    contact.addEventListener('pointerleave', () => { mx = my = -9999; kick(); });
    items.forEach(it => { it.el.addEventListener('pointerenter', kick); it.el.addEventListener('pointerleave', kick); });
  }

  /* ============ GSAP: entrance, scroll reveals, tool-sky parallax ============ */
  if (window.gsap && window.ScrollTrigger && !reduce) {
    gsap.registerPlugin(ScrollTrigger);
    gsap.from('#top .topbar > *', { y: -22, opacity: 0, duration: .9, ease: 'power3.out', stagger: .08, delay: .1 });
    const reveal = (el, o = {}) => gsap.from(el, { y: 44, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: o.trigger || el, start: o.start || 'top 86%', once: true }, ...o.vars });
    $$('#projects .heading, #services .heading, #more .heading, .about-block-head').forEach(h => reveal(h));
    reveal('.about-copy', { trigger: '.about-intro', start: 'top 84%', vars: { y: 0, scale: 1.02, clearProps: 'transform,opacity' } });
    $$('.about-block').forEach(blk => {
      const cards = $$('.skill-card,.cert-card,.work-card,.info-card', blk);
      if (cards.length) gsap.from(cards, { y: 42, opacity: 0, scale: 1.07, rotationX: 12, transformPerspective: 850, duration: .85, ease: 'power3.out', stagger: .1, clearProps: 'transform,opacity', scrollTrigger: { trigger: blk, start: 'top 84%', once: true } });
      const chips = $$('.skill-chips li', blk);
      if (chips.length) gsap.from(chips, { scale: .82, opacity: 0, y: 10, duration: .45, ease: 'back.out(1.6)', stagger: .025, clearProps: 'transform,opacity', scrollTrigger: { trigger: blk, start: 'top 82%', once: true } });
    });
    $$('.service').forEach(el => reveal(el, { start: 'top 82%' }));
    reveal('#gallery .carousel-bar', { trigger: '#gallery', start: 'top 70%' });
    if ($('#rows .row')) gsap.from('#rows .row', { y: 30, opacity: 0, duration: .8, ease: 'power3.out', stagger: .08, scrollTrigger: { trigger: '#rows', start: 'top 88%', once: true } });
    reveal('.contact-type', { start: 'top 88%' });
    // tool icons drift against the pointer; depth scales the shift
    const sky = $('#toolSky');
    hero.addEventListener('pointermove', e => { const r = hero.getBoundingClientRect(); gsap.to(sky, { '--px': ((e.clientX - r.left) / r.width - .5) * -34, '--py': ((e.clientY - r.top) / r.height - .5) * -26, duration: 1.2, ease: 'power3.out', overwrite: 'auto' }); });
    // keep trigger positions right once fonts and images settle
    (document.fonts?.ready || Promise.resolve()).then(() => ScrollTrigger.refresh()); addEventListener('load', () => ScrollTrigger.refresh());
  }

  onScroll();
})();
