export const DEMO_STATE_KEY = 'plow-pages-classic-v2';

const defaults = {
  opening: '', deliveryEnabled: true, continentEnabled: true, districtEnabled: true,
  districtFee: null, minimum: 0, deliveryStart: '', deliveryEnd: '', deliveryNote: '', contact: '',
};
const demoPlaces = {
  continent: ['Демо-магазин «Пример»', 'Демо-стойка у входа'],
  district: ['Учебная улица, дом 1, офис 2', 'Демо-проспект, дом 3, квартира 4'],
};
const demoComments = ['', 'Встретим у входа', 'Передать у стойки'];
const quoteChanged = 'Стоимость изменилась. Проверьте сумму и подтвердите заказ ещё раз.';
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
  assert(Object.hasOwn(demoPlaces, value.zone), 'Выберите направление доставки.');
  assert(demoPlaces[value.zone].includes(value.address), 'Для показа выберите демонстрационное место.');
  const comment = value.comment || '';
  assert(demoComments.includes(comment), 'Выберите пример комментария.');
  return { zone: value.zone, address: value.address, comment };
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
  const existing = state.orders.find((entry) => entry.requestId === requestId);
  if (existing) {
    const original = existing.order;
    const sameLines = JSON.stringify(normalizeLines(original.lines)) === JSON.stringify(requestedLines);
    assert(JSON.stringify(original.customer) === JSON.stringify(customer) && sameLines, 'Заказ с этим ключом уже был отправлен.', 409);
    return { order: existing.order };
  }

  assert(state.menu.settings.deliveryEnabled, 'Доставка сейчас отключена.', 409);
  const settings = state.menu.settings;
  const district = customer.zone === 'district';
  assert(district ? settings.districtEnabled && settings.districtFee > 0 : settings.continentEnabled,
    'Доставка по этому направлению сейчас недоступна.', 409);
  if (settings.deliveryStart && settings.deliveryEnd) {
    const time = new Intl.DateTimeFormat('en-GB', { timeZone:'Europe/Moscow', hour:'2-digit', minute:'2-digit' }).format(new Date());
    const { deliveryStart: start, deliveryEnd: end } = settings;
    const inHours = start < end ? time >= start && time < end : time >= start || time < end;
    assert(inHours, 'Сейчас вне часов доставки.', 409);
  }
  const deliveryCents = district ? money(settings.districtFee, 'Доставка') : 0;
  assert(input.expectedFeeCents === deliveryCents, quoteChanged, 409);
  let totalCents = deliveryCents;
  const lines = requestedLines.map((line, index) => {
    const item = state.menu.items.find(({ id }) => id === line.id);
    assert(item?.active && !item.archived && !item.stopped, item ? `«${item.name}» сейчас недоступно.` : 'Блюдо больше недоступно.', 409);
    const variant = item.options.find((option) => option.name === line.option);
    assert(item.options.length ? variant : !line.option, `Проверьте вариант блюда «${item.name}».`, 409);
    const cents = money(item.price, 'Цена') + money(variant?.priceDelta ?? 0, 'Доплата');
    assert(input.lines[index].expectedPriceCents === cents, quoteChanged, 409);
    totalCents += cents * line.quantity;
    return { ...line, name: item.name, price: cents / 100 };
  });
  assert(Number.isSafeInteger(input.expectedTotalCents) && input.expectedTotalCents >= 0,
    'Укажите сумму, показанную при оформлении.');
  assert(totalCents === input.expectedTotalCents, 'Сумма изменилась. Проверьте новый итог и отправьте заказ ещё раз.', 409);

  assert(totalCents - deliveryCents >= Math.round(settings.minimum * 100), 'Не достигнута минимальная сумма блюд.', 409);
  const id = String(state.nextOrder++);
  const createdAt = new Date().toISOString();
  const order = {
    id, number: `DEMO-${id.padStart(4, '0')}`, status: 'sent', createdAt, customer, lines,
    subtotal: (totalCents - deliveryCents) / 100, total: totalCents / 100, deliveryFee: deliveryCents / 100,
    history: [{ status: 'sent', at: createdAt, reason: null }],
  };
  state.orders.unshift({ requestId, order });
  return { order };
}

