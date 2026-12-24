// ECO DARK — standalone store server. Zero dependencies: Node.js built-ins only.
// Rights: ZERO EAPIRE
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || __dirname;
fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(path.join(DATA_DIR, 'eco-dark.db'));
db.exec(`
PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, name_en TEXT, description TEXT, category TEXT DEFAULT 'عام', price REAL DEFAULT 0, sale_price REAL, offer_ends TEXT, stock INTEGER DEFAULT 0, image TEXT DEFAULT '', emoji TEXT DEFAULT '🛍️', active INTEGER DEFAULT 1, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, login TEXT UNIQUE, phone TEXT, email TEXT, pass TEXT, wallet REAL DEFAULT 0, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id INTEGER, role TEXT, expires INTEGER);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, name TEXT, phone TEXT, items TEXT, subtotal REAL, discount REAL DEFAULT 0, total REAL, currency TEXT, status TEXT DEFAULT 'new', note TEXT DEFAULT '', gift INTEGER DEFAULT 0, gift_message TEXT DEFAULT '', wallet_paid REAL DEFAULT 0, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS wallet_tx(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, amount REAL, kind TEXT, status TEXT DEFAULT 'done', note TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS codes(id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT UNIQUE, kind TEXT, amount REAL, balance REAL, status TEXT DEFAULT 'active', user_id INTEGER, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS coupons(id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT UNIQUE, kind TEXT, value REAL, min_total REAL DEFAULT 0, max_uses INTEGER DEFAULT 0, uses INTEGER DEFAULT 0, expires TEXT, active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS reviews(id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER, user_id INTEGER, name TEXT, stars INTEGER, text TEXT, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS stock_alerts(id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER, user_id INTEGER, contact TEXT, notified INTEGER DEFAULT 0, UNIQUE(product_id, contact));
CREATE TABLE IF NOT EXISTS plans(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, description TEXT, price REAL, items TEXT DEFAULT '', active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS subscriptions(id INTEGER PRIMARY KEY AUTOINCREMENT, plan_id INTEGER, user_id INTEGER, status TEXT DEFAULT 'pending', created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS visits(id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS notifications(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, admin INTEGER DEFAULT 0, title TEXT, body TEXT DEFAULT '', is_read INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now')));
`);

for (const col of ["color TEXT DEFAULT ''", "sold INTEGER DEFAULT 0"]) { try { db.exec(`ALTER TABLE products ADD COLUMN ${col}`); } catch {} }
const getSet = (k, d = null) => { const r = db.prepare('SELECT v FROM settings WHERE k=?').get(k); return r ? r.v : d; };
const setSet = (k, v) => db.prepare('INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(k, String(v));
if (!getSet('currency')) setSet('currency', 'USD');
if (!getSet('whatsapp')) setSet('whatsapp', process.env.WHATSAPP_NUMBER || '966557465159');
// Admin password: from ADMIN_PASSWORD env on first boot, stored only as scrypt hash.
function hashPass(p) { const s = crypto.randomBytes(16).toString('hex'); return s + ':' + crypto.scryptSync(p, s, 64).toString('hex'); }
function checkPass(p, stored) { if (!stored || !stored.includes(':')) return false; const [s, h] = stored.split(':'); const x = crypto.scryptSync(p, s, 64); return crypto.timingSafeEqual(Buffer.from(h, 'hex'), x); }
if (!getSet('admin_pass') && process.env.ADMIN_PASSWORD) setSet('admin_pass', hashPass(process.env.ADMIN_PASSWORD));
// Original store data (one-time): عسل $120 stock 48 clay; حظر تيك توك $20 stock 7 «مده سريه» plum, sold 1; currency USD.
if (!getSet('original_data_v1')) {
  const seed = [
    ['عسل', 'Honey', 'منتج من متجر ECO DARK', 'عام', 120, 48, '🍯', 'clay', 0],
    ['حظر تيك توك', 'TikTok Ban Service', 'خدمة من متجر ECO DARK', 'مده سريه', 20, 7, '🚫', 'plum', 1],
  ];
  for (const [name, name_en, description, category, price, stock, emoji, color, sold] of seed) {
    const ex = db.prepare('SELECT id FROM products WHERE name=?').get(name);
    if (ex) db.prepare('UPDATE products SET name_en=?,category=?,price=?,stock=?,emoji=?,color=?,sold=?,active=1 WHERE id=?').run(name_en, category, price, stock, emoji, color, sold, ex.id);
    else db.prepare('INSERT INTO products(name,name_en,description,category,price,stock,emoji,color,sold) VALUES(?,?,?,?,?,?,?,?,?)').run(name, name_en, description, category, price, stock, emoji, color, sold);
  }
  setSet('currency', 'USD');
  setSet('original_data_v1', '1');
}
const notify = (userId, admin, title, body = '') => { try { db.prepare('INSERT INTO notifications(user_id,admin,title,body) VALUES(?,?,?,?)').run(userId || null, admin ? 1 : 0, title, body); } catch {} };

const normLogin = s => String(s || '').trim().toLowerCase().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[\s-]/g, '').replace(/^\+9660/, '+966').replace(/^05/, '+9665');
const money = n => Math.round(Number(n || 0) * 100) / 100;
const codeGen = () => 'ECO-' + crypto.randomBytes(3).toString('hex').toUpperCase() + '-' + crypto.randomBytes(3).toString('hex').toUpperCase();

