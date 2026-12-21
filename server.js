// BXL Official by Nyxel - versi Vercel + Upstash Redis
const fs = require('fs'), path = require('path'), crypto = require('crypto');

function env(suffix) {
  const k = Object.keys(process.env).find(n => n.endsWith(suffix) && !n.includes('READ_ONLY'));
  return k && process.env[k];
}
async function redis(...cmd) {
  const url = env('KV_REST_API_URL') || env('UPSTASH_REDIS_REST_URL');
  const token = env('KV_REST_API_TOKEN') || env('UPSTASH_REDIS_REST_TOKEN');
  if (!url || !token) fail('Database belum tersambung. Tambahkan Upstash Redis di Vercel lalu Redeploy.', 503);
  const r = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: JSON.stringify(cmd) });
  const d = await r.json();
  if (d.error) throw new Error(d.error);
  return d.result;
}
let cache = null;
async function load() {
  let rev = (await redis('GET', 'bxl:rev')) || '0';
  if (!cache || cache.rev !== rev) {
    let [raw, r] = await redis('MGET', 'bxl:db', 'bxl:rev');
    if (!raw) {
      await redis('SET', 'bxl:db', fs.readFileSync(path.join(__dirname, 'seed.json'), 'utf8'), 'NX');
      [raw, r] = await redis('MGET', 'bxl:db', 'bxl:rev');
    }
    cache = { raw, rev: r || '0' };
  }
  const db = JSON.parse(cache.raw);
  migrate(db);
  return { db, rev: cache.rev };
}
// simpan hanya kalau belum diubah orang lain (mencegah kode dipakai dua kali)
const CAS = "if (redis.call('GET',KEYS[2]) or '0')==ARGV[1] then redis.call('SET',KEYS[1],ARGV[2]) redis.call('INCR',KEYS[2]) return 1 end return 0";

const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const fail = (msg, status = 400, limit) => { throw Object.assign(new Error(msg), { status, limit }); };
const norm = c => String(c || '').replace(/\s/g, '').toUpperCase();
const rid = () => crypto.randomBytes(16).toString('hex');
const whole = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const text = (s, n) => String(s || '').trim().slice(0, n);
const today = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);   // tanggal WIB
const BONUS = 200;
const OWNER_HASH = '5406e4da7c6665c0bac5339ecb203d97:d19e5270f12303a1f21aaf74ac032ceaad9a2ceea963c8c13344e08d6c9436c0';
const NAMES = 'AlyaMoon NaylaCute CitraGlow ZeeLuna PutriVibes NadiaStar AurelSky SalsaDream KeyshaX DindaBloom NazwaQueen ShaniaLove MelatiCloud VinaSweet AnindyaRose SyifaMoon CacaLuv LiviaStar TiaraGlow NabilaSky KaylaDream AishaVibes BellaSun NayraCute RaraMoon ZahraBloom MeyshaX LunaAngel DheaStar SellyGlow AmiraCloud NauraLove KeishaRose FiraDream AlyaVibes NisaMoon TasyaCute VanyaSky MilaBloom CelineStar RizkyX FarelMoon DimasSky RafiGlow ArkanVibes RizalStar FahriX DaffaCloud RevanDream AlvinZone RakaStorm BimaKnight ZidanMoon RendySky AditVibes FarhanX RianGlow IlhamStar GilangZone RaflyDream AldoCloud NaufalX KevinStorm BagasMoon DioKnight RanggaSky FikriGlow AryaVibes RizwanStar HafizZone DavinX RenoCloud AkbarDream YudaStorm RafaelMoon FathanSky RobbyGlow EvanStar DickyZone AmmarX AdrianX FarelZ RizkyNova DavinSky AlvaroX Rafzan DimasVex Aldrian FathanZ ReyhanX Zayden Arsenio RafkaMoon Naufan RanggaX KeanuSky Bastian Rizvan Elvano Fahreza Ravindra DaffaZ Alfaro ZidanX RendyNova Aksara Fikran RayyanX Erlangga VinoSky'.split(' ');
const hashPw = (pw, salt = rid()) => salt + ':' + crypto.scryptSync(pw, salt, 32).toString('hex');
const checkPw = (pw, stored) => crypto.timingSafeEqual(Buffer.from(hashPw(pw, stored.split(':')[0])), Buffer.from(stored));

