export const DEMO_STATE_KEY = 'plow-pages-v1-state';

const defaults = { opening: '', deliveryEnabled: true, deliveryFee: 0, deliveryNote: '' };
const nextStatus = { sent: 'accepted', accepted: 'preparing', preparing: 'delivering', delivering: 'delivered' };
const moscowDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Moscow' });

function assert(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status });
}

function object(value) {
  assert(value && typeof value === 'object' && !Array.isArray(value), 'Нужен JSON-объект.');
  return value;
}

function field(value, label, max, required = false) {
  if (value == null && !required) return '';
  assert(typeof value === 'string', `Проверьте поле «${label}».`);
  const clean = value.trim();
  assert(clean.length <= max, `Поле «${label}» длиннее ${max} символов.`);
  assert(!required || clean.length > 0, `Заполните поле «${label}».`);
  return clean;
}

function money(value, label) {
  const cents = Math.round(value * 100);
  assert(typeof value === 'number' && Number.isFinite(value) && value >= 0
    && value <= 1_000_000 && Math.abs(value * 100 - cents) < 0.00001, `Проверьте поле «${label}».`);
  return cents;
}

function flag(value, label) {
  assert(typeof value === 'boolean', `Проверьте поле «${label}».`);
  return value;
}

function readState(storage) {
  let raw;
  try {
    raw = storage.getItem(DEMO_STATE_KEY);
  } catch {
    assert(false, 'Разрешите браузеру сохранять данные для этой демонстрации.', 503);
  }
  if (raw === null) return null;
  let state;
  try {
    state = JSON.parse(raw);
  } catch {
    assert(false, 'Данные демо не удалось прочитать. Сбросьте их в панели владельца.', 503);
  }
  assert(Array.isArray(state?.menu?.items) && Array.isArray(state.menu.categories)
    && state.menu.settings && Array.isArray(state.orders) && Number.isSafeInteger(state.nextOrder),
    'Данные демо не удалось прочитать. Сбросьте их в панели владельца.', 503);
  return state;
}

function normalizeCustomer(value) {
  object(value);
  return {
    name: field(value.name, 'Имя', 80, true),
    pavilion: field(value.pavilion, 'Павильон', 40, true),
    floor: field(value.floor, 'Этаж', 40),
    sector: field(value.sector, 'Ряд или сектор', 60),
    phone: field(value.phone, 'Телефон', 40),
    comment: field(value.comment, 'Комментарий', 500),
  };
}

function normalizeLines(value) {
  assert(Array.isArray(value) && value.length > 0 && value.length <= 60, 'Добавьте от 1 до 60 позиций в заказ.');
  const seen = new Set();
  return value.map((line) => {
    object(line);
    const id = field(line.id, 'Блюдо', 100, true);
    const option = field(line.option, 'Вариант', 100);
    assert(Number.isInteger(line.quantity) && line.quantity >= 1 && line.quantity <= 99,
      'Количество блюда должно быть от 1 до 99.');
    const key = JSON.stringify([id, option]);
    assert(!seen.has(key), 'Объедините одинаковые позиции в корзине.');
    seen.add(key);
    return { id, quantity: line.quantity, option };
  });
}

