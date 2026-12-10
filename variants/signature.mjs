export function header(ctx) {
  const { e, icon, view, delivery } = ctx;
  const location = delivery?.pavilion ? 'Павильон ' + e(delivery.pavilion) : 'Указать павильон';
  return `<div class="top-inner signature-header">
    <a class="signature-wordmark" href="#menu" data-view="menu" aria-label="PLOW, меню">PLOW<span aria-hidden="true">.</span></a>
    <button class="signature-place" type="button" data-action="location">${icon('pin', 17)}<span>${location}</span></button>
    <nav class="signature-nav" aria-label="Навигация покупателя">
      <a href="#orders" data-view="orders" aria-label="История заказов"${view === 'orders' ? ' aria-current="page"' : ''}>
        ${icon('receipt', 19)}<span>Заказы</span>
      </a>
      <a href="#profile" data-view="profile" aria-label="Профиль"${view === 'profile' ? ' aria-current="page"' : ''}>
        ${icon('person', 19)}<span>Профиль</span>
      </a>
    </nav>
  </div>`;
}

export function menu(ctx) {
  const { e, icon, search, settings, activeShortcut } = ctx;
  return `<section class="signature-catalog" id="catalog" aria-labelledby="signature-title">
    <div class="signature-masthead">
      <div>
        <h1 id="signature-title">Меню кафе</h1>
        <p>Доставка в павильон · оплата при получении</p>
      </div>
      <label class="search-field signature-search">
        ${icon('search', 20)}
        <input type="search" id="search" maxlength="100" placeholder="Поиск по меню" aria-label="Поиск по меню" value="${e(search)}">
      </label>
    </div>
    <div id="order-shortcut">${activeShortcut()}</div>
    ${settings.deliveryEnabled === false ? '<p class="notice">Приём заказов на доставку временно приостановлен.</p>' : ''}
    <div class="signature-layout">
      <nav class="signature-index" aria-label="Разделы меню">
        <h2>Разделы</h2>
        <div class="categories" id="categories"></div>
      </nav>
      <div id="products" class="signature-products"></div>
    </div>
  </section>`;
}

function itemAction(ctx, item) {
  const { e, canOrder, optionsOf, qtyOf, stepper, icon } = ctx;
  if (!canOrder(item)) return '<span class="meta stop-label">Нет в наличии</span>';
  const count = qtyOf(item.id);
  if (count && !optionsOf(item).length) return stepper(item.id, count);
  return `<button class="icon-button add-button" type="button" data-action="add" data-id="${e(item.id)}" aria-label="Добавить ${e(item.name)}">
    ${icon('plus', 20)}${count ? `<span class="small-count">${e(count)}</span>` : ''}
  </button>`;
}

function product(ctx, item, featured = false) {
  const { e, image, rub } = ctx;
  const weight = item.weight && !item.name.includes(item.weight) ? item.weight : '';
  return `<article class="product-card signature-dish${featured ? ' signature-feature' : ''}" data-product="${e(item.id)}">
    ${image(item, 'signature-dish-image', featured)}
    <div class="signature-dish-description">
      <h3><button class="signature-dish-name" type="button" data-action="dish" data-id="${e(item.id)}" aria-label="Открыть блюдо ${e(item.name)}">${e(item.name)}</button></h3>
      ${weight ? `<p class="meta">${e(weight)}</p>` : ''}
      ${featured && item.description ? `<p class="signature-feature-desc">${e(item.description)}</p>` : ''}
      ${item.availabilityNote ? `<p class="meta">${e(item.availabilityNote)}</p>` : ''}
    </div>
    <div class="signature-dish-price">
      <strong class="price">${e(rub(item.price))}</strong>
      ${itemAction(ctx, item)}
    </div>
  </article>`;
}

export function products(ctx, rows) {
  const { e, icon, category, categories, search, canOrder } = ctx;
  if (!rows.length) {
    return `<div class="empty signature-empty">${icon('search', 30)}<h2>Блюда не найдены</h2>
      <p>Попробуйте другой запрос или выберите раздел.</p>
      <button class="button secondary" type="button" data-action="clear-search">Сбросить фильтры</button></div>`;
  }
  const hasSearch = Boolean(search.trim());
  if (hasSearch || category !== 'all') {
    const heading = hasSearch ? 'Результаты поиска' : categories.find((entry) => String(entry.id) === String(category))?.name || 'Меню';
    return `<section class="signature-chapter"><div class="signature-chapter-heading">
      <h2>${e(heading)}</h2><p aria-live="polite">${e(rows.length)} поз.</p>
      </div>${rows.map((entry) => product(ctx, entry)).join('')}</section>`;
  }
  const featured = rows.find((entry) => String(entry.id) === '740' && entry.photo && canOrder(entry))
    || rows.find((entry) => entry.photo && canOrder(entry));
  const chapters = [...categories].sort((a, b) => Number(String(a.id) !== String(featured?.categoryId)) - Number(String(b.id) !== String(featured?.categoryId)));
  return `${featured ? product(ctx, featured, true) : ''}${chapters.map((chapter) => {
    const chapterRows = rows.filter((entry) => String(entry.categoryId) === String(chapter.id) && entry !== featured);
    if (!chapterRows.length) return '';
    return `<section class="signature-chapter"><div class="signature-chapter-heading"><h2>${e(chapter.name)}</h2>
      <p>${e(chapterRows.length)} поз.</p></div>${chapterRows.map((entry) => product(ctx, entry)).join('')}</section>`;
  }).join('')}`;
}

export function bottom(ctx) {
  const { e, icon, totalCount, totalPrice, settings, rub } = ctx;
  const count = totalCount();
  if (!count) return '';
  return `<div class="cart-bar signature-cart"><button type="button" class="button primary" data-action="cart">
    ${icon('bag', 20)}<span>Корзина <span class="signature-cart-count">${e(count)}</span></span>
    <strong>${e(rub(totalPrice()))}${settings.deliveryFee > 0 ? '<small>с доставкой</small>' : ''}</strong>${icon('arrow', 19)}
  </button></div>`;
}