function migrate(db) {
  if (!db.accounts) {
    db.accounts = {};
    for (const name of NAMES) db.accounts[name.toLowerCase()] = { name, points: crypto.randomInt(5, 181) * 10, bonus: true };
    db.accounts.nyxel = { name: 'Nyxel', points: 0, owner: true, pass: OWNER_HASH };
    db.top = ['', '', ''];
    db.dirty = true;
  }
  // lupa/ganti HP owner: isi OWNER_RESET di Vercel dengan kata apa saja yang baru
  const reset = process.env.OWNER_RESET;
  if (reset && db.ownerReset !== reset) {
    const o = Object.values(db.accounts).find(a => a.owner);
    delete o.dev; delete o.sess; delete o.req;
    db.ownerReset = reset; db.dirty = true;
  }
}

const getName = n => String(n || '').trim();
const find = (db, n) => { const k = getName(n).toLowerCase(); return Object.prototype.hasOwnProperty.call(db.accounts, k) ? db.accounts[k] : null; };
const devHash = req => {
  const d = String(req.headers['x-device'] || '');
  if (!/^[a-f0-9]{32}$/.test(d)) fail('Perangkat tidak dikenali, muat ulang halaman.');
  return sha(d);
};
function auth(req, db) {
  const [k, t] = String(req.headers['x-session'] || '').split(':');
  const a = k && t && find(db, k);
  if (!a || !a.sess || a.sess !== sha(t) || a.dev !== devHash(req)) fail('Silakan login dulu.', 401);
  return [a.name.toLowerCase(), a];
}
function owner(req, db) {
  const [, a] = auth(req, db);
  if (!a.owner) fail('Khusus owner.', 403);
}
function signIn(db, a, dev) {
  const token = rid();
  a.dev = dev; a.sess = sha(token); delete a.req;
  db.dirty = true;
  return { session: a.name.toLowerCase() + ':' + token };
}
function board(db) {
  const all = Object.values(db.accounts).filter(a => !a.owner).sort((x, y) => y.points - x.points || x.name.localeCompare(y.name));
  const picked = db.top.map(k => k && all.find(a => a.name.toLowerCase() === k));
  const rest = all.filter(a => !picked.includes(a));
  const ranked = [0, 1, 2].map(i => picked[i] || rest.shift()).filter(Boolean).concat(rest);
  return ranked.map(a => ({ name: a.name, points: a.points }));
}
const me = (db, k) => {
  const a = db.accounts[k];
  return {
    name: a.name, owner: !!a.owner, points: a.points,
    orders: db.orders.filter(o => o.user === k).slice(-30).reverse().map(({ user, req, ...o }) => o),
    request: a.req && a.req.status === 'wait' && a.req.exp > Date.now() ? { id: a.req.id, agent: a.req.agent } : null
  };
};
function image(v, old, files) {
  if (!v) return old || '';
  if (v === old) return old;
  const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(v);
  if (!m) fail('Gambar tidak valid');
  const name = crypto.randomBytes(8).toString('hex') + '.' + m[1];
  files.push([name, m[2]]);
  return 'api/img?id=' + name;
}
function newName(db, raw) {
  const name = getName(raw);
  if (!/^[A-Za-z0-9_]{3,20}$/.test(name)) fail('Nama 3-20 huruf/angka tanpa spasi.');
  return name;
}

