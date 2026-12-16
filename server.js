// Portfolio server: serves the site, a public content API and a password-protected admin API.
const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const UPLOADS = path.join(ROOT, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PW_FILE = path.join(DATA_DIR, 'admin-password.txt');
const PORT = process.env.PORT || 5180;

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS, { recursive: true });

/* ---------- store ---------- */
if (!fs.existsSync(DB_FILE)) fs.copyFileSync(path.join(ROOT, 'content.seed.json'), DB_FILE);
const readDB = () => { const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); for (const k of ['projects','skills','certificates','content','education','events']) db[k] ||= []; return db; };
const writeDB = db => { const tmp = DB_FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(db, null, 2)); fs.renameSync(tmp, DB_FILE); };
const uid = p => p + '-' + crypto.randomBytes(5).toString('hex');

/* ---------- auth ---------- */
let password = process.env.ADMIN_PASSWORD;
if (!password) {
  if (!fs.existsSync(PW_FILE)) fs.writeFileSync(PW_FILE, crypto.randomBytes(9).toString('base64url') + '\n');
  password = fs.readFileSync(PW_FILE, 'utf8').trim();
}
const sessions = new Map(); // token -> expiry
const DAY = 864e5;
const safeEq = (a, b) => { const A = Buffer.from(a), B = Buffer.from(b); return A.length === B.length && crypto.timingSafeEqual(A, B); };
const cookieToken = req => (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith('adm='))?.slice(4);
const authed = req => { const t = cookieToken(req); const exp = t && sessions.get(t); if (exp && exp > Date.now()) return true; if (t) sessions.delete(t); return false; };
const requireAuth = (req, res, next) => authed(req) ? next() : res.status(401).json({ error: 'Not signed in' });
const attempts = new Map(); // ip -> {n, reset}

/* ---------- validation ---------- */
const str = (v, max) => String(v ?? '').trim().slice(0, max);
const url = v => { v = str(v, 500); if (!v) return ''; try { const u = new URL(v); return /^https?:$/.test(u.protocol) ? u.href : null; } catch { return null; } };
const tone = v => /^#[0-9a-f]{6}$/i.test(v) ? v : '#c4ff32';
const list = v => { if (Array.isArray(v)) return v; if (typeof v !== 'string') return []; try { const j = JSON.parse(v); if (Array.isArray(j)) return j; } catch {} return v.split(','); };
const tags = v => [...new Set(list(v).map(s => str(s, 40)).filter(Boolean))].slice(0, 30);
const rmFile = f => { if (/^\/uploads\/[\w.-]+$/.test(f)) fs.rm(path.join(ROOT, f), () => {}); };
const cleanup = files => (files || []).forEach(f => rmFile('/uploads/' + f.filename));

const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'image/avif': '.avif' };
const upload = multer({
  storage: multer.diskStorage({ destination: UPLOADS, filename: (_, f, cb) => cb(null, crypto.randomBytes(10).toString('hex') + EXT[f.mimetype]) }),
  limits: { fileSize: 6 * 1024 * 1024, files: 12 },
  fileFilter: (_, f, cb) => EXT[f.mimetype] ? cb(null, true) : cb(new Error('Only JPG, PNG, WebP, GIF or AVIF images are allowed'))
});
const wrapUpload = mw => (req, res, next) => mw(req, res, err => err ? res.status(400).json({ error: err.message }) : next());

