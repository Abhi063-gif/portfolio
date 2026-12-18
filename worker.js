// Cloudflare Worker backend: serves /api/* and /uploads/* using KV storage and delegates static files to ASSETS.
const COLLECTIONS = ['projects', 'skills', 'certificates', 'content', 'education', 'events'];
const DAY_SECONDS = 86400;
const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
const MAX_PROJECT_FILES = 12;
const EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
};
const SIMPLE = {
  content: { req: 'platform', f: { platform: 60, handle: 80, link: 'url', desc: 300 } },
  education: { req: 'degree', f: { degree: 160, school: 160, period: 60, notes: 600 } },
  events: { req: 'title', f: { title: 160, place: 120, date: 60, link: 'url', desc: 600 } },
};
const SEC_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

const jsonRes = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...SEC_HEADERS, ...headers },
  });

const errRes = (error, status = 400) => jsonRes({ error }, status);

const str = (v, max) => String(v ?? '').trim().slice(0, max);

const safeUrl = (v) => {
  const s = str(v, 500);
  if (!s) return '';
  try {
    const u = new URL(s);
    return /^https?:$/.test(u.protocol) ? u.href : null;
  } catch {
    return null;
  }
};

const safeTone = (v) => (/^#[0-9a-f]{6}$/i.test(String(v ?? '')) ? String(v) : '#c4ff32');

const parseList = (v) => {
  if (Array.isArray(v)) return v;
  if (typeof v !== 'string') return [];
  try {
    const parsed = JSON.parse(v);
    if (Array.isArray(parsed)) return parsed;
  } catch {}
  return v.split(',');
};

const parseTags = (v) =>
  [...new Set(parseList(v).map((s) => str(s, 40)).filter(Boolean))].slice(0, 30);

const randomHex = (byteLength) => {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
};

const uid = (prefix) => `${prefix}-${randomHex(5)}`;

const toBase64Url = (bytes) => {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromBase64Url = (s) => {
  const pad = s.length % 4 ? '='.repeat(4 - (s.length % 4)) : '';
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
};

/* ---------- auth (stateless HMAC-signed session cookie + constant-time secret check) ---------- */
async function verifyPassword(provided, expected) {
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(provided)),
    crypto.subtle.digest('SHA-256', enc.encode(expected)),
  ]);
  return crypto.subtle.timingSafeEqual(a, b);
}

async function hmacKey(secret) {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

async function signSession(secret) {
  const exp = Date.now() + DAY_SECONDS * 1000;
  const payload = toBase64Url(new TextEncoder().encode(`${exp}.${randomHex(12)}`));
  const key = await hmacKey(secret);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload)));
  return `${payload}.${toBase64Url(sig)}`;
}

async function isAuthed(request, env) {
  const secret = env.SESSION_SECRET || env.ADMIN_PASSWORD;
  if (!secret) return false;
  const cookieHeader = request.headers.get('Cookie') || '';
  const token = cookieHeader
    .split(';')
    .map((s) => s.trim())
    .find((s) => s.startsWith('adm='))
    ?.slice(4);
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  try {
    const [payload, sigB64] = parts;
    const key = await hmacKey(secret);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      fromBase64Url(sigB64),
      new TextEncoder().encode(payload)
    );
    if (!valid) return false;
    const decoded = new TextDecoder().decode(fromBase64Url(payload));
    const exp = Number(decoded.split('.')[0]);
    return Number.isFinite(exp) && exp > Date.now();
  } catch {
    return false;
  }
}

function sessionCookie(token, maxAge, isHttps) {
  return `adm=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${isHttps ? '; Secure' : ''}`;
}

/* ---------- KV store + seed fallback ---------- */
function normalizeDB(db) {
  const out = db && typeof db === 'object' ? { ...db } : {};
  for (const k of COLLECTIONS) out[k] = Array.isArray(out[k]) ? out[k] : [];
  return out;
}

async function readDB(request, env) {
  if (env.PORTFOLIO_KV) {
    const stored = await env.PORTFOLIO_KV.get('db', 'json');
    if (stored) return normalizeDB(stored);
  }
  const seedUrl = new URL('/content.seed.json', request.url);
  const seedRes = await env.ASSETS.fetch(new Request(seedUrl));
  if (!seedRes.ok) return normalizeDB({});
  return normalizeDB(await seedRes.json());
}

async function writeDB(env, db) {
  await env.PORTFOLIO_KV.put('db', JSON.stringify(db));
}