function session(req) {
  const m = (req.headers.cookie || '').match(/eco_session=([a-f0-9]+)/);
  if (!m) return null;
  const s = db.prepare('SELECT * FROM sessions WHERE token=? AND expires>?').get(m[1], Date.now());
  return s || null;
}
function makeSession(res, userId, role) {
  const t = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(t, userId, role, Date.now() + 30 * 864e5);
  res.setHeader('Set-Cookie', `eco_session=${t}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${30 * 86400}`);
}
function publicUser(u) { return u ? { id: u.id, name: u.name, phone: u.phone, email: u.email, wallet: money(u.wallet) } : null; }
function productOut(p) {
  const r = db.prepare('SELECT AVG(stars) a, COUNT(*) c FROM reviews WHERE product_id=?').get(p.id);
  const onOffer = p.sale_price != null && p.offer_ends && new Date(p.offer_ends) > new Date();
  const soldRows = db.prepare('SELECT items FROM orders').all();
  let soldCount = p.sold || 0;
  for (const o of soldRows) { try { for (const l of JSON.parse(o.items)) if (l.id === p.id) soldCount += l.qty; } catch {} }
  return { ...p, sold_count: soldCount, effective_price: onOffer ? p.sale_price : p.price, on_offer: !!onOffer, rating: r.c ? Math.round(r.a * 10) / 10 : 0, reviews_count: r.c };
}

const routes = [];
const route = (method, re, fn) => routes.push({ method, re, fn });
const J = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); };
const err = (res, code, msg) => J(res, code, { error: msg });

route('GET', /^\/api\/store$/, (req, res) => {
  db.prepare('INSERT INTO visits DEFAULT VALUES').run();
  const s = session(req);
  const user = s && s.role === 'customer' ? publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(s.user_id)) : null;
  const orderItems = db.prepare('SELECT items FROM orders').all().map(o=>{try{return JSON.parse(o.items)}catch{return[]}});
  const sold={}, pairs={};
  for(const lines of orderItems){ const ids=[...new Set(lines.map(l=>l.id))];
    for(const l of lines) sold[l.id]=(sold[l.id]||0)+l.qty;
    for(const a of ids) for(const b of ids) if(a!==b){ pairs[a]=pairs[a]||{}; pairs[a][b]=(pairs[a][b]||0)+1; } }
  for (const p of db.prepare('SELECT id,sold FROM products').all()) if (p.sold) sold[p.id] = (sold[p.id] || 0) + p.sold;
  const isAdmin = !!(s && s.role === 'admin');
  const notifs = isAdmin ? db.prepare('SELECT * FROM notifications WHERE admin=1 ORDER BY id DESC LIMIT 30').all()
    : user ? db.prepare('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 30').all(user.id) : [];
  const myOrders = user ? db.prepare('SELECT status FROM orders WHERE user_id=?').all(user.id) : [];
  J(res, 200, {
    also_bought: pairs, best_sellers: Object.entries(sold).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([id])=>+id),
    currency: getSet('currency', 'USD'), whatsapp: getSet('whatsapp'),
    products: db.prepare('SELECT * FROM products WHERE active=1 ORDER BY id').all().map(productOut),
    plans: db.prepare('SELECT * FROM plans WHERE active=1').all(),
    notifications: notifs, unread: notifs.filter(n => !n.is_read).length,
    stats: { available: db.prepare('SELECT COUNT(*) c FROM products WHERE active=1 AND stock>0').get().c,
      running: myOrders.filter(o => ['new','preparing','ready'].includes(o.status)).length, total_orders: myOrders.length },
    user, is_admin: isAdmin, admin_setup_needed: !getSet('admin_pass')
  });
});