const app = express();
app.disable('x-powered-by');
app.use((_, res, next) => { res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' }); next(); });
app.use(express.json({ limit: '100kb' }));

/* ---------- public ---------- */
app.get('/api/content', (_, res) => { res.set('Cache-Control', 'no-store'); res.json(readDB()); });

/* ---------- auth routes ---------- */
app.post('/api/login', (req, res) => {
  const ip = req.ip, a = attempts.get(ip) || { n: 0, reset: Date.now() + 15 * 60e3 };
  if (a.reset < Date.now()) { a.n = 0; a.reset = Date.now() + 15 * 60e3; }
  if (a.n >= 8) return res.status(429).json({ error: 'Too many attempts. Try again in a few minutes.' });
  if (!safeEq(str(req.body?.password, 200), password)) { a.n++; attempts.set(ip, a); return res.status(401).json({ error: 'Wrong password' }); }
  attempts.delete(ip);
  const t = crypto.randomBytes(24).toString('hex'); sessions.set(t, Date.now() + DAY);
  res.set('Set-Cookie', `adm=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${DAY / 1000}`).json({ ok: true });
});
app.post('/api/logout', (req, res) => { sessions.delete(cookieToken(req)); res.set('Set-Cookie', 'adm=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0').json({ ok: true }); });
app.get('/api/me', (req, res) => res.json({ authed: authed(req) }));

/* ---------- projects ---------- */
function projectFromBody(b, old, files) {
  const github = url(b.github), live = url(b.live), figma = url(b.figma);
  if (github === null || live === null || figma === null) return { error: 'Links must start with http:// or https://' };
  const title = str(b.title, 120); if (!title) return { error: 'Project name is required' };
  const removed = new Set(list(b.removeImages).map(String));
  let images = (old ? old.images : []).filter(i => !removed.has(i));
  if (b.imageOrder) { const ord = list(b.imageOrder).map(String).filter(i => images.includes(i)); images = [...ord, ...images.filter(i => !ord.includes(i))]; }
  images = [...images, ...files.map(f => '/uploads/' + f.filename)].slice(0, 12);
  const featured = [true, 'true', 'on', '1'].includes(b.featured);
  return { value: { title, label: str(b.label, 60) || 'Project', year: str(b.year, 30), tone: tone(b.tone), featured, desc: str(b.desc, 2000), tech: tags(b.tech), github, live, figma, images }, removed: [...removed].filter(r => old && old.images.includes(r)) };
}
app.post('/api/projects', requireAuth, wrapUpload(upload.array('images', 12)), (req, res) => {
  const r = projectFromBody(req.body, null, req.files || []);
  if (r.error) { cleanup(req.files); return res.status(400).json({ error: r.error }); }
  const db = readDB(), p = { id: uid('p'), ...r.value }; db.projects.unshift(p); writeDB(db); res.status(201).json(p);
});
app.put('/api/projects/:id', requireAuth, wrapUpload(upload.array('images', 12)), (req, res) => {
  const db = readDB(), i = db.projects.findIndex(p => p.id === req.params.id);
  if (i < 0) { cleanup(req.files); return res.status(404).json({ error: 'Not found' }); }
  const r = projectFromBody(req.body, db.projects[i], req.files || []);
  if (r.error) { cleanup(req.files); return res.status(400).json({ error: r.error }); }
  db.projects[i] = { id: db.projects[i].id, ...r.value }; writeDB(db); r.removed.forEach(rmFile); res.json(db.projects[i]);
});
app.delete('/api/projects/:id', requireAuth, (req, res) => {
  const db = readDB(), p = db.projects.find(x => x.id === req.params.id); if (!p) return res.status(404).json({ error: 'Not found' });
  db.projects = db.projects.filter(x => x !== p); writeDB(db); p.images.forEach(rmFile); res.json({ ok: true });
});
app.post('/api/projects/:id/move', requireAuth, (req, res) => {
  const db = readDB(), i = db.projects.findIndex(p => p.id === req.params.id), j = i + (req.body?.dir === 'up' ? -1 : 1);
  if (i < 0 || j < 0 || j >= db.projects.length) return res.json({ ok: true });
  [db.projects[i], db.projects[j]] = [db.projects[j], db.projects[i]]; writeDB(db); res.json({ ok: true });
});

/* ---------- skills ---------- */
app.post('/api/skills', requireAuth, (req, res) => {
  const category = str(req.body?.category, 60); if (!category) return res.status(400).json({ error: 'Group name is required' });
  const db = readDB(), s = { id: uid('s'), category, items: tags(req.body?.items) }; db.skills.push(s); writeDB(db); res.status(201).json(s);
});
app.put('/api/skills/:id', requireAuth, (req, res) => {
  const db = readDB(), s = db.skills.find(x => x.id === req.params.id); if (!s) return res.status(404).json({ error: 'Not found' });
  const category = str(req.body?.category, 60); if (!category) return res.status(400).json({ error: 'Group name is required' });
  s.category = category; s.items = tags(req.body?.items); writeDB(db); res.json(s);
});
app.delete('/api/skills/:id', requireAuth, (req, res) => { const db = readDB(); db.skills = db.skills.filter(x => x.id !== req.params.id); writeDB(db); res.json({ ok: true }); });

/* ---------- certificates ---------- */
function certFromBody(b, old, file) {
  const link = url(b.link); if (link === null) return { error: 'Certificate link must start with http:// or https://' };
  const title = str(b.title, 160); if (!title) return { error: 'Certificate title is required' };
  let image = old?.image || ''; const removed = [];
  if (file) { if (image) removed.push(image); image = '/uploads/' + file.filename; } else if (b.removeImage === 'true' && image) { removed.push(image); image = ''; }
  return { value: { title, issuer: str(b.issuer, 120), year: str(b.year, 30), link, image }, removed };
}
app.post('/api/certificates', requireAuth, wrapUpload(upload.single('image')), (req, res) => {
  const r = certFromBody(req.body, null, req.file);
  if (r.error) { cleanup([req.file].filter(Boolean)); return res.status(400).json({ error: r.error }); }
  const db = readDB(), c = { id: uid('c'), ...r.value }; db.certificates.unshift(c); writeDB(db); res.status(201).json(c);
});
app.put('/api/certificates/:id', requireAuth, wrapUpload(upload.single('image')), (req, res) => {
  const db = readDB(), i = db.certificates.findIndex(c => c.id === req.params.id);
  if (i < 0) { cleanup([req.file].filter(Boolean)); return res.status(404).json({ error: 'Not found' }); }
  const r = certFromBody(req.body, db.certificates[i], req.file);
  if (r.error) { cleanup([req.file].filter(Boolean)); return res.status(400).json({ error: r.error }); }
  db.certificates[i] = { id: db.certificates[i].id, ...r.value }; writeDB(db); r.removed.forEach(rmFile); res.json(db.certificates[i]);
});
app.delete('/api/certificates/:id', requireAuth, (req, res) => {
  const db = readDB(), c = db.certificates.find(x => x.id === req.params.id); if (!c) return res.status(404).json({ error: 'Not found' });
  db.certificates = db.certificates.filter(x => x !== c); writeDB(db); if (c.image) rmFile(c.image); res.json({ ok: true });
});

/* ---------- simple text collections: content links, education, events ---------- */
const SIMPLE = {
  content: { req: 'platform', f: { platform: 60, handle: 80, link: 'url', desc: 300 } },
  education: { req: 'degree', f: { degree: 160, school: 160, period: 60, notes: 600 } },
  events: { req: 'title', f: { title: 160, place: 120, date: 60, link: 'url', desc: 600 } }
};
function simpleFrom(cfg, b) {
  const v = {};
  for (const [k, t] of Object.entries(cfg.f)) { v[k] = t === 'url' ? url(b?.[k]) : str(b?.[k], t); if (v[k] === null) return { error: 'Links must start with http:// or https://' }; }
  if (!v[cfg.req]) return { error: 'Required field is missing' };
  return { v };
}
for (const [name, cfg] of Object.entries(SIMPLE)) {
  app.post('/api/' + name, requireAuth, (req, res) => { const r = simpleFrom(cfg, req.body); if (r.error) return res.status(400).json({ error: r.error }); const db = readDB(), o = { id: uid(name[0]), ...r.v }; db[name].push(o); writeDB(db); res.status(201).json(o); });
  app.put('/api/' + name + '/:id', requireAuth, (req, res) => { const db = readDB(), i = db[name].findIndex(x => x.id === req.params.id); if (i < 0) return res.status(404).json({ error: 'Not found' }); const r = simpleFrom(cfg, req.body); if (r.error) return res.status(400).json({ error: r.error }); db[name][i] = { id: req.params.id, ...r.v }; writeDB(db); res.json(db[name][i]); });
  app.delete('/api/' + name + '/:id', requireAuth, (req, res) => { const db = readDB(); db[name] = db[name].filter(x => x.id !== req.params.id); writeDB(db); res.json({ ok: true }); });
}

app.use('/api', (_, res) => res.status(404).json({ error: 'Not found' }));

/* ---------- static (allow-list: never expose data/, server.js, tools/) ---------- */
const sf = f => (_, res) => res.sendFile(path.join(ROOT, f));
app.get('/', sf('index.html'));
['style.css', 'main.js', 'hero3d.js', 'ascii.js', 'content.seed.json'].forEach(f => app.get('/' + f, sf(f)));
app.use('/assets', express.static(path.join(ROOT, 'assets')));
app.use('/uploads', express.static(UPLOADS, { maxAge: '7d', index: false }));
app.use('/admin', express.static(path.join(ROOT, 'admin')));
app.use('/vendor/three', express.static(path.join(ROOT, 'node_modules/three')));
app.get('/vendor/gsap.min.js', sf('node_modules/gsap/dist/gsap.min.js'));
app.get('/vendor/ScrollTrigger.min.js', sf('node_modules/gsap/dist/ScrollTrigger.min.js'));
app.get('/vendor/motion.js', sf('node_modules/motion/dist/motion.js'));

app.listen(PORT, () => {
  console.log(`Portfolio:  http://localhost:${PORT}`);
  console.log(`Admin:      http://localhost:${PORT}/admin/`);
  if (!process.env.ADMIN_PASSWORD) console.log('Admin password is in data/admin-password.txt (set ADMIN_PASSWORD to override)');
});
