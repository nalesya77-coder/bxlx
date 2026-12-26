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
  let [rev0, seen] = await redis('MGET', 'bxl:rev', 'bxl:owner:seen');
  let rev = rev0 || '0';
  if (!cache || cache.rev !== rev) {
    let [raw, r] = await redis('MGET', 'bxl:db', 'bxl:rev');
    if (!raw) {
      let seed; try { seed = fs.readFileSync(path.join(__dirname, 'seed.json'), 'utf8'); } catch { fail('Data awal belum ada.', 503); }
      await redis('SET', 'bxl:db', seed, 'NX');
      [raw, r] = await redis('MGET', 'bxl:db', 'bxl:rev');
    }
    cache = { raw, rev: r || '0' };
  }
  const db = JSON.parse(cache.raw);
  db.ownerSeen = Number(seen) || 0;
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
const OWNER_HASH = '0e3271341d6af20f0cb5cacb8b9c9eb5:89dab1502fa95bb007d7a14245d501cd41b24e4d0b249cdcb9a5e068434780fc';
const CO_HASH = '3b63d935d648941b7d34cf21e6540bb1:6c049b3bf68bfec85b9e66116f6c86afd28c5334fb6f0d9bc98cacd5b97dadb4';
const NAMES = 'AlyaMoon NaylaCute CitraGlow ZeeLuna PutriVibes NadiaStar AurelSky SalsaDream KeyshaX DindaBloom NazwaQueen ShaniaLove MelatiCloud VinaSweet AnindyaRose SyifaMoon CacaLuv LiviaStar TiaraGlow NabilaSky KaylaDream AishaVibes BellaSun NayraCute RaraMoon ZahraBloom MeyshaX LunaAngel DheaStar SellyGlow AmiraCloud NauraLove KeishaRose FiraDream AlyaVibes NisaMoon TasyaCute VanyaSky MilaBloom CelineStar RizkyX FarelMoon DimasSky RafiGlow ArkanVibes RizalStar FahriX DaffaCloud RevanDream AlvinZone RakaStorm BimaKnight ZidanMoon RendySky AditVibes FarhanX RianGlow IlhamStar GilangZone RaflyDream AldoCloud NaufalX KevinStorm BagasMoon DioKnight RanggaSky FikriGlow AryaVibes RizwanStar HafizZone DavinX RenoCloud AkbarDream YudaStorm RafaelMoon FathanSky RobbyGlow EvanStar DickyZone AmmarX AdrianX FarelZ RizkyNova DavinSky AlvaroX Rafzan DimasVex Aldrian FathanZ ReyhanX Zayden Arsenio RafkaMoon Naufan RanggaX KeanuSky Bastian Rizvan Elvano Fahreza Ravindra DaffaZ Alfaro ZidanX RendyNova Aksara Fikran RayyanX Erlangga VinoSky'.split(' ');
const NAMES2 = 'Alesha Keynara Vellina Zhafira Nayomi Calista Elzara Meisya Arunika Ceylina Davina Azkira Felisha Keisya Alverina Syakila Narelle Zeline Aurelka Vania Clarissa Naylani Jeslyn Elvara Shanum Kirana Velicia Azalea Renata Queenza Meliora Alzena Cintara Naresha Veloura Kireina Adelia Zivana Lareina Aneska Yovita Kaluna Elnara Sereina Marcellia Zafrina Keysha Aluna Veyra Nasywa Clarine Elvina Jovanka Nindya Arlena Zerlina Maureen Felicia Kaylani Shavira Aurelia Luvina Anindita Keziah Yumna Lavanya Cessia Nauriel Alisha Zaylina Miranti Valeska Renesmee Kalista Syelina Elora Nayara Jovita Azzura Melinda Zafelia Kayrina Savina Lestari Arzella Nayela Vionna Seraphina Althea Zivella Keandra Mavira Liora Anzella Velina Syakira Evania Caleya Raline Azmira Ravel Zayden Alvaro Keanu Daryan Veyron Rafandra Elvano Zhafran Kenzie Arsenio Davrel Naufal Reyvanno Althaf Jovian Zayyan Kaizar Ravindra Elzian Farel Naren Vianzo Adriel Zavian Kalandra Rasyid Aksara Jefran Alfariz Kenzo Rayden Denzel Arvian Zevran Mahendra Rendra Azriel Gavriel Fathir Kaivan Zayriel Erlangga Revano Nazzar Althario Bimantara Reyhan Davian Arjuna Kairan Varel Zidan Rafka Elvano Yudhistira Faizal Jovarel Alzaki Raynald Daffa Zayrul Kavin Rasyan Nandito Arshaka Vino Zevano Fakhri Almer Rafzan Keivan Zulfikar Renzo Adhitya Jovan Arkan Farelino Gavino Naufan Zayrendra Kalvin Ravelio Elgan Farrel Azka Reynaldo Damar Alviano Zefanya Raka Kaysan Vardhan Jefri Arzaki Nizam Davero Rasyaka Elvanoir Zaykiel'.split(' ');
const ASK_LIMIT = 5;
// ===== CS otomatis: menjawab dari data produk, tanpa menunggu owner =====
const rupiah = n => Number(n).toLocaleString('id-ID');
const finalPrice = (p, v) => Math.round(v.price * (100 - (p.discount || 0)) / 100);
const prices = p => p.variants.map(v => (v.name ? v.name + ': ' : '') + rupiah(finalPrice(p, v)) + ' poin').join(', ');
const stockText = p => {
  if (p.launchAt && p.launchAt > Date.now()) return 'belum dirilis, rilis ' + new Date(p.launchAt + 7 * 3600e3).toISOString().replace('T', ' ').slice(0, 16) + ' WIB';
  if (p.sold || p.stock === 0) return 'sedang habis';
  return p.stock == null ? 'tersedia' : 'tersedia, sisa ' + p.stock;
};
function autoAnswer(db, msg, selId) {
  const t = ' ' + String(msg).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ') + ' ';
  const has = (...w) => w.some(x => t.includes(' ' + x));
  const prods = db.products;
  let p = prods.find(x => x.id === selId);
  if (!p) p = prods.find(x => x.name.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).some(w => w.length >= 3 && !['bot', 'official', 'auto', 'premium', 'produk', 'contoh'].includes(w) && t.includes(' ' + w)));
  const wa = db.settings.wa;
  const all = () => prods.map(x => '• ' + x.name + ' (' + prices(x) + ') - ' + stockText(x)).join('\n');
  const contact = wa ? '\n\nButuh bantuan langsung? Hubungi admin lewat WhatsApp wa.me/' + wa + '.' : '';
  if (has('terima kasih', 'makasih', 'thanks', 'thx', 'tengkyu')) return 'Sama-sama! Kalau masih ada yang ingin ditanyakan, tulis saja di sini.';
  if (has('cara beli', 'beli', 'order', 'pesan', 'bayar', 'checkout', 'transaksi')) return 'Cara beli:\n1. Login ke akunmu.\n2. Pastikan poinmu cukup (kalau kurang, tukar kode di menu Tukar Kode).\n3. Pilih produk, tekan Beli, lalu konfirmasi.\n4. Poin terpotong otomatis dan kamu diarahkan ke WhatsApp admin untuk proses bot.' + (p ? '\n\n' + p.name + ' harganya ' + prices(p) + ' (' + stockText(p) + ').' : '');
  if (has('tukar', 'redeem', 'kode', 'dapat poin', 'cara dapat', 'isi poin', 'top up', 'topup', 'saldo')) return 'Cara dapat poin: masukkan kode di menu Tukar Kode, lalu poin langsung masuk ke akunmu. Satu kode hanya bisa dipakai sekali. Kode didapat dari admin atau dari game di bot WhatsApp (perintah .tukarkodesaldo).';
  if (has('diskon', 'promo', 'potongan', 'murah')) { const d = prods.filter(x => x.discount > 0); return d.length ? 'Produk yang sedang diskon:\n' + d.map(x => '• ' + x.name + ' -' + x.discount + '% (' + prices(x) + ')').join('\n') : 'Saat ini belum ada produk yang diskon. Pantau terus ya!'; }
  if (has('harga', 'berapa', 'biaya', 'price', 'poinnya', 'tarif')) return p ? p.name + ' harganya ' + prices(p) + (p.discount ? ' (sudah diskon ' + p.discount + '%)' : '') + '.' : 'Daftar harga:\n' + all();
  if (has('stok', 'stock', 'ready', 'tersedia', 'habis', 'sisa', 'kosong')) return p ? p.name + ' ' + stockText(p) + '.' : 'Status produk:\n' + all();
  if (has('rilis', 'launch', 'kapan', 'segera')) { const s = p ? [p] : prods.filter(x => x.launchAt && x.launchAt > Date.now()); return s.length ? s.map(x => x.name + ' ' + stockText(x) + '.').join('\n') : 'Semua produk yang tampil sudah bisa dibeli.'; }
  if (has('fitur', 'fungsi', 'bisa apa', 'apa itu', 'apa aja', 'apa saja', 'spesifikasi', 'deskripsi', 'jelaskan', 'detail', 'jelasin')) return p ? p.name + ': ' + p.desc + '\nHarga: ' + prices(p) + ' (' + stockText(p) + ').' : 'Produk kami:\n' + prods.map(x => '• ' + x.name + ': ' + x.desc).join('\n');
  if (has('login', 'masuk', 'device', 'perangkat', 'hp lain', 'ganti hp', 'akun', 'password', 'lupa')) return 'Satu akun hanya bisa aktif di satu HP. Kalau login dari HP lain, akun lama akan menerima permintaan persetujuan; setujui dari HP utama. Kalau HP utama hilang atau lupa password, hubungi admin.' + contact;
  if (has('admin', 'kontak', 'hubungi', 'nomor', 'whatsapp', 'wa ')) return 'Admin bisa dihubungi lewat WhatsApp.' + contact;
  if (has('garansi', 'refund', 'kembali', 'error', 'gagal', 'tidak masuk', 'masalah', 'rusak', 'bug')) return 'Maaf atas kendalanya. Kirim bukti dan ID pesananmu (ada di menu Profil) ke admin supaya dicek.' + contact;
  if (p) return p.name + ': ' + p.desc + '\nHarga: ' + prices(p) + ' (' + stockText(p) + ').' + '\n\nAda pertanyaan lain soal produk ini? Tulis saja.' + contact;
  if (has('halo', 'hai', 'hi ', 'hello', 'p ', 'permisi', 'assalamualaikum', 'selamat')) return 'Halo! Aku CS otomatis BXL Official. Tanyakan soal harga, stok, fitur, cara beli, atau cara tukar kode.\n\n' + all();
  return 'Aku CS otomatis BXL Official. Ini ringkasan produk kami:\n' + all() + '\n\nCoba tanya soal harga, stok, fitur, cara beli, atau tukar kode. Kalau butuh bantuan lain:' + (wa ? ' hubungi admin di wa.me/' + wa + '.' : ' hubungi admin.');
}

