import { Hono } from 'hono';
import { cors } from 'hono/cors';

type Env = { DB: D1Database; JWT_SECRET?: string };
type Role = 'admin' | 'agent' | 'user';
type AuthUser = { id: number; name: string; email: string; role: Role };
type Vars = { user?: AuthUser };

const app = new Hono<{ Bindings: Env; Variables: Vars }>();

app.use('*', cors({ origin: (o) => o ?? '*', allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'], allowHeaders: ['Content-Type', 'Authorization'] }));
app.use('*', async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
});

/* ---------- crypto helpers (WebCrypto only, no paid services) ---------- */
const enc = new TextEncoder();
const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf as ArrayBuffer)));
const unb64 = (s: string) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));
const b64url = (s: string) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = (s: string) => atob(s.replace(/-/g, '+').replace(/_/g, '/'));

async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256' }, key, 256);
  return `pbkdf2$100000$${b64(salt)}$${b64(bits)}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = parseInt(parts[1], 10);
  const salt = unb64(parts[2]);
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, key, 256);
  const expected = unb64(parts[3]);
  const actual = new Uint8Array(bits);
  if (expected.length !== actual.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected[i] ^ actual[i];
  return diff === 0;
}

async function signToken(user: AuthUser, secret: string): Promise<string> {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = b64url(JSON.stringify({ sub: user.id, name: user.name, email: user.email, role: user.role, exp: Math.floor(Date.now() / 1000) + 7 * 24 * 3600 }));
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(`${header}.${payload}`));
  return `${header}.${payload}.${b64(sig).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}

async function verifyToken(token: string, secret: string): Promise<AuthUser | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const sig = unb64(parts[2].replace(/-/g, '+').replace(/_/g, '/'));
  const ok = await crypto.subtle.verify('HMAC', key, sig, enc.encode(`${parts[0]}.${parts[1]}`));
  if (!ok) return null;
  try {
    const payload = JSON.parse(unb64url(parts[1]));
    if (!payload.sub || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return { id: payload.sub, name: payload.name, email: payload.email, role: payload.role };
  } catch { return null; }
}

/* ---------- middleware ---------- */
const secret = (c: any): string => { if (!c.env.JWT_SECRET) throw new Error('JWT_SECRET is not configured'); return c.env.JWT_SECRET; };

async function optionalAuth(c: any, next: any) {
  const header = c.req.header('Authorization') || '';
  if (header.startsWith('Bearer ')) {
    const user = await verifyToken(header.slice(7), secret(c));
    if (user) {
      const row = await c.env.DB.prepare('SELECT id,name,email,role,is_active FROM users WHERE id=?').bind(user.id).first();
      if (row && row.is_active === 1) c.set('user', { id: row.id, name: row.name, email: row.email, role: row.role });
    }
  }
  await next();
}
app.use('/api/*', optionalAuth);

const requireAuth = async (c: any, next: any) => {
  if (!c.get('user')) return c.json({ error: 'Please log in to continue.' }, 401);
  await next();
};
const requireAdmin = async (c: any, next: any) => {
  const u = c.get('user');
  if (!u) return c.json({ error: 'Please log in to continue.' }, 401);
  if (u.role !== 'admin') return c.json({ error: 'Admin access required.' }, 403);
  await next();
};

/* simple per-isolate rate limit for auth endpoints */
const hits = new Map<string, number[]>();
const rateLimit = async (c: any, next: any) => {
  const ip = c.req.header('CF-Connecting-IP') || 'local';
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  if (arr.length >= 30) return c.json({ error: 'Too many attempts. Try again in a minute.' }, 429);
  arr.push(now); hits.set(ip, arr);
  await next();
};

/* ---------- validation helpers ---------- */
const emailOk = (e: unknown) => typeof e === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 160;
const str = (v: unknown, min: number, max: number) => typeof v === 'string' && v.trim().length >= min && v.trim().length <= max;
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'property';
async function body(c: any) { try { return await c.req.json(); } catch { return {}; } }
async function log(db: D1Database, userId: number | null, action: string, entity = '', entityId: number | null = null) {
  try { await db.prepare('INSERT INTO activity_log (user_id,action,entity,entity_id) VALUES (?,?,?,?)').bind(userId, action, entity, entityId).run(); } catch { /* non-fatal */ }
}