function editStatus(state, id, input) {
  const order = state.orders.find((entry) => entry.order.id === id)?.order;
  assert(order, 'Заказ не найден.', 404);
  const status = field(input.status, 'Статус', 30, true);
  const needsReason = status === 'cancelled' || status === 'rejected';
  const reason = needsReason ? field(input.reason, 'Причина', 500, true) : null;
  if (needsReason) {
    assert(['Блюдо закончилось','Отмена по просьбе покупателя'].includes(reason), 'Выберите демонстрационную причину.');
  }
  if (status === order.status && reason === order.history.at(-1).reason) return { order };
  assert(nextStatus[order.status] === status || (status === 'rejected' && order.status === 'sent')
    || (status === 'cancelled' && Object.hasOwn(nextStatus, order.status)), 'Этот переход статуса недоступен.', 409);
  order.status = status;
  order.history.push({ status, at: new Date().toISOString(), reason });
  return { order };
}

function editSettings(menu, input) {
  const values = { ...menu.settings, ...input };
  const start = field(values.deliveryStart, 'Начало доставки', 5);
  const end = field(values.deliveryEnd, 'Окончание доставки', 5);
  const validTime = /^([01]\d|2[0-3]):[0-5]\d$/;
  assert((!start && !end) || (validTime.test(start) && validTime.test(end)), 'Укажите начало и конец интервала.');
  assert(['','Демо-контакт кафе'].includes(values.contact), 'Выберите демонстрационный контакт кафе.');
  menu.settings = {
    opening: field(values.opening, 'Часы работы', 140), contact: field(values.contact, 'Контакт', 140),
    deliveryEnabled: flag(values.deliveryEnabled, 'Приём заказов'),
    continentEnabled: flag(values.continentEnabled, 'Доставка в ТЦ'),
    districtEnabled: flag(values.districtEnabled, 'Доставка по району'),
    districtFee: values.districtFee == null ? null : money(values.districtFee, 'Тариф') / 100,
    minimum: money(values.minimum, 'Минимальная сумма') / 100, deliveryStart:start, deliveryEnd:end,
    deliveryNote: field(values.deliveryNote, 'Условия доставки', 300),
  };
  assert(menu.settings.districtFee === null || menu.settings.districtFee > 0, 'Укажите положительный тариф.');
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
  const photo = field(fields.photo, 'Фотография', 1400000);
  assert(!photo || /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(photo) || /^(?:\.?\/)?assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(?:png|jpe?g|webp|avif)$/i.test(photo),
    'Укажите путь к фотографии внутри assets.');
  assert(Array.isArray(fields.options) && fields.options.length <= 30, 'Слишком много вариантов блюда.');
  const options = fields.options.map((option) => {
    object(option);
    return { name: field(option.name, 'Название варианта', 100, true), priceDelta: money(option.priceDelta ?? 0, 'Доплата') / 100 };
  });
  assert(new Set(options.map(({ name }) => name)).size === options.length, 'Названия вариантов должны различаться.');
  list[index] = {
    id: itemId, categoryId,
    position: fields.position ?? index, archived: flag(fields.archived ?? false, 'Архив'),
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
  assert(Number.isSafeInteger(list[index].position) && list[index].position >= 0, 'Проверьте порядок.');
  const item = list[index];
  if (Object.hasOwn(input,'position')) {
    const ordered = list.filter(entry => entry.id !== item.id).sort((a,b) => a.position-b.position);
    ordered.splice(Math.min(item.position,ordered.length),0,item);
    ordered.forEach((entry,position) => { entry.position = position; });
  }
  return { item };
}

function orderHistory(orders, query) {
  const from = query.get('from') || '';
  const to = query.get('to') || '';
  const validDay = /^\d{4}-\d{2}-\d{2}$/;
  assert((!from || validDay.test(from)) && (!to || validDay.test(to)) && (!from || !to || from <= to),
    'Проверьте даты периода.');
  const inPeriod = date => (!from || date >= from) && (!to || date <= to);
  const today = moscowDay.format(new Date());
  let todayCount = 0, todayCents = 0, completedCount = 0, completedCents = 0;
  const selected = [];
  for (const order of orders) {
    const created = moscowDay.format(new Date(order.createdAt));
    if (created === today) todayCount++;
    if (inPeriod(created)) selected.push(order);
    if (order.status !== 'delivered') continue;
    const delivered = moscowDay.format(new Date(order.history.at(-1).at));
    const cents = Math.round(order.total * 100);
    if (delivered === today) todayCents += cents;
    if (inPeriod(delivered)) {
      completedCount++;
      completedCents += cents;
    }
  }
  return {orders:selected, stats:{todayCount, todayCompletedTotal:todayCents / 100, completedCount, completedTotal:completedCents / 100}};
}

export function createDemoStore(seed, storage = globalThis.localStorage, role = 'customer') {
  const initialMenu = {
    ...structuredClone(seed),
    items: seed.items.map((item, index) => ({ options: [], active: true, stopped: false, archived: false, position:index, ...item })),
    settings: { ...defaults },
  };
  function stateForRequest() {
    return readState(storage) ?? { menu: structuredClone(initialMenu), orders: [], nextOrder: 1, staff: [] };
  }

  function execute(path, method, query, body) {
    if (path.startsWith('/api/admin/')) assert(role === 'owner', 'Нужны права владельца.', 403);
    if (path.startsWith('/api/staff/') || query.has('staff') || (method === 'PATCH' && path.startsWith('/api/orders/'))) {
      assert(role === 'owner' || role === 'staff', 'Нужны права сотрудника.', 403);
    }
    if (method === 'GET' && path === '/api/session') return {preview:true, role};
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
    if (method === 'GET' && path === '/api/menu') {
      const items = state.menu.items.filter(i => role === 'owner' || (!i.archived && (role === 'staff' || i.active)));
      return { ...state.menu, items:items.sort((a,b) => a.position-b.position) };
    }
    if (method === 'GET' && path === '/api/admin/staff') return {staff:state.staff};
    if (method === 'GET' && path === '/api/orders') {
      const orders = state.orders.map((entry) => entry.order);
      return query.has('staff') ? orderHistory(orders, query) : { orders };
    }

    assert(['POST','PATCH','DELETE'].includes(method), 'Действие не найдено.', 404);
    const input = object(body ?? {});
    const orderPath = path.match(/^\/api\/orders\/(\d{1,15})$/);
    const menuPath = path.match(/^\/api\/admin\/(items|categories)(?:\/([A-Za-z0-9_-]+))?$/);
    let result;
    if (method === 'POST' && path === '/api/orders') result = createOrder(state, input);
    else if (method === 'PATCH' && orderPath) result = editStatus(state, orderPath[1], input);
    else if (method === 'PATCH' && path === '/api/admin/settings') result = editSettings(state.menu, input);
    else if (method === 'PATCH' && path.startsWith('/api/staff/items/')) {
      result = editMenu(state.menu, 'items', path.split('/').pop(), {stopped:flag(input.stopped,'Стоп-лист')});
    } else if (method === 'POST' && path === '/api/admin/photos') {
      assert(typeof input.data === 'string' && input.data.length <= 1400000 && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(input.data), 'Выберите фотографию JPEG.');
      return { photo:input.data };
    } else if (method === 'POST' && path === '/api/admin/staff') {
      const id = String(input.id);
      assert(/^990000[0-9]{3}$/.test(id), 'Выберите демонстрационного сотрудника.');
      assert(!state.staff.some(person => person.id === id), 'Доступ уже добавлен.', 409);
      state.staff.push({id, label:'Демо-сотрудник'});
      result = {staff:state.staff};
    } else if (method === 'DELETE' && path.startsWith('/api/admin/staff/')) {
      state.staff = state.staff.filter(person => person.id !== path.split('/').pop());
      result = {staff:state.staff};
    } else if (menuPath && method === 'DELETE' && menuPath[1] === 'categories') {
      const id = menuPath[2];
      assert(!state.menu.items.some(i => i.categoryId === id), 'В категории ещё есть блюда.', 409);
      state.menu.categories = state.menu.categories.filter(c => c.id !== id);
      result = {deleted:true};
    } else if (menuPath && method === (menuPath[2] ? 'PATCH' : 'POST')) {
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