function createOrder(state, input) {
  const requestId = field(input.requestId, 'Ключ запроса', 120, true);
  const customer = normalizeCustomer(input.customer);
  const requestedLines = normalizeLines(input.lines);
  const fingerprint = JSON.stringify({ customer, lines: requestedLines });
  const existing = state.orders.find((entry) => entry.requestId === requestId);
  if (existing) {
    assert(existing.fingerprint === fingerprint, 'Заказ с этим ключом уже был отправлен.', 409);
    return { order: existing.order };
  }

  assert(state.menu.settings.deliveryEnabled, 'Доставка сейчас отключена.', 409);
  const deliveryCents = money(state.menu.settings.deliveryFee, 'Доставка');
  let totalCents = deliveryCents;
  const lines = requestedLines.map((line) => {
    const item = state.menu.items.find(({ id }) => id === line.id);
    assert(item?.active && !item.stopped, item ? `«${item.name}» сейчас недоступно.` : 'Блюдо больше недоступно.', 409);
    const variant = item.options.find((option) => option.name === line.option);
    assert(item.options.length ? variant : !line.option, `Проверьте вариант блюда «${item.name}».`, 409);
    const cents = money(item.price, 'Цена') + money(variant?.priceDelta ?? 0, 'Доплата');
    totalCents += cents * line.quantity;
    return { ...line, name: item.name, price: cents / 100 };
  });
  assert(Number.isSafeInteger(input.expectedTotalCents) && input.expectedTotalCents >= 0,
    'Укажите сумму, показанную при оформлении.');
  assert(totalCents === input.expectedTotalCents, 'Сумма изменилась. Проверьте новый итог и отправьте заказ ещё раз.', 409);

  const id = String(state.nextOrder++);
  const createdAt = new Date().toISOString();
  const order = {
    id, number: `DEMO-${id.padStart(4, '0')}`, status: 'sent', createdAt, customer, lines,
    total: totalCents / 100, deliveryFee: deliveryCents / 100,
    history: [{ status: 'sent', at: createdAt, reason: null }],
  };
  state.orders.unshift({ requestId, fingerprint, order });
  return { order };
}

function editStatus(state, id, input) {
  const order = state.orders.find((entry) => entry.order.id === id)?.order;
  assert(order, 'Заказ не найден.', 404);
  const status = field(input.status, 'Статус', 30, true);
  const reason = field(input.reason, 'Причина', 500, status === 'cancelled' || status === 'rejected') || null;
  if (status === order.status && reason === order.history.at(-1).reason) return { order };
  assert(nextStatus[order.status] === status || (status === 'rejected' && order.status === 'sent')
    || (status === 'cancelled' && Object.hasOwn(nextStatus, order.status)), 'Этот переход статуса недоступен.', 409);
  order.status = status;
  order.history.push({ status, at: new Date().toISOString(), reason });
  return { order };
}

function editSettings(menu, input) {
  const values = { ...menu.settings, ...input };
  menu.settings = {
    opening: field(values.opening, 'Часы работы', 140),
    deliveryEnabled: flag(values.deliveryEnabled, 'Доступность доставки'),
    deliveryFee: money(values.deliveryFee, 'Стоимость доставки') / 100,
    deliveryNote: field(values.deliveryNote, 'Условия доставки', 300),
  };
  return { settings: menu.settings };
}

function makeMenuId() {
  return `demo-${Array.from(crypto.getRandomValues(new Uint32Array(2)), (value) => value.toString(36)).join('-')}`;
}

function editMenu(menu, resource, id, input) {
  const list = menu[resource];
  const index = id ? list.findIndex((entry) => entry.id === id) : list.length;
  assert(index !== -1, resource === 'items' ? 'Блюдо не найдено.' : 'Категория не найдена.', 404);
  const itemId = id || makeMenuId();
  if (resource === 'categories') {
    const name = field(input.name, 'Название категории', 100, true);
    assert(!list.some((entry) => entry.id !== id && entry.name.toLowerCase() === name.toLowerCase()),
      'Категория с таким названием уже есть.', 409);
    list[index] = { id: itemId, name };
    return { category: list[index] };
  }
  const existing = list[index] ?? { options: [], active: true, stopped: false };
  const fields = { ...existing, ...input };
  const categoryId = field(fields.categoryId, 'Категория', 100, true);
  assert(menu.categories.some((entry) => entry.id === categoryId), 'Категория не найдена.');
  const photo = field(fields.photo, 'Фотография', 240);
  assert(!photo || /^(?:\.?\/)?assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(?:png|jpe?g|webp|avif)$/i.test(photo),
    'Укажите путь к фотографии внутри assets.');
  assert(Array.isArray(fields.options) && fields.options.length <= 30, 'Слишком много вариантов блюда.');
  const options = fields.options.map((option) => {
    object(option);
    return { name: field(option.name, 'Название варианта', 100, true), priceDelta: money(option.priceDelta ?? 0, 'Доплата') / 100 };
  });
  assert(new Set(options.map(({ name }) => name)).size === options.length, 'Названия вариантов должны различаться.');
  list[index] = {
    id: itemId, categoryId,
    name: field(fields.name, 'Название блюда', 140, true),
    price: money(fields.price, 'Цена') / 100,
    photo: photo || null,
    description: field(fields.description, 'Описание', 1000) || null,
    weight: field(fields.weight, 'Вес', 60) || null,
    ...(existing.availabilityNote && { availabilityNote: existing.availabilityNote }),
    options,
    active: flag(fields.active, 'Доступность'),
    stopped: flag(fields.stopped, 'Стоп-лист'),
  };
  return { item: list[index] };
}

