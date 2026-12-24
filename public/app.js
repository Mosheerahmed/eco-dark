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
  ar: { home: 'الرئيسية', products: 'المنتجات', cart: 'السلة', orders: 'طلباتي', account: 'حسابي', add: 'أضف للسلة', search: 'ابحث عن منتج…', wallet: 'اشحن محفظتك', balance: 'رصيدك', topupNow: 'اشحن محفظتك الآن', out: 'نفد من المخزون', alert: 'نبّهني إذا رجع', compare: 'قارن', checkout: 'تأكيد الطلب', total: 'الإجمالي', empty: 'لا يوجد شيء هنا بعد' },
  en: { home: 'Home', products: 'Products', cart: 'Cart', orders: 'My Orders', account: 'Account', add: 'Add to cart', search: 'Search products…', wallet: 'Top up your wallet', balance: 'Your balance', topupNow: 'Top up now', out: 'Out of stock', alert: 'Notify me', compare: 'Compare', checkout: 'Confirm order', total: 'Total', empty: 'Nothing here yet' }
};
const t = k => T[lang][k] || k;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => { const v = Number(n || 0).toFixed(2); return S.currency === 'SAR' ? `${v} ر.س` : `${SYM[S.currency] || '$'}${v}`; };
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
  const lt = $('#langTxt'); if (lt) lt.textContent = lang === 'ar' ? 'EN' : 'عربي';
  const lb = $('#loginBtn'); if (lb) lb.textContent = S.user ? (lang === 'ar' ? 'حسابي' : 'Account') : (lang === 'ar' ? 'تسجيل الدخول' : 'Login');
  const ht = $('#helloTxt'); if (ht) ht.textContent = lang === 'ar' ? 'أهلًا بك' : 'Welcome';
  const bc = $('#bellCount'); if (bc) { bc.textContent = S.unread || 0; bc.classList.toggle('hidden', !S.unread); }
  document.querySelectorAll('[data-i18n]').forEach(e => e.textContent = t(e.dataset.i18n));
}
async function load() { S = await api('/api/store'); saveCart(); applyLang(); render(); }
function go(v) { view = v; window.scrollTo(0, 0); render(); }
function pname(p) { return lang === 'en' && p.name_en ? p.name_en : p.name; }
function stars(r) { return r ? `<span class="stars">${'★'.repeat(Math.round(r))}${'☆'.repeat(5 - Math.round(r))} ${r}</span>` : ''; }

