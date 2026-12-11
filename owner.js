import {displayAddress, formatDistance, formatOrderNumber, MAX_PREVIEW_DISTANCE_M} from './delivery.mjs';

const sections = [
  ['items', 'Блюда'], ['categories', 'Категории'], ['delivery', 'Настройки доставки'],
  ['cafe', 'Кафе'], ['staff', 'Сотрудники'], ['orders', 'История заказов'],
];
const statuses = {
  sent: 'Новый заказ', accepted: 'Принят', preparing: 'Готовится',
  delivering: 'Передан на доставку', delivered: 'Доставлен', rejected: 'Отклонён', cancelled: 'Отменён',
};
const dateFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', dateStyle: 'medium', timeStyle: 'short' });
function when(value) {
  const time = Date.parse(value);
  return Number.isFinite(time) ? dateFormat.format(time) : '';
}

async function preparePhoto(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Выберите фото в формате JPG, PNG или WebP.');
  if (file.size > 20 * 1024 * 1024) throw new Error('Выберите фотографию размером до 20 МБ.');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => { throw new Error('Не удалось прочитать фотографию. Выберите другой файл.'); });
    const ratio = Math.min(1, 960 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.84);
  } finally { URL.revokeObjectURL(url); }
}

export async function renderOwnerPanel({root, api, menu, refreshMenu, esc, rub, demo = false}) {
  root.className = 'page page-owner';
  root.innerHTML = '<div class="owner-workspace"><header class="page-heading work-heading"><h1>Управление PLOW</h1></header><div class="owner-layout"><nav class="owner-nav" aria-label="Управление кафе"></nav><section class="owner-content"><p class="owner-status" role="status" hidden></p><div class="owner-stage"></div></section></div></div>';
  const shell = root.firstElementChild;
  const nav = shell.querySelector('nav');
  const panel = shell.querySelector('.owner-stage');
  const notice = shell.querySelector('.owner-status');
  const state = {section: 'items', query: '', category: '', filter: 'catalog', from: '', to: ''};
  let generation = 0;
  let writing = false;

  function message(value = '', error = false) {
    notice.hidden = !value;
    notice.textContent = value;
    notice.classList.toggle('form-error', error);
  }
  const action = (name, label, id = '', extra = '') => `<button class="button secondary" type="button" data-owner-action="${name}" data-id="${esc(id)}" ${extra}>${esc(label)}</button>`;
  const field = (label, name, value = '', attrs = '') => `<label class="field"><span>${esc(label)}</span><input name="${name}" value="${esc(value ?? '')}" ${attrs}></label>`;
  const area = (label, name, value, max) => `<label class="field"><span>${label}</span><textarea rows="3" maxlength="${max}" name="${name}">${esc(value ?? '')}</textarea></label>`;
  const check = (label, name, value) => `<label class="check-field"><input type="checkbox" name="${name}" ${value ? 'checked' : ''}>${label}</label>`;
  const opt = (value, label, current) => `<option value="${esc(value)}" ${value === current ? 'selected' : ''}>${esc(label)}</option>`;
  const choices = current => menu.categories.map(c => opt(c.id, c.name, current)).join('');
  const heading = (name, tools = '') => `<div class="section-heading"><h2 tabindex="-1">${name}</h2>${tools}</div>`;
  const submit = text => `<button class="button primary" type="submit">${text}</button>`;
  const itemPath = id => '/api/admin/items/' + encodeURIComponent(id);
  const categoryPath = id => '/api/admin/categories/' + encodeURIComponent(id);
  const focusHeading = () => panel.querySelector('h2')?.focus({preventScroll:true});
  function imageSrc(value) {
    if (!value) return '';
    if (value.startsWith('/assets/') || value.startsWith('/uploads/')) return demo ? '.' + value : value;
    if (value.startsWith('assets/') || value.startsWith('./assets/')) return value;
    return demo && /^data:image\/(?:jpeg|png|webp);base64,/.test(value) ? value : '';
  }
  function navigation() {
    nav.innerHTML = sections.map(([id,label]) => `<button type="button" class="pill" data-owner-action="section" data-id="${id}" aria-pressed="${state.section === id}">${label}</button>`).join('');
  }
  function inventory() {
    const rows = menu.items.filter(item => {
      if ((state.filter === 'archive') !== Boolean(item.archived)) return false;
      if (state.filter === 'stopped' && !item.stopped) return false;
      if (state.filter === 'hidden' && item.active !== false) return false;
      return (!state.category || item.categoryId === state.category) &&
        item.name.toLocaleLowerCase('ru').includes(state.query.toLocaleLowerCase('ru').trim());
    }).sort((a,b) => (a.position ?? 0) - (b.position ?? 0));
    const categories = new Map(menu.categories.map(c => [c.id, c.name]));
    panel.querySelector('.inventory').innerHTML = rows.map(item => {
      const photo = imageSrc(item.photo);
      const visibility = item.archived ? 'В архиве' : item.active === false ? 'Скрыто' : item.stopped ? 'Стоп-лист' : '';
      return `<div class="inventory-row owner-inventory-line">${photo ? `<img loading="lazy" decoding="async" src="${esc(photo)}" alt="">` : '<span class="inventory-image" aria-hidden="true"></span>'}
        <div><strong>${esc(item.name)}</strong><div class="meta">${esc([categories.get(item.categoryId), visibility].filter(Boolean).join(' · '))}</div></div>
        <strong class="owner-price">${rub(item.price)}</strong>
        <div class="owner-row-actions">${item.archived ? action('restore', 'Вернуть из архива', item.id) : action('stop', item.stopped ? 'Вернуть в наличие' : 'В стоп-лист', item.id, `aria-pressed="${Boolean(item.stopped)}"`)}
        ${action('item', 'Изменить', item.id, `aria-label="Изменить блюдо ${esc(item.name)}"`)}</div></div>`;
    }).join('') || '<p class="meta">Нет блюд по выбранным условиям.</p>';
  }
  function catalog() {
    panel.innerHTML = heading('Меню кафе', action('item', 'Добавить блюдо')) + `
      <div class="owner-tools">${field('Найти блюдо','query',state.query,'type="search" autocomplete="off"')}
      <label class="field"><span>Категория</span><select name="category">${opt('', 'Все категории', state.category)}${choices(state.category)}</select></label>
      <label class="field"><span>Показать</span><select name="filter">${[['catalog','Меню целиком'],['stopped','Стоп-лист'],['hidden','Скрытые'],['archive','Архив']].map(([key,title]) => opt(key,title,state.filter)).join('')}</select></label></div><div class="inventory"></div>`;
    inventory();
  }
  function editor(id) {
    const item = menu.items.find(i => i.id === id) || {name:'',price:'',active:true,categoryId:menu.categories[0]?.id};
    const photo = imageSrc(item.photo);
    panel.innerHTML = heading(id ? 'Редактировать блюдо' : 'Новое блюдо', action('back','К списку')) + `<form class="settings-form owner-editor" data-owner-form="item" data-id="${esc(id)}">
      ${field('Название блюда','name',item.name,'required maxlength="140"')}
      <div class="field-grid"><label class="field"><span>Категория</span><select required name="categoryId">${choices(item.categoryId)}</select></label>
      ${field('Цена, ₽','price',item.price,'type="number" step="0.01" min="0" max="1000000" required')}</div>
      <div class="field-grid">${field('Вес порции','weight',item.weight,'maxlength="60"')}${field('Место в меню','position',(item.position ?? (id ? menu.items.findIndex(i => i.id === id) : menu.items.length)) + 1,'type="number" min="1" max="1000001" step="1" required')}</div>
      ${area('Описание','description',item.description,1000)}
      <label class="field"><span>${photo ? 'Заменить фотографию' : 'Добавить фотографию'}</span><input type="file" name="photoFile" accept="image/jpeg,image/png,image/webp"></label>
      <img class="owner-photo-preview" alt="Фото блюда" ${photo ? `src="${esc(photo)}"` : 'hidden'}>
      ${check('Показывать покупателям','active',item.active)}${check('Блюдо в стоп-листе','stopped',item.stopped)}
      <div class="owner-form-actions">${submit('Сохранить блюдо')}${action('back','Отмена')}</div></form>
      ${id && !item.archived ? `<details class="owner-confirm"><summary>Архивировать блюдо</summary><p>Блюдо исчезнет из меню. Состав и цены ранее оформленных заказов сохранятся.</p>${action('archive','Переместить в архив',id)}</details>` : ''}`;
    focusHeading();
  }
  function categories() {
    panel.innerHTML = heading('Категории',action('category','Добавить категорию')) + `<div class="inventory">${menu.categories.map(c => {
      const count = menu.items.filter(i => i.categoryId === c.id).length;
      return `<div class="inventory-row owner-category-line"><div><strong>${esc(c.name)}</strong><div class="meta">Позиций, включая архив: ${count}</div></div>${action('category','Изменить',c.id)}</div>`;
    }).join('')}</div>`;
  }
  function categoryEditor(id) {
    const row = menu.categories.find(c => c.id === id);
    const inUse = id && menu.items.some(i => i.categoryId === id);
    panel.innerHTML = heading(row ? 'Изменить категорию' : 'Новая категория',action('back','К категориям')) + `<form class="settings-form" data-owner-form="category" data-id="${esc(id)}">
      ${field('Название категории','name',row?.name,'required maxlength="100"')}${submit('Сохранить категорию')}</form>` +
      (row ? inUse ? '<p class="meta">Чтобы удалить категорию, перенесите её блюда, включая архивные, в другую категорию.</p>' : `<details class="owner-confirm"><summary>Удалить пустую категорию</summary>${action('delete-category','Подтвердить удаление',id)}</details>` : '');
    focusHeading();
  }
  const distanceInput = `type="number" min="0" max="${MAX_PREVIEW_DISTANCE_M / 1000}" step="0.001" required`;
  function tariffRow({fromM, toM, feeCents} = {}) {
    return `<div class="tariff-row" data-tariff>
      ${field('От, км','tariffFrom',fromM == null ? '' : fromM / 1000,distanceInput)}
      ${field('До, км','tariffTo',toM == null ? '' : toM / 1000,distanceInput)}
      ${field('Стоимость, ₽','tariffFee',feeCents == null ? '' : feeCents / 100,'type="number" min="0" max="1000000" step="0.01" required')}
      ${action('remove-tariff','Удалить')}
    </div>`;
  }
  function delivery() {
    const s = menu.settings;
    panel.innerHTML = heading('Настройки доставки') + `<form class="settings-form owner-editor" data-owner-form="delivery">
      <fieldset><legend>ТЦ «Континент»</legend>${check('Включить бесплатную доставку','continentEnabled',s.continentEnabled)}</fieldset>
      <fieldset><legend>Московский район</legend>${check('Включить доставку по району','districtEnabled',s.districtEnabled)}
      ${field('Максимальное расстояние, км','districtMax',s.districtMaxM / 1000,distanceInput.replace('min="0"', 'min="0.001"'))}
      <p class="meta">Первый диапазон начинается с 0 км. Верхняя граница включена в тариф и служит началом следующего диапазона.</p>
      <div class="tariff-list" data-tariff-list>${s.districtTariffs.map(tariffRow).join('')}</div>
      <div>${action('add-tariff','Добавить диапазон')}</div></fieldset>
      <fieldset><legend>Общие условия</legend>${field('Минимальная сумма блюд, ₽','minimum',s.minimum || '', 'type="number" min="0" max="1000000" step="0.01"')}
      <small class="meta">Оставьте поле пустым, если ограничение не требуется.</small>
      <div class="field-grid">${field('Доставка с','deliveryStart',s.deliveryStart,'type="time"')}${field('Доставка до','deliveryEnd',s.deliveryEnd,'type="time"')}</div>
      <small class="meta">По времени Санкт-Петербурга. Пустые поля снимают ограничение по часам.</small>
      ${area('Условия для покупателя','deliveryNote',s.deliveryNote,300)}</fieldset>${submit('Сохранить настройки доставки')}</form>`;
  }
  function cafe() {
    const s = menu.settings;
    panel.innerHTML = heading('Управление кафе') + `<form class="settings-form owner-editor" data-owner-form="cafe">
      ${check('Принимать заказы','deliveryEnabled',s.deliveryEnabled)}<small class="meta">Снимите отметку и сохраните настройки, чтобы временно приостановить новые заказы.</small>
      ${field('Часы работы кафе','opening',s.opening,'maxlength="140"')}
      ${field('Контакты кафе','contact',s.contact,'maxlength="140"')}
      ${submit('Сохранить настройки кафе')}</form>`;
  }
  async function staff(current) {
    const {staff:people} = await api('/api/admin/staff');
    if (generation !== current || !shell.isConnected) return;
    let suffix = 1;
    while (people.some(p => String(p.id) === '990000' + String(suffix).padStart(3,'0'))) suffix++;
    const demoId = '990000' + String(suffix).padStart(3,'0');
    panel.innerHTML = heading('Доступ сотрудников') + `<div class="inventory">${people.map(p => `<div class="inventory-row owner-staff-line"><div><strong>${esc(p.label)}</strong><div class="meta">Telegram ID ${esc(p.id)}</div></div><details class="owner-confirm"><summary>Отозвать доступ</summary>${action('revoke','Подтвердить отзыв',p.id)}</details></div>`).join('') || '<p class="meta">Сотрудникам ещё не выдавали доступ.</p>'}</div>
      <form class="settings-form owner-editor" data-owner-form="staff"><h3>Добавить сотрудника</h3>
      ${field('Telegram ID','id',demo ? demoId : '',`required inputmode="numeric" pattern="[1-9][0-9]{0,15}" maxlength="16" ${demo ? 'readonly' : ''}`)}
      ${field('Как подписать сотрудника','label','', 'required maxlength="80"')}
      ${submit('Выдать доступ')}</form>`;
  }
  function orderDetails(o) {
    const c = o.customer || {};
    const where = displayAddress(c) || [c.pavilion && 'Павильон ' + c.pavilion, c.floor, c.sector].filter(Boolean).join(', ');
    const zone = ({continent:'ТЦ «Континент»',district:'Московский район'})[c.zone || o.zone] || '';
    const moment = o.history?.at(-1);
    const items = (o.lines || []).map(l => `<li><span>${esc(l.name)}${l.option ? ' · ' + esc(l.option) : ''} × ${esc(l.quantity)}</span><strong>${rub(l.price * l.quantity)}</strong></li>`).join('');
    return `<details class="order-card"><summary><span><strong>${esc(formatOrderNumber(o.number || o.id))}</strong><small class="meta">${esc(when(o.createdAt))}</small></span><span>${esc(statuses[o.status] || o.status)}</span><strong>${rub(o.total)}</strong></summary>
      <div class="owner-order-details"><p>${esc([zone,where].filter(Boolean).join(' · '))}</p>${c.name || c.phone ? `<p>${esc([c.name,c.phone].filter(Boolean).join(' · '))}</p>` : ''}
      ${c.comment ? `<p>Комментарий: ${esc(c.comment)}</p>` : ''}${moment?.reason ? `<p>Причина: ${esc(moment.reason)}</p>` : ''}
      <ul class="owner-order-list">${items}</ul><dl class="owner-amounts"><div><dt>Блюда</dt><dd>${rub(o.subtotal ?? (o.total - o.deliveryFee))}</dd></div>
        ${Number.isInteger(o.distanceM) ? `<div><dt>Расстояние (условно)</dt><dd>${formatDistance(o.distanceM)}</dd></div>` : ''}
        <div><dt>Доставка</dt><dd>${o.deliveryFee === 0 ? 'Бесплатно' : rub(o.deliveryFee)}</dd></div><div><dt>Итого</dt><dd>${rub(o.total)}</dd></div></dl></div></details>`;
  }
  async function orders(current) {
    const query = new URLSearchParams({staff:'1'});
    if (state.from) query.set('from',state.from);
    if (state.to) query.set('to',state.to);
    const result = await api('/api/orders?' + query);
    if (generation !== current || !shell.isConnected) return;
    panel.innerHTML = heading('История заказов') + `<form class="owner-period" data-owner-form="period">${field('С даты','from',state.from,'type="date"')}${field('По дату','to',state.to,'type="date"')}${submit('Показать')}</form>
      <div class="stats-grid"><div><span>Выполнено за период</span><strong>${esc(result.stats.completedCount)}</strong></div><div><span>Сумма выполненных</span><strong>${rub(result.stats.completedTotal)}</strong></div></div>
      <div class="orders-list">${result.orders.map(orderDetails).join('') || '<p class="meta">За выбранный период заказов нет.</p>'}</div>`;
  }
  async function draw() {
    const current = ++generation;
    navigation();
    switch (state.section) {
      case 'items': return catalog();
      case 'categories': return categories();
      case 'delivery': return delivery();
      case 'cafe': return cafe();
      default:
        panel.innerHTML = '<p class="meta" role="status">Загрузка…</p>';
        try { await (state.section === 'staff' ? staff(current) : orders(current)); }
        catch (error) { if (current === generation) panel.innerHTML = `<p role="alert" class="form-error">${esc(error.message)}</p>${action('back','Повторить')}`; }
    }
  }
  async function mutate(fn, note, categoryChanged = true) {
    if (writing) return;
    writing = true;
    shell.setAttribute('aria-busy','true');
    message();
    try {
      await fn();
      if (categoryChanged) {
        try {
          menu = await refreshMenu();
        } catch {
          ++generation;
          panel.innerHTML = action('reload', 'Обновить список');
          message(note + ' Не удалось обновить список. Повторите загрузку.',true);
          return;
        }
      }
      await draw();
      message(note);
    } catch (error) {
      message(error.message, true);
      if (state.section === 'delivery') notice.scrollIntoView({block:'nearest'});
    }
    finally { writing = false; shell.removeAttribute('aria-busy'); }
  }

  shell.addEventListener('click', async event => {
    const button = event.target.closest('[data-owner-action]');
    if (!button || writing) return;
    const {ownerAction:name, id} = button.dataset;
    message();
    if (name === 'reload') {
      try { menu = await refreshMenu(); await draw(); }
      catch (error) { message(error.message,true); }
      return;
    }
    if (name === 'section' || name === 'back') {
      if (name === 'section') state.section = id;
      await draw();
      if (name === 'back') focusHeading();
      return;
    }
    if (name === 'item') return editor(id);
    if (name === 'category') return categoryEditor(id);
    if (name === 'add-tariff') {
      const list = panel.querySelector('[data-tariff-list]');
      list.insertAdjacentHTML('beforeend', tariffRow());
      list.lastElementChild.querySelector('input').focus();
      return;
    }
    if (name === 'remove-tariff') {
      const row = button.closest('[data-tariff]');
      const focus = row.nextElementSibling?.querySelector('input') || panel.querySelector('[data-owner-action="add-tariff"]');
      row.remove();
      focus.focus();
      return;
    }
    if (name === 'stop') {
      const item = menu.items.find(i => i.id === id);
      return mutate(() => api(itemPath(id),'PATCH',{stopped:!item.stopped}),item.stopped ? 'Блюдо снова в наличии.' : 'Блюдо добавлено в стоп-лист.');
    }
    if (name === 'archive' || name === 'restore') {
      const archived = name === 'archive';
      return mutate(() => api(itemPath(id),'PATCH',{archived}),archived ? 'Блюдо в архиве.' : 'Блюдо возвращено из архива.');
    }
    if (name === 'delete-category') return mutate(() => api(categoryPath(id),'DELETE'),'Пустая категория удалена.');
    if (name === 'revoke') return mutate(() => api('/api/admin/staff/' + encodeURIComponent(id),'DELETE'),'Доступ отозван.',false);
  });
  shell.addEventListener('input', event => {
    if (event.target.name === 'query') { state.query = event.target.value; inventory(); }
  });
  shell.addEventListener('change', async event => {
    const input = event.target;
    if (['category','filter'].includes(input.name)) { state[input.name] = input.value; inventory(); return; }
    if (input.name !== 'photoFile') return;
    const form = input.form;
    const file = input.files[0];
    const preview = form.querySelector('.owner-photo-preview');
    const original = menu.items.find(i => i.id === form.dataset.id);
    function show(src) {
      preview.hidden = !src;
      if (src) preview.src = src;
      else preview.removeAttribute('src');
    }
    delete form.dataset.uploadedPhoto;
    delete form.dataset.preparedPhoto;
    show(imageSrc(original?.photo));
    const save = form.querySelector('[type=submit]');
    if (!file) {save.disabled = false; return;}
    message();
    save.disabled = true;
    try {
      const data = await preparePhoto(file);
      if (input.files[0] !== file) return;
      form.dataset.preparedPhoto = data;
      show(data);
    } catch (error) {
      if (input.files[0] !== file) return;
      input.value = '';
      message(error.message,true);
    } finally { if (input.files[0] === file || !input.files.length) save.disabled = false; }
  });
  shell.addEventListener('submit', event => {
    const form = event.target;
    const kind = form.dataset.ownerForm;
    if (!kind) return;
    event.preventDefault();
    if (writing) return;
    const data = Object.fromEntries(new FormData(form));
    const id = form.dataset.id;
    message();
    if (kind === 'period') {
      if (data.from && data.to && data.from > data.to) { message('Конец периода должен быть не раньше начала.',true); return; }
      state.from = data.from; state.to = data.to;
      void draw();
      return;
    }
    if (kind === 'item') {
      if (form.elements.photoFile.files.length && !form.dataset.preparedPhoto) { message('Дождитесь подготовки фотографии.',true); return; }
      void mutate(async () => {
        if (form.dataset.preparedPhoto && !form.dataset.uploadedPhoto) {
          const result = await api('/api/admin/photos','POST',{data:form.dataset.preparedPhoto});
          form.dataset.uploadedPhoto = result.photo;
        }
        const item = {name:data.name.trim(),description:data.description.trim(),weight:data.weight.trim(),price:Number(data.price),
          categoryId:data.categoryId,position:Number(data.position) - 1,active:form.elements.active.checked,stopped:form.elements.stopped.checked};
        if (form.dataset.uploadedPhoto) item.photo = form.dataset.uploadedPhoto;
        await api(id ? itemPath(id) : '/api/admin/items',id ? 'PATCH' : 'POST',item);
      },'Блюдо сохранено.');
    } else if (kind === 'category') {
      void mutate(() => api(id ? categoryPath(id) : '/api/admin/categories',id ? 'PATCH' : 'POST',{name:data.name.trim()}),'Категория сохранена.');
    } else if (kind === 'staff') {
      void mutate(() => api('/api/admin/staff','POST',{id:data.id.trim(),label:data.label.trim()}),'Доступ сотруднику выдан.',false);
    } else if (kind === 'delivery') {
      if (Boolean(data.deliveryStart) !== Boolean(data.deliveryEnd)) { message('Заполните оба поля времени или оставьте оба пустыми.',true); return; }
      const districtTariffs = [...form.querySelectorAll('[data-tariff]')].map(row => {
        const [from, to, fee] = [...row.querySelectorAll('input')].map(input => input.valueAsNumber);
        return {fromM: Math.round(from * 1000), toM: Math.round(to * 1000), feeCents: Math.round(fee * 100)};
      });
      void mutate(() => api('/api/admin/settings','PATCH',{
        continentEnabled:form.elements.continentEnabled.checked,districtEnabled:form.elements.districtEnabled.checked,
        districtMaxM:Math.round(form.elements.districtMax.valueAsNumber * 1000), districtTariffs, minimum:Number(data.minimum || 0),
        deliveryStart:data.deliveryStart,deliveryEnd:data.deliveryEnd,deliveryNote:data.deliveryNote.trim(),
      }),'Настройки доставки сохранены.');
    } else if (kind === 'cafe') {
      void mutate(() => api('/api/admin/settings','PATCH',{deliveryEnabled:form.elements.deliveryEnabled.checked,
        opening:data.opening.trim(),contact:data.contact.trim()}),'Настройки кафе сохранены.');
    }
  });
  await draw();
}
