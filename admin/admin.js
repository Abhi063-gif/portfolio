(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '';
  let DB = { projects: [], skills: [], certificates: [], content: [], education: [], events: [] };
  const SIMPLE = {
    content: { one: 'link', title: 'platform', sub: ['handle', 'desc'], url: 'link', fields: [['platform', 'Platform *', 'Instagram', 1], ['handle', 'Handle', '@yourname', 1], ['link', 'Link (optional)', 'https://…', 2, 'url'], ['desc', 'Short description', '', 2, 'area']] },
    education: { one: 'education', title: 'degree', sub: ['school', 'period', 'notes'], fields: [['degree', 'Degree or course *', 'BSc in Computer Science', 2], ['school', 'School', '', 1], ['period', 'Period', '2023 – 2027', 1], ['notes', 'Notes', 'Coursework, grade…', 2, 'area']] },
    events: { one: 'event', title: 'title', sub: ['place', 'date'], url: 'link', fields: [['title', 'Event name *', '', 2], ['place', 'Place', '', 1], ['date', 'Date', '', 1], ['link', 'Link (optional)', 'https://…', 2, 'url'], ['desc', 'Description', '', 2, 'area']] }
  };

  const toast = (m, bad) => { const t = $('#toast'); t.textContent = m; t.classList.toggle('bad', !!bad); t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2400); };
  async function api(path, opts = {}) {
    const r = await fetch('/api' + path, { credentials: 'same-origin', ...opts });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && path !== '/login') { showLogin(); throw new Error('Please sign in again'); }
    if (!r.ok) throw new Error(j.error || 'Request failed');
    return j;
  }
  const json = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  /* ---------- auth ---------- */
  function showLogin() { $('#app').hidden = true; $('#login').hidden = false; $('#pw').focus(); }
  async function showApp() { $('#login').hidden = true; $('#app').hidden = false; await load(); }
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault(); $('#loginErr').textContent = '';
    try { await api('/login', json('POST', { password: $('#pw').value })); $('#pw').value = ''; showApp(); }
    catch (err) { $('#loginErr').textContent = err.message; }
  });
  $('#logout').addEventListener('click', async () => { await api('/logout', { method: 'POST' }).catch(() => {}); showLogin(); });

  /* ---------- tabs ---------- */
  $$('.tabs button').forEach(b => b.addEventListener('click', () => {
    $$('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b));
    $$('[data-panel]').forEach(p => p.hidden = p.dataset.panel !== b.dataset.tab);
  }));

  async function load() { DB = await api('/content'); render(); renderSimple(); }

  /* ---------- lists ---------- */
  const link = (u, t) => safeUrl(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener" style="color:#c4ff32">${t}</a>` : '';
  function render() {
    $('#projectList').innerHTML = DB.projects.length ? DB.projects.map((p, i) => `
      <li class="item ${p.images[0] ? '' : 'noimg'}">
        ${p.images[0] ? `<img class="cover" src="${esc(p.images[0])}" alt="">` : ''}
        <div><h3>${esc(p.title)} <span class="pillx ${p.featured ? '' : 'off'}">${p.featured ? 'Carousel' : 'More work'}</span></h3>
          <p class="sub">${esc(p.label)}${p.year ? ' · ' + esc(p.year) : ''}${p.live || p.github || p.figma ? ' · ' : ''}${[link(p.live, 'Live'), link(p.github, 'GitHub'), link(p.figma, 'Figma')].filter(Boolean).join(' · ')}</p>
          <div class="chips">${p.tech.map(t => `<span class="chip">${esc(t)}</span>`).join('')}</div></div>
        <div class="acts"><button class="btn ghost sm" data-mv="up" data-id="${esc(p.id)}" ${i === 0 ? 'disabled' : ''} aria-label="Move up">↑</button><button class="btn ghost sm" data-mv="down" data-id="${esc(p.id)}" ${i === DB.projects.length - 1 ? 'disabled' : ''} aria-label="Move down">↓</button><button class="btn ghost sm" data-edit="project" data-id="${esc(p.id)}">Edit</button><button class="btn ghost sm danger" data-del="projects" data-id="${esc(p.id)}">Delete</button></div>
      </li>`).join('') : '<li class="empty">No projects yet. Add your first one.</li>';
    $('#skillList').innerHTML = DB.skills.length ? DB.skills.map(s => `
      <li class="item noimg"><div><h3>${esc(s.category)}</h3><div class="chips">${s.items.map(t => `<span class="chip">${esc(t)}</span>`).join('')}</div></div>
      <div class="acts"><button class="btn ghost sm" data-edit="skill" data-id="${esc(s.id)}">Edit</button><button class="btn ghost sm danger" data-del="skills" data-id="${esc(s.id)}">Delete</button></div></li>`).join('') : '<li class="empty">No skill groups yet.</li>';
    $('#certList').innerHTML = DB.certificates.length ? DB.certificates.map(c => `
      <li class="item ${c.image ? '' : 'noimg'}">${c.image ? `<img class="cover" src="${esc(c.image)}" alt="">` : ''}
      <div><h3>${esc(c.title)}</h3><p class="sub">${esc([c.issuer, c.year].filter(Boolean).join(' · '))}${c.link ? ' · ' + link(c.link, 'View certificate') : ''}</p></div>
      <div class="acts"><button class="btn ghost sm" data-edit="certificate" data-id="${esc(c.id)}">Edit</button><button class="btn ghost sm danger" data-del="certificates" data-id="${esc(c.id)}">Delete</button></div></li>`).join('') : '<li class="empty">No certificates yet. Add one and the Certificates screen appears on the site.</li>';
  }
  function renderSimple() {
  for (const [k, c] of Object.entries(SIMPLE)) {
    $('#' + k + 'List').innerHTML = (DB[k] || []).length ? DB[k].map(o => `<li class="item noimg"><div><h3>${esc(o[c.title])}</h3><p class="sub">${esc(c.sub.map(f => o[f]).filter(Boolean).join(' · '))}${c.url && safeUrl(o[c.url]) ? ' · ' + link(o[c.url], 'Link') : ''}</p></div><div class="acts"><button class="btn ghost sm" data-simple="${k}" data-id="${esc(o.id)}">Edit</button><button class="btn ghost sm danger" data-del="${k}" data-id="${esc(o.id)}">Delete</button></div></li>`).join('') : '<li class="empty">Nothing here yet. It stays hidden on the site until you add one.</li>';
  }
  }
  document.addEventListener('click', async e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.new) { SIMPLE[t.dataset.new] ? openSimple(t.dataset.new, null) : openEditor(t.dataset.new, null); }
    else if (t.dataset.simple) openSimple(t.dataset.simple, t.dataset.id);
    else if (t.dataset.edit) openEditor(t.dataset.edit, t.dataset.id);
    else if (t.dataset.del) {
      if (!confirm('Delete this item? This cannot be undone.')) return;
      try { await api(`/${t.dataset.del}/${t.dataset.id}`, { method: 'DELETE' }); toast('Deleted'); load(); } catch (err) { toast(err.message, true); }
    } else if (t.dataset.mv) { try { await api(`/projects/${t.dataset.id}/move`, json('POST', { dir: t.dataset.mv })); load(); } catch (err) { toast(err.message, true); } }
    else if (t.hasAttribute('data-close')) t.closest('dialog').close();
  });
  $$('dialog').forEach(d => d.addEventListener('mousedown', e => { if (e.target === d) d.close(); }));

  /* ---------- tag input ---------- */
  function tagInput(boxSel, inputSel, hiddenName, form) {
    const box = $(boxSel), input = $(inputSel), hidden = form.elements[hiddenName]; let tags = [];
    const draw = () => { $$('.tag', box).forEach(n => n.remove()); tags.forEach((t, i) => { const s = document.createElement('span'); s.className = 'tag'; s.innerHTML = `${esc(t)}<button type="button" aria-label="Remove ${esc(t)}">×</button>`; s.querySelector('button').onclick = () => { tags.splice(i, 1); draw(); }; box.insertBefore(s, input); }); hidden.value = JSON.stringify(tags); };
    const add = v => { v.split(',').map(s => s.trim()).filter(Boolean).forEach(s => { if (!tags.includes(s) && tags.length < 30) tags.push(s); }); input.value = ''; draw(); };
    input.onkeydown = e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(input.value); } else if (e.key === 'Backspace' && !input.value && tags.length) { tags.pop(); draw(); } };
    input.onblur = () => add(input.value); box.onclick = () => input.focus();
    return { set: v => { tags = [...v]; draw(); }, flush: () => add(input.value) };
  }

  /* ---------- project editor ---------- */
  const pf = $('#projectForm'), pTags = tagInput('#techBox', '#techInput', 'tech', pf);
  let editing = null, thumbs = []; // {url} existing | {file, preview} new
  function drawThumbs() {
    const ul = $('#thumbs'); ul.innerHTML = '';
    thumbs.forEach((t, i) => {
      const li = document.createElement('li'); li.className = 'thumb'; li.draggable = true;
      li.innerHTML = `<img alt="" src="${esc(t.preview || t.url)}">${i === 0 ? '<span class="cov">Cover</span>' : ''}<button class="rm" type="button" aria-label="Remove image">×</button>`;
      li.querySelector('.rm').onclick = () => { if (t.preview) URL.revokeObjectURL(t.preview); thumbs.splice(i, 1); drawThumbs(); };
      li.ondragstart = e => { e.dataTransfer.setData('text/plain', String(i)); li.classList.add('dragging'); };
      li.ondragend = () => li.classList.remove('dragging');
      li.ondragover = e => e.preventDefault();
      li.ondrop = e => { e.preventDefault(); const from = +e.dataTransfer.getData('text/plain'); if (isNaN(from) || from === i) return; thumbs.splice(i, 0, thumbs.splice(from, 1)[0]); drawThumbs(); };
      ul.appendChild(li);
    });
  }
  function addFiles(list) {
    [...list].filter(f => /^image\//.test(f.type)).forEach(f => { if (f.size > 6 * 1024 * 1024) return toast(f.name + ' is over 6 MB', true); if (thumbs.length < 12) thumbs.push({ file: f, preview: URL.createObjectURL(f) }); });
    drawThumbs();
  }
  const dz = (el, input, cb) => { input.onchange = () => { cb(input.files); input.value = ''; }; ['dragenter', 'dragover'].forEach(n => el.addEventListener(n, e => { e.preventDefault(); el.classList.add('over'); })); ['dragleave', 'drop'].forEach(n => el.addEventListener(n, () => el.classList.remove('over'))); el.addEventListener('drop', e => { e.preventDefault(); cb(e.dataTransfer.files); }); };
  dz($('#drop'), $('#files'), addFiles);

  const sf = $('#skillForm'), sTags = tagInput('#skillBox', '#skillInput', 'items', sf); let editingSkill = null;
  const cf = $('#certForm'); let editingCert = null, certFile = null, certRemove = false;

  function openEditor(kind, id) {
    if (kind === 'project') {
      const p = id ? DB.projects.find(x => x.id === id) : null; editing = p; pf.reset(); $('#projectErr').textContent = '';
      $('#pdTitle').textContent = p ? 'Edit project' : 'Add project';
      const v = p || { tone: '#c4ff32', featured: true, tech: [], images: [] };
      ['title', 'label', 'year', 'desc', 'live', 'github', 'figma'].forEach(k => pf.elements[k].value = v[k] || '');
      pf.elements.tone.value = v.tone; pf.elements.featured.checked = !!v.featured; pTags.set(v.tech);
      thumbs = v.images.map(url => ({ url })); drawThumbs(); $('#projectDlg').showModal();
    } else if (kind === 'skill') {
      const s = id ? DB.skills.find(x => x.id === id) : null; editingSkill = s; sf.reset(); $('#skillErr').textContent = '';
      $('#sdTitle').textContent = s ? 'Edit skill group' : 'Add skill group'; sf.elements.category.value = s?.category || ''; sTags.set(s?.items || []); $('#skillDlg').showModal();
    } else {
      const c = id ? DB.certificates.find(x => x.id === id) : null; editingCert = c; cf.reset(); $('#certErr').textContent = ''; certFile = null; certRemove = false;
      $('#cdTitle').textContent = c ? 'Edit certificate' : 'Add certificate'; ['title', 'issuer', 'year', 'link'].forEach(k => cf.elements[k].value = c?.[k] || ''); drawCert(c?.image); $('#certDlg').showModal();
    }
  }
  pf.addEventListener('submit', async e => {
    e.preventDefault(); pTags.flush(); const err = $('#projectErr'); err.textContent = '';
    if (!pf.elements.title.value.trim()) { err.textContent = 'Project name is required'; return pf.elements.title.focus(); }
    const fd = new FormData();
    ['title', 'label', 'year', 'desc', 'live', 'github', 'figma', 'tone', 'tech'].forEach(k => fd.append(k, pf.elements[k].value));
    fd.append('featured', pf.elements.featured.checked);
    if (editing) {
      const kept = thumbs.filter(t => t.url).map(t => t.url);
      fd.append('removeImages', JSON.stringify(editing.images.filter(i => !kept.includes(i)))); fd.append('imageOrder', JSON.stringify(kept));
    }
    thumbs.filter(t => t.file).forEach(t => fd.append('images', t.file));
    const btn = $('button[type=submit]', pf); btn.disabled = true;
    try { await api(editing ? '/projects/' + editing.id : '/projects', { method: editing ? 'PUT' : 'POST', body: fd }); $('#projectDlg').close(); toast('Project saved'); load(); }
    catch (ex) { err.textContent = ex.message; } finally { btn.disabled = false; }
  });

  sf.addEventListener('submit', async e => {
    e.preventDefault(); sTags.flush(); const err = $('#skillErr'); err.textContent = '';
    if (!sf.elements.category.value.trim()) { err.textContent = 'Group name is required'; return; }
    const body = { category: sf.elements.category.value, items: JSON.parse(sf.elements.items.value || '[]') };
    try { await api(editingSkill ? '/skills/' + editingSkill.id : '/skills', json(editingSkill ? 'PUT' : 'POST', body)); $('#skillDlg').close(); toast('Skills saved'); load(); } catch (ex) { err.textContent = ex.message; }
  });

  function drawCert(existing) {
    const ul = $('#certThumb'); ul.innerHTML = ''; const src = certFile ? URL.createObjectURL(certFile) : (!certRemove && existing) || '';
    if (!src) return;
    const li = document.createElement('li'); li.className = 'thumb'; li.innerHTML = `<img alt="" src="${esc(src)}"><button class="rm" type="button" aria-label="Remove image">×</button>`;
    li.querySelector('.rm').onclick = () => { certFile = null; certRemove = true; drawCert(); }; ul.appendChild(li);
  }
  dz($('#certDrop'), $('#certFile'), fl => { const f = [...fl].find(x => /^image\//.test(x.type)); if (!f) return; if (f.size > 6 * 1024 * 1024) return toast('Image is over 6 MB', true); certFile = f; certRemove = false; drawCert(); });
  cf.addEventListener('submit', async e => {
    e.preventDefault(); const err = $('#certErr'); err.textContent = '';
    if (!cf.elements.title.value.trim()) { err.textContent = 'Certificate title is required'; return cf.elements.title.focus(); }
    const fd = new FormData(); ['title', 'issuer', 'year', 'link'].forEach(k => fd.append(k, cf.elements[k].value));
    if (certFile) fd.append('image', certFile); if (certRemove) fd.append('removeImage', 'true');
    try { await api(editingCert ? '/certificates/' + editingCert.id : '/certificates', { method: editingCert ? 'PUT' : 'POST', body: fd }); $('#certDlg').close(); toast('Certificate saved'); load(); } catch (ex) { err.textContent = ex.message; }
  });

  const simF = $('#simpleForm'); let simKind = '', simId = null;
  function openSimple(kind, id) {
    const c = SIMPLE[kind], o = id ? DB[kind].find(x => x.id === id) : null; simKind = kind; simId = id; $('#simErr').textContent = '';
    $('#simTitle').textContent = (o ? 'Edit ' : 'Add ') + c.one;
    $('#simFields').innerHTML = c.fields.map(([n, l, ph, span, type]) => `<label class="${span === 2 ? 'span2' : ''}">${esc(l)}${type === 'area' ? `<textarea name="${n}" rows="3" placeholder="${esc(ph)}"></textarea>` : `<input name="${n}" type="${type === 'url' ? 'url' : 'text'}" placeholder="${esc(ph)}">`}</label>`).join('');
    c.fields.forEach(([n]) => simF.elements[n].value = o?.[n] || ''); $('#simpleDlg').showModal();
  }
  simF.addEventListener('submit', async e => {
    e.preventDefault(); const c = SIMPLE[simKind], body = {}; c.fields.forEach(([n]) => body[n] = simF.elements[n].value);
    if (!body[c.title].trim()) { $('#simErr').textContent = 'Please fill the required field'; return; }
    try { await api('/' + simKind + (simId ? '/' + simId : ''), json(simId ? 'PUT' : 'POST', body)); $('#simpleDlg').close(); toast('Saved'); load(); } catch (ex) { $('#simErr').textContent = ex.message; }
  });

  api('/me').then(r => r.authed ? showApp() : showLogin()).catch(showLogin);
})();
