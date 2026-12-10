const tileMark = `<svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor"
  stroke-width="1.5" stroke-linejoin="round" aria-hidden="true">
  <path d="M14 2 26 14 14 26 2 14Z M14 8l6 6-6 6-6-6Z M14 2v6m12 6h-6m-6 12v-6M2 14h6"/>
</svg>`;

export function header(ctx) {
  const { e, icon, delivery, view } = ctx;
  const pavilion = delivery?.pavilion;
  const location = pavilion ? `Павильон ${e(pavilion)}` : 'Указать павильон';

  return `<div class="top-inner urban-top-inner">
    <a class="urban-brand" href="#menu" data-view="menu" aria-label="PLOW, к меню">
      ${tileMark}<strong>PLOW</strong>
    </a>
    <div class="urban-top-actions">
      <button type="button" class="button urban-location" data-action="location">${icon('pin', 17)}<span>${location}</span></button>
      <a class="urban-profile" href="#profile" data-view="profile" aria-label="Профиль" ${view === 'profile' ? 'aria-current="page"' : ''}>
        ${icon('person', 20)}
      </a>
    </div>
  </div>`;
}

export function menu(ctx) {
  const { e, icon, search, settings, activeShortcut } = ctx;

  return `<section class="urban-menu" id="catalog" aria-labelledby="urban-menu-title">
    <div class="urban-menu-head">
      <h1 id="urban-menu-title">Меню кафе</h1>
      <label class="search-field">
        ${icon('search', 20)}
        <input id="search" type="search" maxlength="100" placeholder="Поиск по меню" aria-label="Поиск по меню" value="${e(search)}">
      </label>
    </div>
    <div class="categories urban-categories" id="categories" aria-label="Категории блюд"></div>
    <div class="urban-results">
      <div id="order-shortcut">${activeShortcut()}</div>
      ${settings?.deliveryEnabled === false ? '<p class="notice urban-notice">Приём заказов на доставку временно приостановлен.</p>' : ''}
      <div id="products"></div>
    </div>
  </section>`;
}

function row(ctx, item) {
  const { e, icon, rub, image, canOrder, optionsOf, stepper, qtyOf } = ctx;
  const id = e(item.id);
  const name = e(item.name);
  const count = qtyOf(item.id);
  const action = count && !optionsOf(item).length ? stepper(item.id, count) :
    `<button class="icon-button urban-add" type="button" data-action="add" data-id="${id}" aria-label="Добавить ${name}">
      ${icon('plus', 20)}${count ? `<span class="small-count">${e(count)}</span>` : ''}
    </button>`;

  return `<article class="urban-dish" data-product="${id}">
    <div class="urban-dish-body">
      <h2><button class="urban-dish-title" type="button" data-action="dish" data-id="${id}">${name}</button></h2>
      <div class="urban-dish-footer">
        <div class="urban-dish-meta">
          <strong class="price">${e(rub(item.price))}</strong>
          ${item.weight && !item.name.includes(item.weight) ? `<span class="meta">${e(item.weight)}</span>` : ''}
          ${item.availabilityNote ? `<span class="meta">${e(item.availabilityNote)}</span>` : ''}
        </div>
        ${canOrder(item) ? action : '<span class="urban-out-of-stock">Нет в наличии</span>'}
      </div>
    </div>
    <button class="urban-photo" type="button" data-action="dish" data-id="${id}" aria-label="Открыть блюдо ${name}">
      ${image(item, 'urban-thumbnail')}
    </button>
  </article>`;
}

export function products(ctx, rows) {
  if (!rows.length) {
    return `<div class="empty urban-empty">${ctx.icon('search', 28)}<h2>Блюда не найдены</h2>
      <p>Попробуйте другой запрос или выберите категорию.</p>
      <button class="button secondary" type="button" data-action="clear-search">Сбросить фильтры</button>
    </div>`;
  }

  return `<p class="urban-result-count meta" aria-live="polite">Позиций в меню: ${rows.length}</p>
    <div class="urban-list">${rows.map((item) => row(ctx, item)).join('')}</div>`;
}

export function bottom(ctx) {
  const { e, icon, rub, view, totalCount, totalPrice } = ctx;
  const count = totalCount();
  const price = count ? e(rub(totalPrice())) : '';
  const menuSelected = view === 'menu' || view === 'home';
  return `<nav class="urban-dock" aria-label="Навигация покупателя">
    <a href="#menu" data-view="menu" ${menuSelected ? 'aria-current="page"' : ''}>${icon('menu', 20)}<span>Меню</span></a>
    <a href="#orders" data-view="orders" ${view === 'orders' ? 'aria-current="page"' : ''}>${icon('receipt', 20)}<span>Заказы</span></a>
    <button type="button" class="urban-cart" data-action="cart" ${count ? `aria-label="Корзина, позиций: ${e(count)}, сумма: ${price}"` : ''}>
      <span class="urban-cart-icon">${icon('bag', 20)}${count ? `<strong>${e(count)}</strong>` : ''}</span>
      <span>Корзина</span>${count ? `<strong class="urban-cart-total">${price}</strong>` : ''}
    </button>
  </nav>`;
}