// --- Customer accounts ---
route('POST', /^\/api\/register$/, (req, res, b) => {
  const login = normLogin(b.login); if (!b.name || !login || !b.password || b.password.length < 6) return err(res, 400, 'أدخل الاسم ورقم/بريد وكلمة مرور 6+ أحرف');
  if (db.prepare('SELECT id FROM users WHERE login=?').get(login)) return err(res, 409, 'هذا الرقم/البريد مسجل مسبقًا، سجّل دخول');
  const isEmail = login.includes('@');
  const r = db.prepare('INSERT INTO users(name,login,phone,email,pass) VALUES(?,?,?,?,?)').run(b.name, login, isEmail ? (b.phone || '') : login, isEmail ? login : '', hashPass(b.password));
  makeSession(res, Number(r.lastInsertRowid), 'customer');
  J(res, 200, { user: publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(r.lastInsertRowid)) });
});
route('POST', /^\/api\/login$/, (req, res, b) => {
  const u = db.prepare('SELECT * FROM users WHERE login=?').get(normLogin(b.login));
  if (!u || !checkPass(b.password || '', u.pass)) return err(res, 401, 'بيانات الدخول غير صحيحة');
  makeSession(res, u.id, 'customer'); J(res, 200, { user: publicUser(u) });
});
route('POST', /^\/api\/logout$/, (req, res) => { const s = session(req); if (s) db.prepare('DELETE FROM sessions WHERE token=?').run(s.token); res.setHeader('Set-Cookie', 'eco_session=; Path=/; Max-Age=0'); J(res, 200, { ok: true }); });
route('POST', /^\/api\/account$/, (req, res, b) => {
  const s = session(req); if (!s || s.role !== 'customer') return err(res, 401, 'سجّل دخول أولًا');
  if (b.name) db.prepare('UPDATE users SET name=? WHERE id=?').run(b.name, s.user_id);
  if (b.new_password) { const u = db.prepare('SELECT * FROM users WHERE id=?').get(s.user_id); if (!checkPass(b.old_password || '', u.pass)) return err(res, 401, 'كلمة المرور الحالية غير صحيحة'); db.prepare('UPDATE users SET pass=? WHERE id=?').run(hashPass(b.new_password), s.user_id); }
  J(res, 200, { user: publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(s.user_id)) });
});

// --- Wallet ---
route('POST', /^\/api\/wallet\/topup-request$/, (req, res, b) => {
  const s = session(req); if (!s || s.role !== 'customer') return err(res, 401, 'سجّل دخول أولًا');
  const amt = money(b.amount); if (amt <= 0) return err(res, 400, 'أدخل مبلغًا صحيحًا');
  db.prepare("INSERT INTO wallet_tx(user_id,amount,kind,status,note) VALUES(?,?,'topup','pending',?)").run(s.user_id, amt, 'طلب شحن محفظة'); notify(null, 1, 'طلب شحن محفظة جديد', String(amt));
  J(res, 200, { ok: true, whatsapp: getSet('whatsapp'), message: `أنا أطلب شحن محفظتي في ECO DARK بمبلغ ${amt}` });
});
route('POST', /^\/api\/wallet\/redeem$/, (req, res, b) => {
  const s = session(req); if (!s || s.role !== 'customer') return err(res, 401, 'سجّل دخول أولًا');
  const code = String(b.code || '').trim().toUpperCase();
  const c = db.prepare("SELECT * FROM codes WHERE code=? AND kind='topup'").get(code);
  if (!c) return err(res, 404, 'الكود غير موجود');
  if (c.status !== 'active') return err(res, 409, 'هذا الكود مستعمل أو غير مفعّل');
  const claim = db.prepare("UPDATE codes SET status='redeemed', user_id=? WHERE id=? AND status='active'").run(s.user_id, c.id);
  if (!claim.changes) return err(res, 409, 'هذا الكود مستعمل');
  db.prepare('UPDATE users SET wallet=wallet+? WHERE id=?').run(c.amount, s.user_id);
  db.prepare("INSERT INTO wallet_tx(user_id,amount,kind,note) VALUES(?,?,'code',?)").run(s.user_id, c.amount, 'كود شحن ' + code);
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(s.user_id);
  notify(s.user_id, 0, 'تم شحن محفظتك بالكود', `+${money(c.amount)}`);
  J(res, 200, { ok: true, added: money(c.amount), wallet: money(u.wallet) });
});
route('POST', /^\/api\/gift-card\/buy$/, (req, res, b) => {
  const s = session(req); if (!s || s.role !== 'customer') return err(res, 401, 'سجّل دخول أولًا');
  const amt = money(b.amount); if (amt <= 0) return err(res, 400, 'أدخل مبلغًا صحيحًا');
  let code = codeGen(); while (db.prepare('SELECT id FROM codes WHERE code=?').get(code)) code = codeGen();
  db.prepare("INSERT INTO codes(code,kind,amount,balance,status,user_id) VALUES(?,'gift',?,?,'pending',?)").run(code, amt, amt, s.user_id); notify(null, 1, 'شراء بطاقة هدية جديد', `${code} — ${amt}`);
  J(res, 200, { ok: true, code, whatsapp: getSet('whatsapp'), message: `أنا اشتريت بطاقة هدية ECO DARK بمبلغ ${amt}، كودها ${code}` });
});
route('GET', /^\/api\/wallet$/, (req, res) => {
  const s = session(req); if (!s || s.role !== 'customer') return err(res, 401, 'سجّل دخول أولًا');
  J(res, 200, { wallet: money(db.prepare('SELECT wallet FROM users WHERE id=?').get(s.user_id).wallet),
    tx: db.prepare('SELECT * FROM wallet_tx WHERE user_id=? ORDER BY id DESC LIMIT 30').all(s.user_id),
    gift_cards: db.prepare("SELECT code,amount,balance,status FROM codes WHERE user_id=? AND kind='gift' ORDER BY id DESC").all(s.user_id) });
});

