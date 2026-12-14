'use strict';

const get = (id) => document.getElementById(id);
const button = (caption, handler, className = 'secondary') => {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = className;
  element.textContent = caption;
  element.addEventListener('click', handler);
  return element;
};
const number = new Intl.NumberFormat('ru-RU');
const helper = window.Twitch?.ext;
const mobile = true;
const messages = {
  accepted: 'Ставка принята.',
  answered: 'Ответ принят.',
  voted: 'Голос учтён.',
  joined: 'Ты в составе.',
  alreadyJoined: 'Ты уже в составе.',
  waitlisted: 'Ты в списке ожидания.',
  left: 'Ты вышел из состава.',
  notJoined: 'Тебя нет в составе.',
  confirmed: 'Участие подтверждено.',
  full: 'Свободных мест нет.',
  depositRequired: 'Для записи не хватает ешек на залог.',
  checkinClosed: 'Подтверждение уже закрыто.',
  registrationClosed: 'Запись уже закрыта.',
  purchased: 'Оформление куплено.',
  owned: 'Это оформление уже в инвентаре.',
  equipped: 'Оформление надето.',
  locked: 'Оформление сейчас недоступно.',
  priceChanged: 'Цена изменилась. Проверь сумму и попробуй снова.',
  insufficient: 'Не хватает ешек.',
  no_overdraft: 'Для ставки нужны ешки на балансе.',
  closed: 'Приём ставок завершён.',
  joined_already: 'Твоя ставка уже в этом раунде.',
  native: 'Нажми на вариант в голосовании над чатом.',
  stale: 'Раунд обновился. Посмотри, что доступно сейчас.',
  missing: 'Событие уже закрыто.',
  invalid_answer: 'Проверь текст ответа.',
  identity: 'Сначала подключи аккаунт.',
  unauthorized: 'Сессия истекла. Открой вкладку заново.',
  slow_down: 'Подожди секунду и попробуй снова.',
  offline: 'Pulse сейчас не подключён.',
  duplicate: 'Этот запрос уже обработан.',
  invalid: 'Проверь введённые данные.',
  pending: 'Pulse проверяет действие. Проверь состояние перед повтором.',
};

let token = '';
let endpoint = 'https://desktop-lh488fg.tailb4aae4.ts.net:8443';
let opened = false;
let playerVisible = true;
let view = { kind: 'home', title: 'Главная' };
const history = [];
let state;
let busy = false;
let sync;
let fetchGeneration = 0;
let clockOffset = 0;
let availableGroups = {};
let controlsGeneration = 0;
let controlsFailed = false;
let contextKey;
let revealTimer;
let reelAnimation;
let recentRoll;
let viewerKey;
let lastRendered = '';

function setConfig() {
  const previous = endpoint;
  try {
    const raw = JSON.parse(helper.configuration.broadcaster.content);
    const url = new URL(raw.endpoint);
    endpoint = url.protocol === 'https:' && !url.username && !url.password
      ? url.origin
      : '';
  } catch {
    endpoint = '';
  }
  if (endpoint !== previous) refresh();
}

async function request(route, payload) {
  const headers = { Authorization: 'Bearer ' + token };
  if (payload) headers['Content-Type'] = 'application/json';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7500);
  try {
    const response = await fetch(endpoint + route, {
      method: payload ? 'POST' : 'GET',
      headers,
      body: payload ? JSON.stringify(payload) : undefined,
      signal: controller.signal,
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
    });
    if(response.status===401){parent.postMessage({expired:true},location.origin);return {status:'unauthorized'}}
    const body = await response.json();
    if (typeof body?.status !== 'string') throw new Error('Invalid response');
    return body;
  } finally {
    clearTimeout(timeout);
  }
}

function newRequestId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const values = crypto.getRandomValues(new Uint8Array(16));
  values[6] = (values[6] & 0x0f) | 0x40;
  values[8] = (values[8] & 0x3f) | 0x80;
  const hex = Array.from(values, value => value.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}



const actionGroups = {
  'Чат': ['chat', 'Мемы, голоса и респекты'],
  'Предложить идею': ['chat', 'Идея для будущего эфира'],
  'Игры и истории': ['play', 'Монетка и лесной краш'],
  'Прогнозы и дуэли': ['wagers', 'Ставки, исходы и вызовы'],
  'Оформления': ['design', 'Сборки, коллекции и крутки'],
  'Аукцион': ['auction', 'Лоты зрителей и ставки'],
  'Магазин': ['orders', 'Оформления и действия'],
  'Действия за ешки': ['orders', 'Треки, сценки и заказы'],
  'Профиль': ['profile', 'Достижения, оформления и значки'],
  'Переводы': ['auction', ''],
  'Справка': ['links', ''],
};
const actionChapters = {
  'Чат': {
    '': ['meme', 'voice', 'chat-reactions'],
  },
  'Профиль': {
    '': ['profile-designs', 'profile-badges', 'achievements'],
  },
  'Оформления': {
    '': ['wardrobe-inventory', 'collections', 'wardrobe-rolls', 'wardrobe-duplicates'],
  },
  'Игры и истории': {
    '': ['play-coin', 'crash-bet'],
  },
  'Действия за ешки': {
    'Ведущий': ['question', 'challenge', 'drawing', 'proposal', 'swap'],
    'Музыка и видео': ['track-list', 'shop-video', 'dub'],
    'Лесная массовка': ['scene'],
  },
};
const flows = {
  reactions: { title: 'Реакции на сообщения', group: 'Чат', modes: [
    ['respect', 'Респект'], ['disrespect', 'Дизреспект'],
  ] },
  wagers: { title: 'Прогнозы и дуэли', group: 'Прогнозы и дуэли', modes: [
    ['forecasts', 'Прогнозы'], ['duels', 'Дуэли'],
  ] },
  auction: { title: 'Аукцион', group: 'Аукцион', modes: [
    ['lots', 'Все лоты'], ['my-lots', 'Мои лоты'], ['seller', 'По продавцу'],
  ] },
  rolls: { title: 'Гача', group: 'Оформления', modes: [
    ['roll', 'Обычная'], ['scam', 'С повышенным шансом'],
  ] },
  duplicates: { title: 'Обмен дублей', group: 'Аукцион', modes: [
    ['redeem', 'По предмету'], ['redeem-tier', 'По редкости'],
  ] },
  video: { title: 'Принеси на стрим', group: 'Действия за ешки', modes: [
    ['approved-video', 'Одобренные ролики'], ['video', 'По ссылке'],
  ] },
};
const flowEntries = {
  'chat-reactions': 'reactions',
  'wardrobe-rolls': 'rolls', 'wardrobe-duplicates': 'duplicates',
  'shop-video': 'video',
};
const groupedEntries = {
  'Чат': ['chat-reactions'],
  'Оформления': ['wardrobe-rolls', 'wardrobe-duplicates'],
  'Действия за ешки': ['shop-video'],
};
const coveredOperations = new Set([
  ...Object.values(flows).flatMap(flow => flow.modes.map(([id]) => id)),
  'wardrobe', 'design-detail', 'design-remove', 'design-reset',
  'roster', 'scenes', 'characters', 'character', 'scene-tickets', 'video-forecast',
  'crash-bank', 'crash-deposit', 'forest-line', 'forest-join', 'run-story', 'reroll', 'frame',
]);

const listControls = new Set([
  'achievements', 'collections', 'track-list', 'roster', 'lots',
  'seller', 'my-lots', 'forecasts', 'duels', 'forecast-info', 'collection', 'design-detail',
  'scene-tickets',
]);
const readControls = new Set([
  ...listControls,
]);
const catalogControls = new Set([
  'meme', 'voice', 'redeem-tier', 'swap', 'scene', 'dub', 'approved-video',
  'design-detail', 'design-remove', 'sell', 'redeem',
  'respect', 'disrespect', 'transfer', 'seller', 'duel-invite', 'duel-accept',
  'duel-decline', 'forecast-finish',
]);
const pickedActions = new Set(['track', 'collection', 'bid', 'withdraw', 'forecast-bet', 'forecast-info']);
const badgeActions = new Set(['badges', 'badge-equip', 'badge-remove', 'badge-auto', 'badge-clear']);
const forecastManagement = ['forecast-open', 'forecast-lock', 'forecast-finish', 'forecast-cancel'];
const liveChoices = new Set([
  'transfer', 'seller', 'duel-invite', 'duel-accept',
  'duel-decline', 'forecast-finish',
]);
const submitLabels = {
  meme: 'Вызвать мем',
  voice: 'Поменять голос',
  respect: 'Поставить респект',
  disrespect: 'Поставить дизреспект',
  seller: 'Показать лоты',
  'forecast-info': 'Показать прогноз',
  'forecast-bet': 'Поставить на прогноз',
  swap: 'Заказать подмену',
  'approved-video': 'Заказать просмотр',
  dub: 'Заказать дубляж',
  scene: 'Заказать сценку',
  'crash-bet': 'Поставить',
  'design-detail': 'Открыть оформление',
  collection: 'Открыть коллекцию',
  track: 'Заказать трек',
  bid: 'Поставить на лот',
  transfer: 'Передать ешки',
  roll: 'Крутить',
  scam: 'Запустить дорогую крутку',
};
const eventNames = {
  poll: 'Голосование',
  coin: 'Монетка',
};
const pageField = (label) => label === '?Страница';
const isReadControl = (id) => readControls.has(id) || id.startsWith('info:');
const balanceLabel = () => state?.unlimited ? '∞ ешек'
  : state?.balance == null ? '—' : number.format(state.balance) + ' ешек';
const shopActionsGroup = 'Действия за ешки';
const uploadCaptions = {
  swap: 'Чтобы предложить подмену, отправь Discord-боту в личку GIF, PNG или WebP с подписью «подмена».',
  'track-list': 'Свой трек можно отправить Discord-боту в личку с подписью «музыка».',
  video: 'Свой видеофайл можно отправить Discord-боту в личку с подписью «видео».',
  'approved-video': 'Свой видеофайл можно отправить Discord-боту в личку с подписью «видео».',
};
const liveOffers = new Set([
  'question', 'challenge', 'drawing', 'proposal', 'swap', 'track', 'video',
  'dub', 'scene', 'approved-video', 'shop-video', 'crash-bet',
]);
const purchaseShortfall = price => !state?.unlimited &&
    Number.isFinite(state?.purchaseLimit) && Number.isFinite(price)
  ? Math.max(0, price - state.purchaseLimit) : 0;
const priceLabel = price => price === 0 ? 'Бесплатно' : number.format(price) + ' Е';
const shopPricing = () => JSON.stringify([state?.unlimited, state?.purchaseLimit, state?.orderingOpen]);

