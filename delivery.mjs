export const MAX_PREVIEW_DISTANCE_M = 10_000;
export const defaultTariffs = [
  {fromM: 0, toM: 3000, feeCents: 30_000},
  {fromM: 3000, toM: 5000, feeCents: 35_000},
  {fromM: 5000, toM: 7000, feeCents: 45_000},
  {fromM: 7000, toM: 10_000, feeCents: 65_000},
];

export const exampleAddress = 'Алтайская улица, 13';
// Public buildings in the district paired with illustrative distances for the preview.
const examples = [
  [exampleAddress, 3000],
  ['Благодатная улица, 41', 4300],
  ['Новоизмайловский проспект, 34, корпус 2', 5600],
  ['Московский проспект, 129', 8100],
];
const clock = new Intl.DateTimeFormat('ru-RU', {hour:'2-digit', minute:'2-digit', timeZone:'Europe/Moscow'});
const km = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 3});
export const formatDistance = metres => km.format(metres / 1000) + ' км';
export const formatOrderNumber = number => '№ ' + String(number).replace(/^(?:ДЕМО|DEMO)[-\s]*/iu, '');
export function displayAddress(customer) {
  const address = customer?.address || '';
  if (address === 'Демо-магазин «Пример»') return '';
  if (address === 'Демо-стойка у входа') return 'У входа';
  return address.replace(/^(?:Демо-|Учебная )/u, '');
}

function addressKey(text) {
  return text.toLowerCase().replaceAll('ё', 'е')
    .replace(/^(?:г\.?\s*)?(?:санкт[- ]петербург|спб)[\s,]+/u, '')
    .replace(/(^|[\s,])(?:ул(?:ица)?|пр(?:оспект)?|дом|д|корп(?:ус)?|к)\.?(?=[\s,\d]|$)/gu, '$1')
    .replace(/[\s,.]+/gu, '');
}

export function exampleRoute(address) {
  if (!address?.trim()) return null;
  const key = addressKey(address.trim());
  const example = examples.find(([place]) => addressKey(place) === key);
  return example ? {address: example[0], distanceM: example[1]} : null;
}

export function validateTariffs(maxM, tariffs) {
  if (!Number.isInteger(maxM) || maxM < 1 || maxM > MAX_PREVIEW_DISTANCE_M) {
    return 'Укажите максимальное расстояние от 0,001 до 10 км.';
  }
  if (!Array.isArray(tariffs) || !tariffs.length) return 'Добавьте хотя бы один тарифный диапазон.';
  if (tariffs.some(row => !Number.isInteger(row?.fromM) || !Number.isInteger(row.toM)
    || row.fromM < 0 || row.toM <= row.fromM || row.toM > maxM)) {
    return 'Укажите границы в пределах максимального расстояния. Конец диапазона должен быть больше начала.';
  }
  if (tariffs.some(row => !Number.isInteger(row.feeCents) || row.feeCents < 0 || row.feeCents > 100_000_000)) {
    return 'Укажите стоимость каждого диапазона с точностью до копейки.';
  }
  const sorted = [...tariffs].sort((a, b) => a.fromM - b.fromM);
  let previousEnd = 0;
  for (const {fromM, toM} of sorted) {
    if (fromM < previousEnd) return 'Тарифные диапазоны пересекаются.';
    if (fromM > previousEnd) return 'В тарифах есть пропуск. Начало должно совпадать с концом предыдущего диапазона.';
    previousEnd = toM;
  }
  return previousEnd === maxM ? '' : 'Последний диапазон должен заканчиваться на максимальном расстоянии.';
}

export function districtFeeForDistance(settings, distanceM) {
  if (!Number.isInteger(distanceM) || distanceM < 0 || distanceM > settings.districtMaxM) return null;
  return settings.districtTariffs.find(({fromM, toM}) =>
    (fromM === 0 || distanceM > fromM) && distanceM <= toM)?.feeCents ?? null;
}

export function deliveryAvailability(settings, zone, now = new Date()) {
  if (settings.deliveryEnabled === false) return 'Кафе временно приостановило приём заказов.';
  if (zone === 'continent' && settings.continentEnabled === false) return 'Доставка в ТЦ временно недоступна.';
  if (zone === 'district' && settings.districtEnabled === false) return 'Доставка по району временно недоступна.';
  const {deliveryStart: start, deliveryEnd: end} = settings;
  if (start && end && start !== end) {
    const time = clock.format(now);
    const open = start < end ? time >= start && time < end : time >= start || time < end;
    if (!open) return `Доставка работает с ${start} до ${end} по Москве.`;
  }
  return '';
}

export function deliveryQuote(settings, {zone, address}) {
  const route = zone === 'district' ? exampleRoute(address) : null;
  const distanceM = route?.distanceM ?? null;
  const issue = deliveryAvailability(settings, zone);
  if (issue) return {distanceM, feeCents: null, issue};
  if (zone === 'continent') return {distanceM: null, feeCents: 0, issue: ''};
  if (!zone) return {distanceM, feeCents: null, issue: ''};
  if (!route) return {distanceM, feeCents: null, issue: address
    ? 'Расчёт для этого адреса недоступен. Подставьте адрес для примера.' : 'Укажите адрес доставки.'};
  const feeCents = districtFeeForDistance(settings, distanceM);
  return {distanceM, feeCents, issue: feeCents === null
    ? `Доставка доступна на расстояние до ${formatDistance(settings.districtMaxM)}.` : ''};
}