const PROPERTY_TYPES = ['house', 'apartment', 'villa', 'townhouse', 'penthouse', 'plot', 'office'];

function validateProperty(b: any): string | null {
  if (!str(b.title, 5, 140)) return 'Title must be 5-140 characters.';
  if (!['buy', 'rent'].includes(b.listing_type)) return 'Listing type must be buy or rent.';
  if (!PROPERTY_TYPES.includes(b.property_type)) return 'Invalid property type.';
  if (!Number.isFinite(+b.price) || +b.price <= 0 || +b.price > 10_000_000_000) return 'Enter a valid price.';
  if (!str(b.city, 2, 60)) return 'City is required.';
  if (b.description && !str(b.description, 0, 5000)) return 'Description is too long.';
  for (const f of ['bedrooms', 'bathrooms']) if (b[f] !== undefined && (!Number.isInteger(+b[f]) || +b[f] < 0 || +b[f] > 30)) return `Invalid ${f}.`;
  if (b.area_sqft !== undefined && (!Number.isFinite(+b.area_sqft) || +b.area_sqft < 0)) return 'Invalid area.';
  if (b.images !== undefined && (!Array.isArray(b.images) || b.images.some((i: any) => typeof i !== 'string' || !/^https?:\/\//.test(i)))) return 'Images must be http(s) URLs.';
  return null;
}

async function attachMedia(db: D1Database, rows: any[]) {
  if (!rows.length) return rows;
  const ids = rows.map((r) => r.id);
  const ph = ids.map(() => '?').join(',');
  const imgs = await db.prepare(`SELECT property_id,url,alt,sort_order FROM property_images WHERE property_id IN (${ph}) ORDER BY sort_order`).bind(...ids).all();
  const feats = await db.prepare(`SELECT property_id,feature FROM property_features WHERE property_id IN (${ph})`).bind(...ids).all();
  for (const r of rows) {
    r.images = imgs.results.filter((i: any) => i.property_id === r.id).map((i: any) => ({ url: i.url, alt: i.alt }));
    r.features = feats.results.filter((f: any) => f.property_id === r.id).map((f: any) => f.feature);
    r.featured = !!r.featured;
  }
  return rows;
}

const PROP_SELECT = `SELECT p.*, u.name AS owner_name, a.name AS agent_name, a.email AS agent_email, a.phone AS agent_phone
  FROM properties p JOIN users u ON u.id=p.owner_id LEFT JOIN users a ON a.id=p.agent_id`;

/* ---------- health & meta ---------- */
app.get('/api/health', (c) => c.json({ ok: true, service: 'keyhaven-api' }));

app.get('/api/meta', async (c) => {
  const cities = await c.env.DB.prepare("SELECT city, COUNT(*) AS n FROM properties WHERE status='approved' GROUP BY city ORDER BY n DESC").all();
  const agents = await c.env.DB.prepare("SELECT id,name,email,phone,avatar_url FROM users WHERE role IN ('agent','admin') AND is_active=1").all();
  const stats = await c.env.DB.prepare("SELECT (SELECT COUNT(*) FROM properties WHERE status='approved') AS listings, (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(DISTINCT city) FROM properties WHERE status='approved') AS cities").first();
  return c.json({ cities: cities.results, agents: agents.results, stats });
});

/* ---------- auth ---------- */
app.post('/api/auth/register', rateLimit, async (c) => {
  const b = await body(c);
  if (!str(b.name, 2, 80)) return c.json({ error: 'Name must be 2-80 characters.' }, 400);
  if (!emailOk(b.email)) return c.json({ error: 'Enter a valid email address.' }, 400);
  if (typeof b.password !== 'string' || b.password.length < 8) return c.json({ error: 'Password must be at least 8 characters.' }, 400);
  const email = b.email.trim().toLowerCase();
  const existing = await c.env.DB.prepare('SELECT id FROM users WHERE email=?').bind(email).first();
  if (existing) return c.json({ error: 'An account with this email already exists.' }, 409);
  const hash = await hashPassword(b.password);
  const res = await c.env.DB.prepare('INSERT INTO users (name,email,password_hash,role,phone) VALUES (?,?,?,?,?)')
    .bind(b.name.trim(), email, hash, 'user', b.phone ? String(b.phone).slice(0, 30) : null).run();
  const user: AuthUser = { id: Number(res.meta.last_row_id), name: b.name.trim(), email, role: 'user' };
  await log(c.env.DB, user.id, 'register', 'user', user.id);
  return c.json({ token: await signToken(user, secret(c)), user }, 201);
});

app.post('/api/auth/login', rateLimit, async (c) => {
  const b = await body(c);
  if (!emailOk(b.email) || typeof b.password !== 'string') return c.json({ error: 'Enter your email and password.' }, 400);
  const row: any = await c.env.DB.prepare('SELECT * FROM users WHERE email=?').bind(b.email.trim().toLowerCase()).first();
  if (!row || !(await verifyPassword(b.password, row.password_hash))) return c.json({ error: 'Invalid email or password.' }, 401);
  if (row.is_active !== 1) return c.json({ error: 'This account has been deactivated. Contact the administrator.' }, 403);
  const user: AuthUser = { id: row.id, name: row.name, email: row.email, role: row.role };
  await log(c.env.DB, user.id, 'login', 'user', user.id);
  return c.json({ token: await signToken(user, secret(c)), user });
});

app.post('/api/auth/logout', requireAuth, async (c) => c.json({ ok: true }));
app.get('/api/auth/me', requireAuth, async (c) => {
  const u = c.get('user') as AuthUser;
  const row: any = await c.env.DB.prepare('SELECT id,name,email,role,phone,created_at FROM users WHERE id=?').bind(u.id).first();
  return c.json({ user: row });
});

/* ---------- public properties ---------- */
app.get('/api/properties', async (c) => {
  const q = c.req.query();
  const page = Math.max(1, parseInt(q.page || '1', 10) || 1);
  const limit = Math.min(24, Math.max(1, parseInt(q.limit || '9', 10) || 9));
  const where: string[] = ["p.status='approved'"];
  const binds: any[] = [];
  if (q.search) { where.push('(p.title LIKE ? OR p.city LIKE ? OR p.area LIKE ? OR p.description LIKE ?)'); const s = `%${q.search}%`; binds.push(s, s, s, s); }
  if (q.city) { where.push('p.city=?'); binds.push(q.city); }
  if (q.listing_type && ['buy', 'rent'].includes(q.listing_type)) { where.push('p.listing_type=?'); binds.push(q.listing_type); }
  if (q.property_type && PROPERTY_TYPES.includes(q.property_type)) { where.push('p.property_type=?'); binds.push(q.property_type); }
  if (q.min_price) { where.push('p.price>=?'); binds.push(+q.min_price); }
  if (q.max_price) { where.push('p.price<=?'); binds.push(+q.max_price); }
  if (q.bedrooms) { where.push('p.bedrooms>=?'); binds.push(+q.bedrooms); }
  if (q.featured === '1') where.push('p.featured=1');
  const sorts: Record<string, string> = {
    newest: 'p.created_at DESC', price_asc: 'p.price ASC', price_desc: 'p.price DESC',
    beds: 'p.bedrooms DESC', area: 'p.area_sqft DESC',
  };
  const order = sorts[q.sort || 'newest'] || sorts.newest;
  const whereSql = where.join(' AND ');
  const totalRow: any = await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM properties p WHERE ${whereSql}`).bind(...binds).first();
  const rows = await c.env.DB.prepare(`${PROP_SELECT} WHERE ${whereSql} ORDER BY p.featured DESC, ${order} LIMIT ? OFFSET ?`)
    .bind(...binds, limit, (page - 1) * limit).all();
  const data = await attachMedia(c.env.DB, rows.results as any[]);
  const total = totalRow.n as number;
  return c.json({ data, page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) });
});

app.get('/api/properties/:slug', async (c) => {
  const slug = c.req.param('slug');
  const row: any = await c.env.DB.prepare(`${PROP_SELECT} WHERE p.slug=?`).bind(slug).first();
  if (!row) return c.json({ error: 'Property not found.' }, 404);
  const u = c.get('user');
  if (row.status !== 'approved' && (!u || (u.role !== 'admin' && u.id !== row.owner_id))) return c.json({ error: 'Property not found.' }, 404);
  const [full] = await attachMedia(c.env.DB, [row]);
  const similar = await c.env.DB.prepare(`${PROP_SELECT} WHERE p.status='approved' AND p.id<>? AND (p.city=? OR p.property_type=?) ORDER BY p.featured DESC LIMIT 3`)
    .bind(row.id, row.city, row.property_type).all();
  full.similar = await attachMedia(c.env.DB, similar.results as any[]);
  if (u) {
    const fav = await c.env.DB.prepare('SELECT 1 FROM favorites WHERE user_id=? AND property_id=?').bind(u.id, row.id).first();
    full.is_favorite = !!fav;
  }
  return c.json({ data: full });
});

/* ---------- create / update / delete property ---------- */
async function uniqueSlug(db: D1Database, title: string, excludeId = 0) {
  let slug = slugify(title); let n = 2;
  while (await db.prepare('SELECT id FROM properties WHERE slug=? AND id<>?').bind(slug, excludeId).first()) slug = `${slugify(title)}-${n++}`;
  return slug;
}

async function saveMedia(db: D1Database, propertyId: number, b: any) {
  if (Array.isArray(b.images)) {
    await db.prepare('DELETE FROM property_images WHERE property_id=?').bind(propertyId).run();
    for (let i = 0; i < Math.min(b.images.length, 10); i++)
      await db.prepare('INSERT INTO property_images (property_id,url,alt,sort_order) VALUES (?,?,?,?)').bind(propertyId, b.images[i], b.title || '', i).run();
  }
  if (Array.isArray(b.features)) {
    await db.prepare('DELETE FROM property_features WHERE property_id=?').bind(propertyId).run();
    for (const f of b.features.slice(0, 20)) if (str(f, 1, 80))
      await db.prepare('INSERT OR IGNORE INTO property_features (property_id,feature) VALUES (?,?)').bind(propertyId, f.trim()).run();
  }
}

app.post('/api/properties', requireAuth, async (c) => {
  const u = c.get('user') as AuthUser;
  const b = await body(c);
  const err = validateProperty(b);
  if (err) return c.json({ error: err }, 400);
  const status = u.role === 'user' ? 'pending' : 'approved';
  const slug = await uniqueSlug(c.env.DB, b.title);
  const res = await c.env.DB.prepare(`INSERT INTO properties
    (slug,title,description,listing_type,property_type,status,price,city,area,address,bedrooms,bathrooms,area_sqft,featured,owner_id,agent_id)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(slug, b.title.trim(), (b.description || '').trim(), b.listing_type, b.property_type, status, Math.round(+b.price),
      b.city.trim(), (b.area || '').trim(), (b.address || '').trim(), +b.bedrooms || 0, +b.bathrooms || 0,
      Math.round(+b.area_sqft || 0), u.role === 'admin' && b.featured ? 1 : 0, u.id, u.role === 'agent' ? u.id : null).run();
  const id = Number(res.meta.last_row_id);
  await saveMedia(c.env.DB, id, b);
  await log(c.env.DB, u.id, 'property.create', 'property', id);
  return c.json({ id, slug, status, message: status === 'pending' ? 'Listing submitted for admin review.' : 'Listing published.' }, 201);
});

app.put('/api/properties/:id', requireAuth, async (c) => {
  const u = c.get('user') as AuthUser;
  const id = +c.req.param('id');
  const row: any = await c.env.DB.prepare('SELECT * FROM properties WHERE id=?').bind(id).first();
  if (!row) return c.json({ error: 'Property not found.' }, 404);
  if (u.role !== 'admin' && row.owner_id !== u.id) return c.json({ error: 'You can only edit your own listings.' }, 403);
  const b = await body(c);
  const merged = { ...row, ...b };
  const err = validateProperty(merged);
  if (err) return c.json({ error: err }, 400);
  await c.env.DB.prepare(`UPDATE properties SET title=?,description=?,listing_type=?,property_type=?,price=?,city=?,area=?,address=?,
    bedrooms=?,bathrooms=?,area_sqft=?,featured=?,updated_at=datetime('now') WHERE id=?`)
    .bind(merged.title.trim(), (merged.description || '').trim(), merged.listing_type, merged.property_type, Math.round(+merged.price),
      merged.city.trim(), (merged.area || '').trim(), (merged.address || '').trim(), +merged.bedrooms || 0, +merged.bathrooms || 0,
      Math.round(+merged.area_sqft || 0), u.role === 'admin' ? (merged.featured ? 1 : 0) : row.featured, id).run();
  await saveMedia(c.env.DB, id, b);
  await log(c.env.DB, u.id, 'property.update', 'property', id);
  return c.json({ ok: true, message: 'Listing updated.' });
});

app.delete('/api/properties/:id', requireAuth, async (c) => {
  const u = c.get('user') as AuthUser;
  const id = +c.req.param('id');
  const row: any = await c.env.DB.prepare('SELECT owner_id FROM properties WHERE id=?').bind(id).first();
  if (!row) return c.json({ error: 'Property not found.' }, 404);
  if (u.role !== 'admin' && row.owner_id !== u.id) return c.json({ error: 'You can only delete your own listings.' }, 403);
  await c.env.DB.prepare('DELETE FROM properties WHERE id=?').bind(id).run();
  await log(c.env.DB, u.id, 'property.delete', 'property', id);
  return c.json({ ok: true, message: 'Listing deleted.' });
});

/* ---------- favorites & user dashboard ---------- */
app.post('/api/favorites/:id', requireAuth, async (c) => {
  const u = c.get('user') as AuthUser;
  const id = +c.req.param('id');
  const prop = await c.env.DB.prepare("SELECT id FROM properties WHERE id=? AND status='approved'").bind(id).first();
  if (!prop) return c.json({ error: 'Property not found.' }, 404);
  const existing = await c.env.DB.prepare('SELECT 1 FROM favorites WHERE user_id=? AND property_id=?').bind(u.id, id).first();
  if (existing) {
    await c.env.DB.prepare('DELETE FROM favorites WHERE user_id=? AND property_id=?').bind(u.id, id).run();
    return c.json({ favorite: false, message: 'Removed from favorites.' });
  }
  await c.env.DB.prepare('INSERT INTO favorites (user_id,property_id) VALUES (?,?)').bind(u.id, id).run();
  return c.json({ favorite: true, message: 'Saved to favorites.' });
});

app.get('/api/me/properties', requireAuth, async (c) => {
  const u = c.get('user') as AuthUser;
  const rows = await c.env.DB.prepare(`${PROP_SELECT} WHERE p.owner_id=? ORDER BY p.created_at DESC`).bind(u.id).all();
  return c.json({ data: await attachMedia(c.env.DB, rows.results as any[]) });
});

app.get('/api/me/favorites', requireAuth, async (c) => {
  const u = c.get('user') as AuthUser;
  const rows = await c.env.DB.prepare(`${PROP_SELECT} JOIN favorites f ON f.property_id=p.id WHERE f.user_id=? ORDER BY f.created_at DESC`).bind(u.id).all();
  const data = await attachMedia(c.env.DB, rows.results as any[]);
  data.forEach((d: any) => (d.is_favorite = true));
  return c.json({ data });
});

app.get('/api/me/inquiries', requireAuth, async (c) => {
  const u = c.get('user') as AuthUser;
  const rows = await c.env.DB.prepare(`SELECT i.*, p.title AS property_title, p.slug AS property_slug FROM inquiries i
    LEFT JOIN properties p ON p.id=i.property_id WHERE i.user_id=? ORDER BY i.created_at DESC`).bind(u.id).all();
  return c.json({ data: rows.results });
});

/* ---------- inquiries (contact agent) ---------- */
app.post('/api/inquiries', rateLimit, async (c) => {
  const b = await body(c);
  if (!str(b.name, 2, 80)) return c.json({ error: 'Please enter your name.' }, 400);
  if (!emailOk(b.email)) return c.json({ error: 'Enter a valid email address.' }, 400);
  if (!str(b.message, 5, 2000)) return c.json({ error: 'Message must be 5-2000 characters.' }, 400);
  let propertyId: number | null = null;
  if (b.property_id) {
    const prop = await c.env.DB.prepare('SELECT id FROM properties WHERE id=?').bind(+b.property_id).first();
    if (!prop) return c.json({ error: 'Property not found.' }, 404);
    propertyId = +b.property_id;
  }
  const u = c.get('user');
  const res = await c.env.DB.prepare('INSERT INTO inquiries (property_id,user_id,name,email,phone,message) VALUES (?,?,?,?,?,?)')
    .bind(propertyId, u?.id ?? null, b.name.trim(), b.email.trim().toLowerCase(), b.phone ? String(b.phone).slice(0, 30) : null, b.message.trim()).run();
  await log(c.env.DB, u?.id ?? null, 'inquiry.create', 'inquiry', Number(res.meta.last_row_id));
  return c.json({ id: Number(res.meta.last_row_id), message: 'Your message has been sent. Our team will contact you shortly.' }, 201);
});

/* ---------- admin ---------- */
app.get('/api/admin/stats', requireAdmin, async (c) => {
  const stats: any = await c.env.DB.prepare(`SELECT
    (SELECT COUNT(*) FROM users) AS users,
    (SELECT COUNT(*) FROM properties) AS properties,
    (SELECT COUNT(*) FROM properties WHERE status='pending') AS pending,
    (SELECT COUNT(*) FROM properties WHERE status='approved') AS approved,
    (SELECT COUNT(*) FROM inquiries) AS inquiries,
    (SELECT COUNT(*) FROM inquiries WHERE status='new') AS new_inquiries,
    (SELECT COUNT(*) FROM favorites) AS favorites`).first();
  const recent = await c.env.DB.prepare(`SELECT a.*, u.name AS user_name FROM activity_log a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 10`).all();
  const byCity = await c.env.DB.prepare("SELECT city, COUNT(*) AS n FROM properties GROUP BY city ORDER BY n DESC").all();
  return c.json({ stats, recent: recent.results, by_city: byCity.results });
});

app.get('/api/admin/properties', requireAdmin, async (c) => {
  const q = c.req.query();
  const page = Math.max(1, parseInt(q.page || '1', 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(q.limit || '10', 10) || 10));
  const where: string[] = ['1=1']; const binds: any[] = [];
  if (q.search) { where.push('(p.title LIKE ? OR p.city LIKE ?)'); binds.push(`%${q.search}%`, `%${q.search}%`); }
  if (q.status) { where.push('p.status=?'); binds.push(q.status); }
  const whereSql = where.join(' AND ');
  const totalRow: any = await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM properties p WHERE ${whereSql}`).bind(...binds).first();
  const rows = await c.env.DB.prepare(`${PROP_SELECT} WHERE ${whereSql} ORDER BY p.created_at DESC LIMIT ? OFFSET ?`)
    .bind(...binds, limit, (page - 1) * limit).all();
  return c.json({ data: await attachMedia(c.env.DB, rows.results as any[]), page, limit, total: totalRow.n, pages: Math.max(1, Math.ceil(totalRow.n / limit)) });
});

app.patch('/api/admin/properties/:id/status', requireAdmin, async (c) => {
  const b = await body(c);
  if (!['pending', 'approved', 'rejected', 'sold', 'rented'].includes(b.status)) return c.json({ error: 'Invalid status.' }, 400);
  const id = +c.req.param('id');
  const res = await c.env.DB.prepare("UPDATE properties SET status=?,updated_at=datetime('now') WHERE id=?").bind(b.status, id).run();
  if (!res.meta.changes) return c.json({ error: 'Property not found.' }, 404);
  await log(c.env.DB, (c.get('user') as AuthUser).id, `property.${b.status}`, 'property', id);
  return c.json({ ok: true, message: `Listing marked ${b.status}.` });
});

app.get('/api/admin/users', requireAdmin, async (c) => {
  const q = c.req.query();
  const page = Math.max(1, parseInt(q.page || '1', 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(q.limit || '10', 10) || 10));
  const where: string[] = ['1=1']; const binds: any[] = [];
  if (q.search) { where.push('(name LIKE ? OR email LIKE ?)'); binds.push(`%${q.search}%`, `%${q.search}%`); }
  if (q.role) { where.push('role=?'); binds.push(q.role); }
  const whereSql = where.join(' AND ');
  const totalRow: any = await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM users WHERE ${whereSql}`).bind(...binds).first();
  const rows = await c.env.DB.prepare(`SELECT id,name,email,role,phone,is_active,created_at,
    (SELECT COUNT(*) FROM properties WHERE owner_id=users.id) AS listings FROM users WHERE ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
    .bind(...binds, limit, (page - 1) * limit).all();
  return c.json({ data: rows.results, page, limit, total: totalRow.n, pages: Math.max(1, Math.ceil(totalRow.n / limit)) });
});

app.patch('/api/admin/users/:id', requireAdmin, async (c) => {
  const me = c.get('user') as AuthUser;
  const id = +c.req.param('id');
  const b = await body(c);
  if (id === me.id && (b.role && b.role !== 'admin' || b.is_active === 0)) return c.json({ error: 'You cannot demote or deactivate your own admin account.' }, 400);
  if (b.role && !['admin', 'agent', 'user'].includes(b.role)) return c.json({ error: 'Invalid role.' }, 400);
  const row: any = await c.env.DB.prepare('SELECT * FROM users WHERE id=?').bind(id).first();
  if (!row) return c.json({ error: 'User not found.' }, 404);
  await c.env.DB.prepare("UPDATE users SET role=?,is_active=?,updated_at=datetime('now') WHERE id=?")
    .bind(b.role ?? row.role, b.is_active === undefined ? row.is_active : (b.is_active ? 1 : 0), id).run();
  await log(c.env.DB, me.id, 'user.update', 'user', id);
  return c.json({ ok: true, message: 'User updated.' });
});

app.delete('/api/admin/users/:id', requireAdmin, async (c) => {
  const me = c.get('user') as AuthUser;
  const id = +c.req.param('id');
  if (id === me.id) return c.json({ error: 'You cannot delete your own account.' }, 400);
  const res = await c.env.DB.prepare('DELETE FROM users WHERE id=?').bind(id).run();
  if (!res.meta.changes) return c.json({ error: 'User not found.' }, 404);
  await log(c.env.DB, me.id, 'user.delete', 'user', id);
  return c.json({ ok: true, message: 'User deleted.' });
});

app.get('/api/admin/inquiries', requireAdmin, async (c) => {
  const q = c.req.query();
  const page = Math.max(1, parseInt(q.page || '1', 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(q.limit || '10', 10) || 10));
  const where: string[] = ['1=1']; const binds: any[] = [];
  if (q.search) { where.push('(i.name LIKE ? OR i.email LIKE ? OR i.message LIKE ?)'); const s = `%${q.search}%`; binds.push(s, s, s); }
  if (q.status) { where.push('i.status=?'); binds.push(q.status); }
  const whereSql = where.join(' AND ');
  const totalRow: any = await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM inquiries i WHERE ${whereSql}`).bind(...binds).first();
  const rows = await c.env.DB.prepare(`SELECT i.*, p.title AS property_title, p.slug AS property_slug FROM inquiries i
    LEFT JOIN properties p ON p.id=i.property_id WHERE ${whereSql} ORDER BY i.created_at DESC LIMIT ? OFFSET ?`)
    .bind(...binds, limit, (page - 1) * limit).all();
  return c.json({ data: rows.results, page, limit, total: totalRow.n, pages: Math.max(1, Math.ceil(totalRow.n / limit)) });
});

app.patch('/api/admin/inquiries/:id', requireAdmin, async (c) => {
  const b = await body(c);
  if (!['new', 'contacted', 'closed'].includes(b.status)) return c.json({ error: 'Invalid status.' }, 400);
  const res = await c.env.DB.prepare('UPDATE inquiries SET status=? WHERE id=?').bind(b.status, +c.req.param('id')).run();
  if (!res.meta.changes) return c.json({ error: 'Inquiry not found.' }, 404);
  return c.json({ ok: true, message: 'Inquiry updated.' });
});

app.delete('/api/admin/inquiries/:id', requireAdmin, async (c) => {
  const res = await c.env.DB.prepare('DELETE FROM inquiries WHERE id=?').bind(+c.req.param('id')).run();
  if (!res.meta.changes) return c.json({ error: 'Inquiry not found.' }, 404);
  return c.json({ ok: true, message: 'Inquiry deleted.' });
});

app.notFound((c) => c.json({ error: 'Not found.' }, 404));
app.onError((err, c) => { console.error(err); return c.json({ error: 'Internal server error.' }, 500); });

export default app;