function offerStatus(control, selected) {
  const cost = control.optionPrices?.[selected] ?? control.price;
  const price = state?.unlimited && Number.isFinite(cost) ? 0 : cost;
  const missing = purchaseShortfall(price);
  return {
    price,
    blocked: state?.orderingOpen === false && liveOffers.has(control.id)
      ? 'Доступно во время эфира' : missing ? 'Не хватает ' + number.format(missing) + ' Е' : '',
  };
}

function rollOffer(route) {
  const price = state?.rollPrices?.[route.control.id] ?? route.control.price;
  const count = route.control.id === 'roll' ? Number(route.fields[0]) || 1 : 1;
  const total = Number.isFinite(price) ? price * count : undefined;
  const missing = purchaseShortfall(total);
  return {
    price, total,
    blocked: total == null ? 'Цена пока недоступна.'
      : missing ? 'Не хватает ' + number.format(missing) + ' Е' : '',
  };
}

const isExchange = id => id === 'redeem' || id === 'redeem-tier';

function exchangeFields(route) {
  return route.control.fields.map((_, index) => (route.fields[index] ?? '').trim());
}

function updateRefundQuote(route, force = false) {
  const fields = exchangeFields(route);
  const selection = JSON.stringify(fields);
  if (!force && route.refundSelection === selection) return;
  clearTimeout(route.refundTimer);
  const generation = (route.refundGeneration ?? 0) + 1;
  route.refundGeneration = generation;
  route.refundSelection = selection;
  route.refund = null;
  if (!fields[0]) return;
  route.refundTimer = setTimeout(async () => {
    try {
      const result = await request('/action', {
        action: 'command', control: route.control.id, fields, quote: true,
        requestId: crypto.randomUUID(),
      });
      if (route.refundGeneration !== generation) return;
      route.refund = result.status === 'refund-quote' ? result
        : { error: result.status === 'reply' ? result.text : 'Расчёт обмена сейчас недоступен.' };
    } catch {
      if (route.refundGeneration !== generation) return;
      route.refund = { error: 'Расчёт обмена сейчас недоступен.' };
    }
    if (view === route) render();
  }, 160);
}

function renderChoiceCatalog(route, caption, choices) {
  const limit = 8;
  const multi = route.control.id === 'badge-equip';
  const selected = new Set((route.fields[0] ?? '').split(' ').filter(Boolean));
  const group = actionLabel('fieldset', 'choice-catalog', '');
  group.append(actionLabel('legend', '', caption));
  if (!choices.length) {
    group.append(actionLabel('p', 'empty', 'Сейчас нет доступных вариантов.'));
    return group;
  }

  const showsSearch = choices.length > limit;
  const selection = actionLabel('p', 'catalog-selection', '');
  selection.setAttribute('role', 'status');
  const grid = actionLabel('div', 'catalog-options', '');
  grid.classList.toggle('catalog-compact', choices.length <= 3);
  const empty = actionLabel('p', 'empty', 'Ничего не найдено.');
  const pager = actionLabel('nav', 'pager', '');
  pager.setAttribute('aria-label', 'Страницы вариантов');
  const previous = button('‹', () => showPage(page - 1));
  previous.setAttribute('aria-label', 'Предыдущая страница');
  const count = actionLabel('p', '', '');
  count.setAttribute('aria-live', 'polite');
  const next = button('›', () => showPage(page + 1));
  next.setAttribute('aria-label', 'Следующая страница');
  pager.append(previous, count, next);

  const searchKey = (value) => value.toLocaleLowerCase('ru-RU').replaceAll('ё', 'е').trim();
  let query = '';
  let page = 1;
  const options = choices.map(([value, name]) => {
    const label = actionLabel('label', 'catalog-option', '');
    const [title, ...details] = name.split(' · ');
    const copy = actionLabel('span', 'catalog-option-copy', '');
    copy.append(actionLabel('strong', '', title));
    if (details.length) copy.append(actionLabel('small', '', details.join(' · ')));
    const input = document.createElement('input');
    input.type = multi ? 'checkbox' : 'radio';
    input.name = 'catalog-choice';
    input.value = value;
    input.checked = selected.has(value);
    input.addEventListener('change', () => {
      if (!multi) selected.clear();
      if (input.checked) selected.add(value);
      else selected.delete(value);
      route.fields[0] = [...selected].join(' ');
      route.updateQuantity?.();
      if (route.control.id === 'redeem-tier') updateRefundQuote(route);
      updateSelection();
      render();
    });
    label.append(input, copy);
    grid.append(label);
    return { value, name, label, match: searchKey(name) };
  });

  function updateSelection() {
    const hidden = options.filter(option => selected.has(option.value) && option.label.hidden);
    selection.hidden = hidden.length === 0;
    selection.textContent = selection.hidden ? '' : 'Выбрано: ' + hidden.map(option => option.name).join(', ');
  }

  function showPage(requested) {
    const matches = options.filter(option => option.match.includes(query));
    const pages = Math.max(1, Math.ceil(matches.length / limit));
    page = Math.min(pages, Math.max(1, requested));
    const visible = new Set(matches.slice((page - 1) * limit, page * limit));
    for (const option of options) option.label.hidden = !visible.has(option);
    empty.hidden = matches.length > 0;
    pager.hidden = pages === 1;
    count.textContent = page + ' / ' + pages;
    previous.disabled = page === 1;
    next.disabled = page === pages;
    updateSelection();
  }

  if (showsSearch) {
    const search = document.createElement('input');
    search.type = 'search';
    search.placeholder = 'Поиск по названию';
    search.setAttribute('aria-label', 'Поиск по названию');
    search.autocomplete = 'off';
    search.addEventListener('input', () => {
      query = searchKey(search.value);
      showPage(1);
    });
    search.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') event.preventDefault();
      if (event.key === 'Escape' && search.value) {
        event.stopPropagation();
        search.value = query = '';
        showPage(1);
      }
    });
    group.append(search);
  }
  group.append(selection, grid, empty, pager);
  showPage(1);
  return group;
}

function renderQuantity(route, index, caption) {
  const redeeming = route.control.id === 'redeem';
  const group = actionLabel('fieldset', 'quantity-control', '');
  const value = actionLabel('output', '', '');
  const stepper = actionLabel('div', 'quantity-stepper', '');
  const minus = button('−', () => setCount(count() - 1));
  const plus = button('+', () => setCount(count() + 1));
  minus.setAttribute('aria-label', 'Уменьшить количество');
  plus.setAttribute('aria-label', 'Увеличить количество');
  stepper.append(minus, value, plus);
  const limit = () => redeeming
    ? Math.max(1, (state?.owned?.find(item => item.id === route.fields[0])?.copies ?? 2) - 1)
    : 100;
  const count = () => route.fields[index] === 'все' ? limit()
    : Number(route.fields[index]) || 1;
  function setCount(amount, notify = true) {
    route.fields[index] = amount === 'все' ? amount
      : String(Math.min(limit(), Math.max(1, amount)));
    value.textContent = amount === 'все' ? 'Все' : String(count());
    minus.disabled = count() <= 1;
    plus.disabled = count() >= limit();
    if (notify) {
      if (redeeming) updateRefundQuote(route);
      render();
    }
  }
  const shortcuts = actionLabel('div', 'quantity-shortcuts', '');
  for (const amount of redeeming ? [1, 'все'] : [1, 5, 10, 25, 50, 100]) {
    shortcuts.append(button(amount === 'все' ? 'Все' : String(amount), () => setCount(amount)));
  }
  group.append(actionLabel('legend', '', caption), stepper, shortcuts);
  setCount(route.fields[index] === 'все' ? 'все' : count(), false);
  if (redeeming) {
    route.updateQuantity = () => setCount(route.fields[index] === 'все' ? 'все' : count());
  }
  return group;
}

function renderForecastForm(container, route) {
  const limit = route.control.choiceLimit ?? 3;
  if (route.fields.length < 3) route.fields = ['', '', ''];
  const options = actionLabel('div', 'forecast-options', '');
  const add = button('Добавить исход', () => {
    if (route.fields.length > limit) return;
    route.fields.push('');
    drawOptions();
    options.lastElementChild?.querySelector('input').focus();
  });
  const count = actionLabel('small', 'forecast-count', '');
  count.setAttribute('aria-live', 'polite');
  const tools = actionLabel('div', 'forecast-add', '');
  tools.append(add, count);
  const field = (title, index, maxLength) => {
    const input = document.createElement('input');
    input.type = 'text';
    input.id = 'control-field-' + index;
    input.value = route.fields[index] ?? '';
    input.autocomplete = 'off';
    input.required = true;
    input.maxLength = maxLength;
    input.pattern = '[^\\|]+';
    input.addEventListener('input', () => { route.fields[index] = input.value; });
    const label = actionLabel('label', '', title);
    label.htmlFor = input.id;
    return [label, input];
  };
  function drawOptions() {
    options.replaceChildren();
    for (let index = 1; index < route.fields.length; index++) {
      const row = actionLabel('div', 'forecast-option', '');
      row.append(...field('Исход ' + index, index, 45));
      if (index > 2) {
        const remove = button('×', () => {
          route.fields.splice(index, 1);
          drawOptions();
          (get('control-field-' + index) ?? add).focus();
        });
        remove.setAttribute('aria-label', 'Удалить исход ' + index);
        row.append(remove);
      }
      options.append(row);
    }
    add.disabled = route.fields.length - 1 >= limit;
    count.textContent = (route.fields.length - 1) + ' / ' + limit;
  }
  container.append(...field('Вопрос', 0, 140), options, tools);
  drawOptions();
}

