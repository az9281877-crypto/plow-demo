export function header(ctx) {
  const { e, icon, delivery } = ctx;
  const place = delivery.pavilion ? 'Павильон ' + e(delivery.pavilion) : 'Указать павильон';
  return `<div class="top-inner crystal-header">
    <a class="crystal-wordmark" href="#menu" data-view="menu" aria-label="PLOW, к меню">${icon('brand', 23)}<strong>PLOW</strong></a>
    <div class="crystal-header-actions">
      <button type="button" class="crystal-place" data-action="location">${icon('pin', 16)}<span>${place}</span></button>
      <button type="button" class="crystal-theme" data-action="theme" aria-label="Сменить цветовую тему">
        <span class="crystal-moon">${icon('moon', 19)}</span><span class="crystal-sun">${icon('sun', 19)}</span>
      </button>
    </div>
  </div>`;
}

export function menu(ctx) {
  const { e, icon, search, settings, activeShortcut } = ctx;
  return `<section class="crystal-catalog" id="catalog" aria-labelledby="crystal-title">
    <div class="crystal-tools">
      <h1 id="crystal-title">Меню кафе</h1>
      <fieldset class="crystal-views crystal-glass">
        <legend class="sr-only">Вид меню</legend>
        <label><input type="radio" name="crystal-view" value="photos" ${ctx.menuLayout !== 'list' ? 'checked' : ''}><span>Фото</span></label>
        <label><input type="radio" name="crystal-view" value="list" ${ctx.menuLayout === 'list' ? 'checked' : ''}><span>Список</span></label>
      </fieldset>
      <label class="search-field crystal-search">${icon('search', 20)}
        <input id="search" type="search" maxlength="100" placeholder="Найти блюдо" aria-label="Поиск по меню" value="${e(search)}">
      </label>
    </div>
    <nav class="categories crystal-sections" id="categories" aria-label="Категории блюд"></nav>
    <div id="order-shortcut">${activeShortcut()}</div>
    ${settings.deliveryEnabled === false ? '<p class="notice">Приём заказов на доставку временно приостановлен.</p>' : ''}
    <div id="products"></div>
  </section>`;
}

function dish(ctx, item, first) {
  const { e, icon, image, rub, canOrder, optionsOf, qtyOf, stepper } = ctx;
  const id = e(item.id);
  const name = e(item.name);
  const count = qtyOf(item.id);
  let action = '<span class="crystal-paused">Нет в наличии</span>';
  if (canOrder(item)) {
    action = count && !optionsOf(item).length ? stepper(item.id, count) :
      `<button type="button" class="crystal-add" data-action="add" data-id="${id}" aria-label="Добавить ${name}">
        ${icon('plus', 20)}${count ? `<small>${e(count)}</small>` : ''}
      </button>`;
  }
  const weight = item.weight && !item.name.includes(item.weight) ? item.weight : '';
  return `<article class="crystal-dish" data-product="${id}">
    <div class="crystal-frame">${image(item, 'crystal-photo', first)}</div>
    <div class="crystal-caption">
      <h3><button type="button" data-action="dish" data-id="${id}" aria-label="Открыть блюдо ${name}">${name}</button></h3>
      <div class="crystal-facts"><strong class="price">${e(rub(item.price))}</strong>${weight ? `<span>${e(weight)}</span>` : ''}
        ${item.availabilityNote ? `<span>${e(item.availabilityNote)}</span>` : ''}</div>
    </div>
    <div class="crystal-buy">${action}</div>
  </article>`;
}

export function products(ctx, rows) {
  const { e, icon, search, category } = ctx;
  if (!rows.length) return `<div class="empty">${icon('search', 28)}<h2>Блюда не найдены</h2>
    <p>Попробуйте другое название или категорию.</p><button class="button secondary" type="button" data-action="clear-search">Сбросить фильтры</button></div>`;
  const filtered = Boolean(search.trim()) || category !== 'all';
  let menu = rows;
  if (!filtered) {
    const opening = ['736', '785', '707', '738'].map(id => rows.find(item => item.id === id && item.photo && ctx.canOrder(item))).filter(Boolean);
    menu = [...opening, ...rows.filter(item => !opening.includes(item))];
  }
  return `<p class="${filtered ? 'crystal-count' : 'sr-only'}" aria-live="polite">Позиций в меню: ${e(menu.length)}</p>
    <div class="crystal-grid">${menu.map((item, index) => dish(ctx, item, index < 2)).join('')}</div>`;
}

export function bottom(ctx) {
  const { view, icon, e, rub, totalCount, totalPrice } = ctx;
  const count = totalCount();
  const total = e(rub(totalPrice()));
  const sections = [['menu', 'Меню', 'menu'], ['orders', 'Заказы', 'receipt'], ['profile', 'Профиль', 'person']];
  const current = view === 'home' ? 'menu' : view;
  return `<div class="crystal-dock">
    <nav class="crystal-tabs crystal-glass" aria-label="Навигация покупателя">
      ${sections.map(([key, title, symbol]) => `<a href="#${key}" data-view="${key}"${key === current ? ' aria-current="page"' : ''}>
        ${icon(symbol, 20)}<span>${title}</span></a>`).join('')}
    </nav>
    <button type="button" class="crystal-cart crystal-glass" data-action="cart" aria-label="${count ? `Корзина, позиций: ${e(count)}, итого ${total}` : 'Корзина'}">
      <span class="crystal-cart-icon">${icon('bag', 20)}${count ? `<small>${e(count)}</small>` : ''}</span>
      <strong>${count ? total : 'Корзина'}</strong>
    </button>
  </div>`;
}
