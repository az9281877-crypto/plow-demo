import {deliveryAvailability, deliveryQuote, displayAddress, exampleAddress, exampleRoute, formatDistance, formatOrderNumber} from './delivery.mjs';

const main = document.querySelector('#main');
const topbar = document.querySelector('#top');
const bottom = document.querySelector('#bottom');
const sheet = document.querySelector('#sheet');
const toast = document.querySelector('#toast');
const staticDemo = document.documentElement.dataset.mode === 'demo';
const roleNames = {customer: 'Покупатель', staff: 'Сотрудник', owner: 'Владелец'};
const requestedRole = staticDemo ? new URLSearchParams(location.search).get('role') : location.pathname.split('/')[1];
const role = Object.hasOwn(roleNames, requestedRole) ? requestedRole : 'customer';
const roleUrl = (target) => staticDemo ? './app.html?role=' + target : target === 'customer' ? '/' : '/' + target;
let session = {role: null, preview: false};
let store;
let storagePrefix = '';
const zones = {continent: 'ТЦ «Континент»', district: 'Московский район'};
if (role === 'staff') document.title = 'PLOW — заказы кафе';
if (role === 'owner') document.title = 'PLOW — управление кафе';
const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 2, minimumFractionDigits: 0 });
const clock = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow' });
const date = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow' });
const labels = {
  sent: 'Заказ оформлен', accepted: 'Заказ принят', preparing: 'Готовится',
  delivering: 'Передан на доставку', delivered: 'Доставлен', cancelled: 'Заказ отменён', rejected: 'Заказ отклонён',
};
const statusFlow = ['sent', 'accepted', 'preparing', 'delivering', 'delivered'];
const nextAction = { sent: 'Принять заказ', accepted: 'Начать готовить', preparing: 'Передать на доставку', delivering: 'Отметить доставленным' };
const terminal = new Set(['delivered', 'cancelled', 'rejected']);
const nav = [['home', 'Главная', 'home'], ['menu', 'Меню', 'menu'], ['orders', 'Заказы', 'receipt'], ['profile', 'Профиль', 'person']];
const paths = {
  home:'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z',menu:'M5 3v6a3 3 0 0 0 6 0V3M8 3v18m11 0V3c-3 2-4 5-4 10h4',
  receipt:'M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2zM9 10h6m-6 4h6',person:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8v-2a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v2',
  pin:'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0ZM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  search:'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 4 4',plus:'M12 5v14M5 12h14',minus:'M5 12h14',
  bag:'M4 8h16l1 13H3zM8 9V7a4 4 0 0 1 8 0v2',close:'m6 6 12 12M18 6 6 18',arrow:'M4 12h15m-6-6 6 6-6 6',
  back:'M20 12H5m6-6-6 6 6 6',chevron:'m9 6 6 6-6 6',clock:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18 M12 7v5l3 2',
  check:'m5 12 4 4L19 6',moon:'M20.5 15a8.8 8.8 0 0 1-11.4-11 9 9 0 1 0 11.4 11Z',sun:'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4',
  bell:'M6 17v-6a6 6 0 0 1 12 0v6l2 2H4l2-2Zm4 5h4',
  qr:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zm4 4h3v3h-3m3-7v2',
  trash:'M4 7h16M9 7V4h6v3m3 0-1 14H7L6 7m4 3v7m4-7v7',
  plate:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-4a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z',
  brand:'M12 2c1 4 3 6 6 7-1 3-2 5-6 8-4-3-5-5-6-8 3-1 5-3 6-7Zm0 15v5M3 12c0 4 3 7 9 8m9-8c0 4-3 7-9 8',
};
const e = (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const icon = (name, size = 22) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
const rub = (value) => money.format(Number(value) || 0);
const formatDate = (value, formatter = date) => value && !Number.isNaN(Date.parse(value)) ? formatter.format(new Date(value)) : '';
const data = (name, fallback) => {
  try { return JSON.parse(storagePrefix && localStorage.getItem(storagePrefix + name)) ?? fallback; } catch { return fallback; }
};
function save(name, value) {
  try { if (storagePrefix) localStorage.setItem(storagePrefix + name, JSON.stringify(value)); } catch {}
}
function makeId() {
  const values = crypto.getRandomValues(new Uint32Array(4));
  return Array.from(values, (value) => value.toString(16).padStart(8, '0')).join('');
}
let catalog = { categories: [], items: [], settings: {} };
let orders = [];
let view = ['menu', 'orders', 'profile'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
let staffFilter = 'active';
let category = 'all';
let search = '';
let selectedOrder = '';
let cart = [];
let delivery = {};
let checkoutDraft = null;
let checkoutQuote;
let pendingRequest;
let lastOrders = '';
let lastCatalog = '';
let menuBusy = false;
let orderBusy = false;
let sheetState = '';
let toastTimer;
let audio;
let knownSent;
let unavailable = false;

function applyTheme() {
  const theme = data('theme', 'system');
  if (theme === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}
applyTheme();

async function api(url, method = 'GET', body) {
  if (staticDemo) return store(url, method, body);
  const response = await fetch(url, {
    method,
    headers: {'X-PLOW-Preview-Role': role, ...(body === undefined ? {} : {'Content-Type': 'application/json'})},
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error || 'Сервис временно недоступен. Попробуйте ещё раз.');
    error.status = response.status;
    throw error;
  }
  return result;
}

function announce(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 4200);
}
function report(error, scope = document) {
  const inline = scope.querySelector('[data-error]');
  if (inline) {
    inline.textContent = error.message;
    inline.hidden = false;
  } else announce(error.message);
}

const byId = (id) => catalog.items.find((item) => String(item.id) === String(id));
const canOrder = (item) => !!item && item.active !== false && !item.archived && !item.stopped;
const optionsOf = (item) => Array.isArray(item?.options) ? item.options : [];
const optionOf = (item, name) => optionsOf(item).find((option) => option.name === name);
const priceOf = (item, option) => Number(item?.price ?? 0) + Number(optionOf(item, option)?.priceDelta ?? 0);
const isOrderable = (line) => canOrder(line.item) && (!optionsOf(line.item).length || Boolean(optionOf(line.item, line.option)));
const norm = (value) => String(value ?? '').toLocaleLowerCase('ru').replaceAll('ё', 'е').trim();
const totalCount = () => cart.reduce((total, row) => total + row.quantity, 0);
const cartLines = () => cart.map((row) => ({ ...row, item: byId(row.id) }));
const subtotal = () => cartLines().reduce((total, row) => total + Math.round(priceOf(row.item, row.option) * 100) * row.quantity, 0) / 100;
function defaultZone() {
  return !deliveryAvailability(catalog.settings, 'continent') || deliveryAvailability(catalog.settings, 'district') ? 'continent' : 'district';
}
function locationText(customer) {
  if (Object.hasOwn(zones, customer?.zone)) return [zones[customer.zone], displayAddress(customer)].filter(Boolean).join(' · ');
  return [customer?.pavilion && 'Павильон ' + customer.pavilion, customer?.floor && 'этаж ' + customer.floor, customer?.sector].filter(Boolean).join(', ') || 'Место доставки не указано';
}
function currentQuote({feeCents}) {
  return {
    lines: cart.map((line) => ({...line, expectedPriceCents: Math.round(priceOf(byId(line.id), line.option) * 100)})),
    expectedFeeCents: feeCents,
    expectedTotalCents: feeCents === null ? null : Math.round(subtotal() * 100) + feeCents,
  };
}
const qtyOf = (id) => cart.filter((row) => row.id === id).reduce((sum, row) => sum + row.quantity, 0);
const status = (order) => `<span class="status-pill" data-status="${e(order.status)}">${e(role === 'staff' && order.status === 'sent' ? 'Новый заказ' : labels[order.status] || order.status)}</span>`;
const orderNumber = (order) => e(formatOrderNumber(order.number));
const image = (item, className = '', eager = false) => {
  const photo = item?.photo || '';
  const menuFile = /^\/?assets\/menu\/[a-z\d._-]+$/i.test(photo);
  const upload = /^\/uploads\/[a-z\d._-]+$/i.test(photo) || (staticDemo && /^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(photo));
  if (!menuFile && !upload) return `<div class="${className} image-empty" aria-label="Фото не опубликовано" role="img">${icon('plate', 32)}<span>Фото не опубликовано</span></div>`;
  const src = menuFile && staticDemo ? './' + photo.replace(/^\//, '') : photo;
  return `<div class="${className}"><img src="${e(src)}" alt="${e(item.name)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" width="480" height="480"></div>`;
};

function navItems() {
  return nav.map(([id, label, name]) => `<a href="#${id}" data-view="${id}" ${view === id ? 'aria-current="page"' : ''}>${icon(name)}<span>${label}</span></a>`).join('');
}
function roleLinks() {
  return Object.entries(roleNames).filter(([id]) => id === 'customer' || session.preview || session.role === 'owner' || session.role === id)
    .map(([id,label]) => `<a href="${roleUrl(id)}" ${role === id ? 'aria-current="page"' : ''}>${label}</a>`).join('');
}
function renderHeader() {
  topbar.innerHTML = `<div class="top-inner">
    <a class="brand" href="${roleUrl('customer')}" aria-label="PLOW, главная"><span class="brand-mark">${icon('brand', 25)}</span><span class="brand-copy"><strong>PLOW</strong><small>Настоящий плов</small></span></a>
    ${role === 'customer' ? `<nav class="desktop-nav" aria-label="Основная навигация">${navItems()}</nav>` : `<nav class="desktop-nav role-nav" aria-label="Разделы приложения">${roleLinks()}</nav>`}
    <div class="top-actions">
    ${role === 'customer' ? `<button class="button secondary location-button" data-action="location">${icon('pin',18)}<span>Место доставки</span></button>` : `<button type="button" class="icon-button" aria-label="Сменить тему" data-action="theme">${icon('moon', 20)}</button>`}</div>
  </div>${session.preview && role === 'customer' ? `<nav class="demo-navigation" aria-label="Кабинеты PLOW">${roleLinks()}</nav>` : ''}`;
}
function renderBottom() {
  if (role !== 'customer') return;
  bottom.innerHTML = `${cart.length ? `<div class="cart-bar"><button type="button" class="button primary" data-action="cart">${icon('bag')} <span>Корзина <span class="cart-count">${totalCount()}</span></span><strong>${rub(subtotal())}</strong>${icon('arrow',18)}</button></div>` : ''}
    <nav class="bottom-nav" aria-label="Основная навигация">${navItems()}</nav>`;
}

function productCard(item) {
  const canAdd = canOrder(item);
  const count = qtyOf(item.id);
  return `<article class="product-card" data-product="${e(item.id)}">
    <button class="product-open" type="button" data-action="dish" data-id="${e(item.id)}" aria-label="Открыть блюдо ${e(item.name)}">${image(item, 'product-image')}</button>
    <div class="product-body"><h3><button type="button" class="text-button" data-action="dish" data-id="${e(item.id)}">${e(item.name)}</button></h3>${item.weight && !item.name.includes(item.weight) ? `<span class="meta">${e(item.weight)}</span>` : ''}
      <div class="product-footer"><strong class="price">${rub(item.price)}</strong>
      ${canAdd ? (count && !optionsOf(item).length ? stepper(item.id, count) : `<button class="icon-button add-button" type="button" data-action="add" data-id="${e(item.id)}" aria-label="Добавить ${e(item.name)}">${icon('plus', 20)}${count ? `<span class="small-count">${count}</span>` : ''}</button>`) : '<span class="meta stop-label">Нет в наличии</span>'}</div>
    </div>
  </article>`;
}
function stepper(id, quantity, option = '') {
  return `<div class="stepper" aria-label="Количество"><button type="button" data-action="subtract" data-id="${e(id)}" data-option="${e(option)}" aria-label="Уменьшить количество ${e(byId(id)?.name)}">${icon('minus', 16)}</button><strong aria-live="polite">${quantity}</strong><button type="button" data-action="increase" data-id="${e(id)}" data-option="${e(option)}" aria-label="Увеличить количество ${e(byId(id)?.name)}">${icon('plus', 16)}</button></div>`;
}
function activeShortcut() {
  const active = orders.find((order) => !terminal.has(order.status));
  const delivered = orders.find((order) => order.status === 'delivered');
  if (active) return `<button class="shortcut" data-view="orders">${icon('receipt')}<span><strong>${e(labels[active.status])}</strong><small>${orderNumber(active)} · ${e(locationText(active.customer))}</small></span>${icon('chevron',18)}</button>`;
  if (delivered) return `<button class="shortcut" data-action="repeat" data-id="${e(delivered.id)}">${icon('receipt')}<span><strong>Повторить последний заказ</strong><small>${orderNumber(delivered)} · ${rub(delivered.total)}</small></span>${icon('chevron',18)}</button>`;
  return '';
}
function hero() {
  const images = catalog.items.filter((item) => item.photo && canOrder(item));
  const subject = images.find((item) => item.id === '740') || images[0];
  const spotlight = images.find((item) => item.id === '738' && item !== subject) || images.find((item) => item !== subject);
  const directions = [catalog.settings.continentEnabled && 'в ТЦ «Континент»',
    catalog.settings.districtEnabled && 'по Московскому району'].filter(Boolean).join(' и ');
  const accepting = catalog.settings.deliveryEnabled && directions;
  return `<div class="hero-grid">
    <section class="hero" aria-labelledby="hero-title">
      <div class="hero-content">
        <h1 id="hero-title">Обед из PLOW${accepting ? '<br>с доставкой' : ''}</h1>
        <p class="hero-copy">${accepting ? `Доставляем ${directions}. Оплата при получении.` : 'Доставка сейчас недоступна.'}</p>
        <div class="hero-address"><a href="#menu" class="button hero-button" data-view="menu">Открыть меню ${icon('arrow',19)}</a></div>
      </div>
      ${image(subject, 'hero-art', true)}
    </section>
    ${spotlight ? `<article class="spotlight">
      <button class="spotlight-media" type="button" data-action="dish" data-id="${e(spotlight.id)}" aria-label="Открыть блюдо ${e(spotlight.name)}">${image(spotlight, 'spotlight-photo', true)}</button>
      <div class="spotlight-body"><div><p class="meta">Из меню PLOW</p><h2>${e(spotlight.name)}</h2></div><div class="spotlight-price"><strong>${rub(spotlight.price)}</strong><button class="icon-button add-button" type="button" data-action="add" data-id="${e(spotlight.id)}" aria-label="Добавить ${e(spotlight.name)}" ${canOrder(spotlight) ? '' : 'disabled'}>${icon('plus',20)}</button></div></div>
    </article>` : ''}
  </div>`;
}
function renderCustomer() {
  main.className = 'page page-customer';
  if (view === 'orders') {
    main.innerHTML = '<header class="page-heading"><h1>Мои заказы</h1><p>История заказов и ход доставки.</p></header><div id="orders-region"></div>';
    renderOrders();
    return;
  }
  if (view === 'profile') {
    const theme = data('theme', 'system');
    const opening = catalog.settings.opening;
    main.innerHTML = `<header class="page-heading"><h1>Профиль</h1></header>
      <div class="profile-layout"><section class="profile-section"><h2>Место доставки</h2><p>${delivery.zone ? e(locationText(delivery)) : 'Место доставки ещё не указано.'}</p><button class="button secondary" data-action="location">${icon('pin',18)} Место доставки</button></section>
      ${session.telegramId && !staticDemo ? `<section class="profile-section"><h2>Ваш Telegram ID</h2><p><strong>${e(session.telegramId)}</strong></p><p class="meta">По этому номеру владелец кафе может предоставить сотруднику доступ.</p></section>` : ''}
      <section class="profile-section"><h2>Оформление</h2><div class="toolbar" aria-label="Цветовая тема">${[['system','Системная'],['light','Светлая'],['dark','Тёмная']].map(([value,label]) => `<button class="button secondary" data-action="set-theme" data-value="${value}" aria-pressed="${theme === value}">${label}</button>`).join('')}</div></section>
      <section class="profile-section"><h2>Кафе PLOW</h2><p>Санкт-Петербург, ул. Ленсовета, 103</p>${catalog.settings.contact ? `<p>${e(catalog.settings.contact)}</p>` : ''}<p>${opening ? e(opening) : 'Режим работы уточняется.'}</p></section>
      ${session.preview || session.role !== 'customer' ? `<section class="profile-section"><h2>Кабинеты PLOW</h2><nav class="toolbar role-links" aria-label="Выбор кабинета">${roleLinks()}</nav></section>` : ''}
      ${session.botUrl ? `<section class="profile-section"><h2>Меню в Telegram</h2><a class="button secondary" href="${e(session.botUrl)}">Открыть меню</a>${session.qrUrl ? '<button type="button" class="button secondary" data-action="bot-qr">Показать QR</button>' : ''}</section>` : ''}</div>`;
    return;
  }
  main.innerHTML = `${view === 'home' ? '<div id="hero-region">' + hero() + '</div>' : '<header class="page-heading"><h1>Меню PLOW</h1><p>Доставка из кафе. Оплата при получении.</p></header>'}
    <div id="order-shortcut">${activeShortcut()}</div>
    ${catalog.settings.deliveryEnabled === false ? '<p class="notice">Приём заказов на доставку временно приостановлен.</p>' : ''}
    <section class="catalog-section" id="catalog" aria-label="Блюда">
      <div class="section-heading">${view === 'home' ? '<h2>Меню кафе</h2>' : ''}
        <label class="search-field">${icon('search',20)}<input type="search" id="search" maxlength="100" placeholder="Поиск по меню" aria-label="Поиск по меню" value="${e(search)}"></label>
      </div><div class="categories" id="categories" aria-label="Категории блюд"></div>
      <div id="products"></div>
    </section>`;
  renderCategories();
  renderProducts();
}
function renderCategories() {
  const element = document.querySelector('#categories');
  if (!element) return;
  const list = [['all','Все блюда'], ...catalog.categories.map((row) => [String(row.id), row.name])];
  element.innerHTML = list.map(([id,name]) => `<button type="button" class="pill" data-action="category" data-id="${e(id)}" aria-pressed="${category === id}">${e(name)}</button>`).join('');
}
function renderProducts() {
  const region = document.querySelector('#products');
  if (!region) return;
  const query = norm(search);
  let rows = catalog.items.filter((item) => item.active !== false && !item.archived && (category === 'all' || String(item.categoryId) === category)
    && (!query || norm(item.name + ' ' + (item.description || '')).includes(query)));
  const featured = view === 'home' && !query && category === 'all';
  if (featured) {
    const selection = ['736', '693', '707', '785', '770', '783'].map(byId).filter((item) => item && item.active !== false && !item.archived);
    rows = (selection.length ? selection : rows).slice(0, 6);
  }
  region.innerHTML = rows.length ? `${featured ? '<h3 class="section-subheading">Рекомендуем</h3>' : `<p class="result-count meta" aria-live="polite">Позиций в меню: ${rows.length}</p>`}<div class="product-grid">${rows.map(productCard).join('')}</div>${featured ? '<div class="catalog-more"><a class="button secondary" href="#menu" data-view="menu">Смотреть всё меню ' + icon('arrow',18) + '</a></div>' : ''}`
    : `<div class="empty">${icon('search',30)}<h3>Блюда не найдены</h3><p>Попробуйте другой запрос или выберите категорию.</p><button class="button secondary" type="button" data-action="clear-search">Сбросить фильтры</button></div>`;
}

function dialog(title, body, footer = '', state = '') {
  sheetState = state;
  sheet.innerHTML = `<header class="sheet-head"><h2 id="sheet-title">${title}</h2><button class="icon-button" type="button" aria-label="Закрыть" data-action="close">${icon('close')}</button></header><div class="sheet-body">${body}</div>${footer ? `<footer class="sheet-foot">${footer}</footer>` : ''}`;
  if (!sheet.open) sheet.showModal();
}
function dish(id) {
  const item = byId(id);
  if (!item) return;
  const options = optionsOf(item);
  dialog(e(item.name),
    `${image(item, 'dish-photo', true)}
    <div class="dish-info"><strong class="price">${rub(item.price)}</strong><span class="meta">${item.weight ? e(item.weight) : 'Вес не опубликован'}</span>${item.availabilityNote ? `<span class="meta">${e(item.availabilityNote)}</span>` : ''}</div>
    <p>${item.description ? e(item.description) : '<span class="muted">Описание пока не добавлено.</span>'}</p>
    ${canOrder(item) ? `<form id="dish-form" data-form="dish" data-id="${e(id)}">
      ${options.length ? '<label class="field"><span>Вариант</span><select name="option">' + options.map((row) => `<option value="${e(row.name)}">${e(row.name)}${row.priceDelta ? ' · ' + rub(row.priceDelta) : ''}</option>`).join('') + '</select></label>' : ''}
      <div class="dish-quantity"><span id="quantity-label">Количество</span><div class="stepper" aria-labelledby="quantity-label">
      <button type="button" data-action="dish-less" aria-label="Уменьшить количество">${icon('minus',16)}</button><output id="dish-quantity" aria-live="polite">1</output><button type="button" data-action="dish-more" aria-label="Увеличить количество">${icon('plus',16)}</button></div></div>
      <input type="hidden" name="quantity" value="1"><p class="form-error" data-error role="alert" hidden></p></form>` : '<p class="notice">Сейчас нет в наличии.</p>'}`,
    canOrder(item) ? `<button class="button primary wide" type="submit" form="dish-form">В корзину <strong id="dish-total">${rub(priceOf(item, options[0]?.name))}</strong></button>` : '', 'dish');
}
function dishQuantity(delta) {
  const form = document.querySelector('#dish-form');
  if (!form) return;
  const count = Math.max(1, Math.min(20, Number(form.elements.quantity.value) + delta));
  form.elements.quantity.value = count;
  document.querySelector('#dish-quantity').textContent = count;
  document.querySelector('#dish-total').textContent = rub(priceOf(byId(form.dataset.id), form.elements.option?.value) * count);
}
function changeCart(id, delta, option = '') {
  const item = byId(id);
  if (delta > 0 && !canOrder(item)) {
    announce('Блюдо сейчас недоступно.');
    return false;
  }
  const index = cart.findIndex((line) => line.id === id && line.option === option);
  const old = cart[index]?.quantity || 0;
  if (old + delta > 20) {
    announce('До 20 порций одного блюда за заказ.');
    return false;
  }
  if (index >= 0 && old + delta <= 0) cart.splice(index, 1);
  else if (index >= 0) cart[index].quantity += delta;
  else if (delta > 0) cart.push({ id, option, quantity: delta });
  save('cart', cart);
  pendingRequest = null;
  save('pending-request', null);
  renderProducts();
  renderBottom();
  if (sheetState === 'cart') showCart();
  return true;
}
function totals({feeCents, distanceM}) {
  const sum = feeCents === null ? null : (Math.round(subtotal() * 100) + feeCents) / 100;
  return `<dl class="totals">
    <div><dt>Блюда</dt><dd>${rub(subtotal())}</dd></div>
    ${distanceM === null ? '' : `<div><dt>Расстояние (условно)</dt><dd>${formatDistance(distanceM)}</dd></div>`}
    <div><dt>Доставка</dt><dd>${feeCents === null ? '—' : feeCents === 0 ? 'Бесплатно' : rub(feeCents / 100)}</dd></div>
    <div class="totals-final"><dt>Итого</dt><dd>${sum === null ? '—' : rub(sum)}</dd></div>
  </dl>`;
}
function showCart() {
  if (!cart.length) {
    dialog('Корзина', `<div class="empty">${icon('bag',30)}<h3>Корзина пуста</h3><p>Добавьте блюда из меню.</p></div>`, '<button class="button primary wide" data-action="close" type="button">Вернуться к меню</button>', 'cart');
    return;
  }
  const lines = cartLines();
  const blocked = lines.some((line) => !isOrderable(line));
  dialog('Корзина', `<div class="cart-list">${lines.map((line) => `<article class="cart-line">
    ${image(line.item, 'cart-photo')}<div><strong>${e(line.item?.name || 'Позиция удалена')}</strong>${line.option ? `<div class="meta">${e(line.option)}</div>` : ''}
    <div class="meta">${isOrderable(line) ? rub(priceOf(line.item, line.option) * line.quantity) : 'Сейчас недоступно'}</div></div>
    ${isOrderable(line) ? stepper(line.id, line.quantity, line.option) : ''}
    <button class="icon-button" data-action="remove" data-id="${e(line.id)}" data-option="${e(line.option)}" aria-label="Убрать ${e(line.item?.name || 'позицию')}">${icon('trash',19)}</button>
    </article>`).join('')}</div>
    ${blocked ? '<p class="notice">Уберите недоступные блюда, чтобы оформить заказ.</p>' : ''}
    ${catalog.settings.deliveryEnabled === false ? '<p class="notice">Доставка временно приостановлена.</p>' : ''}
    ${totals(deliveryQuote(catalog.settings, delivery))}`, `<button class="button primary wide" type="button" data-action="checkout" ${blocked || catalog.settings.deliveryEnabled === false ? 'disabled' : ''}>Оформить заказ ${icon('arrow',18)}</button>`, 'cart');
}
function deliveryForm(checkout = false, values, warning = '') {
  const model = values || (checkout && checkoutDraft) || delivery;
  const zone = Object.hasOwn(zones, model.zone) ? model.zone : defaultZone();
  const address = zone === 'district' ? model.address || '' : '';
  const review = warning && checkout ? `<ul class="quote-review">${currentQuote(deliveryQuote(catalog.settings, {zone,address})).lines.map((line) => `<li>${e(byId(line.id)?.name || 'Блюдо')} × ${line.quantity} · ${rub(line.expectedPriceCents / 100)} за порцию</li>`).join('')}</ul>` : '';
  const zoneOption = (key) => {
    const subtitle = deliveryAvailability(catalog.settings, key) || (key === 'continent' ? 'Бесплатно' : 'По расстоянию');
    return `<label class="zone-option"><input type="radio" name="zone" value="${key}" ${key === zone ? 'checked' : ''}><span><strong>${zones[key]}</strong><small>${e(subtitle)}</small></span></label>`;
  };
  dialog(checkout ? 'Оформление заказа' : 'Место доставки', `
    <form class="delivery-form" id="delivery-form" data-form="${checkout ? 'checkout' : 'location'}" autocomplete="off">
      <fieldset class="delivery-zones"><legend>Куда доставить</legend>${Object.keys(zones).map(zoneOption).join('')}</fieldset>
      ${zone === 'district' ? `<div class="delivery-address">
        <label class="field"><span>Адрес доставки</span><input type="text" name="address" maxlength="240" required value="${e(address)}" placeholder="Улица, дом и корпус" aria-describedby="delivery-issue"></label>
        <button class="text-button address-example" type="button" data-action="example-address">Подставить адрес для примера</button>
      </div>` : ''}
      ${checkout || zone === 'continent' ? `<label class="field"><span>Комментарий <small class="meta">· по желанию</small></span>
        <textarea name="comment" rows="2" maxlength="500" placeholder="${zone === 'continent' ? 'Название магазина или ориентир' : 'Например, как найти вход'}">${e(model.comment)}</textarea></label>` : ''}
      <label class="check-field"><input type="checkbox" name="remember" ${model.remember === true ? 'checked' : ''}> Запомнить место доставки на этом устройстве</label>
      ${checkout ? `<p class="payment-note">${icon('check',18)} Оплата при получении</p>
        ${catalog.settings.deliveryNote ? `<p class="notice">${e(catalog.settings.deliveryNote)}</p>` : ''}${review}` : ''}
      <div id="delivery-summary" aria-live="polite"></div>
      <p class="form-error" id="delivery-issue" role="status" hidden></p>
      <p class="form-error" data-error role="alert" ${warning ? '' : 'hidden'}>${e(warning)}</p>
    </form>`, `${checkout ? '<button class="button secondary" type="button" data-action="cart">Назад</button>' : ''}<button class="button primary wide" form="delivery-form" type="submit">${checkout ? 'Подтвердить заказ' : 'Готово'} ${icon('arrow',18)}</button>`, checkout ? 'checkout' : 'location');
  updateDeliveryForm(sheet.querySelector('#delivery-form'));
}
function updateDeliveryForm(form, clearWarning = false) {
  const place = deliveryValues(form);
  const quote = deliveryQuote(catalog.settings, place);
  const checkout = form.dataset.form === 'checkout';
  const belowMinimum = checkout && subtotal() < Number(catalog.settings.minimum);
  const issue = quote.issue || (belowMinimum ? 'Минимальная стоимость блюд — ' + rub(catalog.settings.minimum) + '.' : '');
  const message = form.querySelector('#delivery-issue');
  message.textContent = issue;
  message.hidden = !issue || (place.zone === 'district' && !place.address && issue === 'Укажите адрес доставки.');
  if (clearWarning) form.querySelector('[data-error]').hidden = true;
  form.querySelector('#delivery-summary').innerHTML = checkout ? totals(quote) : quote.distanceM === null ? ''
    : `<p class="meta">Расстояние (условно) · ${formatDistance(quote.distanceM)}${quote.feeCents === null ? '' : ' · ' + rub(quote.feeCents / 100)}</p>`;
  const submit = sheet.querySelector('[form="delivery-form"]');
  submit.disabled = Boolean(issue) || form.dataset.submitting === 'true';
  if (checkout) checkoutQuote = currentQuote(quote);
}
function deliveryValues(form) {
  const source = new FormData(form);
  return {zone: source.get('zone'), address: String(source.get('address') || '').trim(), comment: String(source.get('comment') || '').trim(), remember: form.elements.remember.checked};
}
function rememberPlace({zone, address, comment, remember}) {
  delivery = {zone, address: exampleRoute(address)?.address ?? '', comment, remember};
  save('delivery', remember ? delivery : null);
  renderHeader();
}
function historyTimeline(order) {
  const history = order.history || [];
  const orderFlow = order.status === 'cancelled' || order.status === 'rejected' ? history.map((entry) => entry.status) : statusFlow;
  return `<ol class="timeline" aria-label="Ход заказа">${orderFlow.map((step) => {
    const entry = history.find((event) => event.status === step);
    return `<li class="${entry ? 'timeline-done' : ''}" ${step === order.status ? 'aria-current="step"' : ''}>
      <span class="timeline-marker">${entry ? icon('check', 13) : ''}</span><span>${e(labels[step] || step)}
      ${entry?.reason ? `<small class="meta">${e(entry.reason)}</small>` : ''}</span><time datetime="${e(entry?.at)}">${formatDate(entry?.at, clock)}</time></li>`;
    }).join('')}</ol>`;
}
function orderItems(order) {
  const dishes = order.lines.reduce((sum, line) => sum + Math.round(line.price * 100) * line.quantity, 0) / 100;
  return `<ul class="order-lines">${order.lines.map((line) => `<li><span>${line.quantity} × ${e(line.name)}${line.option ? ` <small class="meta">· ${e(line.option)}</small>` : ''}</span><strong>${rub(Number(line.price) * line.quantity)}</strong></li>`).join('')}</ul>
    <dl class="totals"><div><dt>Блюда</dt><dd>${rub(dishes)}</dd></div>
    ${Number.isInteger(order.distanceM) ? `<div><dt>Расстояние (условно)</dt><dd>${formatDistance(order.distanceM)}</dd></div>` : ''}
    <div><dt>Доставка</dt><dd>${order.deliveryFee === 0 ? 'Бесплатно' : rub(order.deliveryFee)}</dd></div></dl>`;
}
function renderOrders() {
  const region = document.querySelector('#orders-region');
  if (!region) return;
  const open = new Set([...region.querySelectorAll('details[open]')].map((node) => node.dataset.order));
  if (!orders.length) {
    region.innerHTML = `<div class="empty">${icon('receipt',36)}<h2>Пока нет заказов</h2><p>Оформите заказ, чтобы отслеживать его здесь.</p><a class="button primary" href="#menu" data-view="menu">Открыть меню</a></div>`;
    return;
  }
  region.innerHTML = `<div class="orders-list">${orders.map((order, index) => `<details class="order-card" data-order="${e(order.id)}" ${open.has(String(order.id)) || (!terminal.has(order.status) && index === 0) ? 'open' : ''}><summary>
    <span><strong>${orderNumber(order)}</strong><small class="meta">${formatDate(order.createdAt)} · ${e(locationText(order.customer))}</small></span>${status(order)}<strong class="order-total">${rub(order.total)}</strong></summary>
    <div class="order-card-body">${historyTimeline(order)}<div class="order-summary"><h3>Состав заказа</h3>${orderItems(order)}<div class="totals-final"><span>Итого</span><strong>${rub(order.total)}</strong></div><p class="meta">Оплата при получении</p>
    ${terminal.has(order.status) ? `<button class="button secondary" type="button" data-action="repeat" data-id="${e(order.id)}">Повторить заказ</button>` : ''}</div></div></details>`).join('')}</div>`;
}
function repeatOrder(id) {
  const order = orders.find((row) => String(row.id) === id);
  if (!order) return;
  let added = 0;
  let lost = 0;
  for (const line of order.lines) {
    const item = byId(line.id);
    if (!isOrderable({ item, option: line.option })) {
      lost += line.quantity;
      continue;
    }
    const option = line.option || '';
    const old = cart.find((row) => row.id === String(line.id) && row.option === option);
    const count = Math.min(line.quantity, 20 - (old?.quantity || 0));
    if (count > 0 && changeCart(String(line.id), count, option)) added += count;
    lost += line.quantity - count;
  }
  if (!added) announce('Позиции из заказа сейчас недоступны.');
  else {
    showCart();
    announce(lost ? `Добавили доступные блюда. Пропущено: ${lost}.` : 'Блюда добавлены по текущим ценам.');
  }
}

function renderStaff() {
  main.className = 'page page-staff';
  main.innerHTML = `<header class="page-heading work-heading"><div><h1>Заказы кафе</h1><p>Заказы на доставку</p></div><div class="toolbar">
    <button class="button secondary" type="button" data-action="staff-sound" aria-pressed="${Boolean(audio)}">${icon('bell',18)} ${audio ? 'Звук включён' : 'Включить звук'}</button>
    <button class="button secondary" type="button" data-action="staff-stock">${icon('plate',18)} Стоп-лист</button></div></header>
    <div class="staff-layout" id="staff-region"></div>`;
  renderQueue();
}
function renderQueue() {
  const region = document.querySelector('#staff-region');
  if (!region) return;
  const queued = orders.filter((order) => staffFilter === 'done' ? terminal.has(order.status)
    : staffFilter === 'new' ? order.status === 'sent' : !terminal.has(order.status));
  const order = queued.find((row) => String(row.id) === selectedOrder) || queued[0];
  const newCount = orders.filter((row) => row.status === 'sent').length;
  region.innerHTML = `<section class="queue" aria-label="Очередь заказов">
    <div class="queue-heading"><h2>Очередь</h2><span class="meta">${newCount ? `Новые: ${newCount}` : 'Онлайн'}</span></div>
    <div class="categories" aria-label="Фильтр заказов">${[['active','В работе'],['new','Новые'],['done','Завершённые']].map(([id,label]) => `<button class="pill" data-action="staff-filter" data-id="${id}" aria-pressed="${staffFilter === id}">${label}</button>`).join('')}</div>
    <div class="queue-list">${queued.length ? queued.map((row) => `<button class="queue-row" type="button" data-action="select-order" data-id="${e(row.id)}" aria-pressed="${row === order}">
      <span class="queue-row-top"><strong>${e(locationText(row.customer))}</strong><time datetime="${e(row.createdAt)}">${formatDate(row.createdAt, clock)}</time></span>
      <span class="queue-row-info"><small class="meta">${orderNumber(row)}</small><strong>${rub(row.total)}</strong></span>${status(row)}</button>`).join('') : `<div class="empty compact">${icon('receipt',26)}<h3>${staffFilter === 'done' ? 'Пока нет завершённых заказов' : 'Здесь появятся заказы'}</h3><p>${staffFilter === 'done' ? 'Они сохранятся в истории.' : 'При поступлении заказа здесь появятся его состав и место доставки.'}</p></div>`}</div>
    ${!queued.length && staffFilter !== 'done' ? '<a href="' + roleUrl('customer') + '" class="button secondary queue-customer-link">Открыть меню покупателя ' + icon('arrow',18) + '</a>' : ''}</section>
    <section class="order-detail" aria-label="Детали заказа">${order ? staffOrder(order) : `<div class="empty">${icon('bag',36)}<h2>Ожидание заказа</h2><p>Здесь появятся адрес, состав и следующий шаг.</p></div>`}</section>`;
}
function staffOrder(order) {
  const customer = order.customer;
  const next = nextAction[order.status];
  const address = displayAddress(customer);
  return `<header class="detail-heading"><div><p class="meta">${orderNumber(order)} · ${formatDate(order.createdAt)}</p><h2>${e(zones[customer.zone] || 'Место доставки')}</h2>${address ? `<p>${e(address)}</p>` : ''}</div>${status(order)}</header>
    ${customer.phone ? `<p><strong>Телефон</strong> ${e(customer.phone)}</p>` : ''}
    ${customer.comment ? `<p class="notice"><strong>Комментарий</strong><br>${e(customer.comment)}</p>` : ''}
    <h3>Состав заказа</h3>${orderItems(order)}
    <div class="totals-final"><span>Итого</span><strong>${rub(order.total)}</strong></div><p class="meta">Оплата при получении</p>
    ${next ? `<div class="toolbar order-actions"><button class="button primary" type="button" data-action="advance" data-id="${e(order.id)}" data-status="${statusFlow[statusFlow.indexOf(order.status) + 1]}">${next} ${icon('arrow',18)}</button>
    <button class="button secondary danger" type="button" data-action="end-order" data-id="${e(order.id)}" data-status="cancelled">Отменить</button>
    ${order.status === 'sent' ? `<button class="button secondary danger" type="button" data-action="end-order" data-id="${e(order.id)}" data-status="rejected">Отклонить</button>` : ''}</div>` : ''}
    <details class="order-events"><summary>История статусов</summary>${historyTimeline(order)}</details>`;
}
function endOrder(id, finalStatus) {
  const reject = finalStatus === 'rejected';
  dialog(reject ? 'Отклонить заказ?' : 'Отменить заказ?',
    `<form id="end-form" data-form="end-order" data-id="${e(id)}" data-status="${finalStatus}"><label class="field"><span>Причина для покупателя</span><textarea rows="3" maxlength="500" required name="reason"></textarea></label><p class="form-error" data-error role="alert" hidden></p></form>`,
    `<button class="button secondary" type="button" data-action="close">Назад</button><button class="button primary danger" form="end-form" type="submit">${reject ? 'Отклонить' : 'Отменить заказ'}</button>`, 'reject');
}
async function statusChange(id, next, reason) {
  const { order } = await api('/api/orders/' + encodeURIComponent(id), 'PATCH', { status: next, reason });
  if (terminal.has(next)) staffFilter = 'done';
  selectedOrder = String(order.id);
  announce(labels[next]);
  await refreshOrders(true);
}
function playChime() {
  if (!audio || audio.state !== 'running') return;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const start = audio.currentTime;
  oscillator.frequency.setValueAtTime(660, start);
  oscillator.frequency.setValueAtTime(880, start + 0.13);
  gain.gain.setValueAtTime(0.001, start);
  gain.gain.exponentialRampToValueAtTime(0.14, start + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + 0.43);
}
async function toggleSound() {
  if (audio) {
    await audio.close();
    audio = null;
  } else {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) throw new Error('В этом браузере звуковой сигнал недоступен.');
    audio = new Audio();
    await audio.resume();
    playChime();
  }
  renderStaff();
}
function staffStock() {
  dialog('Стоп-лист', `<label class="search-field">${icon('search',20)}<input type="search" id="stock-search" placeholder="Найти блюдо" aria-label="Найти блюдо"></label><div id="stock-results"></div>`, '', 'stock');
  renderStock();
}
function renderStock() {
  const region = sheet.querySelector('#stock-results');
  if (!region) return;
  const query = norm(sheet.querySelector('#stock-search').value);
  const rows = catalog.items.filter((item) => item.active !== false && !item.archived && (!query || norm(item.name).includes(query)));
  region.innerHTML = rows.length ? rows.map((item) => `<div class="stock-row"><strong>${e(item.name)}</strong><button class="button secondary" type="button" data-action="staff-stop" data-id="${e(item.id)}" aria-pressed="${!!item.stopped}">${item.stopped ? 'В стоп-листе' : 'В наличии'}</button></div>`).join('') : '<p class="muted">Блюда не найдены.</p>';
}

function applyView(next, moveFocus = true) {
  if (role !== 'customer' || !nav.some(([id]) => id === next)) return;
  if (view !== next) {
    category = 'all';
    search = '';
  }
  view = next;
  renderHeader();
  renderCustomer();
  renderBottom();
  if (moveFocus) {
    main.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}
function go(next) {
  if (location.hash !== '#' + next) history.pushState(null, '', '#' + next);
  applyView(next);
}
window.addEventListener('hashchange', () => applyView(location.hash.slice(1) || 'home'));

async function refreshMenu(force = false) {
  if (menuBusy && !force) return;
  menuBusy = true;
  try {
    const next = await api('/api/menu');
    const key = JSON.stringify(next);
    if (key === lastCatalog && !force) return;
    const previousSettings = JSON.stringify(catalog.settings);
    lastCatalog = key;
    catalog = next;
    if (role === 'customer') {
      if (view === 'home' || view === 'menu') {
        if (previousSettings !== JSON.stringify(catalog.settings) && !document.querySelector('#search')?.matches(':focus')) renderCustomer();
        else {
          const heroRegion = document.querySelector('#hero-region');
          if (heroRegion) heroRegion.innerHTML = hero();
          renderCategories();
          renderProducts();
        }
      } else if (view === 'profile' && !sheet.open) renderCustomer();
      renderBottom();
      if (sheetState === 'cart') showCart();
    } else if (role === 'staff' && sheetState === 'stock') renderStock();
    return catalog;
  } finally { menuBusy = false; }
}
async function refreshOrders(force = false) {
  if (orderBusy && !force) return;
  orderBusy = true;
  try {
    const next = await api('/api/orders' + (role === 'customer' ? '' : '?staff=1'));
    const key = JSON.stringify(next);
    if (key === lastOrders && !force) return;
    lastOrders = key;
    orders = next.orders;
    if (role === 'staff') {
      const current = new Set(orders.filter((row) => row.status === 'sent').map((row) => row.id));
      if (knownSent && [...current].some((id) => !knownSent.has(id))) {
        playChime();
        announce('Поступил новый заказ.');
      }
      knownSent = current;
      renderQueue();
    } else {
      renderOrders();
      const shortcut = document.querySelector('#order-shortcut');
      if (shortcut) shortcut.innerHTML = activeShortcut();
    }
  } finally { orderBusy = false; }
}
async function refresh(showError = false) {
  try {
    await Promise.all([refreshMenu(), refreshOrders()]);
    if (unavailable) {
      unavailable = false;
      announce('Данные обновлены.');
    }
  } catch {
    if (!unavailable || showError) announce('Не удалось обновить данные. Повторяем загрузку.');
    unavailable = true;
  }
}
function restoreButton(spec, scope = document) {
  const match = [...scope.querySelectorAll('button[data-action]')].find((item) =>
    item.dataset.action === spec.action && item.dataset.id === spec.id && item.dataset.option === spec.option);
  match?.focus({ preventScroll: true });
}

document.addEventListener('click', async (event) => {
  const navigation = event.target.closest('[data-view]');
  if (navigation && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    go(navigation.dataset.view);
    return;
  }
  const button = event.target.closest('button[data-action]');
  if (!button || button.disabled) return;
  const { action, id, status: targetStatus, value, option = '' } = button.dataset;
  try {
    if (action === 'category') {
      category = id;
      renderCategories();
      renderProducts();
      restoreButton({ action, id });
    } else if (action === 'clear-search') {
      category = 'all';
      search = '';
      document.querySelector('#search').value = '';
      renderCategories();
      renderProducts();
      document.querySelector('#search').focus();
    } else if (action === 'dish') dish(id);
    else if (action === 'add') {
      if (optionsOf(byId(id)).length) dish(id);
      else if (changeCart(id, 1)) announce('Добавлено: ' + byId(id).name);
    } else if (['increase', 'subtract', 'remove'].includes(action)) {
      changeCart(id, action === 'increase' ? 1 : action === 'subtract' ? -1 : -20, option);
      restoreButton(button.dataset, sheet.open ? sheet : document);
    } else if (action === 'dish-less' || action === 'dish-more') dishQuantity(action === 'dish-more' ? 1 : -1);
    else if (action === 'cart') showCart();
    else if (action === 'checkout') deliveryForm(true);
    else if (action === 'location') deliveryForm();
    else if (action === 'dismiss-preview') {
      document.querySelector('#preview-notice').hidden = true;
      try { sessionStorage.setItem('plow-preview-dismissed', '1'); } catch {}
    } else if (action === 'example-address') {
      const input = sheet.querySelector('[name="address"]');
      input.value = exampleAddress;
      input.dispatchEvent(new Event('input', {bubbles:true}));
      input.focus();
    }
    else if (action === 'close') sheet.close();
    else if (action === 'repeat') repeatOrder(id);
    else if (action === 'theme' || action === 'set-theme') {
      const currentTheme = document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      const next = value || (currentTheme === 'dark' ? 'light' : 'dark');
      save('theme', next);
      applyTheme();
      if (role === 'customer') {
        renderCustomer();
        [...main.querySelectorAll('[data-action="set-theme"]')].find((item) => item.dataset.value === value)?.focus();
      }
    } else if (action === 'staff-filter') {
      staffFilter = id;
      renderQueue();
      restoreButton({ action, id });
    } else if (action === 'select-order') {
      selectedOrder = id;
      renderQueue();
      restoreButton({ action, id });
    } else if (action === 'advance') {
      button.disabled = true;
      await statusChange(id, targetStatus, '');
      const next = main.querySelector('[data-action="advance"]');
      (next || main.querySelector('[data-action="select-order"][aria-pressed="true"]'))?.focus({ preventScroll: true });
    } else if (action === 'end-order') endOrder(id, targetStatus);
    else if (action === 'staff-sound') await toggleSound();
    else if (action === 'bot-qr' && session.qrUrl) {
      dialog('Открыть меню в Telegram', `<img class="demo-qr" width="220" height="220" src="${e(session.qrUrl)}" alt="QR-код меню кафе PLOW"><p>Наведите камеру телефона на код.</p>`);
    } else if (action === 'staff-stock') staffStock();
    else if (action === 'staff-stop') {
      button.disabled = true;
      const item = byId(id);
      await api('/api/staff/items/' + encodeURIComponent(id), 'PATCH', {stopped: !item.stopped});
      await refreshMenu(true);
      renderStock();
      restoreButton({action,id}, sheet);
    }
  } catch (error) {
    button.disabled = false;
    report(error, sheet.open ? sheet : document);
  }
});
document.addEventListener('input', (event) => {
  const input = event.target;
  if (input.id === 'search') {
    search = input.value;
    renderProducts();
  } else if (input.id === 'stock-search') {
    renderStock();
  } else if (['checkout', 'location'].includes(input.form?.dataset.form)) {
    if (input.form.dataset.form === 'checkout') checkoutDraft = deliveryValues(input.form);
    if (input.name === 'address') updateDeliveryForm(input.form, true);
  }
});
document.addEventListener('change', (event) => {
  const field = event.target;
  const mode = field.form?.dataset.form;
  if (['checkout','location'].includes(mode) && field.name === 'zone') {
    const values = {...deliveryValues(field.form), address: '', comment: ''};
    if (mode === 'checkout') checkoutDraft = values;
    deliveryForm(mode === 'checkout', values);
    sheet.querySelector('input[name="zone"]:checked')?.focus();
  } else if (event.target.form?.dataset.form === 'dish' && event.target.name === 'option') dishQuantity(0);
});
sheet.addEventListener('close', () => { if (!sheet.open) sheetState = ''; });
sheet.addEventListener('click', (event) => {
  if (event.target !== sheet) return;
  const bounds = sheet.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) sheet.close();
});
document.addEventListener('submit', async (event) => {
  const form = event.target;
  const task = form.dataset.form;
  if (!['dish', 'location', 'checkout', 'end-order'].includes(task)) return;
  event.preventDefault();
  const submitter = event.submitter;
  if (submitter?.disabled || form.dataset.submitting === 'true') return;
  form.dataset.submitting = 'true';
  if (submitter) submitter.disabled = true;
  const values = Object.fromEntries(new FormData(form));
  try {
    if (task === 'dish') {
      if (changeCart(form.dataset.id, Number(values.quantity), values.option || '')) {
        sheet.close();
        announce('Добавлено: ' + byId(form.dataset.id).name);
      }
    } else if (task === 'location') {
      const place = deliveryValues(form);
      const {issue} = deliveryQuote(catalog.settings, place);
      if (issue) throw new Error(issue);
      rememberPlace(place);
      checkoutDraft = null;
      if (view === 'profile') renderCustomer();
      sheet.close();
      announce('Место доставки выбрано.');
    } else if (task === 'checkout') {
      const { remember, ...customer } = deliveryValues(form);
      pendingRequest ??= makeId();
      save('pending-request', pendingRequest);
      const { order } = await api('/api/orders', 'POST', {customer, requestId: pendingRequest, ...checkoutQuote});
      cart = [];
      pendingRequest = null;
      checkoutDraft = null;
      save('cart', cart);
      save('pending-request', null);
      rememberPlace({...customer, remember});
      orders = [order, ...orders.filter((row) => row.id !== order.id)];
      sheet.close();
      go('orders');
      announce('Заказ оформлен.');
      await refreshOrders(true);
    } else if (task === 'end-order') {
      const reason = values.reason.trim();
      if (!reason) throw new Error('Укажите причину.');
      await statusChange(form.dataset.id, form.dataset.status, reason);
      sheet.close();
    }
  } catch (error) {
    if (task === 'checkout' && error.status === 409) {
      try {
        const previous = checkoutQuote;
        const values = deliveryValues(form);
        await refreshMenu(true);
        const next = currentQuote(deliveryQuote(catalog.settings, values));
        const changed = JSON.stringify(previous) !== JSON.stringify(next);
        const message = changed
          ? 'Цены или тариф изменились. ' + (next.expectedTotalCents === null ? 'Проверьте направление доставки.' : 'Новый итог — ' + rub(next.expectedTotalCents / 100) + '. Проверьте сумму и подтвердите заказ ещё раз.')
          : error.message;
        deliveryForm(true, values, message);
        return;
      } catch {}
    }
    report(error, form);
  }
  finally {
    delete form.dataset.submitting;
    if (submitter?.isConnected) submitter.disabled = false;
  }
});

async function start() {
  const webApp = staticDemo ? undefined : window.Telegram?.WebApp;
  try {
    if (staticDemo) {
      const {createDemoStore} = await import('./demo-store.mjs');
      const response = await fetch('./catalog.json');
      if (!response.ok) throw new Error('Каталог временно недоступен.');
      store = createDemoStore(await response.json(), localStorage, role);
      session = {role, preview: true, accountScope: 'pages'};
      let dismissed = false;
      try { dismissed = sessionStorage.getItem('plow-preview-dismissed') === '1'; } catch {}
      document.querySelector('#preview-notice').hidden = dismissed;
    } else {
      const launch = new URLSearchParams(location.hash.slice(1));
      const initData = webApp?.initData || launch.get('tgWebAppData');
      session = initData ? await api('/api/session','POST',{initData}) : await api('/api/session');
      if (launch.has('tgWebAppData')) history.replaceState(null, '', location.pathname + location.search);
      if (!session.role) throw new Error('Откройте меню через кнопку в Telegram-боте кафе.');
      if (role !== 'customer' && ![role,'owner'].includes(session.role)) throw new Error('У вашего аккаунта нет доступа к этому разделу.');
    }
    storagePrefix = 'plow-classic-' + (session.accountScope || (session.preview ? 'preview' : 'session')) + '-';
    cart = data('cart', []);
    if (!Array.isArray(cart)) cart = [];
    delivery = data('delivery', {}) || {};
    if (delivery.zone === 'continent') delivery.address = '';
    if (delivery.zone === 'district' && !exampleRoute(delivery.address)) delivery = {};
    pendingRequest = data('pending-request', null);
    applyTheme();
    renderHeader();
    await refreshMenu(true);
    if (role === 'owner') {
      main.className = 'page page-owner';
      const {renderOwnerPanel} = await import('./owner.js');
      await renderOwnerPanel({root: main, api, menu: catalog, refreshMenu: async () => {await refreshMenu(true); return catalog;}, esc:e, rub, preview:session.preview, demo:staticDemo});
      webApp?.ready();
      webApp?.expand();
      return;
    }
    if (role === 'staff') renderStaff();
    else {renderCustomer(); renderBottom();}
    webApp?.ready();
    webApp?.expand();
    await refreshOrders(true);
    setInterval(() => { if (role === 'staff' || !document.hidden) refreshOrders().catch(() => {}); }, 2000);
    setInterval(() => { if (!document.hidden) refresh(); }, 6000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  } catch (error) {
    main.innerHTML = `<div class="empty"><h1>Меню недоступно</h1><p>${e(error.message)}</p><a class="button primary" href="${roleUrl('customer')}">Открыть меню</a></div>`;
    webApp?.ready();
  }
}
start();