function renderReactionPicker(route) {
  const panel = actionLabel('div', 'reaction-picker', '');
  const modes = actionLabel('div', 'detail-tabs', '');
  modes.setAttribute('role', 'group');
  modes.setAttribute('aria-label', 'Как найти сообщение');
  const search = document.createElement('input');
  search.type = 'search';
  search.maxLength = 100;
  search.autocomplete = 'off';
  const searchButton = button('Найти', submitSearch);
  const searchTools = actionLabel('div', 'reaction-search', '');
  searchTools.append(search, searchButton);
  const context = actionLabel('p', 'reaction-context', '');
  const results = actionLabel('div', 'reaction-results', '');
  results.setAttribute('aria-live', 'polite');
  const selected = actionLabel('p', 'reaction-selected', '');
  selected.hidden = true;
  panel.append(modes, searchTools, context, results, selected);
  let mode = 'recent';
  let generation = 0;
  let viewerQuery = '';
  const tabs = new Map();

  function select(item) {
    route.fields[0] = item?.id ?? '';
    selected.hidden = !item;
    selected.textContent = item ? item.title + ' · ' + item.detail : '';
    for (const row of results.querySelectorAll('[data-message]')) {
      row.setAttribute('aria-pressed', String(row.dataset.message === item?.id));
    }
    render();
  }

  for (const [key, label] of [['recent', 'Недавние'], ['search', 'Поиск'], ['viewers', 'По зрителю']]) {
    const tab = button(label, () => {
      if ((mode === 'viewer' ? 'viewers' : mode) === key) return;
      search.value = '';
      select(null);
      load(key, '');
    });
    tabs.set(key, tab);
    modes.append(tab);
  }
  function submitSearch() {
    select(null);
    load(mode, search.value.trim());
  }
  search.addEventListener('keydown', event => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    submitSearch();
  });

  async function load(next, query, page = 1) {
    mode = next;
    const current = ++generation;
    const listingViewers = next === 'viewers';
    if (listingViewers) viewerQuery = query;
    for (const [key, tab] of tabs) {
      tab.setAttribute('aria-pressed', String((next === 'viewer' ? 'viewers' : next) === key));
    }
    searchTools.hidden = next !== 'search' && !listingViewers;
    search.placeholder = listingViewers ? 'Ник зрителя' : 'Фраза или ник';
    search.setAttribute('aria-label', search.placeholder);
    context.replaceChildren();
    context.hidden = next !== 'viewer';
    if (!context.hidden) {
      context.append(button('‹ Зрители', () => {
        select(null);
        search.value = viewerQuery;
        load('viewers', viewerQuery);
      }), actionLabel('span', '', '@' + query + ' · последние 10'));
    }
    if (next === 'search' && !query) {
      results.replaceChildren(actionLabel('p', 'empty', 'Введи фрагмент сообщения или ник.'));
      return;
    }
    results.replaceChildren(actionLabel('p', 'empty', 'Загружаю…'));
    try {
      let response = await request('/action', {
        action: 'reaction-targets', mode: next, query, page, requestId: crypto.randomUUID(),
      });
      if (current !== generation || view !== route) return;
      if (response.status === 'invalid') response = legacyReactionTargets(route, next, query, page);
      if (response.status !== 'page') throw new Error(response.status);
      results.replaceChildren();
      for (const item of response.items) {
        const row = button(item.title, () => {
          if (listingViewers) {
            select(null);
            load('viewer', item.id);
          } else select(item);
        }, 'secondary reaction-option');
        row.replaceChildren(actionLabel('strong', '', item.title));
        if (item.highlighted) row.append(actionLabel('span', 'reaction-highlight', 'Выделено в эфире'));
        if (item.detail) row.append(actionLabel('span', '', item.detail));
        if (!listingViewers) {
          row.dataset.message = item.id;
          row.setAttribute('aria-pressed', String(route.fields[0] === item.id));
        }
        results.append(row);
      }
      if (!response.items.length) results.append(actionLabel('p', 'empty', response.empty));
      if (next === 'recent' && page === 1 && !route.fields[0]) {
        const highlighted = response.items.find(item => item.highlighted);
        if (highlighted) select(highlighted);
      }
      if (response.pages > 1) {
        const pager = actionLabel('div', 'pager', '');
        const previous = button('‹', () => load(next, query, response.page - 1));
        const following = button('›', () => load(next, query, response.page + 1));
        previous.setAttribute('aria-label', 'Предыдущая страница');
        following.setAttribute('aria-label', 'Следующая страница');
        previous.disabled = response.page <= 1;
        following.disabled = response.page >= response.pages;
        pager.append(previous, actionLabel('span', '', response.page + ' / ' + response.pages), following);
        results.append(pager);
      }
    } catch {
      if (current !== generation || view !== route) return;
      results.replaceChildren(actionLabel('p', 'empty', 'Не удалось загрузить сообщения.'),
        button('Повторить', () => load(next, query, page)));
    }
  }

  route.fields[0] = '';
  queueMicrotask(() => load('recent', ''));
  return panel;
}

function legacyReactionTargets(route, mode, query, page) {
  const normalized = query.toLocaleLowerCase('ru').replaceAll('ё', 'е');
  let rows = Object.entries(route.control.choices ?? {}).map(([id, label]) => {
    const [title, ...detail] = label.split(' · ');
    return { id, title, detail: detail.join(' · ') };
  });
  if (mode === 'viewers') {
    const authors = new Map();
    for (const { title } of rows) {
      const id = title.toLowerCase().replace(/^@/, '');
      if (id.includes(normalized.replace(/^@/, ''))) authors.set(id, { id, title });
    }
    rows = [...authors.values()];
  } else if (mode === 'viewer') {
    rows = rows.filter(row => row.title.toLowerCase() === '@' + normalized).slice(0, 10);
  } else if (mode === 'search') {
    rows = rows.filter(row => (row.title + ' ' + row.detail).toLocaleLowerCase('ru')
      .replaceAll('ё', 'е').includes(normalized));
  }
  const size = mode === 'viewer' ? 10 : 6;
  const pages = Math.max(1, Math.ceil(rows.length / size));
  page = Math.min(page, pages);
  return { status:'page', page, pages, items:rows.slice((page - 1) * size, page * size),
    empty:'Подходящих сообщений нет.' };
}

function renderControlForm(route) {
  const { control, group, fields: values } = route;
  get('control-detail-mast').dataset.art = actionGroups[group]?.[0] ?? 'links';
  get('control-title').textContent = route.title;
  drawDetailNavigation(route);
  const description = get('control-description');
  description.textContent = control.description ?? '';
  description.hidden = !description.textContent;
  const upload = uploadCaptions[control.id];
  get('upload-instructions').hidden = !upload;
  get('upload-caption').textContent = upload ?? '';
  const selection = get('control-selection');
  selection.hidden = !route.selection;
  selection.textContent = [route.selection, route.selectionDetail].filter(Boolean).join(' · ');
  const fields = get('control-fields');
  fields.replaceChildren();
  const options = Object.entries(control.choices ?? {});
  route.needsChoice = !route.preset[0] && catalogControls.has(control.id);
  if (route.flow?.name === 'reactions') {
    fields.append(renderReactionPicker(route));
  } else if (control.id === 'forecast-open') {
    renderForecastForm(fields, route);
  } else control.fields.forEach((rawLabel, index) => {
    if (pageField(rawLabel) || route.preset[index]) return;
    if ((control.id === 'roll' && index === 0) || (control.id === 'redeem' && index === 1)) {
      fields.append(renderQuantity(route, index, 'Количество'));
      return;
    }
    const label = document.createElement('label');
    const optional = rawLabel.startsWith('?') && control.id !== 'bid';
    const labelText = ['respect', 'disrespect'].includes(control.id)
      ? 'Сообщение'
      : (index === 0 && route.needsChoice
          ? (/код|слот/i.test(rawLabel) ? 'Оформление' : rawLabel)
          : rawLabel).replace(/^\?/, '');
    const caption = optional ? labelText + ' (необязательно)' : labelText;
    if (index === 0 && route.needsChoice) {
      fields.append(renderChoiceCatalog(route, caption, options));
      return;
    }
    const field = document.createElement('input');
    field.id = 'control-field-' + index;
    field.type = 'text';
    field.maxLength = 480;
    field.autocomplete = 'off';
    if (/^(Сумма|Начальная ставка|Количество)/.test(labelText)) {
      field.inputMode = 'numeric';
    }
    if (control.id === 'bid' && index === 2) {
      field.type = 'number';
      field.min = String(route.minimum ?? 1);
      field.max = '1000000';
      if (route.minimum) field.placeholder = 'От ' + number.format(route.minimum) + ' Е';
    }
    if (control.id === 'sell' && index === 1) {
      field.type = 'number';
      field.min = '1';
      field.max = '1000000';
    }
    if (control.id === 'video') field.inputMode = 'url';
    if (control.id === 'dub' && index === 1) {
      field.placeholder = 'Например, 1:25';
      field.pattern = '[0-9]{1,3}:[0-5][0-9]';
    }
    field.value = values[index] ?? '';
    field.required = !optional;
    field.addEventListener('input', () => { route.fields[index] = field.value; });
    label.htmlFor = field.id;
    label.textContent = caption;
    fields.append(label, field);
  });
  get('control-form').hidden = isReadControl(control.id) && !fields.childElementCount;
  get('control-submit').textContent = route.flow?.name === 'reactions'
    ? (control.id === 'respect' ? 'Респект' : 'Дизреспект')
    : route.flow?.name === 'rolls' ? 'Крутить' : submitLabels[control.id] ?? control.title;
  const alternate = get('control-alternate');
  const other = route.flow?.name === 'reactions' &&
    (availableGroups[group] ?? []).find(option =>
      option.id === (control.id === 'respect' ? 'disrespect' : 'respect'));
  alternate.hidden = !other;
  alternate.dataset.control = other?.id ?? '';
  alternate.textContent = other?.id === 'respect' ? 'Респект' : 'Дизреспект';
  if (isExchange(control.id)) updateRefundQuote(route);
  drawResult(route);
}

function flowControls(name) {
  const flow = flows[name];
  const options = availableGroups[flow.group] ?? [];
  return flow.modes.flatMap(([id, label]) => {
    const control = options.find(entry => entry.id === id);
    return control ? [{ control, label }] : [];
  });
}

function openFlow(name, id, session) {
  const options = flowControls(name);
  const control = (id ? options.find(entry => entry.control.id === id) : options[0])?.control;
  if (!control || (session && view.flow === session && view.control?.id === id)) return;
  openControl(control, flows[name].group, undefined, session ?? { name, routes: new Map() }, Boolean(session));
}

function drawDetailNavigation(route) {
  const target = get('detail-navigation');
  target.replaceChildren();
  target.hidden = true;
  if (!route.flow) return;
  const name = route.flow.name;
  const options = flowControls(name);
  if (name !== 'reactions' && options.length > 1) {
    const tabs = actionLabel('div', 'detail-tabs', '');
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', route.title);
    for (const { control, label } of options) {
      const tab = button(label, () => {
        if (route.control.id !== control.id) openFlow(name, control.id, route.flow);
      });
      tab.dataset.mode = control.id;
      tab.setAttribute('aria-pressed', String(route.control.id === control.id));
      tabs.append(tab);
    }
    target.append(tabs);
  }
  const actions = availableGroups[route.group] ?? [];
  if (name === 'wagers' && route.control.id === 'forecasts' &&
      actions.some(control => forecastManagement.includes(control.id))) {
    target.append(button('Мой прогноз', () =>
      navigate({ kind: 'section', title: 'Мой прогноз', group: route.group, ownForecast: true })));
  }
  const related = name === 'auction' ? 'sell'
    : name === 'wagers' && route.control.id === 'duels' ? 'duel-invite' : '';
  const control = actions.find(entry => entry.id === related);
  if (control) {
    target.append(button(related === 'sell' ? 'Выставить лот' : 'Бросить вызов',
      () => openControl(control, route.group)));
  }
  target.hidden = !target.childElementCount;
}

