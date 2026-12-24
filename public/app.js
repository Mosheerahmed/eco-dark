// ECO DARK standalone frontend — vanilla JS, light.
const $ = s => document.querySelector(s);
let S = { products: [], plans: [], user: null, currency: 'USD', whatsapp: '', is_admin: false };
let lang = localStorage.getItem('eco_lang') || 'ar';
let cart = JSON.parse(localStorage.getItem('eco_cart') || '{}');
let favs = JSON.parse(localStorage.getItem('eco_favs') || '[]');
let compare = [];
let view = 'home', cat = 'الكل', query = '', sort = 'new', coupon = null;
const SYM = { USD: '$', SAR: 'ر.س', EUR: '€' };
const T = {
  ar: { home: 'الرئيسية', cart: 'السلة', orders: 'طلباتي', account: 'حسابي', add: 'أضف للسلة', search: 'ابحث عن منتج…', wallet: 'اشحن محفظتك', balance: 'رصيدك', topupNow: 'اشحن محفظتك الآن', out: 'نفد من المخزون', alert: 'نبّهني إذا رجع', compare: 'قارن', checkout: 'تأكيد الطلب', total: 'الإجمالي', empty: 'لا يوجد شيء هنا بعد' },
  en: { home: 'Home', cart: 'Cart', orders: 'My Orders', account: 'Account', add: 'Add to cart', search: 'Search products…', wallet: 'Top up your wallet', balance: 'Your balance', topupNow: 'Top up now', out: 'Out of stock', alert: 'Notify me', compare: 'Compare', checkout: 'Confirm order', total: 'Total', empty: 'Nothing here yet' }
};
const t = k => T[lang][k] || k;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => `${Number(n || 0).toFixed(2)} ${SYM[S.currency] || '$'}`;
async function api(path, opts = {}) {
  const r = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...opts, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'حدث خطأ');
  return d;
}
function toast(msg) { const el = $('#toast'); el.textContent = msg; el.classList.remove('hidden'); setTimeout(() => el.classList.add('hidden'), 2600); }
function saveCart() { localStorage.setItem('eco_cart', JSON.stringify(cart)); $('#cartCount').textContent = Object.values(cart).reduce((a, b) => a + b, 0); }
function toggleLang() { lang = lang === 'ar' ? 'en' : 'ar'; localStorage.setItem('eco_lang', lang); applyLang(); render(); }
function applyLang() {
  document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  $('#langBtn').textContent = lang === 'ar' ? 'EN' : 'عربي';
  document.querySelectorAll('[data-i18n]').forEach(e => e.textContent = t(e.dataset.i18n));
}
async function load() { S = await api('/api/store'); saveCart(); render(); }
function go(v) { view = v; window.scrollTo(0, 0); render(); }
function pname(p) { return lang === 'en' && p.name_en ? p.name_en : p.name; }
function stars(r) { return r ? `<span class="stars">${'★'.repeat(Math.round(r))}${'☆'.repeat(5 - Math.round(r))} ${r}</span>` : ''; }