function requireKV(env) {
  if (!env.PORTFOLIO_KV) {
    return errRes(
      'PORTFOLIO_KV binding is not configured. Bind a KV namespace named PORTFOLIO_KV in Cloudflare Dashboard -> Settings -> Bindings.',
      503
    );
  }
  return null;
}

/* ---------- multipart / image helpers ---------- */
function validateImageFiles(files, maxFiles) {
  if (files.length > maxFiles) return `Too many images (max ${maxFiles})`;
  for (const f of files) {
    if (!EXT[f.type]) return 'Only JPG, PNG, WebP, GIF or AVIF images are allowed';
    if (f.size > MAX_IMAGE_BYTES) return 'Each image must be 6 MB or smaller';
  }
  return null;
}

async function saveUploads(env, files) {
  const urls = [];
  for (const f of files) {
    const name = randomHex(10) + EXT[f.type];
    const buf = await f.arrayBuffer();
    await env.PORTFOLIO_KV.put('upload:' + name, buf, { metadata: { contentType: f.type } });
    urls.push('/uploads/' + name);
  }
  return urls;
}

function deleteUploads(env, ctx, urls) {
  const keys = (urls || [])
    .filter((u) => /^\/uploads\/[\w.-]+$/.test(u))
    .map((u) => 'upload:' + u.slice('/uploads/'.length));
  if (keys.length) {
    ctx.waitUntil(Promise.allSettled(keys.map((k) => env.PORTFOLIO_KV.delete(k))));
  }
}

async function readJsonBody(request) {
  const len = Number(request.headers.get('Content-Length') || 0);
  if (len > 100 * 1024) return { error: 'Request body too large', status: 413 };
  try {
    return { data: await request.json() };
  } catch {
    return { error: 'Invalid JSON body', status: 400 };
  }
}