function actionLabel(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function navigate(next) {
  history.push({
    view,
    scroll: get('contents').scrollTop,
    button: document.activeElement instanceof HTMLButtonElement ? document.activeElement : null,
  });
  view = next;
  mountPage();
  get('contents').scrollTop = 0;
}

function goBack() {
  const previous = history.pop();
  if (!previous) return;
  view = previous.view;
  mountPage();
  if (previous.button?.isConnected) previous.button.focus({ preventScroll: true });
  get('contents').scrollTop = previous.scroll;
  if (view.kind === 'detail' && view.result?.status === 'page') {
    requestControl(view, view.result.page);
  }
}

function mountPage() {
  notice('');
  clearTimeout(revealTimer);
  reelAnimation?.cancel();
  get('roll-result').hidden = true;
  if (view.kind === 'section') drawActionSection();
  if (view.kind === 'detail') renderControlForm(view);
  if (view.flow?.name === 'rolls' && recentRoll) commandResult(recentRoll);
  if (view.kind === 'wallet') {
    get('wallet-title').textContent = view.title;
    drawWardrobeTools();
    lastRendered = '';
  }
  render();
  const heading = view.shop ? 'shop-title' : { section: 'control-section-title', detail: 'control-title',
    wallet: 'wallet-title', badges: 'badge-title' }[view.kind];
  if (heading && state?.linked) get(heading).focus({ preventScroll: true });
  else if (history.length && state?.linked) get('site-back').focus({ preventScroll: true });
}

function showActionSection(group) {
  navigate({ kind: 'section', title: group, group });
}

function shopPage(tab) {
  return tab === 'designs'
    ? { kind: 'wallet', title: 'Магазин', shop: tab, key: 'shop', page: 1 }
    : { kind: 'section', title: 'Магазин', shop: tab, group: shopActionsGroup };
}

function switchShopTab(tab) {
  if (!view.shop || view.shop === tab) return;
  view = shopPage(tab);
  mountPage();
  get('contents').scrollTop = 0;
  get('shop-' + tab).focus({ preventScroll: true });
}

async function openControl(control, group, item, flow, replace = false) {
  if (pickedActions.has(control.id) && !item) return;
  if (!item && liveChoices.has(control.id)) {
    const origin = view;
    await loadControls();
    if (view !== origin) return;
    control = availableGroups[group]?.find(candidate => candidate.id === control.id) ?? control;
  }
  const fields = item?.fields ?? [];
  const preset = fields.map((value, index) => Boolean(value) || (control.id === 'bid' && index < 2));
  const route = flow?.routes.get(control.id) ?? {
    kind: 'detail', title: flow ? flows[flow.name].title : control.title,
    group, control, fields: [...fields], flow,
    preset, selection: item?.title, catalogKey: item?.key,
    selectionDetail: control.id === 'bid' ? item?.detail : undefined,
    minimum: item?.minimum,
  };
  route.control = control;
  flow?.routes.set(control.id, route);
  if (replace) {
    view = route;
    mountPage();
    get('contents').scrollTop = 0;
    get('detail-navigation').querySelector('[data-mode="' + control.id + '"]')?.focus({ preventScroll: true });
  } else navigate(route);
  if (isReadControl(control.id) && control.fields.every((label, index) =>
    label.startsWith('?') || route.fields[index]
  )) requestControl(route, route.result?.page ?? 1);
}

function focusAction(container, key, value) {
  [...container.querySelectorAll('button')]
    .find(item => item.dataset[key] === value)?.focus();
}

function drawWardrobeTools() {
  const tools = get('wardrobe-tools');
  tools.replaceChildren();
  const reset = availableGroups['Оформления']?.some(control => control.id === 'design-reset');
  const worn = state?.owned?.some(item => item.equipped);
  if (view.key === 'owned' && reset && worn) {
    tools.append(button('Снять все оформления', () =>
      run('command', { control: 'design-reset', fields: [] })));
  }
  tools.hidden = !tools.childElementCount;
}

function drawSectionFeature(group) {
  const target = get('section-feature');
  target.replaceChildren();
  if (group === 'Профиль') {
    if (availableGroups[group]?.some(control => control.id === 'streak')) {
      const streak = actionLabel('div', 'profile-streak card', '');
      streak.append(actionLabel('span', '', 'Стрик'), actionLabel('strong', 'streak-summary', ''));
      streak.append(actionLabel('p', 'streak-attendance', ''));
      target.append(streak);
      renderProfileStreak(streak);
      if (!state?.streamStreak) loadProfileStreak(view);
    }
  }
  target.dataset.feature = JSON.stringify([group, state?.coin?.enabled, Array.isArray(state?.owned), Array.isArray(state?.shop)]);
}

function renderProfileStreak(card) {
  const streak = state?.streamStreak ?? view.streak;
  const attendance = card.querySelector('.streak-attendance');
  const summary = card.querySelector('.streak-summary');
  summary.textContent = streak
    ? number.format(streak.current) + ' · рекорд ' + number.format(streak.best)
    : view.streakRequested && !view.streakLoading ? 'Недоступен' : 'Загрузка…';
  attendance.hidden = typeof streak?.attended !== 'boolean';
  attendance.textContent = attendance.hidden ? ''
    : streak.attended ? 'Этот эфир засчитан.' : 'Этот эфир ещё не засчитан.';
}

async function loadProfileStreak(route) {
  if (!state?.linked || route.streakRequested) return;
  route.streakRequested = route.streakLoading = true;
  try {
    const result = await request('/action', {
      action: 'command', control: 'streak', fields: [], requestId: crypto.randomUUID(),
    });
    const match = result.text?.match(/Стрик:\s*(\d+),\s*рекорд:\s*(\d+)/i);
    if (match) route.streak = {
      current: Number(match[1]), best: Number(match[2]),
      attended: /ещё не засчитан/i.test(result.text) ? false
        : /этот эфир засчитан/i.test(result.text) ? true : null,
    };
  } catch {
    // The profile can still be used while the streak is unavailable.
  } finally {
    route.streakLoading = false;
    const card = view === route && get('section-feature').querySelector('.profile-streak');
    if (card) renderProfileStreak(card);
  }
}

function drawActionSection() {
  const group = view.group;
  let controls = (availableGroups[group] ?? [])
    .filter(control => control.id !== 'telegram-link' && !pickedActions.has(control.id) &&
      !coveredOperations.has(control.id));
  if (group === 'Игры и истории' && state?.coin?.enabled) {
    controls.unshift({ id: 'play-coin', title: 'Монетка' });
  }
  for (const id of groupedEntries[group] ?? []) {
    const name = flowEntries[id];
    const options = flowControls(name);
    if (options.length) {
      controls.push({ id, title: flows[name].title, price: options[0].control.price });
    }
  }
  if (group === 'Оформления' && Array.isArray(state?.owned)) {
    controls.unshift({ id: 'wardrobe-inventory', title: 'Инвентарь' });
  }
  const [art, subtitle] = actionGroups[group] ?? ['links', ''];
  get('control-section-mast').dataset.art = art;
  get('control-section-title').textContent = view.title;
  const own = state?.myForecast;
  get('control-section-subtitle').textContent = !view.ownForecast ? subtitle : own
    ? own.title + ' · ' + (own.phase === 'locked' ? 'Ставки закрыты' : 'Приём ставок открыт')
    : Object.hasOwn(state ?? {}, 'myForecast') ? 'Активного прогноза пока нет' : '';
  drawSectionFeature(group);
  if (group === 'Профиль') {
    const badgesAvailable = controls.some(control => badgeActions.has(control.id));
    controls = controls.filter(control => !badgeActions.has(control.id) && control.id !== 'streak');
    if (availableGroups['Оформления']?.length || state?.owned || state?.shop) {
      controls.push({ id: 'profile-designs', title: 'Оформления' });
    }
    if (badgesAvailable) controls.push({ id: 'profile-badges', title: 'Значки' });
  }
  const target = get('control-section-actions');
  target.dataset.shopPricing = view.shop ? shopPricing() : '';
  target.dataset.forecast = view.ownForecast ? JSON.stringify(own ?? null) : '';
  if (view.ownForecast) {
    const ids = !Object.hasOwn(state ?? {}, 'myForecast') ? forecastManagement
      : !own ? ['forecast-open']
      : [own.phase === 'locked' ? 'forecast-finish' : 'forecast-lock', 'forecast-cancel'];
    controls = ids.map(id => controls.find(control => control.id === id)).filter(Boolean);
  }
  const focused = target.contains(document.activeElement) ? document.activeElement.dataset.control : undefined;
  target.replaceChildren();
  const remaining = new Map(controls.map(control => [control.id, control]));
  const appendChapter = (label, actions) => {
    if (!actions.length) return;
    const chapter = actionLabel('div', 'action-chapter', '');
    if (label) chapter.append(actionLabel('h3', 'action-chapter-title', label));
    const grid = actionLabel('div', 'action-chapter-grid', '');
    for (const control of actions) {
      const action = button(control.title, () => {
        if (control.id === 'play-coin') {
          openEvent('coin');
        } else if (flowEntries[control.id]) {
          openFlow(flowEntries[control.id]);
        } else if (control.id === 'wardrobe-inventory') {
          parent.postMessage({wardrobe:'mine'},location.origin);
        } else if (control.id === 'profile-designs') {
          showActionSection('Оформления');
        } else if (control.id === 'profile-badges') {
          navigate({ kind: 'badges', title: 'Значки' });
        } else openControl(control, group);
      }, 'action-card');
      action.dataset.control = control.id;
      action.replaceChildren(actionLabel('span', 'action-card-name', control.title));
      const offer = offerStatus(control);
      if (Number.isFinite(offer.price)) {
        action.append(actionLabel('span', 'action-card-price', priceLabel(offer.price)));
      }
      if (view.shop && offer.blocked) {
        action.append(actionLabel('span', 'shop-unavailable', offer.blocked));
      }
      grid.append(action);
    }
    chapter.append(grid);
    target.append(chapter);
  };
  for (const [label, ids] of Object.entries(view.ownForecast ? {} : (actionChapters[group] ?? {}))) {
    const actions = ids.map(id => remaining.get(id)).filter(Boolean);
    actions.forEach(control => remaining.delete(control.id));
    appendChapter(label, actions);
  }
  appendChapter('', [...remaining.values()]);
  if (view.shop && !controls.length) {
    target.append(actionLabel('p', 'empty', 'В магазине пока нет доступных действий.'));
  }
  if (focused) focusAction(target, 'control', focused);
}

function drawControlGroups(groups) {
  availableGroups = Object.fromEntries(Object.entries(groups).map(([name, controls]) => [
    name === 'Ссылки и справка' ? 'Справка' : name,
    controls.filter(({ id }) => !['social', 'info:public-telegram', 'speech'].includes(id)).map(control => {
      if (control.id === 'voice') return { ...control, title: 'Выбрать голос' };
      if (control.id === 'crash-bet') return { ...control, title: 'Лесной краш' };
      if (control.id === 'track-list') return { ...control, price: control.price ?? 250 };
      if (control.id === 'scene' && !Number.isFinite(control.price)) {
        const choices = Object.fromEntries(Object.entries(control.choices ?? {})
          .filter(([,label]) => !label.endsWith(' · билет')));
        return { ...control, title: 'Заказать сценку', choices, price: 120 };
      }
      if (control.id === 'swap' && control.fields.length !== 1) {
        return { ...control, fields: ['Стикер или гифка'], choices: {} };
      }
      if (control.id === 'dub' && control.fields.length !== 2) {
        return { ...control, fields: ['Видео', '?Момент'], choices: {} };
      }
      return control;
    }),
  ]));
  const chat = availableGroups['Чат'] ?? [];
  const ideas = 'Предложить идею';
  const idea = availableGroups[ideas]?.find(control => control.id === 'idea') ??
    chat.find(control => control.id === 'idea');
  availableGroups['Чат'] = chat.filter(control => control.id !== 'idea');
  if (idea) availableGroups[ideas] = [idea];
  const profile = availableGroups['Профиль'] ?? [];
  const transfer = profile.find(control => control.id === 'transfer');
  availableGroups['Профиль'] = profile.filter(control => control.id !== 'transfer');
  availableGroups['Переводы'] = transfer ? [transfer] : [];
  const shortcut = get('quick-transfer');
  shortcut.hidden = !transfer;
  shortcut.onclick = transfer ? () => openControl(transfer, 'Переводы') : null;
  const target = get('control-groups');
  const focused = target.contains(document.activeElement) ? document.activeElement.dataset.group : undefined;
  target.replaceChildren();
  const entries = [...new Set([...Object.keys(actionGroups), ...Object.keys(availableGroups)])];
  for (const name of entries) {
    if (name === 'Оформления' || name === 'Переводы' || name === shopActionsGroup) continue;
    const shop = name === 'Магазин';
    const offers = shop && (Array.isArray(state?.shop) || availableGroups[shopActionsGroup]?.length);
    if (!offers && !availableGroups[name]?.length && name !== 'Профиль'
      && !(name === 'Игры и истории' && state?.coin?.enabled)) continue;
    const [art, hint] = actionGroups[name] ?? ['links', ''];
    const tile = button(name, () => {
      if (shop) { if(Array.isArray(state?.shop))navigate(shopPage('designs'));else parent.postMessage({wardrobe:'orders'},location.origin); }
      else if (name === ideas && idea) openControl(idea, ideas);
      else if (name === 'Аукцион' && flowControls('auction').length) openFlow('auction');
      else if (name === 'Прогнозы и дуэли' && flowControls('wagers').length) openFlow('wagers');
      else showActionSection(name);
    }, 'forest-tile');
    tile.dataset.art = art;
    tile.dataset.group = name;
    tile.replaceChildren(actionLabel('span', 'forest-tile-title', name));
    if (hint) tile.append(actionLabel('span', 'forest-tile-hint', hint));
    target.append(tile);
  }
  if (!target.childElementCount) {
    target.append(actionLabel('p', 'empty', 'Сейчас нет доступных действий.'));
  }
  if (focused) focusAction(target, 'group', focused);
  if (view.kind === 'section') drawActionSection();
  if (view.kind !== 'section') render();
}

function renderBadges(allowed) {
  const actions = new Map(availableGroups['Профиль']?.map(control => [control.id, control]));
  const current = state?.badgeState;
  const mode = current?.mode;
  const active = current?.active ?? Object.entries(actions.get('badge-remove')?.choices ?? {})
    .map(([id, name]) => ({ id, name }));
  const available = actions.get('badge-equip')?.choices ?? {};
  const ownsChoices = Object.keys(available).length > 0;
  const activeIds = active.map(badge => badge.id);
  const selectedKey = JSON.stringify([mode, activeIds]);
  const enabled = current?.enabled !== false && actions.has('badge-equip');
  const key = JSON.stringify([selectedKey, available]);
  const limit = current?.limit;
  const picker = get('badge-picker');
  if (key !== view.badgeKey) {
    if (view.badgeStateKey !== selectedKey || !view.badgeDraft) {
      view.badgeDraft = { control: { id: 'badge-equip' }, fields: [activeIds.join(' ')] };
    } else {
      view.badgeDraft.fields[0] = view.badgeDraft.fields[0].split(' ')
        .filter(id => Object.hasOwn(available, id)).join(' ');
    }
    view.badgeKey = key;
    view.badgeStateKey = selectedKey;
    get('badge-active').replaceChildren(
      ...active.map(badge => actionLabel('span', 'badge-tag', badge.name)),
      ...(active.length ? [] : [actionLabel('p', '', 'Значки скрыты или пока не открыты.')]),
    );
    picker.replaceChildren(renderChoiceCatalog(view.badgeDraft, 'Открытые значки', Object.entries(available)));
  }
  const selected = view.badgeDraft.fields[0].split(' ').filter(Boolean);
  const unchanged = selected.length === activeIds.length && selected.every(id => activeIds.includes(id));
  const empty = get('badge-empty');
  empty.hidden = enabled && ownsChoices;
  empty.textContent = !enabled ? 'Значки сейчас недоступны.'
    : current ? 'У тебя пока нет открытых значков.'
      : 'Список значков появится, когда Pulse передаст данные.';
  get('badge-mode').textContent = {
    auto: 'Автовыбор', selected: 'Выбраны вручную', off: 'Значки скрыты',
  }[mode] ?? '';
  get('badge-current').hidden = !enabled;
  get('badge-modes').hidden = !enabled;
  get('badge-manual').hidden = !enabled || !ownsChoices;
  const auto = get('badge-auto');
  const hide = get('badge-hide');
  const save = get('badge-save');
  auto.disabled = !allowed || !actions.has('badge-auto') || mode === 'auto';
  hide.disabled = !allowed || !actions.has('badge-clear') || mode === 'off';
  auto.setAttribute('aria-pressed', String(mode === 'auto'));
  hide.setAttribute('aria-pressed', String(mode === 'off'));
  save.disabled = !allowed || (!selected.length && !actions.has('badge-clear')) ||
    (unchanged && (mode === 'selected' || !selected.length));
  get('badge-count').textContent = Number.isFinite(limit)
    ? selected.length + ' / ' + limit : 'Выбрано: ' + selected.length;
  for (const option of picker.querySelectorAll('input[type="checkbox"]')) {
    option.disabled = !allowed || (!option.checked && Number.isFinite(limit) && selected.length >= limit);
  }
  auto.onclick = () => run('command', { control: 'badge-auto', fields: [] });
  hide.onclick = () => run('command', { control: 'badge-clear', fields: [] });
  save.onclick = () => run('command', selected.length
    ? { control: 'badge-equip', fields: [selected.join(' ')] }
    : { control: 'badge-clear', fields: [] });
}

async function loadControls() {
  const generation = ++controlsGeneration;
  controlsFailed = false;
  get('retry-controls').hidden = true;
  if (!Object.keys(availableGroups).length) {
    get('control-loading').hidden = false;
    get('control-loading').textContent = 'Загружаю действия…';
  }
  try {
    const result = await request('/controls');
    if (generation !== controlsGeneration) return;
    if (result.status !== 'online' || !result.groups) throw new Error('Controls unavailable');
    drawControlGroups(result.groups);
    get('control-loading').hidden = true;
  } catch {
    if (generation === controlsGeneration) {
      controlsFailed = true;
      get('control-loading').hidden = false;
      get('control-loading').textContent = 'Не удалось загрузить разделы.';
      get('retry-controls').hidden = false;
    }
  }
}

function eventData() {
  return {
    poll: state?.poll ? { title: state.poll.title, hint: eventNames.poll } : null,
    coin: state?.coin?.enabled ? {
      title: eventNames.coin,
      hint: 'Открыть ставки',
    } : null,
    reroll: state?.rerollOffer?.until > Date.now() + clockOffset
      ? { title: 'Додеп за угадывание', hint: 'Перекрутить ' + number.format(state.rerollOffer.amount) + ' Е' }
      : null,
  };
}

function openEvent(event) {
  if (event === 'reroll') {
    const offer = state?.rerollOffer;
    if (offer?.until > Date.now() + clockOffset) {
      run('command', { control: 'reroll', fields: [], catalogKey: offer.id });
    }
    return;
  }
  navigate({ kind: 'event', title: eventNames[event], event });
}

function drawLiveShortcuts(events) {
  const target = get('event-cards');
  const entries = Object.entries(events).filter(([event, data]) =>
    data && (event !== 'coin' || state.coin.round));
  const story = renderLivePrompt('story-answer', state?.storyPrompt);
  const runStory = renderLivePrompt('run-story-answer', state?.runStoryPrompt);
  const quiz = state?.quiz;
  if (quiz) get('quiz-title').textContent = quiz.anime === false ? 'Угадывание' : 'Аниме-квиз';
  const guessing = renderLivePrompt('guess', quiz && {
    id: quiz.id, prompt: quiz.anime === false ? 'Твой ответ' : 'Название аниме',
  });
  const signup = renderSignup(state?.signup);
  get('live-shortcuts').hidden = !state?.linked || !(entries.length || story || runStory || guessing || signup);
  const signature = JSON.stringify(entries);
  if (target.dataset.events === signature) return;
  target.dataset.events = signature;
  const active = target.contains(document.activeElement) ? document.activeElement.dataset.event : undefined;
  target.replaceChildren();
  for (const [event, data] of entries) {
    const tile = button(data.title, () => openEvent(event), 'event-tile');
    tile.dataset.event = event;
    tile.replaceChildren(actionLabel('span', 'event-title', data.title),
      actionLabel('small', 'event-hint', data.hint));
    target.append(tile);
  }
  if (active) focusAction(target, 'event', active);
}

function renderSignup(signup) {
  get('signup').hidden = !signup;
  const roster = get('signup-roster');
  if (!signup) {
    roster.open = false;
    return false;
  }
  get('signup-title').textContent = signup.title;
  get('signup-status').textContent = signup.players + ' / ' + signup.slots + ' в составе'
    + (signup.deposit ? ' · залог ' + number.format(signup.deposit) + ' Е' : '');
  const control = get('signup-action');
  const action = signup.checkinUntil ? 'confirm' : signup.joined ? 'leave' : 'join';
  control.hidden = !signup.open && !(signup.checkinUntil && signup.joined);
  control.disabled = busy || signup.confirmed;
  control.textContent = signup.confirmed ? 'Участие подтверждено'
    : { confirm: 'Подтвердить участие', leave: 'Выйти', join: 'Записаться' }[action];
  control.onclick = () => run(action, { round: signup.id });
  roster.hidden = !signup.roster?.length;
  if (roster.dataset.signup !== signup.id) {
    roster.dataset.signup = signup.id;
    roster.open = false;
  }
  const list = roster.querySelector('ul');
  const names = JSON.stringify(signup.roster ?? []);
  if (list.dataset.names !== names) {
    list.dataset.names = names;
    list.replaceChildren(...(signup.roster ?? []).map(name =>
      actionLabel('li', '', '@' + name.replace(/^@/, ''))));
  }
  return true;
}

function renderLivePrompt(id, prompt) {
  const form = get(id);
  form.hidden = !prompt;
  if (!prompt) {
    if (state) form.dataset.prompt = '';
    return false;
  }
  if (form.dataset.prompt !== prompt.id) {
    form.dataset.prompt = prompt.id;
    form.querySelector('label').textContent = prompt.prompt;
    form.querySelector('input').value = '';
  }
  form.querySelector('button').disabled = busy;
  return true;
}

function drawPager(id, page, pages, selectPage, loading = false) {
  const pager = get(id);
  pager.hidden = pages < 2;
  pager.querySelector('p').textContent = page + ' / ' + pages;
  for (const [direction, offset] of [['previous', -1], ['next', 1]]) {
    const control = pager.querySelector('[data-page="' + direction + '"]');
    const destination = page + offset;
    control.disabled = loading || destination < 1 || destination > pages;
    control.onclick = () => selectPage(destination);
  }
}

function achievementProgress(item) {
  if (item.progress) return item.progress;
  const old = item.detail?.match(/^(?:(\d+)\/\d+|(все ступени)) \[([\d✓–]+)\]$/u);
  if (!old) return null;
  const levels = old[3].split('–').map(label => ({
    target: Number(label.replace('✓', '')), reached: label.endsWith('✓'),
  }));
  return { value: old[2] ? levels.at(-1).target : Number(old[1]), levels };
}

function achievementPage(result) {
  if (result.status !== 'reply') return result;
  const match = result.text?.match(/^(?:@\S+\s+)?Достижения:\s*([\s\S]*?)\s+Страница\s+(\d+)\/(\d+)/i);
  if (!match) return result;
  const items = match[1].trim().split(/,\s*/).map(line => {
    const separator = line.indexOf(' · ');
    return separator < 0 ? { title: line }
      : { title: line.slice(0, separator), detail: line.slice(separator + 3) };
  });
  return { status: 'page', page: Number(match[2]), pages: Number(match[3]), items };
}

function drawAchievementProgress(row, item) {
  const progress = achievementProgress(item);
  if (!progress?.levels.length) return false;
  const completed = progress.levels.filter(level => level.reached).length;
  const target = progress.levels.find(level => !level.reached)?.target;
  const current = target == null ? 0 : Math.min(target, Math.max(0, progress.value));
  const summary = actionLabel('div', 'achievement-summary', '');
  summary.append(actionLabel('span', 'achievement-level',
    'Уровень ' + completed + ' из ' + progress.levels.length));
  summary.append(actionLabel('span', '', target == null ? 'Все уровни пройдены'
    : number.format(current) + ' / ' + number.format(target) + ' до следующего'));
  row.append(summary);
  if (target != null) {
    const meter = document.createElement('progress');
    meter.max = target;
    meter.value = current;
    meter.setAttribute('aria-label', item.title + ': прогресс до следующего уровня');
    row.append(meter);
  }
  const checkpoints = actionLabel('ul', 'achievement-checkpoints', '');
  for (const [index, level] of progress.levels.entries()) {
    const label = actionLabel('li', '', (level.reached ? '✓ ' : '') + number.format(level.target));
    label.classList.toggle('reached', level.reached);
    label.setAttribute('aria-label', 'Уровень ' + (index + 1) + ': цель ' +
      number.format(level.target) + (level.reached ? ', пройден' : ''));
    checkpoints.append(label);
  }
  row.append(checkpoints);
  return true;
}

function drawResult(route) {
  const target = get('control-data');
  const section = get('control-results');
  const result = route.result;
  target.replaceChildren();
  section.hidden = !result && !route.loading;
  if (result?.status === 'page') {
    if (result.title && result.title !== route.selection) {
      target.append(actionLabel('h3', 'result-title', result.title));
    }
    for (const item of result.items) {
      const control = availableGroups[route.group]?.find(control => control.id === item.control);
      const choices = item.actions ?? (route.control.id === 'duels' && item.control === 'duel-accept'
        ? [
          { control: 'duel-accept', label: 'Принять', fields: item.fields },
          { control: 'duel-decline', label: 'Отклонить', fields: item.fields },
        ] : []);
      const actions = choices.flatMap(action => {
        const option = availableGroups[route.group]?.find(control => control.id === action.control);
        return option ? [{ action, option }] : [];
      });
      const row = control && !actions.length
        ? button(item.title, () => openControl(control, route.group, item), 'result-item result-link')
        : actionLabel('div', 'result-item', '');
      row.replaceChildren(actionLabel('strong', '', item.title));
      const achievement = route.control.id === 'achievements' && drawAchievementProgress(row, item);
      if (item.detail && !achievement) {
        row.append(actionLabel('small', '', item.detail));
      }
      if (actions.length) {
        const tools = actionLabel('div', 'result-actions', '');
        for (const { action, option } of actions) {
          tools.append(button(action.label, () => openControl(option, route.group, { ...item, ...action })));
        }
        row.append(tools);
      } else if (control) {
        const display = { bid: 'Ставка', withdraw: 'Снять', 'forecast-bet': 'Поставить', track: 'Заказать' };
        const verb = display[control.id];
        row.append(actionLabel('span', verb ? 'result-arrow result-verb' : 'result-arrow', verb ?? '›'));
      }
      target.append(row);
    }
    if (!result.items.length) target.append(actionLabel('p', 'empty', result.empty));
    drawPager('control-pager', result.page, result.pages, page => requestControl(route, page), route.loading);
  } else {
    get('control-pager').hidden = true;
    if (result?.status === 'reply') {
      if (['collection', 'design-detail', 'my-lots', 'track-list', 'scene-tickets'].includes(route.control.id) &&
          (/код/i.test(result.text) || (route.control.id === 'track-list' && /«.*список/i.test(result.text)))) {
        target.textContent = 'Подробности сейчас недоступны.';
      } else {
        showReply(target, result.text);
      }
    }
    else if (result) {
      target.append(actionLabel('p', 'empty', messages[result.status] ?? 'Связь с Pulse прервалась.'));
      target.append(button('Повторить запрос', () => requestControl(route, route.requestedPage)));
    } else if (route.loading) {
      target.append(actionLabel('p', 'empty', 'Загружаю…'));
    }
  }
}

async function requestControl(route, page) {
  if (route.loading || !state?.linked) return;
  route.loading = true;
  route.requestedPage = page;
  if (view === route) {
    drawResult(route);
    render();
  }
  const fields = route.control.fields.map((label, index) =>
    pageField(label) ? String(page) : (route.fields[index] ?? '').trim());
  const payload = {
    action: 'command', control: route.control.id, fields,
    requestId: crypto.randomUUID(),
  };
  if (listControls.has(route.control.id)) payload.page = page;
  try {
    let result = await request('/action', payload);
    if (result.status === 'slow_down') {
      await new Promise(resolve => setTimeout(resolve, 750));
      result = await request('/action', { ...payload, requestId: crypto.randomUUID() });
    }
    if (route.control.id === 'achievements') {
      result = achievementPage(result);
    } else if (route.control.id === 'scene-tickets' && result.status === 'reply') {
      const scene = availableGroups[route.group]?.find(entry => entry.id === 'scene');
      const suffix = ' · билет';
      const items = Object.entries(scene?.choices ?? {}).flatMap(([id, label]) =>
        label.endsWith(suffix)
          ? [{ title: label.slice(0, -suffix.length), detail: 'Есть билет', control: 'scene', fields: [id] }]
          : []);
      result = { status: 'page', page: 1, pages: 1, items, empty: 'У тебя пока нет билетов на сценки.' };
    }
    route.result = result;
  } catch {
    route.result = { status: 'offline' };
  } finally {
    route.loading = false;
    if (view === route) {
      drawResult(route);
      render();
      if (page > 1 || route.result?.pages > 1) get('control-data').scrollIntoView({ block: 'nearest' });
    }
  }
}

function commandResult(result, showImmediately = false) {
  if (result.status !== 'reveal' || !Number.isFinite(result.revealAt)) return;
  const notification = get('roll-result');
  const outcome = get('roll-outcome');
  const awards = get('roll-awards');
  const reel = get('roll-reel');
  clearTimeout(revealTimer);
  reelAnimation?.cancel();
  reel.hidden = true;
  awards.hidden = true;
  notification.hidden = false;
  const remaining = () => Math.max(0, result.revealAt - Date.now() - clockOffset);
  if (showImmediately) requestAnimationFrame(() =>
    notification.scrollIntoView({ block: 'nearest' }));
  const prizes = (result.awards ?? []).filter(prize => prize.name);
  const prizeValue = prize => (prize.golden ? 100 : 0) + (prize.rank ?? 0);
  const winner = prizes.reduce((best, prize) =>
    !best || prizeValue(prize) > prizeValue(best) ? prize : best, null);
  const finish = () => {
    if (prizes.length < 2) {
      if(prizes[0])outcome.replaceChildren(rarityIcon(prizes[0].rarity,prizes[0].rank,prizes[0].golden),document.createTextNode(prizes[0].name));else showReply(outcome,result.text);
    } else {
      outcome.textContent = 'Выпало предметов · ' + number.format(prizes.length);
      const counts = new Map();
      for (const prize of prizes) {
        const label=JSON.stringify([prize.name,prize.rarity,prize.rank,prize.golden]);
        counts.set(label,(counts.get(label)||0)+1)
      }
      awards.replaceChildren(...[...counts].map(([key,count])=>{
        const [name,rarity,rank,gold]=JSON.parse(key);
        const li=actionLabel('li','',name+(count>1?' ×'+count:''));
        li.prepend(rarityIcon(rarity,rank,gold));return li
      }));
      awards.hidden = false;
    }
    render();
    if (showImmediately) notification.scrollIntoView({ block: 'nearest' });
  };
  if (!remaining()) {
    finish();
    return;
  }
  const spinMs = 2450;
  const start = () => {
    outcome.textContent = 'Открываю…';
    const pool = (result.reel ?? []).filter(prize => prize.name);
    if (winner && pool.length && remaining() > 100 &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const track = get('roll-track');
      const card = prize => {
        const item = actionLabel('div', 'reel-item', '');
        item.dataset.rank = String(prize.golden ? 'gold' : prize.rank ?? 0);
        item.append(actionLabel('strong', '', prize.name), rarityIcon(prize.rarity,prize.rank,prize.golden));
        return item;
      };
      const slots = Array.from({ length: 27 }, () => card(pool[Math.floor(Math.random() * pool.length)]));
      const landed = card(winner);
      track.replaceChildren(...slots.slice(0, 23), landed, ...slots.slice(23));
      reel.hidden = false;
      requestAnimationFrame(() => {
        if (track.contains(landed) && !reel.hidden) {
          const distance = landed.offsetLeft + landed.offsetWidth / 2 - reel.clientWidth / 2;
          reelAnimation = track.animate(
            [{ transform: 'translateX(0)' }, { transform: 'translateX(' + -distance + 'px)' }],
            { duration: remaining(), easing: 'cubic-bezier(0.12, 0.76, 0.19, 1)', fill: 'forwards' },
          );
        }
      });
    }
    revealTimer = setTimeout(finish, remaining());
  };
  if (remaining() > spinMs) {
    outcome.textContent = 'Крутка в очереди…';
    revealTimer = setTimeout(start, remaining() - spinMs);
  } else start();
}

function showReply(target, message) {
  target.replaceChildren();
  const urls = /https:\/\/t\.me\/[A-Za-z0-9_]+(?:\?start=[A-Za-z0-9_-]+)?/g;
  let offset = 0;
  for (const match of message.matchAll(urls)) {
    target.append(message.slice(offset, match.index));
    const anchor = document.createElement('a');
    anchor.href = match[0];
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.textContent = match[0];
    target.append(anchor);
    offset = match.index + match[0].length;
  }
  target.append(message.slice(offset));
}

function notice(status, details) {
  const target = get('notice');
  target.hidden = !status;
  if (status === 'reply' && typeof details?.text === 'string') {
    showReply(target, details.text);
    return;
  }
  target.textContent = status === 'reveal' ? 'Карты открываются…'
    : status === 'half_balance_limit'
    ? 'Можно поставить до ' + number.format(details.maxStake) + ' ешек.'
    : messages[status] ?? (status ? 'Связь с Pulse прервалась. Попробуй снова.' : '');
}

function showConnection(text, retry = false) {
  get('connection').textContent = text;
  get('retry-connection').hidden = !retry;
}

async function refresh(pushed) {
  clearTimeout(sync);
  if (!opened || !playerVisible || document.hidden || busy) return;
  const current = ++fetchGeneration;
  if (!endpoint || !token) {
    state = null;
    showConnection(helper
      ? (!token ? 'Подключение…' : 'Ведущий ещё настраивает подключение.')
      : 'Подключение к Pulse…');
    render();
    return;
  }
  let connection = 'Pulse сейчас недоступен';
  try {
    const payload = pushed?.status ? pushed : await request('/state');
    if (current !== fetchGeneration || !opened || !playerVisible) return;
    state = payload.status === 'online' ? payload : null;
    if (payload.status === 'unauthorized') connection = 'Жду обновления сессии Twitch';
    if (state) {
      clockOffset = state.now - Date.now();
      const nextContext = JSON.stringify([state.linked, state.controlContext]);
      if (contextKey !== nextContext || controlsFailed && view.kind === 'home') {
        contextKey = nextContext;
        if (state.linked) loadControls();
      }
    }
  } catch {
    if (current !== fetchGeneration || !opened || !playerVisible) return;
    state = null;
  }
  showConnection(state ? 'На связи' : connection, !state);
  render();
  sync = setTimeout(refresh, state ? (pushed?.status ? 24000 : 6500) : 9000);
}

async function run(action, args, onSuccess) {
  if (busy || !state?.linked) return;
  fetchGeneration++;
  busy = true;
  const origin = view;
  render();
  notice('');
  try {
    const result = await request('/action', { action, ...args, requestId: newRequestId() });
    if (view === origin) {
      if (result.status !== 'reveal') notice(result.status, result);
      onSuccess?.(result.status, result);
    }
    if (result.status === 'reveal' && origin.flow?.name === 'rolls') {
      recentRoll = result;
      if (view.flow?.name === 'rolls') commandResult(result, view === origin);
    }
  } catch {
    if (view === origin) notice('unavailable');
  } finally {
    busy = false;
    refresh();
    render();
  }
}

function render() {
  const poll = state?.poll, coin = state?.coin;
  const linked = Boolean(state?.linked);
  const allowed = linked && !busy;
  const events = eventData();
  get('widget').classList.toggle('inner-page', view.kind !== 'home');
  get('identity').hidden = !state || linked;
  get('site-nav').hidden = !history.length || !linked;
  if (history.length) {
    get('site-back').textContent = '‹ ' + history.at(-1).view.title;
    get('site-location').textContent = view.title;
  }
  get('home').hidden = view.kind !== 'home';
  get('action-index').hidden = !linked;
  get('home-wallet').hidden = !linked ||
    (state?.balance == null && !state?.unlimited && get('quick-transfer').hidden);
  get('home-balance').textContent = balanceLabel();
  get('shop-heading').hidden = !linked || !view.shop;
  get('shop-balance').textContent = 'Баланс: ' + balanceLabel();
  const budget = get('shop-budget');
  budget.hidden = state?.unlimited || !Number.isFinite(state?.purchaseLimit) ||
    state.purchaseLimit === state.balance;
  budget.textContent = budget.hidden ? '' : 'На покупки до ' + number.format(state.purchaseLimit) + ' Е';
  for (const tab of ['designs', 'actions']) {
    get('shop-' + tab).setAttribute('aria-pressed', String(view.shop === tab));
  }
  get('live').hidden = view.kind !== 'event' || !linked;
  get('control-section').hidden = view.kind !== 'section' || !linked;
  get('control-detail').hidden = view.kind !== 'detail' || !linked;
  get('badge-screen').hidden = view.kind !== 'badges' || !linked;
  get('wallet').hidden = view.kind !== 'wallet' || !linked;
  get('wallet-mast').hidden = view.shop === 'designs';
  get('control-section-mast').hidden = view.shop === 'actions';
  const rolls = view.flow?.name === 'rolls';
  const exchange = view.kind === 'detail' && isExchange(view.control.id);
  const offer = rolls ? rollOffer(view) : view.kind === 'detail' ? offerStatus(view.control, view.fields[0]) : {};
  const price = get('control-price');
  price.hidden = !Number.isFinite(offer.price);
  price.textContent = price.hidden ? '' : priceLabel(offer.price) + (rolls && offer.price ? ' за крутку' : '');
  get('roll-quote').hidden = !rolls;
  if (rolls) {
    get('roll-balance').textContent = 'Твой баланс · ' + balanceLabel();
    get('roll-total').textContent = offer.total == null ? '' : 'Всего · ' + priceLabel(offer.total);
  }
  const quote = get('refund-quote');
  quote.hidden = !(exchange && view.fields[0]);
  if (!quote.hidden) {
    const refund = view.refund;
    quote.textContent = refund?.error ?? (refund
      ? 'Вернётся ' + number.format(refund.refund) + ' Е · копий ' + number.format(refund.count)
        + (refund.fits === false ? ' · не хватает места на балансе' : '')
      : 'Считаю возврат…');
  }
  const offerMessage = get('control-offer');
  offerMessage.hidden = !offer.blocked;
  offerMessage.textContent = offer.blocked ?? '';
  get('control-submit').disabled = !allowed || Boolean(view.loading) ||
    Boolean(offer.blocked) || (view.needsChoice && !view.fields[0]) ||
    (exchange && (!view.refund?.ticket || view.refund.fits === false)) ||
    (rolls && recentRoll?.revealAt > Date.now() + clockOffset);
  const timestamp = get('control-field-1');
  if (view.kind === 'detail' && view.control.id === 'dub' && timestamp) {
    timestamp.required = Boolean(view.fields[0] && view.fields[0] !== 'current');
  }
  get('control-alternate').disabled = get('control-submit').disabled;
  const crashOpen = view.kind === 'detail' && view.control.id === 'crash-bet';
  get('crash-funds').hidden = !crashOpen;
  if (crashOpen) {
    get('crash-balance').textContent = 'Твой баланс · ' + balanceLabel();
    get('crash-bank').textContent = 'Свободно в банке · ' +
      (Number.isFinite(state?.crash?.bank) ? number.format(state.crash.bank) + ' Е' : '—') +
      (state?.crash?.reserved > 0 ? ' · в ставках ' + number.format(state.crash.reserved) + ' Е' : '');
  }
  get('coin-balance').textContent = 'Твой баланс · ' + balanceLabel();
  if (view.kind === 'badges' && linked) renderBadges(allowed);
  drawLiveShortcuts(events);
  get('empty').hidden = Boolean(events[view.event]);
  get('poll').hidden = view.event !== 'poll' || !poll;
  if (poll) {
    get('poll-title').textContent = poll.title;
    get('poll-native').hidden = !poll.native;
    const choices = get('choices');
    const layout = JSON.stringify([poll.id, poll.options, poll.choice, poll.native, allowed]);
    if (layout !== choices.dataset.layout) {
      const selected = document.activeElement?.dataset.choice;
      choices.replaceChildren();
      choices.dataset.layout = layout;
      if (!poll.native) poll.options.forEach((label, choice) => {
        const control = button(label, () => run('vote', { round: poll.id, choice }));
        control.disabled = !allowed;
        control.dataset.choice = String(choice);
        control.setAttribute('aria-pressed', String(choice === poll.choice));
        choices.append(control);
        if (selected === control.dataset.choice) control.focus();
      });
    }
  }
  get('coin').hidden = view.event !== 'coin' || !coin?.enabled;
  const stake = get('stake');
  if (coin) {
    stake.min = String(coin.minimum);
    if (state.balance != null) stake.max = String(state.maxStake);
    else stake.removeAttribute('max');
    tick();
  }
  if (view.kind === 'section') {
    if (view.ownForecast && get('control-section-actions').dataset.forecast !==
        JSON.stringify(state?.myForecast ?? null)) drawActionSection();
    if (view.shop && get('control-section-actions').dataset.shopPricing !== shopPricing()) drawActionSection();
    const feature = get('section-feature');
    const key = JSON.stringify([view.group, coin?.enabled, Array.isArray(state?.owned), Array.isArray(state?.shop)]);
    if (feature.dataset.feature !== key) drawSectionFeature(view.group);
    const streak = feature.querySelector('.profile-streak');
    if (streak) renderProfileStreak(streak);
  }
  if (view.kind === 'wallet') {
    const rows = state?.[view.key] ?? [];
    const removals = availableGroups['Оформления']?.find(control => control.id === 'design-remove');
    const exchanges = availableGroups['Аукцион']?.find(control => control.id === 'redeem');
    const signature = JSON.stringify([rows, view.key, view.page, view.slot, allowed, shopPricing(),
      removals?.choices, exchanges?.choices]);
    if (signature !== lastRendered) {
      lastRendered = signature;
      drawWardrobeTools();
      renderDesigns(rows, allowed, removals, exchanges);
    }
  }
}

function renderDesigns(rows, allowed, removals, exchanges) {
  const shopping = view.key === 'shop';
  const categories = get('shop-categories');
  categories.hidden = !shopping || !rows.length;
  if (!categories.hidden) {
    const counts = new Map();
    for (const item of rows) {
      if (item.slot) counts.set(item.slot, (counts.get(item.slot) ?? 0) + 1);
    }
    if (view.slot && !counts.has(view.slot)) view.slot = null;
    const tabs = actionLabel('div', 'detail-tabs', '');
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', 'Тип оформления');
    for (const [slot, count] of [[null, rows.length], ...counts]) {
      const tab = button((slot ?? 'Все') + ' · ' + count, () => {
        view.slot = slot;
        view.page = 1;
        render();
        categories.querySelector('[aria-pressed="true"]')?.focus();
      });
      tab.setAttribute('aria-pressed', String((view.slot ?? null) === slot));
      tabs.append(tab);
    }
    categories.replaceChildren(tabs);
    if (view.slot) rows = rows.filter(item => item.slot === view.slot);
  }
  const pageSize = shopping ? 8 : 6;
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  view.page = Math.min(view.page, pages);
  const list = get('design-list');
  list.replaceChildren();
  drawPager('wallet-pager', view.page, pages, page => {
    view.page = page;
    render();
    get('contents').scrollTop = 0;
  });
  if (!rows.length) {
    const row = document.createElement('li');
    row.append(actionLabel('p', 'empty', shopping ? 'В магазине пока пусто.' : 'В инвентаре пока пусто.'));
    list.append(row);
    return;
  }
  const start = (view.page - 1) * pageSize;
  for (const item of rows.slice(start, start + pageSize)) {
    const row = document.createElement('li');
    const copy = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = item.name;
    const caption = document.createElement('small');
    caption.textContent = [item.slot, item.copies > 1 ? '×' + item.copies : '']
      .filter(Boolean).join(' · ');
    copy.append(rarityIcon(item.rarity),title, caption);
    if (item.description) {
      const details = actionLabel('details', 'design-description', '');
      details.append(actionLabel('summary', '', 'Описание'),
        actionLabel('p', '', item.description));
      copy.append(details);
    }
    const missing = shopping ? purchaseShortfall(item.price) : 0;
    if (missing) copy.append(actionLabel('small', 'shop-unavailable',
      'Не хватает ' + number.format(missing) + ' Е'));
    const slot = item.slotKey ?? Object.entries(removals?.choices ?? {})
      .find(([, label]) => label === item.name + ' · ' + item.slot)?.[0];
    const remove = !shopping && item.equipped && slot && removals;
    const control = button(
      shopping ? (item.price === 0 ? 'Забрать' : 'Купить · ' + priceLabel(item.price))
        : item.equipped ? (remove ? 'Снять' : 'Надето') : 'Надеть',
      () => remove ? run('command', { control: 'design-remove', fields: [slot] })
        : run(shopping ? 'buy' : 'equip', { design: item.id, price: item.price }),
    );
    control.disabled = !allowed || (item.equipped && !remove) || Boolean(missing);
    const actions = actionLabel('div', 'design-actions', '');
    actions.append(control);
    if (!shopping && item.copies > 1 && Object.hasOwn(exchanges?.choices ?? {}, item.id)) {
      const exchange = button('Обменять дубли', () => openControl(exchanges, 'Аукцион', {
        title: item.name, fields: [item.id],
      }));
      exchange.disabled = !allowed;
      actions.append(exchange);
    }
    row.append(copy, actions);
    list.append(row);
  }
}

function tick() {
  const coin = state?.coin;
  if (!opened || !playerVisible || document.hidden || !coin?.enabled) return;
  const now = Date.now() + clockOffset;
  const remaining = coin.round?.closesAt - now;
  const seconds = Math.ceil(Math.max(0, remaining) / 1000);
  get('bet').querySelector('button').disabled = !state.linked || busy || coin.joined
    || (!!coin.round && (coin.round.phase !== 'betting' || remaining <= 0));
  get('coin-clock').textContent = remaining > 0
    ? Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
    : '';
  get('coin-status').textContent = coin.round
    ? remaining <= 0 ? 'Монетка в воздухе…' : coin.joined ? 'Твоя ставка уже принята.' : 'Приём ставок открыт.'
    : coin.result?.showUntil > now
      ? 'Выпал' + (coin.result.side === 0 ? ' орёл.' : 'а решка.')
      : 'Первая ставка запускает раунд.';
}

function setOpen(value) {
  opened = value;
  get('widget').hidden = !value;
  get('launch').hidden = value;
  get('launch').setAttribute('aria-expanded', String(value));
  if (value) {
    if (!mobile) get('close').focus();
    refresh();
  } else {
    clearTimeout(sync);
    fetchGeneration++;
    get('launch').focus();
  }
}

get('launch').onclick = () => setOpen(true);
get('close').onclick = () => setOpen(false);
get('retry-connection').onclick = () => {
  showConnection('Подключение…');
  refresh();
};
get('link').onclick = () => helper?.actions.requestIdShare();
get('site-back').onclick = goBack;
get('retry-controls').onclick = loadControls;
get('shop-designs').onclick = () => switchShopTab('designs');
get('shop-actions').onclick = () => parent.postMessage({wardrobe:'orders'},location.origin);
for (const [formId, control] of [['story-answer', 'forest-line'], ['run-story-answer', 'run-story']]) {
  const form = get(formId);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const input = form.querySelector('input');
    const text = input.value.trim();
    const key = form.dataset.prompt;
    if (!key || !text) return;
    run('command', { control, fields: [text], catalogKey: key }, (status, result) => {
      if (status === 'reply' && ['Фраза принята.', 'Предложение принято.'].includes(result.text) &&
          form.dataset.prompt === key && input.value.trim() === text) input.value = '';
    });
  });
}
get('control-form').addEventListener('submit', (event) => {
  event.preventDefault();
  if (view.kind !== 'detail' || (view.needsChoice && !view.fields[0])) return;
  const route = view;
  const rolls = route.flow?.name === 'rolls';
  const offer = rolls ? rollOffer(route) : offerStatus(route.control, route.fields[0]);
  if (offer.blocked || (rolls && recentRoll?.revealAt > Date.now() + clockOffset)) return;
  const exchange = isExchange(route.control.id);
  if (exchange && (!route.refund?.ticket || route.refund.fits === false)) return;
  if (isReadControl(route.control.id)) {
    requestControl(route, 1);
    render();
    return;
  }
  const fields = route.control.id === 'forecast-open'
    ? route.fields.map(value => value.trim())
    : route.control.fields.map((_, index) => (route.fields[index] ?? '').trim());
  if (route.control.id === 'forecast-open') {
    const outcomes = fields.slice(1).map(value => value.toLocaleLowerCase('ru-RU')
      .replaceAll('ё', 'е').replace(/\s+/g, ' '));
    if (fields.some(value => !value) || new Set(outcomes).size !== outcomes.length) {
      notice('reply', { text: 'Заполни вопрос и укажи разные исходы.' });
      return;
    }
    if (!route.control.choiceLimit && fields.length === 3) fields.push('');
  }
  const operation = event.submitter?.dataset.control || route.control.id;
  run('command', {
    control: operation, fields,
    catalogKey: exchange ? route.refund.ticket : route.catalogKey,
    ...((rolls || operation === 'scene') && { price: offer.price }),
  }, exchange ? () => updateRefundQuote(route, true) : undefined);
});