function productCard(p) {
  const off = p.on_offer ? `<span class="badge">-${Math.round((1 - p.sale_price / p.price) * 100)}%</span>` : '';
  const img = p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy">` : esc(p.emoji || '🛍️');
  return `<div class="p-card">
    <div class="p-img" onclick="openProduct(${p.id})">${img}${off}
      <button class="fav ${favs.includes(p.id) ? 'on' : ''}" onclick="event.stopPropagation();toggleFav(${p.id})">♥</button></div>
    <div class="p-body">
      <div class="p-name">${esc(pname(p))}</div>${stars(p.rating)}
      <div class="p-desc">${esc(p.description)}</div>
      ${p.on_offer ? `<div class="mut">⏳ <span data-countdown="${esc(p.offer_ends)}"></span></div>` : ''}
      <div class="price">${fmt(p.effective_price)} ${p.on_offer ? `<span class="old">${fmt(p.price)}</span>` : ''}</div>
      ${p.stock > 0
        ? `<button class="btn" onclick="addCart(${p.id})">${t('add')}</button>`
        : `<div class="mut">${t('out')}</div><button class="btn ghost" onclick="stockAlert(${p.id})">${t('alert')}</button>`}
      <button class="btn ghost sm" onclick="toggleCompare(${p.id})">${t('compare')}${compare.includes(p.id) ? ' ✓' : ''}</button>
    </div></div>`;
}
function renderHome() {
  const cats = ['الكل', ...new Set(S.products.map(p => p.category))];
  let list = S.products.filter(p => (cat === 'الكل' || p.category === cat) &&
    (!query || (p.name + p.name_en + p.description).toLowerCase().includes(query.toLowerCase())));
  if (sort === 'low') list.sort((a, b) => a.effective_price - b.effective_price);
  if (sort === 'high') list.sort((a, b) => b.effective_price - a.effective_price);
  if (sort === 'rating') list.sort((a, b) => b.rating - a.rating);
  const offers = S.products.filter(p => p.on_offer);
  return `
  <section class="hero"><video src="/assets/hero.mp4" poster="/assets/hero-poster.jpg" autoplay muted loop playsinline preload="metadata"></video>
    <div class="hero-in"><div class="wordmark"><span class="eco">ECO</span><span class="eye"></span><span class="dark">DARK</span></div>
    <div class="logo-rule"><i></i></div>
    <p>${lang === 'ar' ? 'متجرك بتصميم زجاجي أسود' : 'Your dark glass store'}</p>
    <button class="btn sm" onclick="installApp()">${lang === 'ar' ? 'ثبّت تطبيق ECO DARK' : 'Install ECO DARK app'}</button></div></section>
  <section class="card wallet-banner">
    <span class="coin" style="width:26px;height:26px;top:16px;inset-inline-end:22px"></span>
    <span class="coin" style="width:16px;height:16px;top:52px;inset-inline-end:58px;animation-delay:1.2s"></span>
    <span class="coin" style="width:12px;height:12px;bottom:22px;inset-inline-end:34px;animation-delay:2.1s"></span>
    <div class="wallet-eyebrow">ECO DARK WALLET</div>
    <h2>💳 ${t('wallet')}</h2>
    <p class="mut">${t('balance')}: <b class="price">${S.user ? fmt(S.user.wallet) : '—'}</b></p>
    <div class="chips">${[50, 100, 200, 500].map(a => `<button class="chip" onclick="topup(${a})">${a}</button>`).join('')}</div>
    <button class="btn breathe" onclick="topup()">${t('topupNow')}</button>
    <div class="wallet-steps"><span>${lang === 'ar' ? '١) اطلب الشحن' : '1) Request'}</span><span>${lang === 'ar' ? '٢) حوّل واتساب' : '2) WhatsApp'}</span><span>${lang === 'ar' ? '٣) يتفعّل رصيدك' : '3) Activated'}</span></div>
    <p class="mut" style="margin-top:10px">${lang === 'ar' ? 'أو أدخل كود شحن من الأدمن في حسابك وينضاف بنفس المبلغ مباشرة' : 'Or redeem an admin top-up code in your account for the exact amount'}</p>
  </section>
  ${offers.length ? `<h3 class="section-title">🔥 ${lang === 'ar' ? 'عروض مؤقتة' : 'Timed offers'}</h3><div class="grid">${offers.map(productCard).join('')}</div>` : ''}
  <input placeholder="${t('search')}" value="${esc(query)}" oninput="query=this.value;render(false)">
  <div class="chips">${cats.map(c => `<button class="chip ${cat === c ? 'on' : ''}" onclick="cat='${esc(c)}';render(false)">${esc(c)}</button>`).join('')}
    <select style="width:auto;margin:0" onchange="sort=this.value;render(false)">
      <option value="new">الأحدث</option><option value="low" ${sort === 'low' ? 'selected' : ''}>السعر: الأقل</option>
      <option value="high" ${sort === 'high' ? 'selected' : ''}>السعر: الأعلى</option><option value="rating" ${sort === 'rating' ? 'selected' : ''}>الأعلى تقييمًا</option></select></div>
  <div class="grid">${list.map(productCard).join('') || `<p class="mut">${t('empty')}</p>`}</div>
  ${compare.length ? `<button class="btn" onclick="showCompare()">${t('compare')} (${compare.length})</button>` : ''}
  ${S.plans.length ? `<h3 class="section-title">⭐ ${lang === 'ar' ? 'الاشتراك الشهري' : 'Monthly subscription'}</h3>` + S.plans.map(pl => `
    <div class="card"><div class="row"><b>${esc(pl.name)}</b><span class="price">${fmt(pl.price)}</span></div>
    <p class="mut">${esc(pl.description)} ${esc(pl.items)}</p>
    <button class="btn" onclick="subscribe(${pl.id})">${lang === 'ar' ? 'اشترك' : 'Subscribe'}</button></div>`).join('') : ''}
  <footer><div class="wordmark"><span class="eco">ECO</span><span class="eye"></span><span class="dark">DARK</span></div><div class="logo-rule"><i></i></div>ZERO EAPIRE<button class="admin-link" onclick="go('admin')">${lang === 'ar' ? 'دخول الأدمن' : 'Admin login'}</button></footer>`;
}