route('GET', /^\/api\/notifications$/, (req, res) => {
  const s = session(req); if (!s) return J(res, 200, { notifications: [], unread: 0 });
  const rows = s.role === 'admin' ? db.prepare('SELECT * FROM notifications WHERE admin=1 ORDER BY id DESC LIMIT 50').all()
    : db.prepare('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 50').all(s.user_id);
  J(res, 200, { notifications: rows, unread: rows.filter(n => !n.is_read).length });
});
route('POST', /^\/api\/notifications\/read$/, (req, res) => {
  const s = session(req); if (!s) return err(res, 401, 'سجّل دخول أولًا');
  if (s.role === 'admin') db.prepare('UPDATE notifications SET is_read=1 WHERE admin=1').run();
  else db.prepare('UPDATE notifications SET is_read=1 WHERE user_id=?').run(s.user_id);
  J(res, 200, { ok: true });
});
route('POST', /^\/api\/gift-card\/redeem$/, (req, res, b) => {
  const s = session(req); if (!s || s.role !== 'customer') return err(res, 401, 'سجّل دخول أولًا');
  const code = String(b.code || '').trim().toUpperCase();
  const g = db.prepare("SELECT * FROM codes WHERE code=? AND kind='gift'").get(code);
  if (!g) return err(res, 404, 'بطاقة الهدية غير موجودة');
  if (g.status !== 'active' || g.balance <= 0) return err(res, 409, 'بطاقة الهدية غير مفعّلة أو مستعملة');
  const amt = money(g.balance);
  const claim = db.prepare("UPDATE codes SET balance=0, status='redeemed', user_id=? WHERE id=? AND status='active' AND balance>0").run(s.user_id, g.id);
  if (!claim.changes) return err(res, 409, 'بطاقة الهدية مستعملة');
  db.prepare('UPDATE users SET wallet=wallet+? WHERE id=?').run(amt, s.user_id);
  db.prepare("INSERT INTO wallet_tx(user_id,amount,kind,note) VALUES(?,?,'gift',?)").run(s.user_id, amt, 'بطاقة هدية ' + code);
  notify(s.user_id, 0, 'أُضيفت بطاقة هدية لمحفظتك', `+${amt}`);
  const u = db.prepare('SELECT wallet FROM users WHERE id=?').get(s.user_id);
  J(res, 200, { ok: true, added: amt, wallet: money(u.wallet) });
});