get('guess').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = get('answer');
  if (!input.value.trim() || !state?.quiz) return;
  run('guess', { answer: input.value.trim(), round: state.quiz.id }, (result) => {
    if (result === 'answered') input.value = '';
  });
});
get('bet').addEventListener('submit', (event) => {
  event.preventDefault();
  const stake = get('stake').valueAsNumber;
  if (!Number.isSafeInteger(stake) || !state?.coin) return;
  const side = Number(event.target.querySelector('input[name="side"]:checked').value);
  run('coin', { side, stake, round: state.coin.round?.id }, (result) => {
    if (result === 'accepted') get('stake').value = '';
  });
});
document.addEventListener('visibilitychange', refresh);
window.addEventListener('online', refresh);
window.addEventListener('pageshow', refresh);
document.addEventListener('keydown', (event) => {
  if (opened && !mobile && event.key === 'Escape') {
    if (history.length) goBack();
    else setOpen(false);
    event.stopPropagation();
  }
});
setInterval(tick, 300);
if (mobile) {
  document.body.classList.add('mobile');
  setOpen(true);
}

window.addEventListener('message', e=>{
  if(e.origin!==location.origin||e.source!==parent)return;
  if(e.data?.update && token){refresh(e.data.update);return}
  if(!e.data?.session)return;
  token=e.data.session;
  refresh();
});
parent.postMessage({ready:true},location.origin);

for(const b of document.querySelectorAll('#wardrobe-shortcuts button'))b.onclick=()=>parent.postMessage({wardrobe:b.dataset.open},location.origin);