function addCart(id) { cart[id] = (cart[id] || 0) + 1; saveCart(); toast(lang === 'ar' ? 'أُضيف للسلة ✓' : 'Added ✓'); if (view === 'cart') render(false); }
function setQty(id, q) { if (q <= 0) delete cart[id]; else cart[id] = q; saveCart(); render(false); }
function toggleFav(id) { favs = favs.includes(id) ? favs.filter(f => f !== id) : [...favs, id]; localStorage.setItem('eco_favs', JSON.stringify(favs)); render(false); }
function toggleCompare(id) {
  if (compare.includes(id)) compare = compare.filter(c => c !== id);
  else if (compare.length >= 3) return toast('المقارنة حتى ٣ منتجات');
  else compare.push(id);
  render(false);
}
function showCompare() {
  const ps = compare.map(id => S.products.find(p => p.id === id)).filter(Boolean);
  openModal(`<h3>${t('compare')}</h3><table><tr><th></th>${ps.map(p => `<th>${esc(pname(p))}</th>`).join('')}</tr>
  <tr><td>السعر</td>${ps.map(p => `<td>${fmt(p.effective_price)}</td>`).join('')}</tr>
  <tr><td>التقييم</td>${ps.map(p => `<td>${p.rating || '—'}</td>`).join('')}</tr>
  <tr><td>المخزون</td>${ps.map(p => `<td>${p.stock}</td>`).join('')}</tr>
  <tr><td>التصنيف</td>${ps.map(p => `<td>${esc(p.category)}</td>`).join('')}</tr></table>
  <button class="btn ghost" onclick="closeModal()">إغلاق</button>`);
}
async function stockAlert(id) {
  try { await api('/api/stock-alert', { method: 'POST', body: { product_id: id, contact: S.user ? '' : prompt('رقمك أو بريدك للتنبيه') } }); toast('سننبّهك إذا رجع ✓'); }
  catch (e) { toast(e.message); }
}
async function openProduct(id) {
  const p = S.products.find(x => x.id === id); if (!p) return;
  const { reviews } = await api('/api/reviews/' + id).catch(() => ({ reviews: [] }));
  const similar = S.products.filter(x => x.id !== id && x.category === p.category).slice(0, 4);
  openModal(`<div class="p-img" style="border-radius:18px;height:200px">${p.image ? `<img src="${esc(p.image)}">` : esc(p.emoji)}</div>
  <h3 style="margin:12px 0 4px">${esc(pname(p))}</h3>${stars(p.rating)}
  <p class="mut">${esc(p.description)}</p>
  <div class="price" style="margin:8px 0">${fmt(p.effective_price)} ${p.on_offer ? `<span class="old">${fmt(p.price)}</span>` : ''}</div>
  ${p.stock > 0 ? `<button class="btn" onclick="addCart(${p.id})">${t('add')}</button>` : `<button class="btn ghost" onclick="stockAlert(${p.id})">${t('alert')}</button>`}
  <button class="btn ghost" onclick="navigator.share?navigator.share({title:'${esc(pname(p))}',url:location.href}):(navigator.clipboard.writeText(location.href),toast('نُسخ الرابط'))">مشاركة</button>
  <h4 style="margin:14px 0 6px">التقييمات</h4>
  ${reviews.map(r => `<div class="card" style="margin:8px 0"><b>${esc(r.name)}</b> <span class="stars">${'★'.repeat(r.stars)}</span><p class="mut">${esc(r.text)}</p></div>`).join('') || '<p class="mut">لا تقييمات بعد</p>'}
  ${S.user ? `<select id="rvStars"><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select>
  <textarea id="rvText" placeholder="رأيك…"></textarea><button class="btn" onclick="sendReview(${p.id})">أرسل تقييمك</button>` : '<p class="mut">سجّل دخول للتقييم</p>'}
  ${similar.length ? `<h4 style="margin:14px 0 6px">منتجات مشابهة</h4><div class="grid">${similar.map(productCard).join('')}</div>` : ''}
  <button class="btn ghost" onclick="closeModal()">إغلاق</button>`);
}
async function sendReview(id) {
  try { await api('/api/reviews', { method: 'POST', body: { product_id: id, stars: +$('#rvStars').value, text: $('#rvText').value } }); toast('شكرًا لتقييمك ✓'); closeModal(); load(); }
  catch (e) { toast(e.message); }
}
function cartLines() { return Object.entries(cart).map(([id, qty]) => ({ p: S.products.find(x => x.id == id), qty })).filter(x => x.p); }
function renderCart() {
  const lines = cartLines();
  const subtotal = lines.reduce((a, l) => a + l.p.effective_price * l.qty, 0);
  const count = lines.reduce((a, l) => a + l.qty, 0);
  const bundle = count >= 3 ? subtotal * 0.10 : 0;
  const couponDisc = coupon ? (coupon.kind === 'percent' ? subtotal * coupon.value / 100 : coupon.value) : 0;
  const total = Math.max(0, subtotal - bundle - couponDisc);
  const also = S.products.filter(p => !cart[p.id]).slice(0, 4);
  return `<h2>${t('cart')}</h2>
  ${lines.map(l => `<div class="card"><div class="row"><b>${esc(pname(l.p))}</b><span>${fmt(l.p.effective_price * l.qty)}</span></div>
    <div class="row" style="margin-top:8px"><div class="qty"><button onclick="setQty(${l.p.id},${l.qty - 1})">−</button><b>${l.qty}</b><button onclick="setQty(${l.p.id},${l.qty + 1})">+</button></div>
    <button class="btn danger sm" onclick="setQty(${l.p.id},0)">حذف</button></div></div>`).join('') || `<p class="mut">${t('empty')}</p>`}
  ${lines.length ? `
  <div class="card">
    <p class="mut">${count >= 3 ? '🎉 خصم حزمة ١٠٪ مفعّل' : `أضف ${3 - count} منتج لخصم حزمة ١٠٪`}</p>
    <div class="progress"><i style="width:${Math.min(100, count / 3 * 100)}%"></i></div>
    <div class="row"><input id="couponIn" placeholder="كوبون خصم" style="flex:1"><button class="btn sm" style="width:auto" onclick="applyCoupon(${subtotal})">تطبيق</button></div>
    ${coupon ? `<p class="mut">الكوبون ${esc(coupon.code)} مفعّل ✓</p>` : ''}
    <div class="row"><span>المجموع</span><span>${fmt(subtotal)}</span></div>
    <div class="row"><span>الخصم</span><span>−${fmt(bundle + couponDisc)}</span></div>
    <div class="row"><b>${t('total')}</b><b class="price">${fmt(total)}</b></div>
  </div>
  <div class="card"><h3>${t('checkout')}</h3>
    <label>الاسم</label><input id="coName" value="${esc(S.user?.name || '')}">
    <label>رقم الجوال</label><input id="coPhone" value="${esc(S.user?.phone || '')}" inputmode="tel">
    <label><input type="checkbox" id="coGift" style="width:auto" onchange="$('#giftMsg').classList.toggle('hidden',!this.checked)"> طلب كهدية (إخفاء السعر عن المستلم)</label>
    <textarea id="giftMsg" class="hidden" placeholder="رسالة الهدية…"></textarea>
    <label>كود بطاقة هدية (اختياري)</label><input id="coGiftCode" placeholder="ECO-XXXXXX-XXXXXX">
    ${S.user ? `<label><input type="checkbox" id="coWallet" style="width:auto"> ادفع من محفظتي (رصيدك ${fmt(S.user.wallet)})</label>
    <button class="btn ghost" onclick="topup()">${t('wallet')}</button>` : '<p class="mut">سجّل دخول لاستخدام المحفظة</p>'}
    <button class="btn" onclick="checkout()">${t('checkout')}</button>
  </div>
  ${also.length ? `<h3 class="section-title">اشترى معه أيضًا</h3><div class="grid">${also.map(productCard).join('')}</div>` : ''}` : ''}`;
}
async function applyCoupon(subtotal) {
  try { const d = await api('/api/coupon', { method: 'POST', body: { code: $('#couponIn').value, subtotal } }); coupon = d.coupon; toast('طُبّق الكوبون ✓'); render(false); }
  catch (e) { toast(e.message); }
}
async function checkout() {
  try {
    const d = await api('/api/orders', { method: 'POST', body: {
      name: $('#coName').value, phone: $('#coPhone').value,
      items: Object.entries(cart).map(([id, qty]) => ({ id: +id, qty })),
      coupon: coupon?.code, gift_code: $('#coGiftCode').value || undefined,
      gift: $('#coGift').checked, gift_message: $('#giftMsg').value,
      use_wallet: !!$('#coWallet')?.checked } });
    const ids = JSON.parse(localStorage.getItem('eco_orders') || '[]'); ids.push(d.order_id);
    localStorage.setItem('eco_orders', JSON.stringify(ids)); localStorage.setItem('eco_phone', $('#coPhone').value);
    cart = {}; coupon = null; saveCart();
    openModal(`<div style="text-align:center;font-size:54px">🎉</div><h3 style="text-align:center">تم تأكيد طلبك #${d.order_id}</h3>
      <p class="mut" style="text-align:center">المتبقي ${fmt(d.total)} — أكّد عبر واتساب</p>
      <a class="btn wa" target="_blank" href="https://wa.me/${d.whatsapp}?text=${encodeURIComponent(d.message)}">تأكيد عبر واتساب</a>
      <button class="btn ghost" onclick="closeModal();go('orders')">طلباتي</button>`);
    load();
  } catch (e) { toast(e.message); }
}