// --- Orders ---
function priceCart(items) {
  let subtotal = 0, count = 0; const lines = [];
  for (const it of items || []) {
    const p = db.prepare('SELECT * FROM products WHERE id=? AND active=1').get(it.id);
    if (!p) throw new Error('منتج غير موجود');
    const qty = Math.max(1, Math.min(99, parseInt(it.qty) || 1));
    if (p.stock < qty) throw new Error(`المخزون لا يكفي: ${p.name}`);
    const price = productOut(p).effective_price;
    lines.push({ id: p.id, name: p.name, price, qty }); subtotal += price * qty; count += qty;
  }
  if (!lines.length) throw new Error('السلة فارغة');
  return { lines, subtotal: money(subtotal), count };
}
route('POST', /^\/api\/coupon$/, (req, res, b) => {
  const c = db.prepare('SELECT * FROM coupons WHERE code=? AND active=1').get(String(b.code || '').trim().toUpperCase());
  if (!c) return err(res, 404, 'الكوبون غير موجود');
  if (c.expires && new Date(c.expires) < new Date()) return err(res, 409, 'الكوبون منتهي');
  if (c.max_uses && c.uses >= c.max_uses) return err(res, 409, 'الكوبون استُعمل بالكامل');
  if (money(b.subtotal) < c.min_total) return err(res, 409, `الحد الأدنى للكوبون ${c.min_total}`);
  J(res, 200, { coupon: c, discount: money(c.kind === 'percent' ? money(b.subtotal) * c.value / 100 : c.value) });
});
route('POST', /^\/api\/orders$/, (req, res, b) => {
  const s = session(req); const userId = s && s.role === 'customer' ? s.user_id : null;
  if (!b.name || !b.phone) return err(res, 400, 'أدخل الاسم ورقم الجوال');
  let cart; try { cart = priceCart(b.items); } catch (e) { return err(res, 400, e.message); }
  let discount = cart.count >= 3 ? money(cart.subtotal * 0.10) : 0; // bundle discount
  let coupon = null;
  if (b.coupon) {
    coupon = db.prepare('SELECT * FROM coupons WHERE code=? AND active=1').get(String(b.coupon).trim().toUpperCase());
    if (coupon && cart.subtotal >= coupon.min_total && (!coupon.max_uses || coupon.uses < coupon.max_uses) && !(coupon.expires && new Date(coupon.expires) < new Date()))
      discount = money(discount + (coupon.kind === 'percent' ? cart.subtotal * coupon.value / 100 : coupon.value));
    else coupon = null;
  }
  let total = money(Math.max(0, cart.subtotal - discount));
  let giftUsed = 0;
  if (b.gift_code) {
    const g = db.prepare("SELECT * FROM codes WHERE code=? AND kind='gift' AND status='active'").get(String(b.gift_code).trim().toUpperCase());
    if (!g || g.balance <= 0) return err(res, 409, 'بطاقة الهدية غير صالحة');
    giftUsed = money(Math.min(g.balance, total));
    db.prepare('UPDATE codes SET balance=balance-?, status=CASE WHEN balance-?<=0 THEN \'redeemed\' ELSE status END WHERE id=?').run(giftUsed, giftUsed, g.id);
    total = money(total - giftUsed);
  }
  let walletPaid = 0;
  if (b.use_wallet && userId && total > 0) {
    const u = db.prepare('SELECT wallet FROM users WHERE id=?').get(userId);
    walletPaid = money(Math.min(u.wallet, total));
    if (walletPaid > 0) { db.prepare('UPDATE users SET wallet=wallet-? WHERE id=?').run(walletPaid, userId); db.prepare("INSERT INTO wallet_tx(user_id,amount,kind,note) VALUES(?,?,'order','دفع من المحفظة')").run(userId, -walletPaid); total = money(total - walletPaid); }
  }
  for (const l of cart.lines) db.prepare('UPDATE products SET stock=stock-? WHERE id=?').run(l.qty, l.id);
  if (coupon) db.prepare('UPDATE coupons SET uses=uses+1 WHERE id=?').run(coupon.id);
  const r = db.prepare('INSERT INTO orders(user_id,name,phone,items,subtotal,discount,total,currency,gift,gift_message,wallet_paid) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
    .run(userId, b.name, b.phone, JSON.stringify(cart.lines), cart.subtotal, discount, total, getSet('currency', 'USD'), b.gift ? 1 : 0, b.gift_message || '', walletPaid);
  const id = Number(r.lastInsertRowid);
  const linesTxt = cart.lines.map(l => `${l.name} × ${l.qty}`).join('، ');
  notify(null, 1, `طلب جديد #${id}`, `${b.name} — ${linesTxt}`); if (userId) notify(userId, 0, `تم تأكيد طلبك #${id}`, linesTxt);
  J(res, 200, { order_id: id, total, discount, whatsapp: getSet('whatsapp'),
    message: `أنا ${b.name}، أكّدت طلبي رقم #${id} من ECO DARK: ${linesTxt}. الإجمالي المتبقي ${total}. رقمي ${b.phone}` });
});
route('GET', /^\/api\/my-orders$/, (req, res, b, q) => {
  const s = session(req);
  let rows = [];
  if (s && s.role === 'customer') rows = db.prepare('SELECT * FROM orders WHERE user_id=? ORDER BY id DESC').all(s.user_id);
  else if (q.get('ids') && q.get('phone')) {
    const ids = q.get('ids').split(',').map(Number).filter(Boolean).slice(0, 50);
    if (ids.length) rows = db.prepare(`SELECT * FROM orders WHERE id IN (${ids.map(() => '?').join(',')}) AND phone=? ORDER BY id DESC`).all(...ids, q.get('phone'));
  }
  J(res, 200, { orders: rows.map(o => ({ ...o, items: JSON.parse(o.items) })) });
});
route('DELETE', /^\/api\/orders\/(\d+)$/, (req, res, b, q, m) => {
  const s = session(req); const o = db.prepare('SELECT * FROM orders WHERE id=?').get(m[1]);
  if (!o) return err(res, 404, 'الطلب غير موجود');
  const isAdmin = s && s.role === 'admin';
  const isOwner = s && s.role === 'customer' && o.user_id === s.user_id;
  const guestOk = !o.user_id && b.phone && b.phone === o.phone;
  if (!isAdmin && !isOwner && !guestOk) return err(res, 403, 'لا يمكنك حذف هذا الطلب');
  if (o.status !== 'completed') for (const l of JSON.parse(o.items)) db.prepare('UPDATE products SET stock=stock+? WHERE id=?').run(l.qty, l.id);
  if (o.wallet_paid > 0 && o.user_id) { db.prepare('UPDATE users SET wallet=wallet+? WHERE id=?').run(o.wallet_paid, o.user_id); db.prepare("INSERT INTO wallet_tx(user_id,amount,kind,note) VALUES(?,?,'refund','استرداد حذف طلب')").run(o.user_id, o.wallet_paid); }
  db.prepare('DELETE FROM orders WHERE id=?').run(o.id); notify(isAdmin ? o.user_id : null, isAdmin ? 0 : 1, `حُذف الطلب #${o.id}`, ''); J(res, 200, { ok: true });
});
route('POST', /^\/api\/reviews$/, (req, res, b) => {
  const s = session(req); if (!s || s.role !== 'customer') return err(res, 401, 'سجّل دخول للتقييم');
  const u = db.prepare('SELECT name FROM users WHERE id=?').get(s.user_id);
  db.prepare('INSERT INTO reviews(product_id,user_id,name,stars,text) VALUES(?,?,?,?,?)').run(b.product_id, s.user_id, u.name, Math.max(1, Math.min(5, b.stars || 5)), b.text || ''); notify(null, 1, 'تقييم جديد', u.name);
  J(res, 200, { ok: true });
});
route('GET', /^\/api\/reviews\/(\d+)$/, (req, res, b, q, m) => J(res, 200, { reviews: db.prepare('SELECT name,stars,text,created_at FROM reviews WHERE product_id=? ORDER BY id DESC LIMIT 50').all(m[1]) }));
route('POST', /^\/api\/stock-alert$/, (req, res, b) => {
  const s = session(req); const contact = b.contact || (s && s.role === 'customer' ? db.prepare('SELECT login FROM users WHERE id=?').get(s.user_id).login : '');
  if (!contact) return err(res, 400, 'أدخل رقمك أو بريدك');
  db.prepare('INSERT OR IGNORE INTO stock_alerts(product_id,user_id,contact) VALUES(?,?,?)').run(b.product_id, s ? s.user_id : null, contact);
  J(res, 200, { ok: true });
});
route('POST', /^\/api\/subscribe$/, (req, res, b) => {
  const s = session(req); if (!s || s.role !== 'customer') return err(res, 401, 'سجّل دخول أولًا');
  const plan = db.prepare('SELECT * FROM plans WHERE id=? AND active=1').get(b.plan_id); if (!plan) return err(res, 404, 'الخطة غير موجودة');
  const u = db.prepare('SELECT wallet FROM users WHERE id=?').get(s.user_id);
  let status = 'pending';
  if (u.wallet >= plan.price) { db.prepare('UPDATE users SET wallet=wallet-? WHERE id=?').run(plan.price, s.user_id); db.prepare("INSERT INTO wallet_tx(user_id,amount,kind,note) VALUES(?,?,'subscription',?)").run(s.user_id, -plan.price, plan.name); status = 'active'; }
  db.prepare('INSERT INTO subscriptions(plan_id,user_id,status) VALUES(?,?,?)').run(plan.id, s.user_id, status); notify(null, 1, 'اشتراك شهري جديد', plan.name);
  J(res, 200, { ok: true, status, whatsapp: getSet('whatsapp'), message: `أنا اشتركت في خطة ${plan.name} في ECO DARK بسعر ${plan.price}` });
});

// --- Admin ---
const adminOnly = (req, res) => { const s = session(req); if (!s || s.role !== 'admin') { err(res, 403, 'دخول الأدمن مطلوب'); return false; } return true; };
route('POST', /^\/api\/admin\/login$/, (req, res, b) => {
  if (!getSet('admin_pass')) return err(res, 503, 'لم تُضبط كلمة مرور الأدمن: ضع ADMIN_PASSWORD في متغيرات البيئة وأعد التشغيل');
  if (!checkPass(b.password || '', getSet('admin_pass'))) return err(res, 401, 'كلمة مرور الأدمن غير صحيحة');
  makeSession(res, null, 'admin'); J(res, 200, { ok: true });
});
route('GET', /^\/api\/admin\/data$/, (req, res) => {
  if (!adminOnly(req, res)) return;
  const sales = d => db.prepare(`SELECT COALESCE(SUM(total),0) t, COUNT(*) c FROM orders WHERE status!='cancelled' AND created_at>=datetime('now','-${d} days')`).get();
  const orderItems = db.prepare('SELECT items FROM orders').all().map(o=>{try{return JSON.parse(o.items)}catch{return[]}});
  const sold={}, pairs={};
  for(const lines of orderItems){ const ids=[...new Set(lines.map(l=>l.id))];
    for(const l of lines) sold[l.id]=(sold[l.id]||0)+l.qty;
    for(const a of ids) for(const b of ids) if(a!==b){ pairs[a]=pairs[a]||{}; pairs[a][b]=(pairs[a][b]||0)+1; } }
  J(res, 200, {
    also_bought: pairs, best_sellers: Object.entries(sold).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([id])=>+id),
    currency: getSet('currency', 'USD'), whatsapp: getSet('whatsapp'),
    products: db.prepare('SELECT * FROM products ORDER BY id DESC').all().map(productOut),
    orders: db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 200').all().map(o => ({ ...o, items: JSON.parse(o.items) })),
    customers: db.prepare('SELECT id,name,login,phone,email,wallet,created_at FROM users ORDER BY id DESC').all(),
    coupons: db.prepare('SELECT * FROM coupons ORDER BY id DESC').all(),
    codes: db.prepare('SELECT * FROM codes ORDER BY id DESC LIMIT 100').all(),
    plans: db.prepare('SELECT * FROM plans ORDER BY id DESC').all(),
    subscriptions: db.prepare('SELECT s.*,p.name plan_name,u.name user_name FROM subscriptions s JOIN plans p ON p.id=s.plan_id JOIN users u ON u.id=s.user_id ORDER BY s.id DESC').all(),
    pending_topups: db.prepare("SELECT t.*,u.name,u.login FROM wallet_tx t JOIN users u ON u.id=t.user_id WHERE t.status='pending' ORDER BY t.id DESC").all(),
    stock_alerts: db.prepare('SELECT a.*,p.name product_name FROM stock_alerts a JOIN products p ON p.id=a.product_id WHERE a.notified=0').all(),
    report: { week: sales(7), month: sales(30), visits: db.prepare('SELECT COUNT(*) c FROM visits').get().c }
  });
});
route('POST', /^\/api\/admin\/product$/, (req, res, b) => {
  if (!adminOnly(req, res)) return;
  const vals = [b.name, b.name_en || '', b.description || '', b.category || 'عام', money(b.price), b.sale_price === '' || b.sale_price == null ? null : money(b.sale_price), b.offer_ends || null, parseInt(b.stock) || 0, b.image || '', b.emoji || '🛍️', b.active === false ? 0 : 1, b.color || '', parseInt(b.sold) || 0];
  if (b.id) { db.prepare('UPDATE products SET name=?,name_en=?,description=?,category=?,price=?,sale_price=?,offer_ends=?,stock=?,image=?,emoji=?,active=?,color=?,sold=? WHERE id=?').run(...vals, b.id);
    if (vals[7] > 0) db.prepare('UPDATE stock_alerts SET notified=1 WHERE product_id=?').run(b.id);
  } else db.prepare('INSERT INTO products(name,name_en,description,category,price,sale_price,offer_ends,stock,image,emoji,active,color,sold) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(...vals);
  J(res, 200, { ok: true });
});
route('DELETE', /^\/api\/admin\/product\/(\d+)$/, (req, res, b, q, m) => { if (!adminOnly(req, res)) return; db.prepare('DELETE FROM products WHERE id=?').run(m[1]); J(res, 200, { ok: true }); });
route('POST', /^\/api\/admin\/order$/, (req, res, b) => {
  if (!adminOnly(req, res)) return;
  if (b.status) db.prepare('UPDATE orders SET status=? WHERE id=?').run(b.status, b.id);
  if (b.note != null) db.prepare('UPDATE orders SET note=? WHERE id=?').run(b.note, b.id);
  const ord = db.prepare('SELECT user_id FROM orders WHERE id=?').get(b.id);
  if (ord && ord.user_id) notify(ord.user_id, 0, `تحديث طلبك #${b.id}`, b.status || b.note || '');
  J(res, 200, { ok: true });
});
route('POST', /^\/api\/admin\/settings$/, (req, res, b) => {
  if (!adminOnly(req, res)) return;
  if (['USD', 'SAR', 'EUR'].includes(b.currency)) setSet('currency', b.currency);
  if (b.whatsapp) setSet('whatsapp', String(b.whatsapp).replace(/\D/g, ''));
  if (b.new_admin_password) { if (b.new_admin_password.length < 8) return err(res, 400, 'كلمة مرور الأدمن 8+ أحرف'); setSet('admin_pass', hashPass(b.new_admin_password)); }
  J(res, 200, { ok: true });
});
route('POST', /^\/api\/admin\/code$/, (req, res, b) => {
  if (!adminOnly(req, res)) return;
  const amt = money(b.amount); if (amt <= 0) return err(res, 400, 'أدخل مبلغًا صحيحًا');
  let code = codeGen(); while (db.prepare('SELECT id FROM codes WHERE code=?').get(code)) code = codeGen();
  db.prepare("INSERT INTO codes(code,kind,amount,balance,status) VALUES(?,?,?,?, 'active')").run(code, b.kind === 'gift' ? 'gift' : 'topup', amt, amt);
  J(res, 200, { ok: true, code, amount: amt });
});
route('POST', /^\/api\/admin\/approve-topup$/, (req, res, b) => {
  if (!adminOnly(req, res)) return;
  const t = db.prepare("SELECT * FROM wallet_tx WHERE id=? AND status='pending'").get(b.id); if (!t) return err(res, 404, 'الطلب غير موجود');
  if (b.approve) { db.prepare('UPDATE users SET wallet=wallet+? WHERE id=?').run(t.amount, t.user_id); db.prepare("UPDATE wallet_tx SET status='done' WHERE id=?").run(t.id); }
  else db.prepare("UPDATE wallet_tx SET status='rejected' WHERE id=?").run(t.id);
  notify(t.user_id, 0, b.approve ? 'تم تأكيد شحن محفظتك' : 'رُفض طلب شحن المحفظة', String(t.amount));
  J(res, 200, { ok: true });
});
route('POST', /^\/api\/admin\/activate-gift$/, (req, res, b) => { if (!adminOnly(req, res)) return; db.prepare("UPDATE codes SET status='active' WHERE id=? AND kind='gift'").run(b.id); J(res, 200, { ok: true }); });
route('POST', /^\/api\/admin\/wallet-adjust$/, (req, res, b) => {
  if (!adminOnly(req, res)) return; const amt = money(b.amount);
  db.prepare('UPDATE users SET wallet=wallet+? WHERE id=?').run(amt, b.user_id);
  db.prepare("INSERT INTO wallet_tx(user_id,amount,kind,note) VALUES(?,?,'admin',?)").run(b.user_id, amt, b.note || 'إضافة من الأدمن'); notify(b.user_id, 0, 'أضاف الأدمن رصيدًا لمحفظتك', String(amt));
  J(res, 200, { ok: true });
});
route('POST', /^\/api\/admin\/coupon$/, (req, res, b) => {
  if (!adminOnly(req, res)) return;
  try { db.prepare('INSERT INTO coupons(code,kind,value,min_total,max_uses,expires) VALUES(?,?,?,?,?,?)').run(String(b.code).trim().toUpperCase(), b.kind === 'amount' ? 'amount' : 'percent', money(b.value), money(b.min_total), parseInt(b.max_uses) || 0, b.expires || null); }
  catch { return err(res, 409, 'الكوبون موجود مسبقًا'); }
  J(res, 200, { ok: true });
});
route('DELETE', /^\/api\/admin\/coupon\/(\d+)$/, (req, res, b, q, m) => { if (!adminOnly(req, res)) return; db.prepare('DELETE FROM coupons WHERE id=?').run(m[1]); J(res, 200, { ok: true }); });
route('POST', /^\/api\/admin\/plan$/, (req, res, b) => {
  if (!adminOnly(req, res)) return;
  if (b.id) db.prepare('UPDATE plans SET name=?,description=?,price=?,items=?,active=? WHERE id=?').run(b.name, b.description || '', money(b.price), b.items || '', b.active === false ? 0 : 1, b.id);
  else db.prepare('INSERT INTO plans(name,description,price,items) VALUES(?,?,?,?)').run(b.name, b.description || '', money(b.price), b.items || '');
  J(res, 200, { ok: true });
});
route('DELETE', /^\/api\/admin\/plan\/(\d+)$/, (req, res, b, q, m) => { if (!adminOnly(req, res)) return; db.prepare('DELETE FROM plans WHERE id=?').run(m[1]); J(res, 200, { ok: true }); });
route('POST', /^\/api\/admin\/subscription$/, (req, res, b) => { if (!adminOnly(req, res)) return; db.prepare('UPDATE subscriptions SET status=? WHERE id=?').run(b.status, b.id); J(res, 200, { ok: true }); });

// --- Static + server ---
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/api/')) {
    let raw = ''; req.on('data', c => { raw += c; if (raw.length > 2e6) req.destroy(); });
    req.on('end', () => {
      let b = {}; try { b = raw ? JSON.parse(raw) : {}; } catch { return err(res, 400, 'بيانات غير صالحة'); }
      for (const r of routes) { const m = url.pathname.match(r.re); if (m && r.method === req.method) { try { return r.fn(req, res, b, url.searchParams, m); } catch (e) { console.error(e); return err(res, 500, 'خطأ في الخادم'); } } }
      err(res, 404, 'غير موجود');
    });
    return;
  }
  let file = url.pathname === '/' ? '/index.html' : url.pathname;
  const fp = path.join(__dirname, 'public', path.normalize(file).replace(/^(\.\.[/\\])+/, ''));
  fs.readFile(fp, (e, data) => {
    if (e) { // SPA fallback
      return fs.readFile(path.join(__dirname, 'public', 'index.html'), (e2, d2) => { res.writeHead(200, { 'Content-Type': MIME['.html'] }); res.end(d2); });
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream', 'Cache-Control': file.includes('assets') ? 'public,max-age=604800' : 'no-cache' });
    res.end(data);
  });
});
server.listen(PORT, () => console.log(`ECO DARK running on http://localhost:${PORT}`));