const closedInfo = db => { const c = db.settings.closed; return c && c.on && (!c.until || c.until > Date.now()) ? { title: c.title, text: c.text, until: c.until || 0 } : null; };
const lockInfo = db => { const l = db.settings.lock; return l && l.on && (l.title || l.text) ? { id: l.id, title: l.title, text: l.text } : null; };
const blocked = (db, a) => { if (!a.owner && closedInfo(db)) fail('Website sedang ditutup sementara.', 503); };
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
  if (!db.questions) { db.questions = []; db.dirty = true; }
  // skor leaderboard = total poin yang pernah didapat; belanja tidak menguranginya
  if (!db.totalDone) {
    const spent = {};
    for (const o of db.orders || []) spent[o.user] = (spent[o.user] || 0) + (o.price || 0);
    for (const [k, a] of Object.entries(db.accounts)) if (a.total === undefined) a.total = a.points + (spent[k] || 0);
    db.totalDone = true; db.dirty = true;
  }
  if (!db.names2) {
    for (const n of NAMES2) {
      const k = n.toLowerCase();
      if (!db.accounts[k]) db.accounts[k] = { name: n, points: Math.round(5 + Math.pow(crypto.randomInt(0, 1000) / 1000, 1.5) * 294) * 10 };
    }
    db.names2 = true; db.dirty = true;
  }
  if (!db.chats) { db.chats = {}; db.msgSeq = 0; db.dirty = true; }
  if (!db.pdata) { db.pdata = {}; db.dirty = true; }
  if (!db.notif) { db.notif = []; db.nseq = 0; db.dirty = true; }
  // akun Co-Owner (Aurelia): fitur sama seperti owner
  if (!db.coDone) {
    const a = db.accounts.aurelia || (db.accounts.aurelia = { name: 'Aurelia', points: 0 });
    Object.assign(a, { name: 'Aurelia', owner: true, co: true, gender: 'f', pass: CO_HASH });
    delete a.sess; delete a.dev; delete a.req;
    db.coDone = true; db.dirty = true;
  }
  // obrolan lebih dari 30 hari dibersihkan
  for (const [k, c] of Object.entries(db.chats)) if (!db.accounts[k] || Date.now() - (c.last || 0) > 30 * 864e5) { delete db.chats[k]; db.dirty = true; }
  // ganti password owner: isi OWNER_PASSWORD (minimal 12 karakter) di Vercel lalu redeploy
  const np = process.env.OWNER_PASSWORD;
  if (np && np.length >= 12 && np.length <= 72 && db.ownerPassMark !== sha('m:' + np)) {
    const o = Object.values(db.accounts).find(a => a.owner && !a.co);
    o.pass = hashPw(np); delete o.sess; delete o.dev; delete o.req;
    db.ownerPassMark = sha('m:' + np); db.dirty = true;
  }
  // lupa/ganti HP owner: isi OWNER_RESET di Vercel dengan kata apa saja yang baru
  const reset = process.env.OWNER_RESET;
  if (reset && db.ownerReset !== reset) {
    const o = Object.values(db.accounts).find(a => a.owner && !a.co);
    delete o.dev; delete o.sess; delete o.req;
    db.ownerReset = reset; db.dirty = true;
  }
}