const STATUS = { new: 'جديد', preparing: 'قيد التجهيز', ready: 'جاهز', completed: 'مكتمل', cancelled: 'ملغي' };
async function renderOrders() {
  const ids = localStorage.getItem('eco_orders') || '[]'; const phone = localStorage.getItem('eco_phone') || '';
  const d = await api(`/api/my-orders?ids=${JSON.parse(ids).join(',')}&phone=${encodeURIComponent(phone)}`).catch(() => ({ orders: [] }));
  $('#app').innerHTML = `<h2>${t('orders')}</h2>` + (d.orders.map(o => `
    <div class="card"><div class="row"><b>طلب #${o.id}</b><span class="status">${STATUS[o.status] || o.status}</span></div>
    <p class="mut">${o.items.map(l => `${esc(l.name)} × ${l.qty}`).join('، ')}</p>
    ${o.gift ? `<p class="mut">🎁 هدية${o.gift_message ? ': ' + esc(o.gift_message) : ''} (السعر مخفي عن المستلم)</p>` : `<div class="row"><span>${t('total')}</span><b>${fmt(o.total)}</b></div>`}
    ${o.note ? `<p>📌 ${esc(o.note)}</p>` : ''}
    <p class="mut">${esc(o.created_at)}</p>
    <a class="btn wa" target="_blank" href="https://wa.me/${S.whatsapp}?text=${encodeURIComponent(`أنا ${o.name}، أعيد تأكيد طلبي رقم #${o.id} من ECO DARK. رقمي ${o.phone}`)}">إعادة تأكيد واتساب</a>
    <button class="btn danger" onclick="deleteOrder(${o.id},'${esc(o.phone)}')">🗑 حذف الطلب</button></div>`).join('') || `<p class="mut">${t('empty')}</p>`);
}
async function deleteOrder(id, phone) {
  if (!confirm('حذف الطلب نهائيًا؟')) return;
  try { await api('/api/orders/' + id, { method: 'DELETE', body: { phone } }); toast('تم الحذف ✓'); render(); load(); }
  catch (e) { toast(e.message); }
}
function renderAccount() {
  if (!S.user) return `<h2>${t('account')}</h2><div class="card">
    <h3>تسجيل دخول / حساب جديد</h3>
    <label>الاسم (للحساب الجديد)</label><input id="auName">
    <label>رقم الجوال أو البريد</label><input id="auLogin">
    <label>كلمة المرور</label><input id="auPass" type="password">
    <button class="btn" onclick="auth('/api/login')">تسجيل دخول</button>
    <button class="btn ghost" onclick="auth('/api/register')">إنشاء حساب</button></div>`;
  return `<h2>${t('account')}</h2>
  <div class="card"><b>${esc(S.user.name)}</b><p class="mut">${esc(S.user.phone || S.user.email)}</p></div>
  <section class="card wallet-banner"><div class="wallet-eyebrow">ECO DARK WALLET</div><h2>💳 ${t('wallet')}</h2>
    <p>${t('balance')}: <b class="price">${fmt(S.user.wallet)}</b></p>
    <div class="chips">${[50, 100, 200, 500].map(a => `<button class="chip" onclick="topup(${a})">${a}</button>`).join('')}</div>
    <button class="btn" onclick="topup()">${t('topupNow')}</button>
    <label>عندك كود شحن من الأدمن؟</label>
    <div class="row"><input id="redeemIn" placeholder="ECO-XXXXXX-XXXXXX" style="flex:1"><button class="btn sm" style="width:auto" onclick="redeem()">إضافة</button></div>
    <div id="walletTx"></div></section>
  <div class="card"><h3>🎁 بطاقات هدايا</h3>
    <div class="row"><input id="giftAmt" type="number" placeholder="المبلغ" style="flex:1"><button class="btn sm" style="width:auto" onclick="buyGift()">شراء بطاقة</button></div>
    <div id="giftList"></div></div>
  <div class="card"><h3>إعدادات الحساب</h3>
    <label>الاسم</label><input id="acName" value="${esc(S.user.name)}">
    <label>كلمة المرور الحالية</label><input id="acOld" type="password">
    <label>كلمة مرور جديدة</label><input id="acNew" type="password">
    <button class="btn" onclick="saveAccount()">حفظ</button>
    <button class="btn danger" onclick="logout()">تسجيل خروج</button></div>`;
}
async function fillWallet() {
  if (view !== 'account' || !S.user) return;
  const d = await api('/api/wallet').catch(() => null); if (!d) return;
  const tx = $('#walletTx'); if (tx) tx.innerHTML = d.tx.map(x => `<div class="row mut"><span>${esc(x.note || x.kind)} (${x.status === 'pending' ? 'بانتظار التأكيد' : x.status})</span><span>${x.amount > 0 ? '+' : ''}${fmt(x.amount)}</span></div>`).join('');
  const gl = $('#giftList'); if (gl) gl.innerHTML = d.gift_cards.map(g => `<div class="row mut"><span>${esc(g.code)}</span><span>${fmt(g.balance)} — ${g.status === 'pending' ? 'بانتظار التفعيل' : g.status}</span></div>`).join('');
}
async function auth(path) {
  try { const d = await api(path, { method: 'POST', body: { name: $('#auName').value, login: $('#auLogin').value, password: $('#auPass').value } });
    S.user = d.user; toast(`أهلًا بعودتك ${d.user.name} ✓`); await load(); go('account'); }
  catch (e) { toast(e.message); }
}
async function logout() { await api('/api/logout', { method: 'POST', body: {} }); S.user = null; S.is_admin = false; load(); }
async function saveAccount() {
  try { const d = await api('/api/account', { method: 'POST', body: { name: $('#acName').value, old_password: $('#acOld').value, new_password: $('#acNew').value || undefined } }); S.user = d.user; toast('حُفظ ✓'); render(false); }
  catch (e) { toast(e.message); }
}
async function topup(amount) {
  if (!S.user) { go('account'); return toast('سجّل دخول أولًا لشحن محفظتك'); }
  const amt = amount || prompt('مبلغ الشحن'); if (!amt) return;
  try { const d = await api('/api/wallet/topup-request', { method: 'POST', body: { amount: +amt } });
    openModal(`<h3>طلب شحن ${fmt(amt)}</h3><p class="mut">حوّل المبلغ ثم أكّد عبر واتساب، ويتفعّل رصيدك بعد تأكيد المتجر.</p>
    <a class="btn wa" target="_blank" href="https://wa.me/${d.whatsapp}?text=${encodeURIComponent(d.message)}">تأكيد الشحن واتساب</a>
    <button class="btn ghost" onclick="closeModal()">إغلاق</button>`); }
  catch (e) { toast(e.message); }
}
async function redeem() {
  try { const d = await api('/api/wallet/redeem', { method: 'POST', body: { code: $('#redeemIn').value } });
    toast(`أُضيف ${fmt(d.added)} — رصيدك ${fmt(d.wallet)} ✓`); await load(); go('account'); }
  catch (e) { toast(e.message); }
}
async function buyGift() {
  try { const d = await api('/api/gift-card/buy', { method: 'POST', body: { amount: +$('#giftAmt').value } });
    openModal(`<h3>🎁 بطاقة هدية</h3><p style="text-align:center;font-size:20px;font-weight:900">${esc(d.code)}</p>
    <p class="mut">تتفعّل بعد تأكيد المتجر استلام المبلغ واتساب.</p>
    <a class="btn wa" target="_blank" href="https://wa.me/${d.whatsapp}?text=${encodeURIComponent(d.message)}">تأكيد واتساب</a>
    <button class="btn ghost" onclick="closeModal();render()">إغلاق</button>`); }
  catch (e) { toast(e.message); }
}
async function subscribe(planId) {
  if (!S.user) { go('account'); return toast('سجّل دخول أولًا'); }
  try { const d = await api('/api/subscribe', { method: 'POST', body: { plan_id: planId } });
    toast(d.status === 'active' ? 'اشتراكك مفعّل ✓' : 'طلب اشتراكك بانتظار التأكيد');
    if (d.status !== 'active') openModal(`<h3>الاشتراك الشهري</h3><a class="btn wa" target="_blank" href="https://wa.me/${d.whatsapp}?text=${encodeURIComponent(d.message)}">تأكيد واتساب</a><button class="btn ghost" onclick="closeModal()">إغلاق</button>`);
    load(); }
  catch (e) { toast(e.message); }
}

// --- Admin (never shown to customers) ---
let AD = null;
async function renderAdmin() {
  if (!S.is_admin) {
    $('#app').innerHTML = `<h2>دخول الأدمن</h2><div class="card">
      ${S.admin_setup_needed ? '<p class="mut">⚠️ لم تُضبط كلمة مرور الأدمن بعد: ضع ADMIN_PASSWORD في متغيرات البيئة على الاستضافة وأعد التشغيل.</p>' : ''}
      <label>كلمة مرور الأدمن</label><input id="adPass" type="password">
      <button class="btn" onclick="adminLogin()">دخول</button></div>`;
    return;
  }
  AD = await api('/api/admin/data').catch(e => { toast(e.message); return null; });
  if (!AD) return;
  $('#app').innerHTML = `<h2>لوحة الأدمن</h2>
  <div class="card"><h3>📊 تقارير المبيعات</h3>
    <div class="row"><span>آخر ٧ أيام</span><b>${fmt(AD.report.week.t)} (${AD.report.week.c} طلب)</b></div>
    <div class="row"><span>آخر ٣٠ يومًا</span><b>${fmt(AD.report.month.t)} (${AD.report.month.c} طلب)</b></div>
    <div class="row"><span>زيارات المتجر</span><b>${AD.report.visits}</b></div></div>
  <div class="card"><h3>⚙️ الإعدادات</h3>
    <label>عملة الأسعار (أنت تحددها)</label>
    <select id="adCurrency">${['USD', 'SAR', 'EUR'].map(c => `<option ${AD.currency === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
    <label>رقم واتساب المتجر (دولي بدون +)</label><input id="adWa" value="${esc(AD.whatsapp)}">
    <label>كلمة مرور أدمن جديدة (اختياري)</label><input id="adNewPass" type="password">
    <button class="btn" onclick="adminSettings()">حفظ الإعدادات</button>
    <button class="btn danger" onclick="logout()">خروج الأدمن</button></div>
  <div class="card"><h3>💳 أكواد شحن / بطاقات هدايا</h3>
    <div class="row"><input id="codeAmt" type="number" placeholder="المبلغ" style="flex:1">
    <select id="codeKind" style="width:auto"><option value="topup">كود شحن محفظة</option><option value="gift">بطاقة هدية</option></select></div>
    <button class="btn" onclick="adminCode()">إنشاء كود</button>
    <div id="newCode"></div>
    ${AD.codes.slice(0, 20).map(c => `<div class="row mut"><span>${esc(c.code)} (${c.kind === 'topup' ? 'شحن' : 'هدية'})</span><span>${fmt(c.balance)} — ${c.status}${c.status === 'pending' ? ` <button class="btn sm" onclick="activateGift(${c.id})">تفعيل</button>` : ''}</span></div>`).join('')}</div>
  ${AD.pending_topups.length ? `<div class="card"><h3>⏳ طلبات شحن بانتظار التأكيد</h3>
    ${AD.pending_topups.map(x => `<div class="row"><span>${esc(x.name)} (${esc(x.login)}) — ${fmt(x.amount)}</span>
      <span><button class="btn sm" onclick="approveTopup(${x.id},true)">تأكيد</button> <button class="btn danger sm" onclick="approveTopup(${x.id},false)">رفض</button></span></div>`).join('')}</div>` : ''}
  <div class="card"><h3>📦 المنتجات</h3><button class="btn" onclick="productForm()">+ منتج جديد</button>
    ${AD.products.map(p => `<div class="row" style="margin:8px 0"><span>${esc(p.emoji)} ${esc(p.name)} — ${fmt(p.price)} (مخزون ${p.stock})</span>
      <span><button class="btn sm ghost" onclick="productForm(${p.id})">تعديل</button> <button class="btn danger sm" onclick="delProduct(${p.id})">حذف</button></span></div>`).join('')}</div>
  <div class="card"><h3>🧾 الطلبات</h3>
    ${AD.orders.map(o => `<div style="border-bottom:1px solid var(--line);padding:10px 0">
      <div class="row"><b>#${o.id} ${esc(o.name)} (${esc(o.phone)})</b><span class="status">${STATUS[o.status]}</span></div>
      <p class="mut">${o.items.map(l => `${esc(l.name)} × ${l.qty}`).join('، ')} — ${fmt(o.total)}${o.gift ? ' 🎁' : ''}</p>
      <div class="row"><select style="flex:1" onchange="orderStatus(${o.id},this.value)">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${o.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <a class="btn wa sm" target="_blank" href="https://wa.me/${String(o.phone).replace(/\D/g, '')}">واتساب العميل</a></div>
      <div class="row"><input id="note-${o.id}" placeholder="ملاحظة تظهر للعميل" value="${esc(o.note)}" style="flex:1">
      <button class="btn sm" style="width:auto" onclick="orderNote(${o.id})">حفظ</button>
      <button class="btn danger sm" style="width:auto" onclick="deleteOrder(${o.id},'')">حذف</button></div></div>`).join('') || '<p class="mut">لا طلبات</p>'}</div>
  <div class="card"><h3>👥 العملاء</h3>
    ${AD.customers.map(u => `<div class="row" style="margin:8px 0"><span>${esc(u.name)} (${esc(u.login)}) — محفظة ${fmt(u.wallet)}</span>
      <button class="btn sm ghost" onclick="walletAdjust(${u.id})">إضافة رصيد</button></div>`).join('') || '<p class="mut">لا عملاء مسجلين</p>'}</div>
  <div class="card"><h3>🎟️ كوبونات خصم</h3>
    <div class="row"><input id="cpCode" placeholder="الكود" style="flex:1"><input id="cpVal" type="number" placeholder="القيمة" style="flex:1">
    <select id="cpKind" style="width:auto"><option value="percent">٪</option><option value="amount">مبلغ</option></select></div>
    <div class="row"><input id="cpMin" type="number" placeholder="حد أدنى" style="flex:1"><input id="cpMax" type="number" placeholder="أقصى استخدام" style="flex:1"></div>
    <button class="btn" onclick="adminCoupon()">إنشاء كوبون</button>
    ${AD.coupons.map(c => `<div class="row mut"><span>${esc(c.code)} — ${c.value}${c.kind === 'percent' ? '٪' : ''} (استُعمل ${c.uses})</span>
      <button class="btn danger sm" onclick="delCoupon(${c.id})">حذف</button></div>`).join('')}</div>
  <div class="card"><h3>⭐ خطط الاشتراك الشهري</h3><button class="btn" onclick="planForm()">+ خطة جديدة</button>
    ${AD.plans.map(pl => `<div class="row" style="margin:8px 0"><span>${esc(pl.name)} — ${fmt(pl.price)}</span>
      <span><button class="btn sm ghost" onclick="planForm(${pl.id})">تعديل</button> <button class="btn danger sm" onclick="delPlan(${pl.id})">حذف</button></span></div>`).join('')}
    ${AD.subscriptions.map(s => `<div class="row mut"><span>${esc(s.user_name)} — ${esc(s.plan_name)}</span>
      <select style="width:auto" onchange="subStatus(${s.id},this.value)">${['pending', 'active', 'cancelled'].map(x => `<option ${s.status === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>`).join('')}</div>
  ${AD.stock_alerts.length ? `<div class="card"><h3>🔔 تنبيهات رجوع للمخزون</h3>${AD.stock_alerts.map(a => `<p class="mut">${esc(a.product_name)} — ${esc(a.contact)}</p>`).join('')}</div>` : ''}`;
}
async function adminLogin() {
  try { await api('/api/admin/login', { method: 'POST', body: { password: $('#adPass').value } }); S.is_admin = true; toast('أهلًا بالأدمن ✓'); render(); }
  catch (e) { toast(e.message); }
}
async function adminSettings() {
  try { await api('/api/admin/settings', { method: 'POST', body: { currency: $('#adCurrency').value, whatsapp: $('#adWa').value, new_admin_password: $('#adNewPass').value || undefined } }); toast('حُفظ ✓'); load(); }
  catch (e) { toast(e.message); }
}
async function adminCode() {
  try { const d = await api('/api/admin/code', { method: 'POST', body: { amount: +$('#codeAmt').value, kind: $('#codeKind').value } });
    $('#newCode').innerHTML = `<p style="text-align:center;font-size:20px;font-weight:900;margin:10px">${esc(d.code)}</p><p class="mut" style="text-align:center">أعطِ هذا الكود للعميل — ينضاف له ${fmt(d.amount)} مرة واحدة</p>`; }
  catch (e) { toast(e.message); }
}
async function approveTopup(id, ok) { await api('/api/admin/approve-topup', { method: 'POST', body: { id, approve: ok } }); render(); }
async function activateGift(id) { await api('/api/admin/activate-gift', { method: 'POST', body: { id } }); render(); }
async function walletAdjust(uid) { const a = prompt('المبلغ المراد إضافته لمحفظة العميل'); if (!a) return; await api('/api/admin/wallet-adjust', { method: 'POST', body: { user_id: uid, amount: +a } }); render(); }
async function orderStatus(id, status) { await api('/api/admin/order', { method: 'POST', body: { id, status } }); toast('حُدّثت حالة الطلب — تظهر للعميل ✓'); }
async function orderNote(id) { await api('/api/admin/order', { method: 'POST', body: { id, note: $('#note-' + id).value } }); toast('حُفظت الملاحظة — تظهر للعميل ✓'); }
function productForm(id) {
  const p = AD.products.find(x => x.id === id) || {};
  openModal(`<h3>${id ? 'تعديل' : 'منتج جديد'}</h3>
  <label>الاسم</label><input id="pfName" value="${esc(p.name || '')}">
  <label>الاسم بالإنجليزية</label><input id="pfNameEn" value="${esc(p.name_en || '')}">
  <label>الوصف</label><textarea id="pfDesc">${esc(p.description || '')}</textarea>
  <label>التصنيف</label><input id="pfCat" value="${esc(p.category || 'عام')}">
  <label>السعر</label><input id="pfPrice" type="number" step="0.01" value="${p.price ?? ''}">
  <label>سعر العرض (اختياري)</label><input id="pfSale" type="number" step="0.01" value="${p.sale_price ?? ''}">
  <label>نهاية العرض</label><input id="pfEnds" type="datetime-local" value="${p.offer_ends ? p.offer_ends.slice(0, 16) : ''}">
  <label>المخزون</label><input id="pfStock" type="number" value="${p.stock ?? 0}">
  <label>رابط صورة (اختياري)</label><input id="pfImg" value="${esc(p.image || '')}">
  <label>إيموجي</label><input id="pfEmoji" value="${esc(p.emoji || '🛍️')}">
  <button class="btn" onclick="saveProduct(${id || 'null'})">حفظ المنتج</button>
  <button class="btn ghost" onclick="closeModal()">إلغاء</button>`);
}
async function saveProduct(id) {
  try { await api('/api/admin/product', { method: 'POST', body: { id, name: $('#pfName').value, name_en: $('#pfNameEn').value, description: $('#pfDesc').value,
    category: $('#pfCat').value, price: +$('#pfPrice').value, sale_price: $('#pfSale').value === '' ? null : +$('#pfSale').value,
    offer_ends: $('#pfEnds').value || null, stock: +$('#pfStock').value, image: $('#pfImg').value, emoji: $('#pfEmoji').value } });
    closeModal(); toast('حُفظ المنتج ✓'); await load(); go('admin'); }
  catch (e) { toast(e.message); }
}
async function delProduct(id) { if (confirm('حذف المنتج؟')) { await api('/api/admin/product/' + id, { method: 'DELETE' }); await load(); go('admin'); } }
async function adminCoupon() {
  try { await api('/api/admin/coupon', { method: 'POST', body: { code: $('#cpCode').value, value: +$('#cpVal').value, kind: $('#cpKind').value, min_total: +$('#cpMin').value || 0, max_uses: +$('#cpMax').value || 0 } }); render(); }
  catch (e) { toast(e.message); }
}
async function delCoupon(id) { await api('/api/admin/coupon/' + id, { method: 'DELETE' }); render(); }
function planForm(id) {
  const pl = AD.plans.find(x => x.id === id) || {};
  openModal(`<h3>${id ? 'تعديل' : 'خطة اشتراك جديدة'}</h3>
  <label>اسم الخطة</label><input id="plName" value="${esc(pl.name || '')}">
  <label>الوصف</label><textarea id="plDesc">${esc(pl.description || '')}</textarea>
  <label>السعر الشهري</label><input id="plPrice" type="number" step="0.01" value="${pl.price ?? ''}">
  <label>المنتجات المشمولة</label><input id="plItems" value="${esc(pl.items || '')}">
  <button class="btn" onclick="savePlan(${id || 'null'})">حفظ</button><button class="btn ghost" onclick="closeModal()">إلغاء</button>`);
}
async function savePlan(id) {
  await api('/api/admin/plan', { method: 'POST', body: { id, name: $('#plName').value, description: $('#plDesc').value, price: +$('#plPrice').value, items: $('#plItems').value } });
  closeModal(); await load(); go('admin');
}
async function delPlan(id) { if (confirm('حذف الخطة؟')) { await api('/api/admin/plan/' + id, { method: 'DELETE' }); await load(); go('admin'); } }
async function subStatus(id, status) { await api('/api/admin/subscription', { method: 'POST', body: { id, status } }); toast('حُدّث ✓'); }

// --- Core render / modal / install ---
function openModal(html) { $('#modalCard').innerHTML = html; $('#modal').classList.remove('hidden'); tickCountdowns(); }
function closeModal() { $('#modal').classList.add('hidden'); }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
function render(scroll = true) {
  document.querySelectorAll('#bottomnav button').forEach(b => b.classList.toggle('on', b.dataset.nav === view));
  if (view === 'orders') return renderOrders();
  if (view === 'admin') return renderAdmin();
  $('#app').innerHTML =
    view === 'cart' ? renderCart() :
    view === 'account' ? renderAccount() :
    view === 'favorites' ? `<h2>♥ ${lang === 'ar' ? 'المفضلة' : 'Favorites'}</h2><div class="grid">${S.products.filter(p => favs.includes(p.id)).map(productCard).join('') || `<p class="mut">${t('empty')}</p>`}</div>` :
    renderHome();
  if (view === 'account') fillWallet();
  tickCountdowns();
}
function tickCountdowns() {
  document.querySelectorAll('[data-countdown]').forEach(el => {
    const diff = new Date(el.dataset.countdown) - Date.now();
    if (diff <= 0) { el.textContent = 'انتهى العرض'; return; }
    const h = Math.floor(diff / 36e5), m = Math.floor(diff % 36e5 / 6e4), s = Math.floor(diff % 6e4 / 1e3);
    el.textContent = `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  });
}
setInterval(tickCountdowns, 1000);
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });
function installApp() {
  if (deferredInstall) { deferredInstall.prompt(); return; }
  const ios = /iphone|ipad/i.test(navigator.userAgent);
  openModal(`<h3>ثبّت تطبيق ECO DARK</h3><p class="mut">${ios
    ? 'من سفاري: اضغط زر المشاركة ⬆ ثم «إضافة إلى الشاشة الرئيسية».'
    : 'من Chrome: اضغط ⋮ ثم «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».'}</p>
    <button class="btn ghost" onclick="closeModal()">تمام</button>`);
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
applyLang();
load().catch(() => toast('تعذّر تحميل المتجر'));
setTimeout(() => $('#splash').classList.add('gone'), 1500);