/* ---------- route handlers ---------- */
async function handleAuthRoutes(request, env, pathname, isHttps) {
  if (pathname === '/api/me' && request.method === 'GET') {
    return jsonRes({ authed: await isAuthed(request, env) }, 200, { 'Cache-Control': 'no-store' });
  }
  if (pathname === '/api/logout' && request.method === 'POST') {
    return jsonRes({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', 0, isHttps) });
  }
  if (pathname === '/api/login' && request.method === 'POST') {
    if (!env.ADMIN_PASSWORD) {
      return errRes(
        'ADMIN_PASSWORD is not configured on this Worker. Add it in Cloudflare Dashboard -> Settings -> Variables and Secrets.',
        503
      );
    }
    const parsed = await readJsonBody(request);
    if (parsed.error) return errRes(parsed.error, parsed.status);
    const provided = str(parsed.data?.password, 200);
    if (!(await verifyPassword(provided, env.ADMIN_PASSWORD))) {
      return errRes('Wrong password', 401);
    }
    const token = await signSession(env.SESSION_SECRET || env.ADMIN_PASSWORD);
    return jsonRes({ ok: true }, 200, { 'Set-Cookie': sessionCookie(token, DAY_SECONDS, isHttps) });
  }
  return null;
}

async function handleProjects(request, env, ctx, parts) {
  const id = parts[2];
  const action = parts[3];

  if (request.method === 'POST' && !id) {
    const fd = await request.formData();
    const files = fd.getAll('images').filter((v) => v instanceof File && v.size > 0);
    const fileErr = validateImageFiles(files, MAX_PROJECT_FILES);
    if (fileErr) return errRes(fileErr);
    const built = buildProject(fd, null);
    if (built.error) return errRes(built.error);
    const uploaded = await saveUploads(env, files);
    const db = await readDB(request, env);
    const project = { id: uid('p'), ...built.value, images: uploaded.slice(0, MAX_PROJECT_FILES) };
    db.projects.unshift(project);
    await writeDB(env, db);
    return jsonRes(project, 201);
  }

  if (request.method === 'PUT' && id && !action) {
    const fd = await request.formData();
    const files = fd.getAll('images').filter((v) => v instanceof File && v.size > 0);
    const fileErr = validateImageFiles(files, MAX_PROJECT_FILES);
    if (fileErr) return errRes(fileErr);
    const db = await readDB(request, env);
    const idx = db.projects.findIndex((p) => p.id === id);
    if (idx < 0) return errRes('Not found', 404);
    const built = buildProject(fd, db.projects[idx]);
    if (built.error) return errRes(built.error);
    const uploaded = await saveUploads(env, files);
    const images = [...built.kept, ...uploaded].slice(0, MAX_PROJECT_FILES);
    db.projects[idx] = { id, ...built.value, images };
    await writeDB(env, db);
    deleteUploads(env, ctx, built.removed);
    return jsonRes(db.projects[idx]);
  }

  if (request.method === 'DELETE' && id && !action) {
    const db = await readDB(request, env);
    const proj = db.projects.find((p) => p.id === id);
    if (!proj) return errRes('Not found', 404);
    db.projects = db.projects.filter((p) => p !== proj);
    await writeDB(env, db);
    deleteUploads(env, ctx, proj.images);
    return jsonRes({ ok: true });
  }

  if (request.method === 'POST' && id && action === 'move') {
    const parsed = await readJsonBody(request);
    if (parsed.error) return errRes(parsed.error, parsed.status);
    const db = await readDB(request, env);
    const i = db.projects.findIndex((p) => p.id === id);
    const j = i + (parsed.data?.dir === 'up' ? -1 : 1);
    if (i >= 0 && j >= 0 && j < db.projects.length) {
      [db.projects[i], db.projects[j]] = [db.projects[j], db.projects[i]];
      await writeDB(env, db);
    }
    return jsonRes({ ok: true });
  }

  return null;
}

function buildProject(fd, old) {
  const github = safeUrl(fd.get('github'));
  const live = safeUrl(fd.get('live'));
  const figma = safeUrl(fd.get('figma'));
  if (github === null || live === null || figma === null) {
    return { error: 'Links must start with http:// or https://' };
  }
  const title = str(fd.get('title'), 120);
  if (!title) return { error: 'Project name is required' };
  const removedSet = new Set(parseList(fd.get('removeImages')).map(String));
  let kept = (old?.images || []).filter((i) => !removedSet.has(i));
  const orderRaw = fd.get('imageOrder');
  if (orderRaw) {
    const ord = parseList(orderRaw).map(String).filter((i) => kept.includes(i));
    kept = [...ord, ...kept.filter((i) => !ord.includes(i))];
  }
  const featuredVal = fd.get('featured');
  const featured = [true, 'true', 'on', '1'].includes(featuredVal);
  return {
    value: {
      title,
      label: str(fd.get('label'), 60) || 'Project',
      year: str(fd.get('year'), 30),
      tone: safeTone(fd.get('tone')),
      featured,
      desc: str(fd.get('desc'), 2000),
      tech: parseTags(fd.get('tech')),
      github,
      live,
      figma,
    },
    kept,
    removed: [...removedSet].filter((r) => old?.images?.includes(r)),
  };
}

async function handleSkills(request, env, parts) {
  const id = parts[2];
  if (request.method === 'DELETE' && id) {
    const db = await readDB(request, env);
    db.skills = db.skills.filter((s) => s.id !== id);
    await writeDB(env, db);
    return jsonRes({ ok: true });
  }
  if ((request.method === 'POST' && !id) || (request.method === 'PUT' && id)) {
    const parsed = await readJsonBody(request);
    if (parsed.error) return errRes(parsed.error, parsed.status);
    const category = str(parsed.data?.category, 60);
    if (!category) return errRes('Group name is required');
    const items = parseTags(parsed.data?.items);
    const db = await readDB(request, env);
    if (request.method === 'POST') {
      const skill = { id: uid('s'), category, items };
      db.skills.push(skill);
      await writeDB(env, db);
      return jsonRes(skill, 201);
    }
    const existing = db.skills.find((s) => s.id === id);
    if (!existing) return errRes('Not found', 404);
    existing.category = category;
    existing.items = items;
    await writeDB(env, db);
    return jsonRes(existing);
  }
  return null;
}

async function handleCertificates(request, env, ctx, parts) {
  const id = parts[2];
  if (request.method === 'DELETE' && id) {
    const db = await readDB(request, env);
    const cert = db.certificates.find((c) => c.id === id);
    if (!cert) return errRes('Not found', 404);
    db.certificates = db.certificates.filter((c) => c !== cert);
    await writeDB(env, db);
    if (cert.image) deleteUploads(env, ctx, [cert.image]);
    return jsonRes({ ok: true });
  }
  if ((request.method === 'POST' && !id) || (request.method === 'PUT' && id)) {
    const fd = await request.formData();
    const fileVal = fd.get('image');
    const files = fileVal instanceof File && fileVal.size > 0 ? [fileVal] : [];
    const fileErr = validateImageFiles(files, 1);
    if (fileErr) return errRes(fileErr);
    const link = safeUrl(fd.get('link'));
    if (link === null) return errRes('Certificate link must start with http:// or https://');
    const title = str(fd.get('title'), 160);
    if (!title) return errRes('Certificate title is required');

    const db = await readDB(request, env);
    const idx = id ? db.certificates.findIndex((c) => c.id === id) : -1;
    if (id && idx < 0) return errRes('Not found', 404);

    let image = id ? db.certificates[idx].image || '' : '';
    const removed = [];
    if (files.length) {
      if (image) removed.push(image);
      [image] = await saveUploads(env, files);
    } else if (fd.get('removeImage') === 'true' && image) {
      removed.push(image);
      image = '';
    }

    const record = {
      id: id || uid('c'),
      title,
      issuer: str(fd.get('issuer'), 120),
      year: str(fd.get('year'), 30),
      link,
      image,
    };
    if (id) db.certificates[idx] = record;
    else db.certificates.unshift(record);
    await writeDB(env, db);
    deleteUploads(env, ctx, removed);
    return jsonRes(record, id ? 200 : 201);
  }
  return null;
}

async function handleSimple(request, env, name, id) {
  const cfg = SIMPLE[name];
  if (request.method === 'DELETE' && id) {
    const db = await readDB(request, env);
    db[name] = db[name].filter((x) => x.id !== id);
    await writeDB(env, db);
    return jsonRes({ ok: true });
  }
  if ((request.method === 'POST' && !id) || (request.method === 'PUT' && id)) {
    const parsed = await readJsonBody(request);
    if (parsed.error) return errRes(parsed.error, parsed.status);
    const val = {};
    for (const [k, t] of Object.entries(cfg.f)) {
      val[k] = t === 'url' ? safeUrl(parsed.data?.[k]) : str(parsed.data?.[k], t);
      if (val[k] === null) return errRes('Links must start with http:// or https://');
    }
    if (!val[cfg.req]) return errRes('Required field is missing');
    const db = await readDB(request, env);
    if (request.method === 'POST') {
      const item = { id: uid(name[0]), ...val };
      db[name].push(item);
      await writeDB(env, db);
      return jsonRes(item, 201);
    }
    const idx = db[name].findIndex((x) => x.id === id);
    if (idx < 0) return errRes('Not found', 404);
    db[name][idx] = { id, ...val };
    await writeDB(env, db);
    return jsonRes(db[name][idx]);
  }
  return null;
}

async function handleApi(request, env, ctx, url) {
  const { pathname } = url;
  if (pathname === '/api/content' && request.method === 'GET') {
    const db = await readDB(request, env);
    return jsonRes(db, 200, { 'Cache-Control': 'no-store' });
  }

  const authResponse = await handleAuthRoutes(request, env, pathname, url.protocol === 'https:');
  if (authResponse) return authResponse;

  if (!(await isAuthed(request, env))) return errRes('Not signed in', 401);
  const kvErr = requireKV(env);
  if (kvErr) return kvErr;

  const parts = pathname.split('/').filter(Boolean); // ['api', resource, id?, action?]
  const resource = parts[1];
  let res = null;
  if (resource === 'projects') res = await handleProjects(request, env, ctx, parts);
  else if (resource === 'skills') res = await handleSkills(request, env, parts);
  else if (resource === 'certificates') res = await handleCertificates(request, env, ctx, parts);
  else if (SIMPLE[resource] && parts.length <= 3) res = await handleSimple(request, env, resource, parts[2]);

  return res || errRes('Not found', 404);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/api/')) {
        return await handleApi(request, env, ctx, url);
      }
      if (url.pathname.startsWith('/uploads/') && request.method === 'GET' && env.PORTFOLIO_KV) {
        const name = url.pathname.slice('/uploads/'.length);
        if (/^[\w.-]+$/.test(name)) {
          const item = await env.PORTFOLIO_KV.getWithMetadata('upload:' + name, 'arrayBuffer');
          if (item?.value) {
            return new Response(item.value, {
              headers: {
                'Content-Type': item.metadata?.contentType || 'application/octet-stream',
                'Cache-Control': 'public, max-age=604800',
                ...SEC_HEADERS,
              },
            });
          }
        }
      }
      return env.ASSETS.fetch(request);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      console.error(JSON.stringify({ message: 'unhandled error', error: message, path: url.pathname }));
      return errRes('Internal server error', 500);
    }
  },
};
