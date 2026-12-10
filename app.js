import { createDemoStore, DEMO_STATE_KEY } from './demo-store.mjs';

const main = document.querySelector('#main');
const topbar = document.querySelector('#top');
const bottom = document.querySelector('#bottom');
const sheet = document.querySelector('#sheet');
const toast = document.querySelector('#toast');
const params = new URLSearchParams(location.search);
const variantNames = { classic: 'Classic', signature: 'Signature', urban: 'Urban', crystal: 'Crystal' };
const roleTitles = { customer: 'Покупатель', staff: 'Сотрудник', owner: 'Владелец' };
const design = Object.hasOwn(variantNames, params.get('design')) ? params.get('design') : 'classic';
const role = Object.hasOwn(roleTitles, params.get('role')) ? params.get('role') : 'customer';
const appLink = (target) => './app.html?design=' + design + '&amp;role=' + target;
document.documentElement.dataset.design = design;
document.documentElement.dataset.role = role;
document.title = 'PLOW ' + variantNames[design] + ' · ' + roleTitles[role];
const homeView = design === 'classic' ? 'home' : 'menu';
const defaultTheme = role === 'customer' && ['signature', 'urban'].includes(design) ? 'light' : 'system';
const variantFiles = {
  signature: { load: () => import('./variants/signature.mjs'), style: './variants/signature.css' },
  urban: { load: () => import('./variants/urban.mjs'), style: './variants/urban.css' },
  crystal: { load: () => import('./variants/crystal.mjs'), style: './variants/crystal.css' },
};
const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 2, minimumFractionDigits: 0 });
const clock = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow' });
const date = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow' });
const labels = {
  sent: 'Заказ отправлен', accepted: 'Заказ принят', preparing: 'Готовится',
  delivering: 'Передан на доставку', delivered: 'Доставлен', cancelled: 'Заказ отменён', rejected: 'Заказ отклонён',
};
const statusFlow = ['sent', 'accepted', 'preparing', 'delivering', 'delivered'];
const nextAction = { sent: 'Принять заказ', accepted: 'Начать готовить', preparing: 'Передать на доставку', delivering: 'Отметить доставленным' };
const terminal = new Set(['delivered', 'cancelled', 'rejected']);
const nav = [['home', 'Главная', 'home'], ['menu', 'Меню', 'menu'], ['orders', 'Заказы', 'receipt'], ['profile', 'Профиль', 'person']];
const fields = [['pavilion', 'Номер павильона', 'Например, Б-24'], ['floor', 'Этаж', 'Например, 2'], ['sector', 'Ряд или сектор', 'Например, восточный ряд']];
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
const preferencePrefix = 'plow-pages-v1-ui-';
const data = (name, fallback) => {
  try { return JSON.parse(localStorage.getItem(preferencePrefix + name)) ?? fallback; } catch { return fallback; }
};
function save(name, value) {
  try { localStorage.setItem(preferencePrefix + name, JSON.stringify(value)); } catch {}
}
function makeId() {
  const values = crypto.getRandomValues(new Uint32Array(4));
  return Array.from(values, (value) => value.toString(16).padStart(8, '0')).join('');
}
let catalog = { categories: [], items: [], settings: {} };
let orders = [];
let stats = {};
let view = ['home', 'menu', 'orders', 'profile'].includes(location.hash.slice(1)) ? location.hash.slice(1) : homeView;
let ownerView = 'items';
let staffFilter = 'active';
let category = 'all';
let search = '';
let ownerSearch = '';
let ownerCategory = 'all';
let selectedOrder = '';
let cart = data('cart', []);
let delivery = data('delivery', {});
let checkoutDraft = null;
let checkoutQuote = 0;
let pendingRequest = data('pending-request', null);
let lastOrders = '';
let lastCatalog = '';
let menuBusy = false;
let orderBusy = false;
let sheetState = '';
let toastTimer;
let audio;
let knownSent;
let api;
let variant;