function productCard(p) {
  const off = p.on_offer ? `<span class="badge">-${Math.round((1 - p.sale_price / p.price) * 100)}%</span>` : '';
  const img = p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy">` : esc(p.emoji || '🛍️');
  return `<div class="p-card ${esc(p.color || '')}">
    <div class="p-img" onclick="openProduct(${p.id})">${img}${off}
      <button class="fav ${favs.includes(p.id) ? 'on' : ''}" onclick="event.stopPropagation();toggleFav(${p.id})">♥</button></div>
    <div class="p-body">
      <div class="p-name">${esc(pname(p))}</div>${stars(p.rating)}
      <div class="p-desc">${esc(p.description)}</div>
      <div class="mut">${esc(p.category)} · ${lang === 'ar' ? 'المخزون' : 'Stock'} ${p.stock}</div>
      ${p.on_offer ? `<div class="mut">⏳ <span data-countdown="${esc(p.offer_ends)}"></span></div>` : ''}
      <div class="price">${fmt(p.effective_price)} ${p.on_offer ? `<span class="old">${fmt(p.price)}</span>` : ''}</div>
      ${p.stock > 0
        ? `<button class="btn" onclick="addCart(${p.id})">${t('add')}</button>`
        : `<div class="mut">${t('out')}</div><button class="btn ghost" onclick="stockAlert(${p.id})">${t('alert')}</button>`}
    </div></div>`;
}
function wordmarkHTML() { return `<div class="wordmark"><span class="eco">ECO</span><span class="dot">•</span><span class="dark">DARK</span></div><div class="logo-rule"><i></i></div>`; }
function footerHTML() {
  return `<footer>${wordmarkHTML()}
  <p style="margin-top:12px">${lang === 'ar' ? 'جودة تليق بك · متابعة طلبك لحظة بلحظة' : 'Quality that suits you · Track your order moment by moment'}</p>
  <p>© 2026 ZERO EAPIRE · ${lang === 'ar' ? 'جميع الحقوق محفوظة' : 'All rights reserved'}</p>
  <button class="admin-link" onclick="go('admin')">${lang === 'ar' ? 'دخول الأدمن' : 'Admin login'}</button></footer>`;
}
function renderHome() {
  const ar = lang === 'ar';
  const featured = S.products.slice(0, 8);
  const st = S.stats || { available: S.products.filter(p => p.stock > 0).length, running: 0, total_orders: 0 };
  return `
  <section class="hero"><video src="/assets/hero.mp4" poster="/assets/hero-poster.jpg" autoplay muted loop playsinline preload="metadata"></video><div class="hero-in"><div class="hero-logo">${wordmarkHTML()}</div></div></section>
  <section class="card wallet-banner">
    <span class="coin" style="width:26px;height:26px;top:16px;inset-inline-end:22px"></span>
    <span class="coin" style="width:16px;height:16px;top:52px;inset-inline-end:58px;animation-delay:1.2s"></span>
    <span class="coin" style="width:12px;height:12px;bottom:22px;inset-inline-end:34px;animation-delay:2.1s"></span>
    <div class="wallet-eyebrow">ECO DARK WALLET</div>
    <h2>${ar ? 'اشحن محفظتك' : 'Top up your wallet'}</h2>
    <p class="mut">${ar ? 'ادفع طلباتك الجاية بضغطة وحدة — رصيدك جاهز متى ما احتجته' : 'Pay for your next orders in one tap — your balance is ready whenever you need it'}</p>
    <p class="mut" style="margin-top:8px">${ar ? 'رصيدك الحالي' : 'Current balance'}: <b class="price">${S.user ? fmt(S.user.wallet) : '—'}</b></p>
    <div class="chips">${[50, 100, 200, 500].map(x => `<button class="chip" onclick="topup(${x})">${x}</button>`).join('')}</div>
    <button class="btn breathe" onclick="topup()">${ar ? 'اشحن محفظتك الآن' : 'Top up your wallet now'}</button>
    <div class="wallet-steps"><span>${ar ? '1 اختر المبلغ' : '1 Choose amount'}</span><span>${ar ? '2 حوّل واتساب' : '2 Transfer via WhatsApp'}</span><span>${ar ? '3 يتفعّل رصيدك' : '3 Balance activated'}</span></div>
  </section>
  ${S.user ? '' : `<section class="card"><h3 style="margin-top:0">${ar ? 'عندك حساب في ECO DARK؟' : 'Have an ECO DARK account?'}</h3>
    <div class="two-btns" style="margin:0"><button class="btn" onclick="go('account')">${ar ? 'تسجيل دخول' : 'Login'}</button>
    <button class="btn ghost" onclick="go('account')">${ar ? 'إنشاء حساب' : 'Create account'}</button></div></section>`}
  ${featured.length ? `
    <div class="carousel-wrap"><div class="carousel" id="carousel">${featured.map(productCard).join('')}</div>
    <div class="carousel-progress"><i id="carouselBar"></i></div></div>` : ''}
  <div class="stats">
    <div class="stat"><b>${st.available}</b><span>${ar ? 'منتج متاح' : 'Available products'}</span></div>
    <div class="stat"><b id="statRunning">${st.running}</b><span>${ar ? 'طلبات جارية' : 'Running orders'}</span></div>
    <div class="stat"><b id="statTotal">${st.total_orders}</b><span>${ar ? 'إجمالي طلباتي' : 'My total orders'}</span></div>
  </div>
  <div class="bundle-strip"><span class="pct">10%</span><div><b>${ar ? 'خصم باقة 10%' : '10% bundle discount'}</b>
    <p class="mut">${ar ? 'عند شراء 3 قطع أو أكثر — يُخصم تلقائيًا في السلة' : 'On 3 or more items — applied automatically in cart'}</p></div></div>
  <section class="card"><h3 style="margin-top:0">${ar ? 'محفظتي' : 'My wallet'}</h3>
    <p class="mut">${ar ? 'رصيدك الحالي' : 'Current balance'}: <b class="price">${S.user ? fmt(S.user.wallet) : '—'}</b></p>
    <label>${ar ? 'كود شحن المحفظة' : 'Wallet top-up code'}</label>
    <div class="row"><input id="homeRedeemIn" placeholder="ECO-XXXXXX-XXXXXX" style="flex:1">
    <button class="btn sm" style="width:auto" onclick="redeemCode('homeRedeemIn')">${ar ? 'اشحن بالكود' : 'Redeem code'}</button></div>
    <p class="mut">${ar ? 'ينضاف لمحفظتك نفس المبلغ اللي حطه الأدمن في الكود مباشرة، والكود يُستعمل مرة وحدة.' : 'The exact amount the admin put in the code is added instantly; each code works once.'}</p>
  </section>
  <section class="card"><h3 style="margin-top:0">${ar ? 'بطاقات الهدايا' : 'Gift cards'}</h3>
    <div class="row"><input id="homeGiftAmt" type="number" placeholder="${ar ? 'المبلغ' : 'Amount'}" style="flex:1">
    <button class="btn sm" style="width:auto" onclick="buyGiftAmt('homeGiftAmt')">${ar ? 'اهدِ بطاقة' : 'Gift a card'}</button></div>
    <label>${ar ? 'عندك بطاقة هدية؟ أدخل كودها' : 'Have a gift card? Enter its code'}</label>
    <div class="row"><input id="homeGiftIn" placeholder="ECO-XXXXXX-XXXXXX" style="flex:1">
    <button class="btn sm" style="width:auto" onclick="redeemGift('homeGiftIn')">${ar ? 'أضفها لمحفظتي' : 'Add to my wallet'}</button></div>
  </section>
  <div class="two-btns">
    <button class="btn" onclick="go('products')">${ar ? 'تصفّح المنتجات' : 'Browse products'}</button>
    <button class="btn ghost" onclick="go('orders')">${ar ? 'تتبّع طلباتي' : 'Track my orders'}</button>
  </div>
  <h3 class="section-title">${ar ? 'منتجاتنا' : 'Our products'}</h3>
  <div class="grid">${S.products.map(productCard).join('') || `<p class="mut">${t('empty')}</p>`}</div>
  ${compare.length ? `<button class="btn" onclick="showCompare()">${t('compare')} (${compare.length})</button>` : ''}
  <h3 class="section-title">${ar ? 'آخر طلباتي' : 'My latest orders'}</h3>
  <div id="latestOrders"><p class="mut">${t('empty')}</p></div>
  <section class="card install-card">${wordmarkHTML()}
    <h3>${ar ? 'ثبّت تطبيق ECO DARK' : 'Install the ECO DARK app'}</h3>
    <p class="mut">${ar ? 'ثبّته على شاشتك الرئيسية وافتحه كتطبيقك الخاص' : 'Install it on your home screen and open it as your own app'}</p>
    <button class="btn" onclick="installApp()">${ar ? 'ثبّت تطبيق ECO DARK' : 'Install ECO DARK app'}</button>
  </section>
  ${footerHTML()}`;
}
function renderProducts() {
  const ar = lang === 'ar';
  const cats = ['الكل', ...new Set(S.products.map(p => p.category))];
  let list = S.products.filter(p => (cat === 'الكل' || p.category === cat) &&
    (!query || normAr(p.name + ' ' + p.name_en + ' ' + p.description).includes(normAr(query))));
  if (sort === 'low') list = [...list].sort((x, y) => x.effective_price - y.effective_price);
  if (sort === 'high') list = [...list].sort((x, y) => y.effective_price - x.effective_price);
  if (sort === 'rating') list = [...list].sort((x, y) => y.rating - x.rating);
  const offers = S.products.filter(p => p.on_offer);
  const recent = recentViewed.map(id => S.products.find(p => p.id === id)).filter(Boolean).slice(0, 4);
  return `<h2>${ar ? 'المنتجات' : 'Products'}</h2>
  ${offers.length ? `<h3 class="section-title">🔥 ${ar ? 'عروض مؤقتة' : 'Timed offers'}</h3><div class="grid">${offers.map(productCard).join('')}</div>` : ''}
  <div class="search-wrap"><input id="searchIn" placeholder="${t('search')}" value="${esc(query)}" autocomplete="off"
    oninput="smartSearch(this.value)" onfocus="showSuggest()"><div id="suggest" class="suggest hidden"></div></div>
  <div class="chips">${cats.map(c => `<button class="chip ${cat === c ? 'on' : ''}" onclick="cat='${esc(c)}';render(false)">${esc(c)}</button>`).join('')}
    <select style="width:auto;margin:0" onchange="sort=this.value;render(false)">
      <option value="new">${ar ? 'الأحدث' : 'Newest'}</option><option value="low" ${sort === 'low' ? 'selected' : ''}>${ar ? 'السعر: الأقل' : 'Price: low'}</option>
      <option value="high" ${sort === 'high' ? 'selected' : ''}>${ar ? 'السعر: الأعلى' : 'Price: high'}</option><option value="rating" ${sort === 'rating' ? 'selected' : ''}>${ar ? 'الأعلى تقييمًا' : 'Top rated'}</option></select>
    <button class="chip" onclick="go('favorites')">♥ ${ar ? 'المفضلة' : 'Favorites'}</button></div>
  <div class="grid">${list.map(productCard).join('') || `<p class="mut">${t('empty')}</p>`}</div>
  ${compare.length ? `<button class="btn" onclick="showCompare()">${t('compare')} (${compare.length})</button>` : ''}
  ${recent.length ? `<h3 class="section-title">${ar ? 'شاهدته مؤخرًا' : 'Recently viewed'}</h3><div class="grid">${recent.map(productCard).join('')}</div>` : ''}
  ${S.plans.length ? `<h3 class="section-title">⭐ ${ar ? 'الاشتراك الشهري' : 'Monthly subscription'}</h3>` + S.plans.map(pl => `
    <div class="card"><div class="row"><b>${esc(pl.name)}</b><span class="price">${fmt(pl.price)}</span></div>
    <p class="mut">${esc(pl.description)} ${esc(pl.items)}</p>
    <button class="btn" onclick="subscribe(${pl.id})">${ar ? 'اشترك' : 'Subscribe'}</button></div>`).join('') : ''}
  ${footerHTML()}`;
}
async function fillHomeOrders() {
  if (view !== 'home') return;
  const ids = JSON.parse(localStorage.getItem('eco_orders') || '[]');
  const phone = localStorage.getItem('eco_phone') || '';
  const d = await api(`/api/my-orders?ids=${ids.join(',')}&phone=${encodeURIComponent(phone)}`).catch(() => ({ orders: [] }));
  const box = $('#latestOrders'); if (!box) return;
  const running = d.orders.filter(o => ['new', 'preparing', 'ready'].includes(o.status)).length;
  const sr = $('#statRunning'), st2 = $('#statTotal');
  if (sr && !S.user) sr.textContent = running;
  if (st2 && !S.user) st2.textContent = d.orders.length;
  box.innerHTML = d.orders.slice(0, 3).map(o => `<div class="card"><div class="row"><b>${lang === 'ar' ? 'طلب' : 'Order'} #${o.id}</b><span class="status">${statusTxt(o.status)}</span></div>
    <p class="mut">${o.items.map(l => `${esc(l.name)} × ${l.qty}`).join('، ')}</p>
    ${o.gift ? '' : `<div class="row"><span>${t('total')}</span><b>${fmt(o.total)}</b></div>`}</div>`).join('') || `<p class="mut">${t('empty')}</p>`;
}
async function redeemCode(inputId) {
  if (!S.user) { go('account'); return toast(lang === 'ar' ? 'سجّل دخول أولًا' : 'Login first'); }
  try { const d = await api('/api/wallet/redeem', { method: 'POST', body: { code: document.getElementById(inputId).value } });
    toast(`أُضيف ${fmt(d.added)} — رصيدك ${fmt(d.wallet)} ✓`); await load(); }
  catch (e) { toast(e.message); }
}
async function redeemGift(inputId) {
  if (!S.user) { go('account'); return toast(lang === 'ar' ? 'سجّل دخول أولًا' : 'Login first'); }
  try { const d = await api('/api/gift-card/redeem', { method: 'POST', body: { code: document.getElementById(inputId).value } });
    toast(`أُضيف ${fmt(d.added)} لمحفظتك — رصيدك ${fmt(d.wallet)} ✓`); await load(); }
  catch (e) { toast(e.message); }
}
async function buyGiftAmt(inputId) {
  if (!S.user) { go('account'); return toast(lang === 'ar' ? 'سجّل دخول أولًا' : 'Login first'); }
  try { const d = await api('/api/gift-card/buy', { method: 'POST', body: { amount: +document.getElementById(inputId).value } });
    openModal(`<h3>🎁 ${lang === 'ar' ? 'بطاقة هدية' : 'Gift card'}</h3><p style="text-align:center;font-size:20px;font-weight:900">${esc(d.code)}</p>
    <p class="mut">${lang === 'ar' ? 'تتفعّل بعد تأكيد المتجر استلام المبلغ واتساب.' : 'Activated after the store confirms payment via WhatsApp.'}</p>
    <a class="btn wa" target="_blank" href="https://wa.me/${d.whatsapp}?text=${encodeURIComponent(d.message)}">${lang === 'ar' ? 'تأكيد واتساب' : 'Confirm via WhatsApp'}</a>
    <button class="btn ghost" onclick="closeModal();render()">إغلاق</button>`); }
  catch (e) { toast(e.message); }
}
async function openNotifications() {
  if (!S.user && !S.is_admin) { go('account'); return toast(lang === 'ar' ? 'سجّل دخول لعرض إشعاراتك' : 'Login to see notifications'); }
  const d = await api('/api/notifications').catch(() => ({ notifications: S.notifications || [] }));
  openModal(`<h3>🔔 ${lang === 'ar' ? 'الإشعارات' : 'Notifications'}</h3>
    ${d.notifications.map(n => `<div class="notif-row ${n.is_read ? '' : 'unread'}"><b>${esc(n.title)}</b>${n.body ? `<p class="mut">${esc(n.body)}</p>` : ''}<p class="mut">${esc(n.created_at)}</p></div>`).join('') || `<p class="mut">${t('empty')}</p>`}
    <button class="btn ghost" onclick="closeModal()">إغلاق</button>`);
  await api('/api/notifications/read', { method: 'POST', body: {} }).catch(() => {});
  S.unread = 0; applyLang();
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
  <button class="btn ghost" onclick="toggleCompare(${p.id});closeModal();go('products')">${t('compare')}${compare.includes(p.id) ? ' ✓' : ''}</button>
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
  const alsoScores = {};
  for (const id of Object.keys(cart)) for (const [pid, n] of Object.entries((S.also_bought || {})[id] || {})) alsoScores[pid] = (alsoScores[pid] || 0) + n;
  const also = Object.entries(alsoScores).sort((x, y) => y[1] - x[1]).map(([pid]) => S.products.find(p => p.id == pid)).filter(p => p && !cart[p.id]).slice(0, 4);
  return `<h2>${t('cart')}</h2>
  ${lines.map(l => `<div class="card"><div class="row"><b>${esc(pname(l.p))}</b><span>${fmt(l.p.effective_price * l.qty)}</span></div>
    <div class="row" style="margin-top:8px"><div class="qty"><button onclick="setQty(${l.p.id},${l.qty - 1})">−</button><b>${l.qty}</b><button onclick="setQty(${l.p.id},${l.qty + 1})">+</button></div>
    <button class="btn danger sm" onclick="setQty(${l.p.id},0)">حذف</button></div></div>`).join('') || `<p class="mut">${t('empty')}</p>`}
  ${lines.length ? `
  <div class="card">
    <p class="mut">${count >= 3 ? (lang==='ar'?'🎉 خصم حزمة ١٠٪ مفعّل':'🎉 10% bundle discount active') : (lang==='ar'?`أضف ${3 - count} منتج لخصم حزمة ١٠٪`:`Add ${3 - count} more for 10% bundle discount`)}</p>
    <div class="progress"><i style="width:${Math.min(100, count / 3 * 100)}%"></i></div>
    <div class="row"><input id="couponIn" placeholder="${lang==='ar'?'كوبون خصم':'Coupon code'}" style="flex:1"><button class="btn sm" style="width:auto" onclick="applyCoupon(${subtotal})">${lang==='ar'?'تطبيق':'Apply'}</button></div>
    ${coupon ? `<p class="mut">الكوبون ${esc(coupon.code)} مفعّل ✓</p>` : ''}
    <div class="row"><span>${lang==='ar'?'المجموع':'Subtotal'}</span><span>${fmt(subtotal)}</span></div>
    <div class="row"><span>${lang==='ar'?'الخصم':'Discount'}</span><span>−${fmt(bundle + couponDisc)}</span></div>
    <div class="row"><b>${t('total')}</b><b class="price">${fmt(total)}</b></div>
  </div>
  <div class="card"><h3>${t('checkout')}</h3>
    <label>${lang==='ar'?'الاسم':'Name'}</label><input id="coName" value="${esc(S.user?.name || '')}">
    <label>${lang==='ar'?'رقم الجوال':'Phone number'}</label><input id="coPhone" value="${esc(S.user?.phone || '')}" inputmode="tel">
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
const STATUS_EN = { new: 'New', preparing: 'Preparing', ready: 'Ready', completed: 'Completed', cancelled: 'Cancelled' };
const statusTxt = k => (lang === 'ar' ? STATUS[k] : STATUS_EN[k]) || k;
async function renderOrders() {
  const ids = localStorage.getItem('eco_orders') || '[]'; const phone = localStorage.getItem('eco_phone') || '';
  const d = await api(`/api/my-orders?ids=${JSON.parse(ids).join(',')}&phone=${encodeURIComponent(phone)}`).catch(() => ({ orders: [] }));
  $('#app').innerHTML = `<h2>${t('orders')}</h2>` + (d.orders.map(o => `
    <div class="card"><div class="row"><b>${lang === 'ar' ? 'طلب' : 'Order'} #${o.id}</b><span class="status">${statusTxt(o.status)}</span></div>
    <p class="mut">${o.items.map(l => `${esc(l.name)} × ${l.qty}`).join('، ')}</p>
    ${o.gift ? `<p class="mut">🎁 هدية${o.gift_message ? ': ' + esc(o.gift_message) : ''} (السعر مخفي عن المستلم)</p>` : `<div class="row"><span>${t('total')}</span><b>${fmt(o.total)}</b></div>`}
    ${o.note ? `<p>📌 ${esc(o.note)}</p>` : ''}
    <p class="mut">${esc(o.created_at)}</p>
    <a class="btn wa" target="_blank" href="https://wa.me/${S.whatsapp}?text=${encodeURIComponent(`أنا ${o.name}، أعيد تأكيد طلبي رقم #${o.id} من ECO DARK. رقمي ${o.phone}`)}">${lang === 'ar' ? 'إعادة تأكيد واتساب' : 'Re-confirm via WhatsApp'}</a>
    <button class="btn danger" onclick="deleteOrder(${o.id},'${esc(o.phone)}')">${lang === 'ar' ? '🗑 حذف الطلب' : '🗑 Delete order'}</button></div>`).join('') || `<p class="mut">${t('empty')}</p>`);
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
    <label>${lang==='ar'?'الاسم':'Name'}</label><input id="acName" value="${esc(S.user.name)}">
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
  <label>${lang==='ar'?'الاسم':'Name'}</label><input id="pfName" value="${esc(p.name || '')}">
  <label>الاسم بالإنجليزية</label><input id="pfNameEn" value="${esc(p.name_en || '')}">
  <label>الوصف</label><textarea id="pfDesc">${esc(p.description || '')}</textarea>
  <label>التصنيف</label><input id="pfCat" value="${esc(p.category || 'عام')}">
  <label>السعر</label><input id="pfPrice" type="number" step="0.01" value="${p.price ?? ''}">
  <label>سعر العرض (اختياري)</label><input id="pfSale" type="number" step="0.01" value="${p.sale_price ?? ''}">
  <label>نهاية العرض</label><input id="pfEnds" type="datetime-local" value="${p.offer_ends ? p.offer_ends.slice(0, 16) : ''}">
  <label>المخزون</label><input id="pfStock" type="number" value="${p.stock ?? 0}">
  <label>رابط صورة (اختياري)</label><input id="pfImg" value="${esc(p.image || '')}">
  <label>إيموجي</label><input id="pfEmoji" value="${esc(p.emoji || '🛍️')}">
  <label>لون البطاقة (clay / plum)</label><input id="pfColor" value="${esc(p.color || '')}">
  <label>انباع (عدد ابتدائي)</label><input id="pfSold" type="number" value="${p.sold ?? 0}">
  <button class="btn" onclick="saveProduct(${id || 'null'})">حفظ المنتج</button>
  <button class="btn ghost" onclick="closeModal()">إلغاء</button>`);
}
async function saveProduct(id) {
  try { await api('/api/admin/product', { method: 'POST', body: { id, name: $('#pfName').value, name_en: $('#pfNameEn').value, description: $('#pfDesc').value,
    category: $('#pfCat').value, color: $('#pfColor').value, sold: +$('#pfSold').value || 0, price: +$('#pfPrice').value, sale_price: $('#pfSale').value === '' ? null : +$('#pfSale').value,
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
    view === 'products' ? renderProducts() :
    view === 'cart' ? renderCart() :
    view === 'account' ? renderAccount() :
    view === 'favorites' ? `<h2>♥ ${lang === 'ar' ? 'المفضلة' : 'Favorites'}</h2><div class="grid">${S.products.filter(p => favs.includes(p.id)).map(productCard).join('') || `<p class="mut">${t('empty')}</p>`}</div>` :
    renderHome();
  if (view === 'account') fillWallet();
  if (view === 'home') fillHomeOrders();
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
setTimeout(() => $('#splash').classList.add('gone'), 1350);

/* ===== Original-parity enhancements (same look/motion as Muse original) ===== */
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const normAr = s => String(s||'').toLowerCase().replace(/[ً-ٰٟ]/g,'').replace(/[إأآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/ؤ/g,'و').replace(/ئ/g,'ي').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim();
let recentViewed = JSON.parse(localStorage.getItem('eco_recent')||'[]');
let recentSearch = JSON.parse(localStorage.getItem('eco_searches')||'[]');
const _productCard = productCard;
productCard = function(p){
  let html = _productCard(p);
  html = html.replace(/<div class="p-card([^"]*)">/, `<div class="p-card$1" data-pid="${p.id}"><span class="sheen"></span>`);
  if ((S.best_sellers||[]).includes(p.id) && p.sold_count) html = html.replace('</button></div>', `</button><span class="best-badge">⭐ ${lang==='ar'?'الأكثر مبيعًا':'Best seller'} · ${lang==='ar'?'انباع':'Sold'} ${p.sold_count}</span></div>`);
  return html;
};
function smartSearch(v){
  query = v;
  const nq = normAr(v);
  const pos = $('#app').scrollTop;
  // re-render grid only via full render but keep focus
  render(false);
  const inp = $('#searchIn'); if (inp){ inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); showSuggest(); }
}
function showSuggest(){
  const box = $('#suggest'); if(!box) return;
  const nq = normAr(query);
  let items = [];
  if (nq) items = S.products.filter(p=>normAr(p.name+' '+p.name_en+' '+p.description).includes(nq)).slice(0,5).map(p=>pname(p));
  else items = [...recentSearch.slice(0,3), ...S.products.slice(0,3).map(pname)];
  if (nq && !items.length){
    const near = S.products.map(p=>({p,score:[...normAr(p.name)].filter(c=>nq.includes(c)).length})).sort((a,b)=>b.score-a.score)[0];
    if (near && near.score>1) items = [`${lang==='ar'?'هل تقصد':'Did you mean'}: ${pname(near.p)}`];
  }
  box.innerHTML = items.map(i=>`<button onclick="pickSuggest('${esc(i.replace(/^.*?: /,''))}')">${esc(i)}</button>`).join('');
  box.classList.toggle('hidden', !items.length);
}
function pickSuggest(v){
  query = v; recentSearch = [v, ...recentSearch.filter(x=>x!==v)].slice(0,6);
  localStorage.setItem('eco_searches', JSON.stringify(recentSearch)); render(false);
}
// filter with normalized Arabic by patching renderHome list: monkey via query normalization in original includes is bypassed by also matching in smartSearch re-render (original uses raw includes; normalize query chars on pick)
const _addCart = addCart;
addCart = function(id){
  const card = document.querySelector(`.p-card[data-pid="${id}"] .p-img`);
  const cartBtn = document.querySelector('#bottomnav [data-nav="cart"]');
  if (card && cartBtn && !reduced){
    const r1 = card.getBoundingClientRect(), r2 = cartBtn.getBoundingClientRect();
    const fly = document.createElement('div'); fly.className='fly';
    fly.innerHTML = card.querySelector('img') ? `<img src="${card.querySelector('img').src}">` : card.textContent.trim().slice(0,2);
    fly.style.left = r1.left+'px'; fly.style.top = r1.top+'px';
    document.body.appendChild(fly);
    const dx = r2.left+r2.width/2-(r1.left+27), dy = r2.top+r2.height/2-(r1.top+27);
    fly.animate([
      {transform:'translate(0,0) scale(1)',opacity:1},
      {transform:`translate(${dx*0.55}px,${dy-120}px) scale(.75)`,opacity:1,offset:.55},
      {transform:`translate(${dx}px,${dy}px) scale(.25)`,opacity:.35}
    ],{duration:750,easing:'cubic-bezier(.22,.8,.3,1)'}).onfinish=()=>{fly.remove();cartBtn.classList.remove('cart-pulse');void cartBtn.offsetWidth;cartBtn.classList.add('cart-pulse');};
  }
  _addCart(id);
};
const _toggleFav = toggleFav;
toggleFav = function(id){
  const btn = event?.target?.closest?.('.fav');
  const adding = !favs.includes(id);
  _toggleFav(id);
  if (btn && adding && !reduced){
    const r = btn.getBoundingClientRect();
    for(let i=0;i<8;i++){
      const b=document.createElement('span'); b.className='heart-bit'; b.textContent='♥';
      b.style.left=(r.left+r.width/2)+'px'; b.style.top=(r.top+r.height/2)+'px';
      document.body.appendChild(b);
      const a=(i/8)*Math.PI*2, d=34+Math.random()*22;
      b.animate([{transform:'translate(-50%,-50%) scale(.6)',opacity:1},{transform:`translate(${Math.cos(a)*d-6}px,${Math.sin(a)*d-6}px) scale(1.1)`,opacity:0}],{duration:650,easing:'ease-out'}).onfinish=()=>b.remove();
    }
  }
};
function celebrate(x=innerWidth/2,y=innerHeight/2){
  if (reduced) return;
  for(let i=0;i<42;i++){
    const p=document.createElement('span'); p.className='particle';
    p.style.left=x+'px'; p.style.top=y+'px';
    p.style.background=i%2?'linear-gradient(180deg,#fff,#c9d6e6)':'linear-gradient(180deg,#7fd4ff,#3db9ff)';
    p.style.boxShadow='0 0 10px rgba(61,185,255,.7)';
    document.body.appendChild(p);
    const a=Math.random()*Math.PI*2, d=90+Math.random()*190;
    p.animate([
      {transform:'translate(-50%,-50%) rotate(0)',opacity:1},
      {transform:`translate(${Math.cos(a)*d}px,${Math.sin(a)*d+130}px) rotate(${Math.random()*540-270}deg)`,opacity:0}
    ],{duration:1100+Math.random()*500,easing:'cubic-bezier(.16,.84,.44,1)'}).onfinish=()=>p.remove();
  }
}
const _auth = auth;
auth = async function(path){ const before=S.user; await _auth(path); if(!before && S.user) celebrate(); };
const _openProduct = openProduct;
openProduct = async function(id){
  recentViewed=[id,...recentViewed.filter(x=>x!==id)].slice(0,8);
  localStorage.setItem('eco_recent',JSON.stringify(recentViewed));
  const img=document.querySelector(`.p-card[data-pid="${id}"] .p-img`);
  const r=img?img.getBoundingClientRect():null;
  await _openProduct(id);
  // also-bought from real orders
  const pairs=(S.also_bought||{})[id]||{};
  const also=Object.entries(pairs).sort((a,b)=>b[1]-a[1]).map(([pid])=>S.products.find(p=>p.id==pid)).filter(Boolean).slice(0,4);
  if(also.length){ const c=$('#modalCard'); c.insertAdjacentHTML('beforeend',`<h4 style="margin:14px 0 6px">${lang==='ar'?'اشترى معه أيضًا':'Also bought'}</h4><div class="grid">${also.map(productCard).join('')}</div>`); }
  if(r && !reduced){
    const target=$('#modalCard .p-img');
    if(target){ const r2=target.getBoundingClientRect();
      target.animate([{transform:`translate(${r.left-r2.left}px,${r.top-r2.top}px) scale(${r.width/r2.width},${r.height/r2.height})`,opacity:.7},{transform:'none',opacity:1}],{duration:480,easing:'cubic-bezier(.22,.8,.3,1)'}); }
  }
};
function deliveryCard(o){
  const steps=[lang==='ar'?'تم التأكيد':'Confirmed',lang==='ar'?'تم الاستلام':'Picked up',lang==='ar'?'في الطريق':'On the way'];
  const idx=o.status==='completed'?3:o.status==='ready'?2:o.status==='preparing'?1:1;
  return `<div class="delivery"><span class="moon"></span>
    <div class="shop"><div><div class="wordmark"><span class="eco">ECO</span><span class="dot">•</span><span class="dark">DARK</span></div><div class="logo-rule"><i></i></div></div></div>
    <div class="parcel">📦</div><div class="scooter">🛵</div><div class="road"></div></div>
    <div class="timeline">${steps.map((s,i)=>`<div class="step ${i<idx?'done':''}">${s}</div>`).join('')}</div>`;
}
const _checkout = checkout;
checkout = async function(){
  const beforeIds=JSON.parse(localStorage.getItem('eco_orders')||'[]');
  await _checkout();
  const ids=JSON.parse(localStorage.getItem('eco_orders')||'[]');
  const newId=ids.find(i=>!beforeIds.includes(i));
  if(newId){
    celebrate();
    const c=$('#modalCard');
    if(c) c.insertAdjacentHTML('afterbegin', deliveryCard({status:'new'}));
  }
};
// orders: timeline + delivery card + shredder
const _renderOrders = renderOrders;
renderOrders = async function(){
  await _renderOrders();
  document.querySelectorAll('#app .card').forEach(card=>{
    const m=card.textContent.match(/#(\d+)/); if(!m) return;
    const statusTxt=card.querySelector('.status')?.textContent||'';
    const key=Object.entries(STATUS).find(([,v])=>v===statusTxt)?.[0]||'new';
    const steps=['جديد','قيد التجهيز','جاهز','مكتمل'];
    const idx=key==='cancelled'?-1:steps.indexOf(STATUS[key]);
    card.insertAdjacentHTML('beforeend',
      (key==='cancelled'?'<p class="mut">❌ ملغي</p>':`<div class="timeline">${steps.map((s,i)=>`<div class="step ${i<=idx?'done':''}">${s}</div>`).join('')}</div>`)+deliveryCard({status:key}));
    const delBtn=card.querySelector('button.danger');
    if(delBtn) delBtn.outerHTML=shredderHTML(+m[1], '');
  });
};
function shredderHTML(id, phone){
  return `<button class="shredder" data-shred="${id}" onclick="shredOrder(this,${id},'${esc(phone||'')}')">
    <span class="screw" style="top:8px;inset-inline-start:8px"></span><span class="screw" style="bottom:8px;inset-inline-end:8px"></span>
    <span class="vents"></span><span class="ring" style="--p:0"></span>
    <span class="sh-label">${lang==='ar'?'حذف الطلب':'Delete order'} #${id}</span>
    <span class="brand">ECO DARK</span>
    <span class="lcd" style="float:inline-end"><span class="led"></span><span class="lcd-txt">${lang==='ar'?'جاهز':'Ready'}</span></span>
    <span class="slot" style="display:block"><span class="paper">${lang==='ar'?'طلب':'Order'} #${id}<span class="stamp">ECO DARK</span></span><span class="teeth"></span></span>
    <span class="bin" style="display:block"><span class="strips">${'<i style="height:4px"></i>'.repeat(18)}</span></span>
    <span class="sh-bar" style="display:block"><i></i></span>
    <span class="done-check">✓ ${lang==='ar'?'تم الحذف':'Deleted'}</span></button>`;
}
async function shredOrder(el,id,phone){
  if(el.classList.contains('working')) return;
  el.classList.add('working');
  const lcd=el.querySelector('.lcd-txt'), bar=el.querySelector('.sh-bar i'), paper=el.querySelector('.paper'),
        ring=el.querySelector('.ring'), strips=[...el.querySelectorAll('.strips i')];
  let p=0, done=false, failed=null;
  const req=api('/api/orders/'+id,{method:'DELETE',body:{phone}}).then(()=>done=true).catch(e=>{failed=e;done=true;});
  const tick=setInterval(()=>{
    p=Math.min(done&&!failed?100:92, p+ (reduced?100:4+Math.random()*5));
    lcd.textContent=(lang==='ar'?'جارٍ التمزيق ':'Shredding ')+Math.floor(p)+'%';
    bar.style.width=p+'%'; ring.style.setProperty('--p',p);
    paper.style.transform=`translateY(${p*0.52}px)`;
    strips.forEach((s,i)=>s.style.height=(4+p*0.28*((i%5)+2)/4)+'px');
    if(p>=100){ clearInterval(tick); el.classList.remove('working'); el.classList.add('done');
      lcd.textContent='✓ '+(lang==='ar'?'تم الحذف':'Deleted');
      setTimeout(()=>{ toast(lang==='ar'?'تم الحذف ✓':'Deleted ✓'); render(); load(); }, reduced?50:850); }
    if(done&&failed){ clearInterval(tick); el.classList.remove('working'); lcd.textContent=lang==='ar'?'جاهز':'Ready';
      bar.style.width='0'; paper.style.transform=''; toast(failed.message); }
  },70);
  await req;
}
// admin delete buttons -> shredder (after admin render)
const _renderAdmin = renderAdmin;
renderAdmin = async function(){
  await _renderAdmin();
  document.querySelectorAll('#app button.danger').forEach(b=>{
    const m=(b.getAttribute('onclick')||'').match(/deleteOrder\((\d+)/);
    if(m) b.outerHTML=shredderHTML(+m[1],'');
  });
};
// nav sliding glow + carousel init + tilt, after each render
const _render = render;
render = function(scroll=true){
  const r=_render(scroll);
  requestAnimationFrame(()=>{
    const glow=$('#navGlow'), active=document.querySelector('#bottomnav button.on'), nav=$('#bottomnav');
    if(glow&&active&&nav){ const nr=nav.getBoundingClientRect(), ar=active.getBoundingClientRect();
      glow.style.width=ar.width+'px'; glow.style.opacity='1';
      glow.style.transform=`translateX(${ar.left-nr.left- (document.dir==='rtl'?0:0)}px)`; glow.style.left='0'; }
    initCarousel(); initTilt();
  });
  return r;
};
let carouselTimer=null;
function initCarousel(){
  const c=$('#carousel'); if(!c) return;
  const bar=$('#carouselBar');
  const update=()=>{ const max=c.scrollWidth-c.clientWidth; const ratio=max>0?Math.abs(c.scrollLeft)/max:0;
    if(bar){ bar.style.width=(100/Math.max(1,c.children.length))+'%'; bar.style.transform=`translateX(${ratio*(c.clientWidth-40)}px)`; } };
  c.addEventListener('scroll',update,{passive:true}); update();
  let down=false,startX=0,startL=0;
  c.addEventListener('pointerdown',e=>{down=true;startX=e.clientX;startL=c.scrollLeft;});
  addEventListener('pointermove',e=>{ if(down) c.scrollLeft=startL-(e.clientX-startX); });
  addEventListener('pointerup',()=>down=false);
  clearInterval(carouselTimer);
  if(!reduced) carouselTimer=setInterval(()=>{
    if(!document.body.contains(c)||document.hidden) return;
    const w=c.children[0]?c.children[0].offsetWidth+14:280;
    const max=c.scrollWidth-c.clientWidth;
    if(Math.abs(c.scrollLeft)>=max-10) c.scrollTo({left:0,behavior:'smooth'});
    else c.scrollBy({left:document.dir==='rtl'?-w:w,behavior:'smooth'});
  },3400);
}
function initTilt(){
  if(reduced) return;
  document.querySelectorAll('.p-card').forEach(card=>{
    if(card.dataset.tilt) return; card.dataset.tilt='1';
    card.addEventListener('pointermove',e=>{
      const r=card.getBoundingClientRect();
      const x=(e.clientX-r.left)/r.width, y=(e.clientY-r.top)/r.height;
      card.style.transform=`perspective(700px) rotateY(${(x-.5)*7}deg) rotateX(${(.5-y)*7}deg) translateY(-3px)`;
      card.style.setProperty('--mx',(x*100)+'%'); card.style.setProperty('--my',(y*100)+'%');
    });
    card.addEventListener('pointerleave',()=>card.style.transform='');
  });
}
// eyes follow touch/cursor
addEventListener('pointermove',e=>{
  const x=(e.clientX/innerWidth-.5)*6, y=(e.clientY/innerHeight-.5)*4;
  document.documentElement.style.setProperty('--px',x+'px');
  document.documentElement.style.setProperty('--py',y+'px');
},{passive:true});
// pull to refresh
let pullY=null;
addEventListener('touchstart',e=>{ if(scrollY<=0) pullY=e.touches[0].clientY; },{passive:true});
addEventListener('touchmove',e=>{
  if(pullY==null) return;
  const d=e.touches[0].clientY-pullY, el=$('#pullRefresh');
  if(d>0&&el) el.style.height=Math.min(64,d*0.55)+'px';
},{passive:true});
addEventListener('touchend',async()=>{
  const el=$('#pullRefresh'); if(!el) return;
  if(parseInt(el.style.height||0)>44){ el.classList.add('spin'); el.style.height='56px';
    try{ await load(); }catch{} el.classList.remove('spin'); }
  el.style.height='0'; pullY=null;
});

/* Admin tabs like original: home/products/manual order/orders/customers */
let adminTab = 'home';
const _renderAdminTabs = renderAdmin;
renderAdmin = async function(){
  await _renderAdminTabs();
  if (!S.is_admin) return;
  const app = $('#app'); if (!app || app.querySelector('.admin-tabs')) return;
  const tabs = [['home','الرئيسية'],['products','المنتجات'],['manual','طلب يدوي'],['orders','الطلبات'],['customers','العملاء']];
  const bar = document.createElement('div'); bar.className='chips admin-tabs';
  bar.innerHTML = tabs.map(([k,v])=>`<button class="chip ${adminTab===k?'on':''}" onclick="adminTab='${k}';render()">${v}</button>`).join('');
  const h2 = app.querySelector('h2'); if (h2) h2.after(bar);
  const map = {'تقارير':'home','الإعدادات':'home','أكواد':'home','طلبات شحن':'home','كوبونات':'home','خطط':'home','تنبيهات رجوع':'home','المنتجات':'products','الطلبات':'orders','العملاء':'customers'};
  app.querySelectorAll(':scope > .card').forEach(card=>{
    const head = card.querySelector('h3')?.textContent || '';
    const sec = Object.entries(map).find(([k])=>head.includes(k))?.[1] || 'home';
    card.style.display = (adminTab===sec) ? '' : 'none';
  });
  if (adminTab==='manual'){
    const d=document.createElement('div'); d.className='card';
    d.innerHTML=`<h3>طلب يدوي</h3><label>اسم العميل</label><input id="moName"><label>رقم الجوال</label><input id="moPhone" inputmode="tel">
    <label>المنتج</label><select id="moProduct">${S.products.map(p=>`<option value="${p.id}">${esc(pname(p))} — ${fmt(p.effective_price)}</option>`).join('')}</select>
    <label>الكمية</label><input id="moQty" type="number" value="1" min="1">
    <button class="btn" onclick="manualOrder()">إنشاء الطلب</button>`;
    app.appendChild(d);
  }
};
async function manualOrder(){
  try{ const d=await api('/api/orders',{method:'POST',body:{name:$('#moName').value,phone:$('#moPhone').value,items:[{id:+$('#moProduct').value,qty:+$('#moQty').value||1}]}});
    toast('أُنشئ الطلب #'+d.order_id+' ✓'); adminTab='orders'; render(); }
  catch(e){ toast(e.message); }
}