function statsToday(orders) {
  const today = moscowDay.format(new Date());
  let todayCount = 0;
  let completedCents = 0;
  for (const order of orders) {
    if (moscowDay.format(new Date(order.createdAt)) === today) todayCount++;
    if (order.status === 'delivered' && moscowDay.format(new Date(order.history.at(-1).at)) === today) {
      completedCents += Math.round(order.total * 100);
    }
  }
  return { todayCount, todayCompletedTotal: completedCents / 100 };
}

export function createDemoStore(seed, storage = globalThis.localStorage) {
  const initialMenu = structuredClone({
    ...seed,
    items: seed.items.map((item) => ({ options: [], active: true, stopped: false, ...item })),
    settings: { ...defaults, ...seed.settings },
  });
  function stateForRequest() {
    return readState(storage) ?? { menu: structuredClone(initialMenu), orders: [], nextOrder: 1 };
  }

  function execute(path, method, query, body) {
    if (method === 'POST' && path === '/api/admin/reset') {
      assert(body?.confirm === true, 'Подтвердите сброс демонстрационных данных.');
      let deleted = 0;
      try {
        deleted = readState(storage)?.orders.length ?? 0;
      } catch {
        // A confirmed reset also clears data that could not be decoded.
      }
      try {
        storage.removeItem(DEMO_STATE_KEY);
      } catch {
        assert(false, 'Не удалось сбросить данные демо.', 503);
      }
      return { deleted };
    }

    const state = stateForRequest();
    if (method === 'GET' && path === '/api/menu') return state.menu;
    if (method === 'GET' && path === '/api/orders') {
      const orders = state.orders.map((entry) => entry.order);
      return query.has('staff') ? { orders, stats: statsToday(orders) } : { orders };
    }

    assert(method === 'POST' || method === 'PATCH', 'Действие не найдено.', 404);
    const input = object(body);
    const orderPath = path.match(/^\/api\/orders\/(\d{1,15})$/);
    const menuPath = path.match(/^\/api\/admin\/(items|categories)(?:\/([A-Za-z0-9_-]+))?$/);
    let result;
    if (method === 'POST' && path === '/api/orders') result = createOrder(state, input);
    else if (method === 'PATCH' && orderPath) result = editStatus(state, orderPath[1], input);
    else if (method === 'PATCH' && path === '/api/admin/settings') result = editSettings(state.menu, input);
    else if (menuPath && method === (menuPath[2] ? 'PATCH' : 'POST')) {
      result = editMenu(state.menu, menuPath[1], menuPath[2], input);
    } else assert(false, 'Действие не найдено.', 404);

    try {
      storage.setItem(DEMO_STATE_KEY, JSON.stringify(state));
    } catch {
      assert(false, 'Не удалось сохранить данные демо. Проверьте настройки хранения браузера.', 503);
    }
    return result;
  }

  return async function api(url, method = 'GET', body) {
    const { pathname, searchParams } = new URL(url, 'https://plow.invalid');
    const run = async () => execute(pathname, method, searchParams, body);
    const locks = globalThis.navigator?.locks;
    // shortcut: browsers without Web Locks can race on simultaneous tab writes, use serial actions there.
    return method !== 'GET' && locks ? locks.request(DEMO_STATE_KEY, run) : run();
  };
}