function applyTheme() {
  const theme = data('theme', defaultTheme);
  if (theme === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}
applyTheme();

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
const canOrder = (item) => item?.active !== false && !!item && !item.stopped;
const optionsOf = (item) => Array.isArray(item?.options) ? item.options : [];
const optionOf = (item, name) => optionsOf(item).find((option) => option.name === name);
const priceOf = (item, option) => Number(item?.price ?? 0) + Number(optionOf(item, option)?.priceDelta ?? 0);
const isOrderable = (line) => canOrder(line.item) && (!optionsOf(line.item).length || Boolean(optionOf(line.item, line.option)));
const norm = (value) => String(value ?? '').toLocaleLowerCase('ru').replaceAll('ё', 'е').trim();
const totalCount = () => cart.reduce((total, row) => total + row.quantity, 0);
const cartLines = () => cart.map((row) => ({ ...row, item: byId(row.id) }));
const subtotal = () => cartLines().reduce((total, row) => total + Math.round(priceOf(row.item, row.option) * 100) * row.quantity, 0) / 100;
const totalPrice = () => (Math.round(subtotal() * 100) + Math.round(Number(catalog.settings.deliveryFee || 0) * 100)) / 100;
const qtyOf = (id) => cart.filter((row) => row.id === id).reduce((sum, row) => sum + row.quantity, 0);
const status = (order) => `<span class="status-pill" data-status="${e(order.status)}">${e(role === 'staff' && order.status === 'sent' ? 'Новый заказ' : labels[order.status] || order.status)}</span>`;
const orderNumber = (order) => /^ДЕМО|^DEMO/i.test(String(order.number)) ? e(order.number) : '№ ' + e(order.number);
const image = (item, className = '', eager = false) => {
  const photo = item?.photo?.match(/^(?:\.?\/)?(assets\/menu\/[a-z\d._-]+)$/i)?.[1];
  if (!photo) {
    return `<div class="${className} image-empty" aria-label="Фото не опубликовано" role="img">${icon('plate', 32)}<span>Фото не опубликовано</span></div>`;
  }
  return `<div class="${className}"><img src="./${e(photo)}" alt="${e(item.name)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" width="480" height="480"></div>`;
};

function variantContext() {
  return {
    e, icon, rub, image, canOrder, optionsOf, stepper, qtyOf, byId, search, view, category,
    categories: catalog.categories, items: catalog.items, settings: catalog.settings, delivery,
    activeShortcut, totalCount, subtotal, totalPrice, navItems,
    menuLayout: design === 'crystal' ? data('crystal-layout', 'photos') : null,
  };
}
function renderDemoStrip() {
  document.querySelector('#demo-strip').innerHTML = `<div class="demo-strip-inner">
    <a class="demo-back" href="./gallery.html">${icon('back', 16)} <span>К вариантам</span></a>
    <div class="demo-title"><strong>PLOW ${variantNames[design]}</strong><span>Демо в этом браузере</span></div>
    <nav class="demo-roles" aria-label="Роли демонстрации">${Object.entries(roleTitles).map(([id,title]) =>
      `<a href="${appLink(id)}" ${role === id ? 'aria-current="page"' : ''}>${title}</a>`).join('')}</nav>
  </div>`;
}
function navItems() {
  return nav.map(([id, label, name]) => `<a href="#${id}" data-view="${id}" ${view === id ? 'aria-current="page"' : ''}>${icon(name)}<span>${label}</span></a>`).join('');
}
function renderHeader() {
  if (role === 'customer' && variant) {
    topbar.innerHTML = variant.header(variantContext());
    return;
  }
  const demo = role === 'customer' ? 'Демо-режим' : role === 'staff' ? 'Сотрудник' : 'Владелец';
  topbar.innerHTML = `<div class="top-inner">
    <a class="brand" href="${appLink('customer')}" aria-label="PLOW, главная"><span class="brand-mark">${icon('brand', 25)}</span><span class="brand-copy"><strong>PLOW</strong><small>Настоящий плов</small></span></a>
    ${role === 'customer' ? `<nav class="desktop-nav" aria-label="Основная навигация">${navItems()}</nav>` : ''}
    <div class="top-actions"><span class="demo-label">${demo}</span>${role === 'customer' ? `<button class="button secondary location-button" data-action="location">${icon('pin',18)}<span>${delivery.pavilion ? 'Павильон ' + e(delivery.pavilion) : 'Указать павильон'}</span></button>` : `<button type="button" class="icon-button" aria-label="Сменить тему" data-action="theme">${icon('moon', 20)}</button>`}</div>
  </div>`;
}
function renderBottom() {
  if (role !== 'customer') return;
  if (variant) {
    bottom.innerHTML = variant.bottom(variantContext());
    return;
  }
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
  if (active) return `<button class="shortcut" data-view="orders">${icon('receipt')}<span><strong>${e(labels[active.status])}</strong><small>${orderNumber(active)} · павильон ${e(active.customer.pavilion)}</small></span>${icon('chevron',18)}</button>`;
  if (delivered) return `<button class="shortcut" data-action="repeat" data-id="${e(delivered.id)}">${icon('receipt')}<span><strong>Повторить последний заказ</strong><small>${orderNumber(delivered)} · ${rub(delivered.total)}</small></span>${icon('chevron',18)}</button>`;
  return '';
}
function hero() {
  const images = catalog.items.filter((item) => item.photo && canOrder(item));
  const subject = images.find((item) => item.id === '740') || images[0];
  const spotlight = images.find((item) => item.id === '738' && item !== subject) || images.find((item) => item !== subject);
  return `<div class="hero-grid">
    <section class="hero" aria-labelledby="hero-title">
      <div class="hero-content">
        <h1 id="hero-title">Обед прямо<br>в ваш павильон</h1>
        <p class="hero-copy">Выберите блюда, укажите павильон и оплатите заказ при получении.</p>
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
    main.innerHTML = '<header class="page-heading"><h1>Мои заказы</h1><p>История и статусы демонстрационных заказов.</p></header><div id="orders-region"></div>';
    renderOrders();
    return;
  }
  if (view === 'profile') {
    const theme = data('theme', defaultTheme);
    const opening = catalog.settings.opening;
    main.innerHTML = `<header class="page-heading"><h1>Профиль</h1></header>
      <div class="profile-layout"><section class="profile-section"><h2>Павильон</h2><p>${delivery.pavilion ? e(delivery.pavilion) + (delivery.floor ? ', этаж ' + e(delivery.floor) : '') + (delivery.sector ? ', ' + e(delivery.sector) : '') : 'Место доставки ещё не указано.'}</p><button class="button secondary" data-action="location">${icon('pin',18)} ${delivery.pavilion ? 'Изменить павильон' : 'Указать павильон'}</button></section>
      <section class="profile-section"><h2>Оформление</h2><div class="toolbar" aria-label="Цветовая тема">${[['system','Системная'],['light','Светлая'],['dark','Тёмная']].map(([value,label]) => `<button class="button secondary" data-action="set-theme" data-value="${value}" aria-pressed="${theme === value}">${label}</button>`).join('')}</div></section>
      <section class="profile-section"><h2>Кафе PLOW</h2><p>Санкт-Петербург, ул. Ленсовета, 103<br>Метро «Звёздная»</p><p>${opening ? 'Часы в настройках демо · ' + e(opening) : 'Режим работы уточняется.'}</p></section>
      <section class="profile-section"><h2>О демонстрации</h2><p>Заказы сохраняются в этом браузере. Для проверки используйте вымышленные данные.</p><p>Плов в публичной выгрузке Saby отсутствует.</p></section></div>`;
    return;
  }
  main.innerHTML = variant ? variant.menu(variantContext()) : `${view === 'home' ? '<div id="hero-region">' + hero() + '</div>' : '<header class="page-heading"><h1>Меню PLOW</h1><p>Доставка к рабочему месту. Оплата при получении.</p></header>'}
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
  let rows = catalog.items.filter((item) => item.active !== false && (category === 'all' || String(item.categoryId) === category)
    && (!query || norm(item.name + ' ' + (item.description || '')).includes(query)));
  if (variant) {
    region.innerHTML = variant.products(variantContext(), rows);
    return;
  }
  const featured = view === 'home' && !query && category === 'all';
  if (featured) {
    const selection = ['736', '693', '707', '785', '770', '783'].map(byId).filter((item) => item && item.active !== false);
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
    <p>${item.description ? e(item.description) : '<span class="muted">Описание в меню Saby не опубликовано.</span>'}</p>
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
function totals() {
  const fee = Number(catalog.settings.deliveryFee || 0);
  return `<dl class="totals"><div><dt>Блюда</dt><dd>${rub(subtotal())}</dd></div><div><dt>Доставка</dt><dd>${fee ? rub(fee) : '0 ₽'}</dd></div><div class="totals-final"><dt>Итого</dt><dd>${rub(totalPrice())}</dd></div></dl>`;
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
    ${totals()}`, `<button class="button primary wide" type="button" data-action="checkout" ${blocked || catalog.settings.deliveryEnabled === false ? 'disabled' : ''}>Оформить заказ ${icon('arrow',18)}</button>`, 'cart');
}
function formField(key, label, placeholder, value, required = false, extra = '') {
  return `<label class="field"><span>${label}${required ? ' <span aria-hidden="true">*</span>' : ''}</span><input name="${key}" ${key === 'phone' ? 'type="tel" inputmode="tel"' : 'type="text"'} placeholder="${placeholder}" value="${e(value)}" maxlength="${key === 'pavilion' ? 40 : 80}" ${required ? 'required' : ''} ${extra}></label>`;
}
function deliveryForm(checkout = false) {
  if (checkout) checkoutQuote = Math.round(totalPrice() * 100);
  const model = checkout ? checkoutDraft || delivery : delivery;
  dialog(checkout ? 'Оформление заказа' : 'Куда доставить?', `
    ${checkout ? '<p class="notice payment-note">' + icon('check',18) + ' <strong>Оплата при получении</strong></p><p class="meta">Демонстрационный заказ. Используйте вымышленные данные.</p>' : '<p class="muted">Укажите место, куда сотрудник кафе принесёт заказ.</p>'}
    <form id="delivery-form" data-form="${checkout ? 'checkout' : 'location'}" autocomplete="off">
      <div class="field-grid">${fields.map(([key,label,placeholder]) => formField(key,label,placeholder,model[key],key === 'pavilion')).join('')}</div>
      ${checkout ? `<label class="field"><span>Комментарий к заказу</span><textarea name="comment" rows="2" maxlength="500" placeholder="Например, передать у входа">${e(model.comment)}</textarea></label>
       <label class="check-field"><input type="checkbox" name="remember" ${model.remember === false ? '' : 'checked'}> Запомнить место доставки на этом устройстве</label><div id="checkout-totals">${checkoutTotals()}</div>` : ''}
      <p class="form-error" data-error role="alert" hidden></p>
    </form>`,
    `${checkout ? '<button class="button secondary" type="button" data-action="cart">Назад</button>' : ''}<button class="button primary wide" form="delivery-form" type="submit">${checkout ? 'Отправить демо-заказ' : 'Сохранить павильон'} ${icon('arrow',18)}</button>`, checkout ? 'checkout' : 'location');
}
function checkoutTotals() {
  return `${catalog.settings.deliveryNote ? `<p class="notice">${e(catalog.settings.deliveryNote)}</p>` : ''}${totals()}`;
}
function deliveryValues(form) {
  const values = Object.fromEntries(new FormData(form));
  for (const [key, value] of Object.entries(values)) values[key] = value.trim();
  values.remember = Boolean(form.elements.remember?.checked);
  return values;
}
function rememberPlace(values) {
  const { pavilion, floor, sector } = values;
  delivery = { pavilion, floor, sector };
  save('delivery', delivery);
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
  return `<ul class="order-lines">${order.lines.map((line) => `<li><span>${line.quantity} × ${e(line.name)}${line.option ? ` <small class="meta">· ${e(line.option)}</small>` : ''}</span><strong>${rub(Number(line.price) * line.quantity)}</strong></li>`).join('')}${order.deliveryFee ? `<li><span>Доставка</span><strong>${rub(order.deliveryFee)}</strong></li>` : ''}</ul>`;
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
    <span><strong>${orderNumber(order)}</strong><small class="meta">${formatDate(order.createdAt)} · павильон ${e(order.customer.pavilion)}</small></span>${status(order)}<strong class="order-total">${rub(order.total)}</strong></summary>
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
  main.innerHTML = `<header class="page-heading work-heading"><div><h1>Заказы кафе</h1><p>Доставка в торговые павильоны</p></div><div class="toolbar">
    <button class="button secondary" type="button" data-action="staff-sound" aria-pressed="${Boolean(audio)}">${icon('bell',18)} ${audio ? 'Звук включён' : 'Включить звук'}</button></div></header>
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
    <div class="queue-heading"><h2>Очередь</h2><span class="meta">${newCount ? `Новые: ${newCount}` : 'Демо'}</span></div>
    <div class="categories" aria-label="Фильтр заказов">${[['active','В работе'],['new','Новые'],['done','Завершённые']].map(([id,label]) => `<button class="pill" data-action="staff-filter" data-id="${id}" aria-pressed="${staffFilter === id}">${label}</button>`).join('')}</div>
    <div class="queue-list">${queued.length ? queued.map((row) => `<button class="queue-row" type="button" data-action="select-order" data-id="${e(row.id)}" aria-pressed="${row === order}">
      <span class="queue-row-top"><strong>Павильон ${e(row.customer.pavilion)}</strong><time datetime="${e(row.createdAt)}">${formatDate(row.createdAt, clock)}</time></span>
      <span class="queue-row-info"><small class="meta">${orderNumber(row)} · ${e(row.customer.name)}</small><strong>${rub(row.total)}</strong></span>${status(row)}</button>`).join('') : `<div class="empty compact">${icon('receipt',26)}<h3>${staffFilter === 'done' ? 'Пока нет завершённых заказов' : 'Здесь появятся заказы'}</h3><p>${staffFilter === 'done' ? 'Они сохранятся в истории.' : 'Оформите заказ в интерфейсе покупателя.'}</p></div>`}</div>
    ${!queued.length && staffFilter !== 'done' ? '<a href="' + appLink('customer') + '" class="button secondary queue-customer-link">Открыть меню покупателя ' + icon('arrow',18) + '</a>' : ''}</section>
    <section class="order-detail" aria-label="Детали заказа">${order ? staffOrder(order) : `<div class="empty">${icon('bag',36)}<h2>Ожидание заказа</h2><p>Здесь появятся адрес, состав и следующий шаг.</p></div>`}</section>`;
}
function staffOrder(order) {
  const customer = order.customer;
  const next = nextAction[order.status];
  return `<header class="detail-heading"><div><p class="meta">${orderNumber(order)} · ${formatDate(order.createdAt)}</p><h2>Павильон ${e(customer.pavilion)}</h2><p>${e([customer.name, customer.floor && 'этаж ' + customer.floor, customer.sector].filter(Boolean).join(' · '))}</p></div>${status(order)}</header>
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
function renderOwner() {
  main.className = 'page page-owner';
  main.innerHTML = `<header class="page-heading work-heading"><div><h1>Управление PLOW</h1><p>Меню, заказы и доставка</p></div></header>
    <div class="stats-grid" id="owner-stats"></div>
    <div class="owner-layout"><nav class="owner-nav" id="owner-nav" aria-label="Управление кафе"></nav><section class="owner-content" id="owner-content"></section></div>`;
  renderOwnerStats();
  renderOwnerView();
}
function renderOwnerStats() {
  const region = document.querySelector('#owner-stats');
  if (!region) return;
  region.innerHTML = `<div><span>Заказы за сегодня</span><strong>${stats.todayCount || 0}</strong></div><div><span>Выполнено на сумму</span><strong>${rub(stats.todayCompletedTotal)}</strong></div>`;
}
function categoryOptions(value) {
  return catalog.categories.map((row) => `<option value="${e(row.id)}" ${String(row.id) === String(value) ? 'selected' : ''}>${e(row.name)}</option>`).join('');
}
function renderOwnerView() {
  const ownerNav = document.querySelector('#owner-nav');
  const content = document.querySelector('#owner-content');
  if (!content) return;
  ownerNav.innerHTML = [['items','Блюда','menu'],['categories','Категории','plate'],['orders','История заказов','receipt'],['settings','Настройки','pin']].map(([id,label,name]) =>
    `<button class="pill" type="button" data-action="owner-view" data-id="${id}" aria-pressed="${ownerView === id}">${icon(name,18)} ${label}</button>`).join('');
  if (ownerView === 'items') {
    content.innerHTML = `<div class="section-heading"><h2>Меню кафе</h2><button class="button primary" type="button" data-action="edit-item">${icon('plus',18)} Добавить блюдо</button></div>
      <div class="toolbar inventory-filters"><label class="search-field">${icon('search',20)}<input id="owner-search" type="search" aria-label="Найти блюдо" placeholder="Найти блюдо" value="${e(ownerSearch)}"></label>
      <label class="field"><span class="visually-hidden">Категория</span><select id="owner-category"><option value="all">Все категории</option>${categoryOptions(ownerCategory)}</select></label></div>
      <div class="inventory" id="inventory"></div>`;
    renderInventory();
  } else if (ownerView === 'categories') {
    content.innerHTML = `<div class="section-heading"><h2>Категории</h2><button class="button primary" type="button" data-action="edit-category">${icon('plus',18)} Добавить категорию</button></div>
      <div class="inventory">${catalog.categories.map((row) => `<div class="inventory-row category-row"><strong>${e(row.name)}</strong><span class="meta">Позиций: ${catalog.items.filter((item) => item.categoryId === row.id).length}</span><button class="button secondary" type="button" data-action="edit-category" data-id="${e(row.id)}">Переименовать</button></div>`).join('')}</div>`;
  } else if (ownerView === 'orders') {
    content.innerHTML = '<div class="section-heading"><h2>История заказов</h2></div><div id="owner-orders"></div>';
    renderOwnerOrders();
  } else {
    content.innerHTML = `<div class="section-heading"><h2>Настройки доставки</h2></div>
    <form class="settings-form" id="settings-form" data-form="settings">
      <label class="check-field"><input type="checkbox" name="deliveryEnabled" ${catalog.settings.deliveryEnabled ? 'checked' : ''}> Принимать заказы на доставку</label>
      <div class="field-grid">
      <label class="field"><span>Стоимость доставки, ₽</span><input type="number" step="0.01" min="0" max="1000000" required name="deliveryFee" value="${e(catalog.settings.deliveryFee)}"></label>
      <label class="field"><span>Часы работы</span><input type="text" name="opening" maxlength="140" value="${e(catalog.settings.opening)}" placeholder="Режим работы уточняется"></label></div>
      <label class="field"><span>Примечание при оформлении</span><textarea name="deliveryNote" rows="3" maxlength="300">${e(catalog.settings.deliveryNote)}</textarea></label>
      <p class="form-error" data-error role="alert" hidden></p><button class="button primary" type="submit">Сохранить настройки</button>
    </form>
    <section class="reset-section"><h3>Подготовка к показу</h3><p>Сброс очищает заказы, корзину и адрес павильона во всех дизайнах этого браузера. Цены, наличие и доставка вернутся к исходным значениям.</p><button class="button secondary danger" type="button" data-action="reset-orders">${icon('trash',19)} Сбросить демо-данные</button></section>`;
  }
}
function renderInventory() {
  const region = document.querySelector('#inventory');
  if (!region) return;
  const rows = catalog.items.filter((row) => (ownerCategory === 'all' || String(row.categoryId) === ownerCategory) && norm(row.name).includes(norm(ownerSearch)));
  region.innerHTML = rows.length ? rows.map((row) => `<div class="inventory-row" data-inventory="${e(row.id)}">
    ${image(row, 'inventory-image')}<div><strong>${e(row.name)}</strong><div class="meta">${e(catalog.categories.find((entry) => entry.id === row.categoryId)?.name)}${row.active === false ? ' · Скрыто' : ''}</div></div>
    <strong>${rub(row.price)}</strong>
    <button class="button secondary" type="button" data-action="toggle-stop" data-id="${e(row.id)}" aria-pressed="${Boolean(row.stopped)}" aria-label="${row.stopped ? 'Вернуть в наличие' : 'Стоп-лист'}: ${e(row.name)}">${row.stopped ? 'В стоп-листе' : 'В наличии'}</button>
    <button class="button secondary" type="button" data-action="edit-item" data-id="${e(row.id)}">Изменить</button></div>`).join('') : '<div class="empty compact"><h3>Блюда не найдены</h3><p>Измените поисковый запрос или категорию.</p></div>';
}
function renderOwnerOrders() {
  const region = document.querySelector('#owner-orders');
  if (!region) return;
  region.innerHTML = orders.length ? `<div class="orders-list">${orders.map((order) => `<details class="order-card"><summary><span><strong>${orderNumber(order)}</strong><small class="meta">${formatDate(order.createdAt)} · павильон ${e(order.customer.pavilion)}</small></span>${status(order)}<strong class="order-total">${rub(order.total)}</strong></summary><div class="order-card-body">${historyTimeline(order)}<div><h3>Состав заказа</h3>${orderItems(order)}</div></div></details>`).join('')}</div>` :
    '<div class="empty compact"><h3>История пуста</h3><p>Демонстрационные заказы появятся здесь после оформления.</p></div>';
}
function editItem(id) {
  const item = byId(id) || { name: '', categoryId: catalog.categories[0]?.id, price: '', active: true };
  dialog(id ? 'Редактировать блюдо' : 'Добавить блюдо',
    `<form id="edit-item-form" data-form="item" data-id="${e(id)}">
    <label class="field"><span>Название</span><input name="name" required maxlength="160" value="${e(item.name)}"></label>
    <div class="field-grid"><label class="field"><span>Категория</span><select name="categoryId" required>${categoryOptions(item.categoryId)}</select></label>
    <label class="field"><span>Цена, ₽</span><input type="number" step="0.01" min="0" max="1000000" required name="price" value="${e(item.price)}"></label></div>
    <label class="field"><span>Вес порции</span><input name="weight" maxlength="80" value="${e(item.weight)}" placeholder="Например, 250 г"></label>
    <label class="field"><span>Описание</span><textarea name="description" rows="3" maxlength="1000">${e(item.description)}</textarea></label>
    <label class="check-field"><input type="checkbox" name="active" ${item.active ? 'checked' : ''}> Показывать в меню</label>
    <label class="check-field"><input type="checkbox" name="stopped" ${item.stopped ? 'checked' : ''}> Временно в стоп-листе</label>
    <p class="form-error" data-error role="alert" hidden></p></form>`,
    '<button class="button primary wide" type="submit" form="edit-item-form">Сохранить блюдо</button>', 'item');
}
function editCategory(id) {
  const row = catalog.categories.find((item) => String(item.id) === id);
  dialog(id ? 'Переименовать категорию' : 'Добавить категорию',
    `<form id="edit-category-form" data-form="category" data-id="${e(id)}"><label class="field"><span>Название категории</span><input name="name" required maxlength="80" value="${e(row?.name)}"></label><p class="form-error" data-error role="alert" hidden></p></form>`,
    '<button class="button primary wide" type="submit" form="edit-category-form">Сохранить категорию</button>', 'category');
}
function resetOrders() {
  dialog('Сбросить демо-данные?', `<form id="reset-form" data-form="reset"><p>Заказы, корзина и сохранённый павильон будут очищены в этом браузере. Восстановится исходное меню и настройки доставки.</p>
  <label class="check-field"><input type="checkbox" name="confirm" required> Подтверждаю сброс демо-данных</label>
  <p class="form-error" data-error role="alert" hidden></p></form>`,
  '<button class="button secondary" type="button" data-action="close">Назад</button><button class="button primary danger" type="submit" form="reset-form">Сбросить данные</button>', 'reset');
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
window.addEventListener('hashchange', () => applyView(location.hash.slice(1) || homeView));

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
    } else if (role === 'owner' && (ownerView === 'items' || ownerView === 'categories')) {
      if (document.querySelector('#owner-search')?.matches(':focus')) renderInventory();
      else renderOwnerView();
    }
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
    stats = next.stats || {};
    if (role === 'staff') {
      const current = new Set(orders.filter((row) => row.status === 'sent').map((row) => row.id));
      if (knownSent && [...current].some((id) => !knownSent.has(id))) {
        playChime();
        announce('Поступил новый заказ.');
      }
      knownSent = current;
      renderQueue();
    } else if (role === 'owner') {
      renderOwnerStats();
      renderOwnerOrders();
    } else {
      renderOrders();
      const shortcut = document.querySelector('#order-shortcut');
      if (shortcut) shortcut.innerHTML = activeShortcut();
    }
  } finally { orderBusy = false; }
}
async function refresh() {
  try {
    await Promise.all([refreshMenu(), refreshOrders()]);
  } catch (error) { announce(error.message); }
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
    else if (action === 'close') sheet.close();
    else if (action === 'repeat') repeatOrder(id);
    else if (action === 'theme' || action === 'set-theme') {
      const next = value || (getComputedStyle(document.documentElement).colorScheme.includes('dark') &&
        (document.documentElement.dataset.theme === 'dark' || matchMedia('(prefers-color-scheme: dark)').matches) ? 'light' : 'dark');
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
    else if (action === 'owner-view') {
      ownerView = id;
      renderOwnerView();
      restoreButton({ action, id });
    } else if (action === 'edit-item') editItem(id);
    else if (action === 'edit-category') editCategory(id);
    else if (action === 'reset-orders') resetOrders();
    else if (action === 'toggle-stop') {
      button.disabled = true;
      const item = byId(id);
      const { item: saved } = await api('/api/admin/items/' + encodeURIComponent(id), 'PATCH', { stopped: !item.stopped });
      await refreshMenu(true);
      announce(saved.stopped ? 'Блюдо добавлено в стоп-лист.' : 'Блюдо снова в наличии.');
      restoreButton({ action, id });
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
  } else if (input.id === 'owner-search') {
    ownerSearch = input.value;
    renderInventory();
  } else if (input.form?.dataset.form === 'checkout') {
    checkoutDraft = deliveryValues(input.form);
  }
});
document.addEventListener('change', (event) => {
  if (design === 'crystal' && event.target.name === 'crystal-view') {
    save('crystal-layout', event.target.value);
  } else if (event.target.id === 'owner-category') {
    ownerCategory = event.target.value;
    renderInventory();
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
  if (!task) return;
  event.preventDefault();
  const submitter = event.submitter;
  if (submitter?.disabled) return;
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
      if (!place.pavilion) throw new Error('Укажите номер павильона.');
      rememberPlace(place);
      if (view === 'profile') renderCustomer();
      sheet.close();
      announce('Павильон сохранён.');
    } else if (task === 'checkout') {
      const { remember, ...customer } = deliveryValues(form);
      if (!customer.pavilion) throw new Error('Укажите номер павильона.');
      customer.name = 'Демо-гость';
      pendingRequest ??= makeId();
      save('pending-request', pendingRequest);
      const { order } = await api('/api/orders', 'POST', {
        customer, lines: cart, requestId: pendingRequest, expectedTotalCents: checkoutQuote,
      });
      cart = [];
      pendingRequest = null;
      checkoutDraft = null;
      save('cart', cart);
      save('pending-request', null);
      if (remember) rememberPlace(customer);
      else rememberPlace({});
      orders = [order, ...orders.filter((row) => row.id !== order.id)];
      sheet.close();
      go('orders');
      announce('Демо-заказ отправлен.');
      await refreshOrders(true);
    } else if (task === 'end-order') {
      const reason = values.reason.trim();
      if (!reason) throw new Error('Укажите причину.');
      await statusChange(form.dataset.id, form.dataset.status, reason);
      sheet.close();
    } else if (task === 'item' || task === 'category') {
      const id = form.dataset.id;
      const path = '/api/admin/' + (task === 'item' ? 'items' : 'categories');
      if (task === 'item') {
        values.price = Number(values.price);
        values.active = form.elements.active.checked;
        values.stopped = form.elements.stopped.checked;
      }
      await api(id ? path + '/' + encodeURIComponent(id) : path, id ? 'PATCH' : 'POST', values);
      sheet.close();
      await refreshMenu(true);
      announce(task === 'item' ? 'Блюдо сохранено.' : 'Категория сохранена.');
    } else if (task === 'settings') {
      values.deliveryEnabled = form.elements.deliveryEnabled.checked;
      values.deliveryFee = Number(values.deliveryFee);
      await api('/api/admin/settings', 'PATCH', values);
      await refreshMenu(true);
      renderOwnerView();
      announce('Настройки сохранены.');
    } else if (task === 'reset') {
      const result = await api('/api/admin/reset', 'POST', { confirm: form.elements.confirm.checked });
      for (const key of ['cart', 'delivery', 'pending-request']) localStorage.removeItem(preferencePrefix + key);
      cart = [];
      delivery = {};
      pendingRequest = null;
      checkoutDraft = null;
      sheet.close();
      await Promise.all([refreshMenu(true), refreshOrders(true)]);
      renderOwnerView();
      announce('Демо готово к показу. Удалено заказов: ' + result.deleted + '.');
    }
  } catch (error) {
    if (task === 'checkout' && error.status === 409) {
      try {
        await refreshMenu(true);
        checkoutQuote = Math.round(totalPrice() * 100);
        form.querySelector('#checkout-totals').innerHTML = checkoutTotals();
      } catch {}
    }
    report(error, form);
  }
  finally { if (submitter?.isConnected) submitter.disabled = false; }
});

async function start() {
  renderDemoStrip();
  try {
    const definition = role === 'customer' && variantFiles[design];
    if (definition) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = definition.style;
      document.head.append(link);
      variant = await definition.load();
    }
    const source = await fetch('./catalog.json');
    if (!source.ok) throw new Error('Не удалось загрузить каталог PLOW.');
    api = createDemoStore(await source.json(), localStorage);
    catalog = await api('/api/menu');
    lastCatalog = JSON.stringify(catalog);
    renderHeader();
    if (role === 'staff') renderStaff();
    else if (role === 'owner') renderOwner();
    else {
      renderCustomer();
      renderBottom();
    }
    await refreshOrders(true);
    window.addEventListener('storage', (event) => {
      if (event.key === DEMO_STATE_KEY) { refresh(); return; }
      if (!event.key?.startsWith(preferencePrefix)) return;
      const key = event.key.slice(preferencePrefix.length);
      if (key === 'theme') applyTheme();
      if (role !== 'customer') return;
      if (key === 'pending-request') { pendingRequest = data(key, null); return; }
      if (key === 'delivery') { delivery = data(key, {}); renderHeader(); }
      if (key === 'cart') {
        cart = data(key, []);
        if (sheetState === 'cart') showCart();
        if (sheetState === 'checkout') {
          checkoutDraft = null;
          if (cart.length) showCart();
          else sheet.close();
        }
        renderProducts();
        renderBottom();
      }
      if (view === 'profile') renderCustomer();
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  } catch (error) {
    main.innerHTML = `<div class="empty"><h1>Загрузка прервалась</h1><p>${e(error.message)}</p><a class="button primary" href="${appLink(role)}">Повторить</a></div>`;
  }
}
start();