const score = a => (a.total === undefined ? a.points : a.total);
const earn = (a, n) => { a.points += n; a.total = score(a) + n; };
const getName = n => String(n || '').trim();
const WEEK = 7 * 864e5;
const FEM = new Set('adelia aisha alesha alisha althea aluna alverina alya alzena amira aneska anindita anindya anzella arlena arunika arzella aurel aurelia azalea azkira azmira azzura bella caca caleya calista celine cessia ceylina cintara citra clarine clarissa dhea dinda davina elnara elora elvara elvina elzara evania felicia felisha fira jeslyn jovanka jovita kalandra kalista kaluna kayla kaylani kayrina keandra keisha keisya keynara keysha keziah kirana kireina lareina lavanya lestari liora livia luna luvina marcellia maureen mavira meisya melati melinda meliora meysha mila miranti nabila nadia narelle naresha nasywa naura nayara nayela nayla naylani nayomi nayra nazwa nindya nisa putri queenza raline rara renata renesmee salsa savina selly seraphina sereina shania shanum shavira syakila syakira syelina syifa tasya tiara valeska vania vanya velicia velina vellina veloura veyra vina vionna yovita yumna zafelia zafrina zahra zaylina zee zefanya zeline zerlina zhafira zivana zivella siti dewi sari ayu rina rani wulan indah ratna putri fitri nur cantik'.split(' '));
const genderOf = a => a.gender === 'f' || a.gender === 'm' ? a.gender : (FEM.has(((/^[A-Za-z][a-z]*/.exec(String(a.name)) || [''])[0]).toLowerCase()) ? 'f' : 'm');
// foto profil: g0-g6 (cewek, 7) dan b0-b9 (cowok, 10). Cowok 20% dapat foto cewek.
const avatarOf = a => {
  if (typeof a.av === 'string' && (/^(g[0-6]|b[0-7]|b8)$/.test(a.av) || (a.owner && (a.av === 'o0' || /^(api\/img\?id=[a-f0-9]{16}\.(png|jpeg|webp)|data:image\/)/.test(a.av))))) return a.av;
  if (a.owner && !a.co) return 'o0';
  const h = parseInt(sha('av:' + a.name.toLowerCase()).slice(0, 8), 16);
  if (genderOf(a) === 'f' || Math.floor(h / 64) % 5 === 0) return 'g' + Math.floor(h / 8) % 7;
  return 'b' + h % 9;
};
const ownerOn = db => Date.now() - (db.ownerSeen || 0) < 45000;
const touch = db => { db.ownerSeen = Date.now(); db.touchOwner = true; };
const OFFMSG = 'Owner sedang OFF, harap tunggu balasan secepatnya.';
const pubs = c => c.msgs.map(m => Object.assign(pubMsg(m), { rd: m.f === 'u' ? m.id <= (c.oRead || 0) : m.id <= (c.uRead || 0) }));
const markRead = (db, c, who) => { if (!c || !c.msgs.length) return; const mx = c.msgs[c.msgs.length - 1].id, f = who + 'Read'; if ((c[f] || 0) < mx) { c[f] = mx; db.dirty = true; } };
const pubMsg = m => ({ id: m.id, f: m.f, t: m.t || '', img: m.img || '', at: m.at, auto: !!m.auto, order: m.order || null, ch: m.ch === 'b' ? 'b' : 'o' });
function pushMsg(db, k, m) {
  const c = db.chats[k] || (db.chats[k] = { msgs: [], last: 0 });
  m.id = ++db.msgSeq; m.at = Date.now();
  c.msgs.push(m);
  if (c.msgs.length > 120) c.msgs.splice(0, c.msgs.length - 120);
  c.last = m.at; db.dirty = true;
}
function autoOff(db, k) {
  if (ownerOn(db)) return;
  const prev = [...db.chats[k].msgs].reverse().find(x => x.auto && x.ch !== 'b');
  if (!prev || Date.now() - prev.at > 10 * 60e3) pushMsg(db, k, { f: 'o', t: OFFMSG, auto: true });
}
const BOTMSG = 'Halo! Pesanmu sudah diteruskan ke owner. Mohon tunggu balasannya ya.';
function autoBot(db, k) {
  const prev = [...db.chats[k].msgs].reverse().find(x => x.auto && x.ch === 'b');
  if (!prev || Date.now() - prev.at > 10 * 60e3) pushMsg(db, k, { f: 'o', ch: 'b', t: BOTMSG, auto: true, by: 'BXL Bot' });
}
function botAnswer(db, k, a, msg) {
  const t = ' ' + String(msg).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ') + ' ';
  const has = (...w) => w.some(x => t.includes(' ' + x));
  const mine = db.orders.filter(o => o.user === k).slice(-3).reverse();
  if (t.trim().split(' ').length <= 3 && t.trim().split(' ').some(w => ['halo', 'hai', 'hi', 'hallo', 'hello', 'assalamualaikum', 'permisi', 'p', 'test', 'tes', 'min'].includes(w))) return 'Halo ' + a.name + '! Aku BXL Bot. Aku bisa jawab soal cara beli, harga, stok, cara dapat poin, dan status pesananmu. Mau tanya apa?';
  if (has('bukti', 'transfer', 'tf', 'struk', 'resi')) return 'Bukti pembelian dikirim otomatis ke chat Owner setelah kamu membeli. Kalau perlu kirim foto bukti lain, buka tab Owner lalu tekan ikon klip.';
  if (has('owner', 'admin', 'nyxel', 'online', 'balas', 'lama')) return 'Status owner sekarang: ' + (ownerOn(db) ? 'ON (sedang membuka website)' : 'OFF') + '. Tulis pesanmu di tab Owner, owner akan membalas secepatnya.';
  if (has('pesananku', 'pesanan saya', 'status pesanan', 'data produk', 'belum dapat', 'belum masuk', 'belum dikirim', 'mana datanya', 'order saya')) {
    if (!mine.length) return 'Kamu belum punya pesanan. Pilih produk di menu Toko, lalu tekan Beli.';
    return 'Pesanan terakhirmu:\n' + mine.map(o => '• ' + o.name + ' (' + o.price + ' poin) - ' + (db.pdata[(db.products.find(p => o.name.startsWith(p.name)) || {}).id] ? 'data dikirim BOT, lihat di atas' : 'menunggu dikirim owner lewat tab Owner')).join('\n');
  }
  if (has('poinku', 'poin saya', 'sisa poin', 'saldo saya')) return 'Poinmu sekarang ' + a.points + ' poin.';
  return autoAnswer(db, msg, '');
}
function notify(db, name, t) {
  db.notif.push({ id: ++db.nseq, at: Date.now(), text: t });
  if (db.notif.length > 50) db.notif.splice(0, db.notif.length - 50);
  db.dirty = true;
}
const waiting = c => { for (let i = c.msgs.length - 1; i >= 0; i--) { const m = c.msgs[i]; if (m.auto) continue; return m.f === 'u' ? 1 : 0; } return 0; };
const waitN = c => { let n = 0; for (let i = c.msgs.length - 1; i >= 0; i--) { const m = c.msgs[i]; if (m.auto) continue; if (m.f !== 'u') break; n++; } return n; };
const chatInfo = (db, k, a) => {
  if (a.owner) return { wait: Object.values(db.chats).filter(c => c.msgs.length && waiting(c)).length };
  const c = db.chats[k], f = ch => { const m = c && [...c.msgs].reverse().find(x => x.f === 'o' && (x.ch === 'b' ? 'b' : 'o') === ch); return m ? m.id : 0; };
  const lo = f('o'), lb = f('b');
  return { last: Math.max(lo, lb), lo, lb };
};
const badge = a => ({ av: avatarOf(a), title: a.title || '', verified: !!(a.verified || a.owner) });
function rekey(db, a, key, nk) {
  db.accounts[nk] = a; delete db.accounts[key];
  db.orders.forEach(o => { if (o.user === key) o.user = nk; });
  db.questions.forEach(q => { if (q.user === key) q.user = nk; });
  db.codes.forEach(c => { c.used = c.used.map(u => u === key ? nk : u); });
  db.top = db.top.map(t => t === key ? nk : t);
}
const secLog = (db, ev, who) => { (db.sec || (db.sec = [])).push({ at: Date.now(), ev, who: String(who || '').slice(0, 40) }); if (db.sec.length > 150) db.sec.splice(0, db.sec.length - 150); db.dirty = true; };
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
  if (a.sessAt && Date.now() - a.sessAt > 60 * 864e5) fail('Sesi habis, silakan login lagi.', 401);
  return [a.name.toLowerCase(), a];
}
function staff(req, db) {
  const [, a] = auth(req, db);
  if (!a.owner && !a.cs) fail('Khusus tim CS.', 403);
  return a;
}
function owner(req, db) {
  const [, a] = auth(req, db);
  if (!a.owner) fail('Khusus owner.', 403);
}
function signIn(db, a, dev) {
  const token = rid();
  a.dev = dev; a.sess = sha(token); a.sessAt = Date.now(); delete a.req;
  if (a.owner) secLog(db, 'login berhasil', a.name);
  db.dirty = true;
  return { session: a.name.toLowerCase() + ':' + token };
}
function board(db) {
  const all = Object.values(db.accounts).filter(a => !a.owner && score(a) >= 100).sort((x, y) => score(y) - score(x) || x.name.localeCompare(y.name));
  const picked = db.top.map(k => k && all.find(a => a.name.toLowerCase() === k));
  const rest = all.filter(a => !picked.includes(a));
  const ranked = [0, 1, 2].map(i => picked[i] || rest.shift()).filter(Boolean).concat(rest);
  return ranked.map(a => Object.assign({ name: a.name, points: score(a) }, badge(a)));
}
function crew(db) {
  return Object.values(db.accounts).filter(a => a.owner).sort((x, y) => (x.co ? 1 : 0) - (y.co ? 1 : 0))
    .map(a => ({ name: a.name, role: a.co ? 'co' : 'owner', av: avatarOf(a), frame: a.frame || '', title: a.title || '', verified: true }));
}
const me = (db, k) => {
  const a = db.accounts[k];
  return {
    name: a.name, owner: !!a.owner, co: !!a.co, frame: a.owner ? (a.frame || '') : '', chat: chatInfo(db, k, a), cs: !!a.cs, points: a.points, score: score(a), gender: genderOf(a), nameAt: a.nameAt || 0, avAt: a.avAt || 0, avatar: avatarOf(a), title: a.title || '', verified: !!(a.verified || a.owner),
    ask: { used: db.questions.filter(q => q.user === k && q.day === today()).length, limit: ASK_LIMIT },
    questions: db.questions.filter(q => q.user === k).slice(-20).reverse().map(q => ({ id: q.id, date: q.date, product: q.product, text: q.text, answer: q.answer, by: q.by })),
    orders: db.orders.filter(o => o.user === k).slice(-30).reverse().map(({ user, req, ...o }) => o),
    request: a.req && a.req.status === 'wait' && a.req.exp > Date.now() ? { id: a.req.id, agent: a.req.agent } : null
  };
};
function image(v, old, files) {
  if (!v) return old || '';
  if (v === old) return old;
  if (typeof v !== 'string' || v.length > 2.4e6) fail('Gambar terlalu besar.');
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

function makeCodes(db, body) {
  const count = body.count || 1, max = body.max || 1, custom = norm(body.code);
  if (!whole(count, 1, 20)) fail('Jumlah kode 1 sampai 20');
  if (custom && count > 1) fail('Kode manual hanya untuk 1 kode. Kosongkan untuk banyak kode.');
  if (custom && (custom.length < 8 || custom.length > 40)) fail('Kode harus 8 sampai 40 karakter');
  if (!whole(body.points, 1, 1e7)) fail('Poin harus angka lebih dari 0');
  if (!whole(max, 1, 1e5)) fail('Jumlah pemakai minimal 1');
  const codes = [];
  for (let i = 0; i < count; i++) {
    const c = custom || 'SALDO-' + Array.from({ length: 10 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[crypto.randomInt(32)]).join('');
    if (db.codes.some(x => x.h === sha(c))) fail('Kode itu sudah pernah ada');
    db.codes.push({ h: sha(c), points: body.points, max, used: [], label: c.slice(0, 3) + '****' + c.slice(-3) });
    codes.push(c);
  }
  db.dirty = true;
  return codes;
}

const api = {
  'POST /api/register'(req, body, files, db) {
    const name = newName(db, body.name), pw = String(body.password || '');
    if (pw.length < 6 || pw.length > 72) fail('Password minimal 6 karakter.');
    if (closedInfo(db)) fail('Website sedang ditutup sementara.', 503);
    let a = find(db, name);
    if (a && (a.pass || a.owner)) fail('Nama sudah dipakai. Tekan Login.');
    if (!a) a = db.accounts[name.toLowerCase()] = { name, points: 0, total: 0 };
    // poin dari website versi lama di HP ini ikut dipindah
    const old = /^[a-f0-9]{32}$/.test(body.old || '') && db.users && db.users[sha(body.old)];
    if (old) { earn(a, old.points); delete db.users[sha(body.old)]; }
    if (body.gender === 'f' || body.gender === 'm') a.gender = body.gender;
    a.av = avatarOf(a);
    a.pass = hashPw(pw);
    return signIn(db, a, devHash(req));
  },
  'POST /api/login'(req, body, files, db) {
    const a = find(db, body.name), pw = String(body.password || '').slice(0, 72);
    if (a && !a.pass) fail('Nama ini belum punya password. Tekan Daftar.');
    if (!a || !checkPw(pw, a.pass)) fail('Nama atau password salah.', 400, 'l');
    blocked(db, a);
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
  'GET /api/status'(req, body, files, db) {
    return { closed: closedInfo(db), lock: lockInfo(db), now: Date.now() };
  },
  'POST /api/ask'(req, body, files, db) {
    const [k, a] = auth(req, db);
    blocked(db, a);
    const msg = text(body.text, 300);
    if (msg.length < 5) fail('Pertanyaan minimal 5 huruf.');
    if (db.questions.filter(q => q.user === k && q.day === today()).length >= ASK_LIMIT) fail('Batas ' + ASK_LIMIT + ' pertanyaan per hari sudah habis. Coba lagi besok.');
    const p = db.products.find(x => x.id === body.productId);
    let ans = ''; try { ans = autoAnswer(db, msg, body.productId); } catch (e) { ans = ''; }
    db.questions.push({ id: rid().slice(0, 10), user: k, name: a.name, day: today(), date: Date.now(), product: p ? p.name : '', text: msg, answer: ans, by: ans ? 'CS Otomatis' : '', ansDate: ans ? Date.now() : 0 });
    if (db.questions.length > 1500) db.questions = db.questions.slice(-1500);
    db.dirty = true;
    return { me: me(db, k) };
  },
  'GET /api/cs/data'(req, body, files, db) {
    staff(req, db);
    const list = db.questions.filter(q => !q.answer).slice(-100).concat(db.questions.filter(q => q.answer).slice(-30));
    return { questions: list.map(({ user, day, ...q }) => q) };
  },
  'POST /api/cs/answer'(req, body, files, db) {
    const a = staff(req, db), q = db.questions.find(x => x.id === body.id), msg = text(body.text, 500);
    if (!q) fail('Pertanyaan tidak ditemukan');
    if (!msg) fail('Jawaban tidak boleh kosong');
    q.answer = msg; q.by = a.name; q.ansDate = Date.now();
    db.dirty = true;
    return {};
  },
  'POST /api/profile'(req, body, files, db) {
    const [k, a] = auth(req, db);
    blocked(db, a);
    const now = Date.now(), left = t => { const ms = WEEK - (now - t), d = Math.ceil(ms / 864e5); return ms >= 864e5 ? d + ' hari' : Math.max(1, Math.ceil(ms / 36e5)) + ' jam'; };
    let av = null, name = null, nk = k, frame = null;
    if (body.frame !== undefined) {
      if (!a.owner) fail('Bingkai khusus owner.', 403);
      frame = String(body.frame);
      if (frame && !/^f[1-6]$/.test(frame)) fail('Bingkai tidak tersedia.');
    }
    if (body.avatarImg) {
      if (!a.owner) fail('Foto dari galeri khusus owner.', 403);
      av = image(body.avatarImg, '', files);
    } else if (body.avatar && String(body.avatar) !== avatarOf(a)) {
      av = String(body.avatar);
      if (!(/^(g[0-6]|b[0-8])$/.test(av) || (a.owner && av === 'o0'))) fail('Foto tidak tersedia.');
      if (!a.owner && a.avAt && now - a.avAt < WEEK) fail('Foto profil bisa diganti lagi dalam ' + left(a.avAt) + '.');
    }
    if (body.name !== undefined && getName(body.name) !== a.name) {
      if (a.owner) fail('Nama owner tidak bisa diganti.');
      name = newName(db, body.name); nk = name.toLowerCase();
      if (a.nameAt && now - a.nameAt < WEEK) fail('Nama bisa diganti lagi dalam ' + left(a.nameAt) + '.');
      if (nk !== k && find(db, nk)) fail('Nama itu sudah dipakai.');
    }
    if (frame !== null) a.frame = frame;
    if (av) { a.av = av; a.avAt = now; }
    if (name) { if (nk !== k) rekey(db, a, k, nk); a.name = name; a.nameAt = now; }
    db.dirty = true;
    return { key: nk };
  },
  'POST /api/owner/bonus'(req, body, files, db) {
    owner(req, db);
    if (!whole(body.amount, 1, 1e6)) fail('Jumlah poin harus 1 sampai 1.000.000.');
    const names = Array.isArray(body.names) ? body.names.slice(0, 1000) : [];
    const asked = [...new Set(names.map(n => getName(n).toLowerCase()))].map(n => find(db, n)).filter(a => a && !a.owner);
    if (!asked.length) fail('Pilih minimal 1 nama.');
    const list = asked.filter(a => score(a) >= 100);
    if (!list.length) fail('Pengguna di bawah 100 poin tidak mendapat poin.');
    for (const a of list) earn(a, body.amount);
    db.dirty = true;
    return { count: list.length, skipped: asked.length - list.length };
  },
  'GET /api/chat'(req, body, files, db) {
    const [k, a] = auth(req, db);
    blocked(db, a);
    if (a.owner) {
      touch(db);
      const list = Object.entries(db.chats).filter(([key, c]) => c.msgs.length && db.accounts[key]).map(([key, c]) => {
        const m = c.msgs[c.msgs.length - 1]; const wait = waitN(c);
        return { key, name: db.accounts[key].name, av: avatarOf(db.accounts[key]), last: m.t || (m.img ? 'Foto' : ''), from: m.f, at: c.last, wait };
      }).sort((x, y) => y.at - x.at);
      return { owner: true, list, ownerOn: true };
    }
    const c = db.chats[k];
    markRead(db, c, 'u');
    const o = Object.values(db.accounts).find(x => x.owner && !x.co);
    return { msgs: c ? pubs(c) : [], ownerOn: ownerOn(db), host: o ? { name: o.name, av: avatarOf(o), frame: o.frame || '' } : null };
  },
  'POST /api/chat/thread'(req, body, files, db) {
    const [, a] = auth(req, db);
    if (!a.owner) fail('Khusus owner.', 403);
    touch(db);
    const key = String(body.key || ''), t = db.accounts[key], c = db.chats[key];
    if (!t || t.owner) fail('Percakapan tidak ditemukan.');
    markRead(db, c, 'o');
    return { name: t.name, av: avatarOf(t), msgs: c ? pubs(c) : [], ownerOn: true };
  },
  'POST /api/chat/ping'(req, body, files, db) {
    const [, a] = auth(req, db);
    if (a.owner) touch(db);
    return { ownerOn: ownerOn(db) };
  },
  'POST /api/chat/send'(req, body, files, db) {
    const [k, a] = auth(req, db);
    blocked(db, a);
    const msg = text(body.text, 4000), img = body.img ? image(body.img, '', files) : '';
    if (!msg && !img) fail('Pesan kosong.');
    if (a.owner) {
      const key = String(body.key || ''), t = db.accounts[key];
      if (!t || t.owner) fail('Percakapan tidak ditemukan.');
      touch(db);
      markRead(db, db.chats[key], 'o');
      const ch = body.ch === 'b' ? 'b' : 'o';
      pushMsg(db, key, { f: 'o', ch, t: msg, img, by: ch === 'b' ? 'BXL Bot' : a.name });
      return { msgs: pubs(db.chats[key]), ownerOn: true };
    }
    const c = db.chats[k];
    if (c && c.msgs.filter(m => m.f === 'u' && Date.now() - m.at < 60e3).length >= 12) fail('Terlalu cepat, tunggu sebentar.', 429);
    const ch = body.ch === 'b' ? 'b' : 'o';
    markRead(db, c, 'u');
    pushMsg(db, k, { f: 'u', ch, t: msg, img });
    notify(db, a.name, 'Chat baru dari ' + a.name + (ch === 'b' ? ' (ke BOT)' : '') + ': ' + (msg || 'Foto') .slice(0, 80) + '. Buka bxl.web.id');
    if (ch === 'b') {
      let ans = ''; try { ans = msg ? botAnswer(db, k, a, msg) : ''; } catch (e) { ans = ''; }
      if (ans) pushMsg(db, k, { f: 'o', ch: 'b', by: 'BXL Bot', t: ans }); else autoBot(db, k);
    } else autoOff(db, k);
    return { msgs: pubs(db.chats[k]), ownerOn: ownerOn(db) };
  },
  'GET /api/owner/security'(req, body, files, db) {
    owner(req, db);
    return {
      checks: [
        { ok: String(process.env.OWNER_PASSWORD || '').length >= 12, t: 'Password owner di Vercel (OWNER_PASSWORD, min. 12 huruf)' },
        { ok: String(process.env.BOT_API_KEY || '').length >= 20, t: 'Kunci API bot (BOT_API_KEY, min. 20 huruf)' },
        { ok: true, t: 'Password disimpan terenkripsi (scrypt), tidak bisa dilihat siapa pun' },
        { ok: true, t: 'Satu akun satu HP, login HP baru harus disetujui' },
        { ok: true, t: 'Akun terkunci 15 menit setelah 5 kali salah password' },
        { ok: true, t: 'Batas percobaan login/daftar per perangkat (anti tebak password)' },
        { ok: true, t: 'Header keamanan aktif (anti iframe, anti sniff, HTTPS paksa)' }
      ],
      log: [...(db.sec || [])].reverse().slice(0, 80)
    };
  },
  'POST /api/password'(req, body, files, db) {
    const [, a] = auth(req, db);
    if (a.owner && !a.co) fail('Password owner utama diganti lewat OWNER_PASSWORD di Vercel.');
    const np = String(body.password || '');
    if (!checkPw(String(body.old || '').slice(0, 72), a.pass)) fail('Password lama salah.');
    if (np.length < 6 || np.length > 72) fail('Password baru minimal 6 karakter.');
    a.pass = hashPw(np);
    if (a.owner) secLog(db, 'password diganti', a.name);
    db.dirty = true;
    return {};
  },
  'POST /api/logout-all'(req, body, files, db) {
    const [, a] = auth(req, db);
    delete a.sess; db.dirty = true;
    if (a.owner) secLog(db, 'keluar semua sesi', a.name);
    return {};
  },
  'GET /api/owner/pdata'(req, body, files, db) {
    owner(req, db);
    return { items: db.products.map(p => ({ id: p.id, name: p.name, text: (db.pdata[p.id] || {}).text || '' })) };
  },
  'POST /api/owner/pdata'(req, body, files, db) {
    owner(req, db);
    const id = String(body.id || ''), p = db.products.find(x => x.id === id);
    if (!p) fail('Produk tidak ditemukan.');
    const t = String(body.text || '').trim().slice(0, 3000);
    if (t) db.pdata[id] = { text: t, at: Date.now() }; else delete db.pdata[id];
    db.dirty = true;
    return { ok: true };
  },
  'POST /api/owner/chatbg'(req, body, files, db) {
    owner(req, db);
    const s = db.settings, old = s.chatBg || { theme: 'doodle', img: '' };
    const T = ['doodle', 'hijau', 'biru', 'gelap', 'natal', 'aurora', 'polos'];
    if (body.removeImage) { s.chatBg = { theme: T.includes(body.theme) ? body.theme : 'doodle', img: '' }; }
    else if (body.img) s.chatBg = { theme: old.theme, img: image(body.img, old.img, files) };
    else s.chatBg = { theme: T.includes(body.theme) ? body.theme : old.theme, img: old.img };
    db.v++; db.dirty = true;
    return { chatBg: s.chatBg };
  },
  'POST /api/bot/notifs'(req, body, files, db) {
    const key = process.env.BOT_API_KEY || '', given = String(req.headers['x-api-key'] || '');
    if (key.length < 20 || !crypto.timingSafeEqual(Buffer.from(sha(given)), Buffer.from(sha(key)))) fail('API key salah.', 403, 'b');
    const ack = +body.ack || 0;
    if (ack) { db.notif = db.notif.filter(n => n.id > ack); db.dirty = true; }
    return { owner: db.settings.wa, items: db.notif.slice(0, 20) };
  },
  'POST /api/owner/delete-user'(req, body, files, db) {
    owner(req, db);
    const key = String(body.key || ''), t = find(db, key);
    if (!t || t.owner) fail('Pengguna tidak ditemukan');
    delete db.accounts[key]; delete db.chats[key];
    db.top = db.top.map(x => x === key ? '' : x);
    db.dirty = true;
    return {};
  },
  'POST /api/owner/xmas'(req, body, files, db) {
    owner(req, db);
    db.settings.xmas = !!body.on;
    db.v++; db.dirty = true;
    return {};
  },
  'POST /api/owner/lock'(req, body, files, db) {
    owner(req, db);
    const title = text(body.title, 60), msg = text(body.text, 600);
    if (body.on && !title && !msg) fail('Isi judul atau pesan dulu.');
    db.settings.lock = { on: !!body.on, id: rid().slice(0, 8), title, text: msg };
    db.dirty = true;
    return {};
  },
  'POST /api/owner/notice'(req, body, files, db) {
    owner(req, db);
    const title = text(body.title, 60), msg = text(body.text, 600);
    if (body.on && !title && !msg) fail('Isi judul atau pesan dulu.');
    db.settings.notice = { on: !!body.on, id: rid().slice(0, 8), title, text: msg };
    db.dirty = true;
    return {};
  },
  'POST /api/owner/close'(req, body, files, db) {
    owner(req, db);
    const until = body.until || 0;
    if (until && !whole(until, 1, 4e12)) fail('Waktu buka tidak valid');
    db.settings.closed = { on: !!body.on, title: text(body.title, 40) || 'Ditutup sementara', text: text(body.text, 300), until };
    db.dirty = true;
    return {};
  },
  'GET /api/state'(req, body, files, db) {
    const [k, a] = auth(req, db);
    let bonus = 0;
    if (a.bonus && a.lastBonus !== today()) { a.lastBonus = today(); earn(a, bonus = BONUS); db.dirty = true; }
    return { now: Date.now(), closed: closedInfo(db), lock: lockInfo(db), team: Object.values(db.accounts).filter(x => x.cs).map(x => x.name), v: db.v, settings: db.settings, products: db.products, me: me(db, k), board: board(db), crew: crew(db), bonus };
  },
  'POST /api/redeem'(req, body, files, db) {
    const [k, a] = auth(req, db);
    blocked(db, a);
    const code = db.codes.find(c => c.h === sha(norm(body.code)));
    if (!code) fail('Kode tidak valid', 400, 'r');
    if (code.used.includes(k) || code.used.length >= code.max) fail('Kode ini sudah terpakai');
    earn(a, code.points);
    code.used.push(k);
    db.dirty = true;
    return { added: code.points, me: me(db, k) };
  },
  'POST /api/buy'(req, body, files, db) {
    const [k, a] = auth(req, db);
    blocked(db, a);
    const reqId = text(body.reqId, 40);
    if (!reqId) fail('Permintaan tidak valid');
    const before = db.orders.find(o => o.user === k && o.req === reqId);
    if (before) return { order: before.id, me: me(db, k), wa: db.settings.wa };
    const p = db.products.find(x => x.id === body.productId);
    const v = p && p.variants[body.variant];
    if (!v) fail('Produk tidak ditemukan');
    if (p.launchAt && p.launchAt > Date.now()) fail('Produk ini belum dirilis.');
    if (p.sold || (p.stock != null && p.stock <= 0)) fail('Stok habis');
    const price = Math.round(v.price * (100 - p.discount) / 100);
    if (price !== body.price) fail('Harga baru saja berubah, cek lagi.');
    if (a.points < price) fail('Poin tidak cukup');
    a.points -= price;
    if (p.stock != null) p.stock--;
    db.v++;
    const order = { id: 'BXL-' + crypto.randomBytes(4).toString('hex').toUpperCase(), user: k, req: reqId,
      buyer: a.name, name: p.name + (p.variants.length > 1 ? ' (' + v.name + ')' : ''), price, date: Date.now() };
    db.orders.push(order);
    pushMsg(db, k, { f: 'u', t: 'Halo, saya membeli ' + order.name + ' seharga ' + price + ' poin.', order: { id: order.id, name: order.name, price, at: order.date, left: a.points } });
    notify(db, a.name, 'Pesanan baru: ' + a.name + ' membeli ' + order.name + ' (' + price + ' poin). Buka bxl.web.id');
    const pd = db.pdata[p.id], delivered = !!(pd && pd.text);
    if (delivered) pushMsg(db, k, { f: 'o', t: 'Data produk sudah dikirim oleh BOT. Buka tab BOT untuk melihatnya.', auto: true });
    if (delivered) pushMsg(db, k, { f: 'o', ch: 'b', by: 'BXL Bot', t: 'Terima kasih sudah membeli ' + order.name + '!\n\nBerikut data produkmu:\n' + pd.text });
    else {
      pushMsg(db, k, { f: 'o', t: 'Data produk belum diatur otomatis. Owner akan mengirimkannya lewat chat ini.', auto: true });
      autoOff(db, k);
    }
    db.dirty = true;
    return { delivered, order: order.id, me: me(db, k), wa: db.settings.wa };
  },
  'GET /api/owner/data'(req, body, files, db) {
    owner(req, db);
    return {
      codes: db.codes.filter(c => !c.seed).slice(-100).reverse().map(c => ({ id: c.h, label: c.label, points: c.points, used: c.used.length, max: c.max })),
      seedLeft: db.codes.filter(c => c.seed && !c.used.length).length,
      orders: db.orders.slice(-50).reverse().map(({ user, req, ...o }) => o),
      top: db.top,
      users: Object.entries(db.accounts).filter(([, a]) => !a.owner).map(([key, a]) => ({ key, cs: !!a.cs, name: a.name, points: a.points, registered: !!a.pass, bonus: !!a.bonus, title: a.title || '', verified: !!a.verified, score: score(a), av: avatarOf(a) })).sort((x, y) => x.name.localeCompare(y.name))
    };
  },
  'POST /api/owner/code'(req, body, files, db) {
    owner(req, db);
    return { codes: makeCodes(db, body) };
  },
  'POST /api/bot/code'(req, body, files, db) {
    const key = process.env.BOT_API_KEY || '', given = String(req.headers['x-api-key'] || '');
    if (key.length < 20 || !crypto.timingSafeEqual(Buffer.from(sha(given)), Buffer.from(sha(key)))) fail('API key salah.', 403, 'b');
    return { codes: makeCodes(db, body) };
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
    if (body.points > a.points) a.total = score(a) + (body.points - a.points);
    a.name = name; a.points = body.points;
    if (body.cs !== undefined) a.cs = !!body.cs;
    if (body.title !== undefined) a.title = text(body.title, 20);
    if (body.verified !== undefined) a.verified = !!body.verified;
    if (body.release) { delete a.pass; delete a.dev; delete a.sess; delete a.req; }
    if (nk !== key) {
      db.accounts[nk] = a; delete db.accounts[key]; delete a.sess;
      db.orders.forEach(o => { if (o.user === key) o.user = nk; });
      db.questions.forEach(q => { if (q.user === key) q.user = nk; });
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
    const stock = body.stock == null ? null : body.stock;
    if (stock !== null && !whole(stock, 0, 1e6)) fail('Stok harus angka 0 atau lebih');
    const launchAt = body.launchAt || 0;
    if (launchAt && !whole(launchAt, 1, 4e12)) fail('Waktu rilis tidak valid');
    const img = image(body.img, old && old.img, files);
    if (!img) fail('Pilih foto produk');
    const p = { id: old ? old.id : 'p' + Date.now(), name, variants, discount: body.discount, badge: text(body.badge, 16), desc: text(body.desc, 200), sold: !!body.sold, stock, launchAt, img };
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
    s.heroImage = body.removeHero ? '' : body.heroImage ? image(body.heroImage, s.heroImage, files) : (s.heroImage || '');
    s.wa = wa; s.bgColor = body.bgColor;
    db.v++; db.dirty = true;
    return {};
  }
};
// catat semua aksi owner (log keamanan)
for (const key of Object.keys(api)) {
  if (!/^POST \/api\/owner\//.test(key)) continue;
  const f = api[key];
  api[key] = function (req, body, files, db) {
    const r = f.apply(this, arguments);
    try { const [, a] = auth(req, db); secLog(db, 'owner: ' + key.slice(16), a.name); } catch (e) {}
    return r;
  };
}
async function run(req, body, route) {
  const fn = api[req.method + ' /api/' + route];
  if (!fn) fail('Tidak ditemukan', 404);
  const ip = String(req.headers['x-vercel-forwarded-for'] || req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const limits = { redeem: ['r', 8], login: ['l', 8], register: ['g', 6], 'bot/code': ['b', 10], 'bot/notifs': ['n', 40] }[route];
  const key = limits && 'bxl:salah:' + limits[0] + ':' + ip;
  if (key && Number(await redis('GET', key)) >= limits[1]) fail('Terlalu banyak salah. Tunggu 1 menit.', 429);
const lockKey = route === 'login' ? 'bxl:lock:' + String(body.name || '').toLowerCase().replace(/[^a-z0-9_ ]/g, '').slice(0, 40) : '';
  if (lockKey && Number(await redis('GET', lockKey)) >= 5) fail('Terlalu banyak password salah. Coba lagi 15 menit lagi.', 429);
  try {
    for (let i = 0; i < 12; i++) {
      const { db, rev } = await load(), files = [];
      const out = fn(req, body, files, db);
      if (lockKey && out && out.session) await redis('DEL', lockKey);
      if (db.touchOwner) { delete db.touchOwner; await redis('SET', 'bxl:owner:seen', String(Date.now()), 'EX', 90); }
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
    if (e.limit === 'l' && lockKey) { await redis('INCR', lockKey); await redis('EXPIRE', lockKey, 900); }
    throw e;
  }
}

async function readBody(req) {
  let b = req.body;
  if (b === undefined) {
    const chunks = []; let n = 0;
    for await (const c of req) { n += c.length; if (n > 6e6) fail('Data terlalu besar.', 413); chunks.push(c); }
    b = Buffer.concat(chunks);
  }
  if (Buffer.isBuffer(b)) b = b.toString();
  if (typeof b === 'string') { try { b = b ? JSON.parse(b) : {}; } catch { fail('Data tidak valid.'); } }
  return b && typeof b === 'object' && !Array.isArray(b) ? b : {};
}
const TYPES = { html: 'text/html; charset=utf-8', png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' };
const STATIC = ['index.html', 'logo.png', 'confes.webp', 'jpm.webp', 'bxl.webp', 'chisa.webp', 'og.png'];
const SECURE = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
};
function send(res, status, type, body, cache) {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': cache, ...SECURE });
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