const api = {
  'POST /api/register'(req, body, files, db) {
    const name = newName(db, body.name), pw = String(body.password || '');
    if (pw.length < 6 || pw.length > 72) fail('Password minimal 6 karakter.');
    let a = find(db, name);
    if (a && (a.pass || a.owner)) fail('Nama sudah dipakai. Tekan Login.');
    if (!a) a = db.accounts[name.toLowerCase()] = { name, points: 0 };
    // poin dari website versi lama di HP ini ikut dipindah
    const old = /^[a-f0-9]{32}$/.test(body.old || '') && db.users && db.users[sha(body.old)];
    if (old) { a.points += old.points; delete db.users[sha(body.old)]; }
    a.pass = hashPw(pw);
    return signIn(db, a, devHash(req));
  },
  'POST /api/login'(req, body, files, db) {
    const a = find(db, body.name), pw = String(body.password || '').slice(0, 72);
    if (a && !a.pass) fail('Nama ini belum punya password. Tekan Daftar.');
    if (!a || !checkPw(pw, a.pass)) fail('Nama atau password salah.', 400, 'l');
    const dev = devHash(req);
    if (!a.dev || a.dev === dev) return signIn(db, a, dev);
    a.req = { id: rid(), dev, status: 'wait', exp: Date.now() + 180e3, agent: text(req.headers['user-agent'], 90) };
    db.dirty = true;
    return { pending: a.req.id };
  },
  'POST /api/login-check'(req, body, files, db) {
    const a = find(db, body.name), r = a && a.req, dev = devHash(req);
    if (!r || r.id !== body.id || r.dev !== dev || r.exp < Date.now()) fail('Permintaan login kedaluwarsa. Login ditolak.');
    if (r.status === 'no') fail('Login ditolak oleh pemilik akun.');
    return r.status === 'ok' ? signIn(db, a, dev) : { wait: true };
  },
  'POST /api/approve'(req, body, files, db) {
    const [, a] = auth(req, db);
    if (!a.req || a.req.id !== body.id || a.req.exp < Date.now()) fail('Permintaan sudah kedaluwarsa.');
    a.req.status = body.ok === true ? 'ok' : 'no';
    db.dirty = true;
    return {};
  },
  'GET /api/state'(req, body, files, db) {
    const [k, a] = auth(req, db);
    let bonus = 0;
    if (a.bonus && a.lastBonus !== today()) { a.lastBonus = today(); a.points += bonus = BONUS; db.dirty = true; }
    return { v: db.v, settings: db.settings, products: db.products, me: me(db, k), board: board(db), bonus };
  },
  'POST /api/redeem'(req, body, files, db) {
    const [k, a] = auth(req, db);
    const code = db.codes.find(c => c.h === sha(norm(body.code)));
    if (!code) fail('Kode tidak valid', 400, 'r');
    if (code.used.includes(k) || code.used.length >= code.max) fail('Kode ini sudah terpakai');
    a.points += code.points;
    code.used.push(k);
    db.dirty = true;
    return { added: code.points, me: me(db, k) };
  },
  'POST /api/buy'(req, body, files, db) {
    const [k, a] = auth(req, db);
    const reqId = text(body.reqId, 40);
    if (!reqId) fail('Permintaan tidak valid');
    const before = db.orders.find(o => o.user === k && o.req === reqId);
    if (before) return { order: before.id, me: me(db, k), wa: db.settings.wa };
    const p = db.products.find(x => x.id === body.productId);
    const v = p && p.variants[body.variant];
    if (!v) fail('Produk tidak ditemukan');
    if (p.sold) fail('Stok habis');
    const price = Math.round(v.price * (100 - p.discount) / 100);
    if (price !== body.price) fail('Harga baru saja berubah, cek lagi.');
    if (a.points < price) fail('Poin tidak cukup');
    a.points -= price;
    const order = { id: 'BXL-' + crypto.randomBytes(4).toString('hex').toUpperCase(), user: k, req: reqId,
      buyer: a.name, name: p.name + (p.variants.length > 1 ? ' (' + v.name + ')' : ''), price, date: Date.now() };
    db.orders.push(order);
    db.dirty = true;
    return { order: order.id, me: me(db, k), wa: db.settings.wa };
  },
  'GET /api/owner/data'(req, body, files, db) {
    owner(req, db);
    return {
      codes: db.codes.filter(c => !c.seed).slice(-100).reverse().map(c => ({ id: c.h, label: c.label, points: c.points, used: c.used.length, max: c.max })),
      seedLeft: db.codes.filter(c => c.seed && !c.used.length).length,
      orders: db.orders.slice(-50).reverse().map(({ user, req, ...o }) => o),
      top: db.top,
      users: Object.entries(db.accounts).filter(([, a]) => !a.owner).map(([key, a]) => ({ key, name: a.name, points: a.points, registered: !!a.pass, bonus: !!a.bonus })).sort((x, y) => x.name.localeCompare(y.name))
    };
  },
  'POST /api/owner/code'(req, body, files, db) {
    owner(req, db);
    const count = body.count || 1, custom = norm(body.code);
    if (!whole(count, 1, 20)) fail('Jumlah kode 1 sampai 20');
    if (custom && count > 1) fail('Kode manual hanya untuk 1 kode. Kosongkan untuk banyak kode.');
    if (custom && (custom.length < 8 || custom.length > 40)) fail('Kode harus 8 sampai 40 karakter');
    if (!whole(body.points, 1, 1e7)) fail('Poin harus angka lebih dari 0');
    if (!whole(body.max, 1, 1e5)) fail('Jumlah pemakai minimal 1');
    const codes = [];
    for (let i = 0; i < count; i++) {
      const c = custom || 'SALDO-' + Array.from({ length: 10 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[crypto.randomInt(32)]).join('');
      if (db.codes.some(x => x.h === sha(c))) fail('Kode itu sudah pernah ada');
      db.codes.push({ h: sha(c), points: body.points, max: body.max, used: [], label: c.slice(0, 3) + '****' + c.slice(-3) });
      codes.push(c);
    }
    db.dirty = true;
    return { codes };
  },
  'POST /api/owner/code-delete'(req, body, files, db) {
    owner(req, db);
    const c = db.codes.find(x => x.h === body.id && !x.seed);
    if (c && c.max) { c.max = 0; c.label += ' (nonaktif)'; db.dirty = true; }
    return {};
  },
  'POST /api/owner/top'(req, body, files, db) {
    owner(req, db);
    const top = [0, 1, 2].map(i => {
      const n = getName((body.top || [])[i]);
      if (!n) return '';
      const a = find(db, n);
      if (!a || a.owner) fail('Nama "' + n + '" tidak ada di daftar pengguna.');
      return n.toLowerCase();
    });
    const filled = top.filter(Boolean);
    if (new Set(filled).size !== filled.length) fail('Satu nama tidak boleh di dua posisi.');
    db.top = top; db.dirty = true;
    return {};
  },
  'POST /api/owner/user'(req, body, files, db) {
    owner(req, db);
    const key = getName(body.key).toLowerCase(), a = find(db, key);
    if (!a || a.owner) fail('Pengguna tidak ditemukan');
    const name = newName(db, body.name), nk = name.toLowerCase();
    if (!whole(body.points, 0, 1e9)) fail('Poin tidak valid');
    if (nk !== key && find(db, nk)) fail('Nama itu sudah dipakai');
    a.name = name; a.points = body.points;
    if (body.release) { delete a.pass; delete a.dev; delete a.sess; delete a.req; }
    if (nk !== key) {
      db.accounts[nk] = a; delete db.accounts[key]; delete a.sess;
      db.orders.forEach(o => { if (o.user === key) o.user = nk; });
      db.codes.forEach(c => { c.used = c.used.map(u => u === key ? nk : u); });
      db.top = db.top.map(t => t === key ? nk : t);
    }
    db.dirty = true;
    return {};
  },
  'POST /api/owner/product'(req, body, files, db) {
    owner(req, db);
    const old = db.products.find(x => x.id === body.id);
    const name = text(body.name, 60);
    if (!name) fail('Nama produk wajib diisi');
    const variants = (Array.isArray(body.variants) ? body.variants : []).map(v => ({ name: text(v.name, 40), price: v.price }));
    if (!variants.length || !variants.every(v => whole(v.price, 1, 1e8))) fail('Harga harus angka lebih dari 0');
    if (!whole(body.discount, 0, 99)) fail('Diskon harus 0 sampai 99');
    const img = image(body.img, old && old.img, files);
    if (!img) fail('Pilih foto produk');
    const p = { id: old ? old.id : 'p' + Date.now(), name, variants, discount: body.discount, badge: text(body.badge, 16), desc: text(body.desc, 200), sold: !!body.sold, img };
    if (old) Object.assign(old, p); else db.products.push(p);
    db.v++; db.dirty = true;
    return {};
  },
  'POST /api/owner/product-delete'(req, body, files, db) {
    owner(req, db);
    db.products = db.products.filter(x => x.id !== body.id);
    db.v++; db.dirty = true;
    return {};
  },
  'POST /api/owner/settings'(req, body, files, db) {
    owner(req, db);
    const s = db.settings;
    const wa = String(body.wa || '').replace(/\D/g, '').replace(/^0/, '62');
    if (wa.length < 9 || wa.length > 16) fail('Nomor WhatsApp tidak valid');
    if (!/^#[0-9a-f]{6}$/i.test(body.bgColor)) fail('Warna tidak valid');
    s.bgImage = body.removeImage ? '' : body.bgImage ? image(body.bgImage, s.bgImage, files) : s.bgImage;
    s.wa = wa; s.bgColor = body.bgColor;
    db.v++; db.dirty = true;
    return {};
  }
};

async function run(req, body, route) {
  const fn = api[req.method + ' /api/' + route];
  if (!fn) fail('Tidak ditemukan', 404);
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const limits = { redeem: ['r', 8], login: ['l', 8], register: ['g', 6] }[route];
  const key = limits && 'bxl:salah:' + limits[0] + ':' + ip;
  if (key && Number(await redis('GET', key)) >= limits[1]) fail('Terlalu banyak salah. Tunggu 1 menit.', 429);
  try {
    for (let i = 0; i < 12; i++) {
      const { db, rev } = await load(), files = [];
      const out = fn(req, body, files, db);
      if (route === 'register') await redis('INCR', key), await redis('EXPIRE', key, 600);
      if (!db.dirty) return out;
      delete db.dirty;
      for (const [name, data] of files) await redis('SET', 'bxl:img:' + name, data);
      if (await redis('EVAL', CAS, 2, 'bxl:db', 'bxl:rev', rev, JSON.stringify(db))) return out;
      await new Promise(ok => setTimeout(ok, 30 + Math.random() * 120 * (i + 1)));
    }
    fail('Server sedang ramai, coba lagi.', 503);
  } catch (e) {
    if (e.limit) { await redis('INCR', key); await redis('EXPIRE', key, 60); }
    throw e;
  }
}

async function readBody(req) {
  let b = req.body;
  if (b === undefined) {
    const chunks = []; for await (const c of req) chunks.push(c);
    b = Buffer.concat(chunks);
  }
  if (Buffer.isBuffer(b)) b = b.toString();
  if (typeof b === 'string') b = b ? JSON.parse(b) : {};
  return b || {};
}
const TYPES = { html: 'text/html; charset=utf-8', png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' };
const STATIC = ['index.html', 'logo.png', 'confes.webp', 'jpm.webp', 'bxl.webp', 'chisa.webp'];
function send(res, status, type, body, cache) {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' });
  res.end(body);
}

module.exports = async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname.startsWith('/api/')) {
      const route = url.pathname.slice(5);
      if (route === 'img') {
        const id = url.searchParams.get('id') || '';
        const data = /^[a-f0-9]{16}\.(png|jpeg|webp)$/.test(id) && await redis('GET', 'bxl:img:' + id);
        if (!data) fail('Tidak ditemukan', 404);
        return send(res, 200, TYPES[id.split('.')[1]], Buffer.from(data, 'base64'), 'public, max-age=31536000, s-maxage=31536000');
      }
      const out = await run(req, req.method === 'POST' ? await readBody(req) : {}, route);
      return send(res, 200, 'application/json', JSON.stringify(out), 'no-store');
    }
    const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    if (!STATIC.includes(name)) return send(res, 404, 'text/plain', 'Tidak ditemukan', 'no-store');
    return send(res, 200, TYPES[name.split('.')[1]], fs.readFileSync(path.join(__dirname, name)), name === 'index.html' ? 'no-cache' : 'public, max-age=86400');
  } catch (e) {
    if (!e.status) console.error(e);
    send(res, e.status || 500, 'application/json', JSON.stringify({ error: e.status ? e.message : 'Server bermasalah, coba lagi.' }), 'no-store');
  }
};
