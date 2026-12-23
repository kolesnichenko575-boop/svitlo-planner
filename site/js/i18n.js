// Page words in English and Ukrainian. The plan's numbers come from planner-core;
// only the words around them change. The agent keeps answering in the visitor's language.

const EN = {
  title: "Svitlo Planner",
  tagline: "Plan your day around scheduled power outages: how long your battery lasts, and when to run the kettle.",
  langButton: "Українською",
  offlineReady: "Saved on this device: the page opens and plans with no internet.",
  offlineNow: "No internet now. The plan still works from what you saved.",
  kyivTime: "Kyiv time",
  addTimes: "Add your outage times to see your plan.",
  editTimes: "Edit outage times",
  planHeading: "Your plan for the next 24 hours",
  chartLabel: "Battery charge, hour by hour",
  legendOn: "power on",
  legendOff: "outage, bar height is battery charge",
  now: "now",
  tomorrowWord: "tomorrow",
  today: "today",
  tomorrow: "tomorrow",
  Today: "Today",
  Tomorrow: "Tomorrow",
  lastsLeft: (p) => `lasts, ${p} % left`,
  runsOutAt: (t) => `runs out at ${t}`,
  noOutagesAhead: "No outages ahead in the next 24 hours.",
  loadLine: (w, src) => `Load during outages: ${w} W on average (${src === "owner" ? "measured by the author on a real outage" : src === "measured" ? "measured from your last outage" : "from your device list"}).`,
  clippedNote: (to) => ` (the chart shows it until ${to}, the end of the 24-hour view)`,
  adviceReserve: (o, reserve) => `The battery reaches the ${reserve} % reserve at ${o.runsOutAt} ${o.dayWord}. Keep the load under ${o.maxSteadyLoadW} W to last until ${o.to}.`,
  adviceHeavy: (name, w, wins) => `Run ${name} (${w} W) while the power is on: ${wins}.`,
  adviceHeavyNone: (name, w) => `${name} (${w} W) has no grid window of an hour or more in this period.`,
  or: " or ",
  vNone: "No outages in the next 24 hours.",
  vNoneDetail: (c) => `${c} Add outage times below if your power company announced any.`,
  vCharge: (p) => `Battery now ${p} %.`,
  vNext: (o) => `Next outage ${o.dayWord} ${o.from}–${o.clipped ? o.scheduledTo : o.to}.`,
  vBad: (o) => `Battery runs out ${o.dayWord} at ${o.runsOutAt}.`,
  vBadDetail: (next, o) => `${next} Keep the load under ${o.maxSteadyLoadW} W to last until ${o.to}.`,
  vGood: (n) => `Battery lasts through ${n === 1 ? "the outage" : n === 2 ? "both outages" : `all ${n} outages`}.`,
  vGoodDetail: (next, low, c) => `${next} Lowest charge ${low} %. ${c}`,
  outagesHeading: "Outage schedule",
  outagesHint: "Copy the times from your power company's post or picture. Tap a time to change it.",
  outagesAria: "Outages for today and tomorrow",
  addOutage: "+ Add outage",
  exampleBanner: "You are looking at the author's real home in Odesa: DTEK group 3.2, a 5.12 kWh battery, about 4 hours without power a day. The outage times are an example, not today's schedule.",
  quickPaste: "Paste today's outage post",
  quickExample: "Show the author's example again",
  sourceLink: "source code",
  madeIn: "Made in Odesa",
  pageTitle: "Svitlo Planner — get through power outages",
  aGreeting: "Tell me your battery, your devices and your outage schedule, and I will plan your day: how long the battery lasts, what to switch off, and when to run the kettle or the washing machine.",
  aNeedsKey: "Assistant needs your AI provider key. Add it in AI model settings below.",
  aConnected: "Assistant connected to this page.",
  aFailed: "The assistant could not load. You can still use the page directly.",
  aLoading: "Loading the assistant…",
  aConnecting: "Connecting the assistant…",
  aRetry: "Try again",
  aTech: "Technical details",
  undoText: "The assistant changed your plan.",
  undoBtn: "Undo",
  calcSummary: "How this is calculated",
  calcIntro: "Plain code on your device makes every number here. The assistant never does the maths: it only fills in the page and explains.",
  calcOutage: "Outage", calcHours: "Hours", calcStart: "Charge at start", calcNeed: "Wh used", calcResult: "Result",
  calcNote: (cap, res, ch, eff) => `Battery ${cap} Wh, reserve ${res} %, recharges from the grid at up to ${ch} W between outages, inverter efficiency ${eff} %. Wh used = load W × hours ÷ efficiency. The charge at the start of each outage already includes that recharge.`,
  srcExample: "Example times from the author's home (group 3.2), not today's schedule.",
  srcPost: (g, at) => `From the post you pasted, group ${g || "?"}, at ${at || "?"} (Kyiv). You can still edit the times below.`,
  srcAssistant: (at) => `Set by the assistant at ${at || "?"} (Kyiv) from what you told it. Check them below, or press Undo.`,
  noAiTitle: "The AI model is busy right now, so here is your plan from the page's own calculation (no AI):",
  noAiKeyTitle: "No AI is connected yet, and you don't need one for the plan. Here it is, from the page's own calculation:",
  noAiHint: "Change the battery or outage times on the page and this plan updates at once. Try the assistant again in a minute, or connect another AI provider in the settings below.",
  pasteSummary: "Paste a schedule post",
  pasteLabel: "Paste the text, for example: Group 3.2: 08:00–11:30, 18:00–22:00",
  pasteFor: "For",
  pasteGroup: "Your group",
  pasteGroups: (gs) => ` Groups in this post: ${gs.join(", ")}.`,
  pasteApply: "Use these times",
  pasteNone: "No times found. Write them like 08:00–11:30, 18:00–22:00.",
  pasteSet: (n, day) => `Set ${n} outage${n > 1 ? "s" : ""} for ${day ? "tomorrow" : "today"}. Check them below.`,
  groupLabel: "Odesa: your DTEK group",
  groupUse: "Load my group",
  chooseGroup: "Choose your group",
  sampleNote: "Example data, not a real schedule. ",
  dtekUpdate: (t) => `DTEK update: ${t || "time not given"}.`,
  fromPublished: (g) => `From the published schedule, group ${g}. You can still edit the times below.`,
  byHand: "Entered by hand.",
  dayAria: "Day", offAria: "Power off at", onAria: "Power back at", removeAria: "Remove this outage",
  batteryHeading: "Your battery",
  capacity: "Capacity, Wh",
  chargeNow: "Charge now, %",
  reserve: "Keep in reserve, %",
  chargePower: "Charging power from the grid, W",
  idle: "Inverter's own use, W",
  update: "Update",
  calHeading: "Learn from your last outage",
  calHint: "The most honest number is the one your home really used. Enter your last outage and the charge before and after; the site works out your real average load, inverter included.",
  calStart: "Charge when power went off, %",
  calEnd: "Charge when power came back, %",
  calFrom: "Power off at", calTo: "Power back at",
  calApply: "Use my real load",
  calOff: "Use the device list instead",
  calResult: (w, wh, h) => `Your home used ${wh} Wh in ${h} h: about ${w} W on average. The plan now uses this number.`,
  calUsing: (w) => `The plan uses your measured load: ${w} W.`,
  calOwner: (w) => `Example: the author's home in Odesa (5.12 kWh LiFePO4, 6 kW inverter, DTEK group 3.2). A usual day there: about 4 hours without power, 2.5–3 kWh from the battery, so about ${w} W on average. Enter your own outage above to replace it.`,
  devicesHeading: "What stays on during outages",
  devicesHint: "Devices of 1000 W or more count as heavy: the plan moves them to the hours with power.",
  devName: "Device", devWatts: "Watts", devHours: "Hours a day",
  addDevice: "+ Add device",
  removeDevice: "Remove",
  saveDevices: "Save devices",
  devicesSaved: "Saved.",
  limitsHeading: "What this site can't do",
  limits: [
    "It doesn't know your outage times by itself. You enter them, paste your power company's post, or load an Odesa group from the schedule file.",
    "The Odesa schedule shown now is example data. Live DTEK reading is switched off: DTEK's robots.txt does not allow automated readers.",
    "It reads text, not pictures of schedules.",
    "Battery times are estimates. Real batteries lose some charge to heat, age and cold. Learning from your last outage makes them closer.",
    "It never switches anything in your home on or off.",
  ],
  askHeading: "Ask Svitlo Planner",
  askIntro: "Tell the assistant your battery, devices and outage times in your own words, in any language. It fills in the page and explains your plan.",
  askNote: "Your messages and this page's data go to the LLM provider you choose in the settings below. Nothing else leaves your browser.",
  askStatus: "The assistant loads only when you open it, to save mobile data (about 2 MB). The page above works without it.",
  chartSourcePrefix: "Where the outage times come from:",
  aDemo: "Watch a demo (no AI key needed)",
  aDemoHint: "The demo asks one fixed question. The agent hand-off, the change on the page and every number are real; only the assistant's words are scripted.",
  askOpen: "Open the assistant",
  peersHeading: "Other sites can ask Svitlo Planner",
  peersText: "Any agentic website can call Svitlo Planner's runtime estimate and its schedule-post reader through its action bridge, with no visitor data shared. Examples: the Power Corner demo shop asks it how long a power station would last, and Off-Grid Planner (offgrid.mddatatools.com, for vans, boats and cabins) asks it about a single night on one battery.",
};

const UK = {
  title: "Svitlo Planner",
  tagline: "План дня під графіки відключень: на скільки вистачить батареї і коли вмикати чайник.",
  langButton: "English",
  offlineReady: "Збережено на цьому пристрої: сторінка відкривається і рахує без інтернету.",
  offlineNow: "Зараз немає інтернету. План працює з того, що ви зберегли.",
  kyivTime: "за Києвом",
  addTimes: "Додайте години відключень, щоб побачити план.",
  editTimes: "Змінити години відключень",
  planHeading: "Ваш план на 24 години",
  chartLabel: "Заряд батареї по годинах",
  legendOn: "світло є",
  legendOff: "відключення, висота стовпчика — заряд",
  now: "зараз",
  tomorrowWord: "завтра",
  today: "сьогодні",
  tomorrow: "завтра",
  Today: "Сьогодні",
  Tomorrow: "Завтра",
  lastsLeft: (p) => `вистачить, залишиться ${p} %`,
  runsOutAt: (t) => `сяде о ${t}`,
  noOutagesAhead: "У найближчі 24 години відключень немає.",
  loadLine: (w, src) => `Навантаження під час відключень: у середньому ${w} Вт (${src === "owner" ? "виміряно автором на справжньому відключенні" : src === "measured" ? "виміряно з вашого останнього відключення" : "за списком приладів"}).`,
  clippedNote: (to) => ` (на графіку до ${to}, кінець 24 годин)`,
  adviceReserve: (o, reserve) => `Батарея дійде до резерву ${reserve} % о ${o.runsOutAt} ${o.dayWord}. Тримайте навантаження до ${o.maxSteadyLoadW} Вт, щоб дотягнути до ${o.to}.`,
  adviceHeavy: (name, w, wins) => `${name} (${w} Вт) вмикайте, коли є світло: ${wins}.`,
  adviceHeavyNone: (name, w) => `Для «${name}» (${w} Вт) у цей період немає проміжку зі світлом від години.`,
  or: " або ",
  vNone: "У найближчі 24 години відключень немає.",
  vNoneDetail: (c) => `${c} Додайте години нижче, якщо обленерго оголосило відключення.`,
  vCharge: (p) => `Зараз заряд ${p} %.`,
  vNext: (o) => `Наступне відключення ${o.dayWord} ${o.from}–${o.clipped ? o.scheduledTo : o.to}.`,
  vBad: (o) => `Батарея сяде ${o.dayWord} о ${o.runsOutAt}.`,
  vBadDetail: (next, o) => `${next} Тримайте навантаження до ${o.maxSteadyLoadW} Вт, щоб дотягнути до ${o.to}.`,
  vGood: (n) => `Батареї вистачить на ${n === 1 ? "відключення" : n === 2 ? "обидва відключення" : `всі ${n} ${(n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) ? "відключення" : "відключень"}`}.`,
  vGoodDetail: (next, low, c) => `${next} Найнижчий заряд ${low} %. ${c}`,
  outagesHeading: "Графік відключень",
  outagesHint: "Перепишіть години з поста або картинки обленерго. Натисніть на час, щоб змінити.",
  outagesAria: "Відключення сьогодні і завтра",
  addOutage: "+ Додати відключення",
  exampleBanner: "Це справжній дім автора в Одесі: група ДТЕК 3.2, батарея 5,12 кВт·год, близько 4 годин без світла на день. Час відключень тут — приклад, а не сьогоднішній графік.",
  quickPaste: "Вставити сьогоднішній пост із графіком",
  quickExample: "Показати приклад автора знову",
  sourceLink: "вихідний код",
  madeIn: "Зроблено в Одесі",
  pageTitle: "Svitlo Planner — переживіть відключення світла",
  aGreeting: "Розкажіть про батарею, прилади і графік відключень, і я спланую ваш день: на скільки вистачить батареї, що вимкнути і коли вмикати чайник чи пральну машину.",
  aNeedsKey: "Помічнику потрібен ключ вашого постачальника ШІ. Додайте його в налаштуваннях моделі ШІ нижче.",
  aConnected: "Помічник підключений до цієї сторінки.",
  aFailed: "Помічник не завантажився. Сторінкою можна користуватися і без нього.",
  aLoading: "Завантажую помічника…",
  aConnecting: "Підключаю помічника…",
  aRetry: "Спробувати ще раз",
  aTech: "Технічні подробиці",
  undoText: "Помічник змінив ваш план.",
  undoBtn: "Скасувати",
  calcSummary: "Як це пораховано",
  calcIntro: "Кожну цифру тут рахує звичайний код на вашому пристрої. Помічник нічого не рахує: він лише заповнює сторінку і пояснює.",
  calcOutage: "Відключення", calcHours: "Годин", calcStart: "Заряд на початку", calcNeed: "Вт·год", calcResult: "Результат",
  calcNote: (cap, res, ch, eff) => `Батарея ${cap} Вт·год, резерв ${res} %, між відключеннями заряджається від мережі до ${ch} Вт, ККД інвертора ${eff} %. Вт·год = навантаження Вт × години ÷ ККД. Заряд на початку кожного відключення вже враховує цей заряд.`,
  srcExample: "Приклад: години з дому автора (черга 3.2), не сьогоднішній графік.",
  srcPost: (g, at) => `З вставленого поста, черга ${g || "?"}, о ${at || "?"} (за Києвом). Години нижче можна змінити.`,
  srcAssistant: (at) => `Встановив помічник о ${at || "?"} (за Києвом) з ваших слів. Перевірте нижче або натисніть «Скасувати».`,
  noAiTitle: "Модель ШІ зараз зайнята, тому ось ваш план з розрахунку самої сторінки (без ШІ):",
  noAiKeyTitle: "ШІ ще не підключено, але для плану він не потрібен. Ось план з розрахунку самої сторінки:",
  noAiHint: "Змініть батарею чи години відключень на сторінці, і план одразу оновиться. Спробуйте помічника ще раз за хвилину або підключіть іншого постачальника ШІ в налаштуваннях нижче.",
  pasteSummary: "Вставити пост із графіком",
  pasteLabel: "Вставте текст, наприклад: Черга 3.2: 08:00–11:30, 18:00–22:00",
  pasteFor: "На",
  pasteGroup: "Ваша черга",
  pasteGroups: (gs) => ` Черги в цьому пості: ${gs.join(", ")}.`,
  pasteApply: "Взяти ці години",
  pasteNone: "Години не знайдено. Напишіть так: 08:00–11:30, 18:00–22:00.",
  pasteSet: (n, day) => `Додано відключень: ${n}, на ${day ? "завтра" : "сьогодні"}. Перевірте нижче.`,
  groupLabel: "Одеса: ваша черга ДТЕК",
  groupUse: "Взяти мою чергу",
  chooseGroup: "Оберіть чергу",
  sampleNote: "Приклад, не справжній графік. ",
  dtekUpdate: (t) => `Оновлення ДТЕК: ${t || "час не вказано"}.`,
  fromPublished: (g) => `З опублікованого графіка, черга ${g}. Години нижче можна змінити.`,
  byHand: "Введено вручну.",
  dayAria: "День", offAria: "Світло вимкнуть о", onAria: "Світло дадуть о", removeAria: "Видалити це відключення",
  batteryHeading: "Ваша батарея",
  capacity: "Ємність, Вт·год",
  chargeNow: "Заряд зараз, %",
  reserve: "Залишати в резерві, %",
  chargePower: "Потужність заряду від мережі, Вт",
  idle: "Власне споживання інвертора, Вт",
  update: "Оновити",
  calHeading: "Порахувати за останнім відключенням",
  calHint: "Найчесніша цифра — та, яку ваш дім справді спожив. Вкажіть останнє відключення і заряд до і після: сайт порахує ваше справжнє середнє навантаження разом з інвертором.",
  calStart: "Заряд, коли вимкнули світло, %",
  calEnd: "Заряд, коли дали світло, %",
  calFrom: "Вимкнули о", calTo: "Дали о",
  calApply: "Рахувати за моїм справжнім навантаженням",
  calOff: "Рахувати за списком приладів",
  calResult: (w, wh, h) => `Дім спожив ${wh} Вт·год за ${h} год: у середньому близько ${w} Вт. Тепер план рахує за цією цифрою.`,
  calUsing: (w) => `План рахує за вашим виміряним навантаженням: ${w} Вт.`,
  calOwner: (w) => `Приклад: дім автора в Одесі (LiFePO4 5,12 кВт·год, інвертор 6 кВт, черга ДТЕК 3.2). Звичайний день: близько 4 годин без світла, 2,5–3 кВт·год з батареї, тобто в середньому близько ${w} Вт. Введіть своє відключення вище, щоб замінити.`,
  devicesHeading: "Що працює під час відключень",
  devicesHint: "Прилади від 1000 Вт — важкі: план переносить їх на години зі світлом.",
  devName: "Прилад", devWatts: "Вт", devHours: "Годин на добу",
  addDevice: "+ Додати прилад",
  removeDevice: "Видалити",
  saveDevices: "Зберегти прилади",
  devicesSaved: "Збережено.",
  limitsHeading: "Чого цей сайт не вміє",
  limits: [
    "Він сам не знає ваших годин відключень. Ви вводите їх, вставляєте пост обленерго або берете чергу Одеси з файлу графіків.",
    "Графік Одеси зараз — приклад. Автоматичне читання ДТЕК вимкнене: robots.txt ДТЕК забороняє автоматичне читання сайту.",
    "Він читає текст, а не картинки графіків.",
    "Час роботи батареї — оцінка. Справжні батареї втрачають заряд на тепло, вік і холод. Розрахунок за останнім відключенням робить оцінку точнішою.",
    "Він ніколи нічого не вмикає і не вимикає у вас вдома.",
  ],
  askHeading: "Запитати Svitlo Planner",
  askIntro: "Розкажіть помічнику своїми словами, будь-якою мовою, про батарею, прилади і години відключень. Він заповнить сторінку і пояснить план.",
  askNote: "Ваші повідомлення і дані цієї сторінки йдуть до постачальника ШІ, якого ви оберете в налаштуваннях нижче. Більше нічого не залишає браузер.",
  askStatus: "Помічник завантажується лише коли ви його відкриєте, щоб берегти мобільний трафік (близько 2 МБ). Сторінка вище працює без нього.",
  chartSourcePrefix: "Звідки години відключень:",
  aDemo: "Подивитися демо (без ключа ШІ)",
  aDemoHint: "Демо ставить одне готове питання. Передача між агентами, зміна на сторінці й усі цифри справжні; заздалегідь написані лише слова помічника.",
  askOpen: "Відкрити помічника",
  peersHeading: "Інші сайти можуть питати Svitlo Planner",
  peersText: "Будь-який агентний сайт може викликати розрахунок часу роботи і читання постів із графіками через міст дій, без даних відвідувача. Приклади: демо-магазин Power Corner питає, на скільки вистачить зарядної станції, а Off-Grid Planner (offgrid.mddatatools.com, для кемперів, човнів і дач) питає про одну ніч на одній батареї.",
};

export const DICTS = { en: EN, uk: UK };

// The example's device names, shown in the page's language. A visitor's own names are kept as typed.
const DEVICE_UK = {
  "Wi-Fi router": "Wi-Fi роутер", "Fridge": "Холодильник", "Laptop": "Ноутбук", "LED lights": "LED-світло",
  "Phone chargers": "Зарядки телефонів", "Gas boiler pump": "Насос газового котла", "Electric kettle": "Електрочайник",
  "Washing machine": "Пральна машина",
};
export function deviceName(name) { return current === "uk" ? (DEVICE_UK[name] ?? name) : name; }

const KEY = "svitlo.lang";

export function pickLang(saved, navLangs = []) {
  if (saved === "en" || saved === "uk") return saved;
  return navLangs.some((l) => /^(uk|ru)\b/i.test(String(l))) ? "uk" : "en";
}

let current = "en";
export function initLang() {
  let saved = null;
  try { saved = globalThis.localStorage?.getItem(KEY); } catch { /* storage off */ }
  // A link can choose the language: ?lang=en or ?lang=uk wins over what was saved.
  try {
    const q = new URLSearchParams(globalThis.location?.search ?? "").get("lang");
    if (q === "en" || q === "uk") { saved = q; globalThis.localStorage?.setItem(KEY, q); }
  } catch { /* no location */ }
  current = pickLang(saved, globalThis.navigator?.languages ?? []);
  return current;
}
export function setLang(lang) {
  current = lang === "uk" ? "uk" : "en";
  try { globalThis.localStorage?.setItem(KEY, current); } catch { /* storage off */ }
  return current;
}
export function lang() { return current; }

/** A word or a phrase function from the current dictionary, falling back to English. */
export function t(key, ...args) {
  const v = DICTS[current][key] ?? EN[key];
  return typeof v === "function" ? v(...args) : v;
}

/** Fill every [data-i18n] element's text (and [data-i18n-aria] labels) in the page. */
export function applyStatic(doc = globalThis.document) {
  if (!doc) return;
  doc.documentElement.lang = current;
  doc.title = t("pageTitle");
  doc.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  doc.querySelectorAll("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
  const lim = doc.getElementById("limits-list");
  if (lim) lim.innerHTML = t("limits").map((x) => `<li>${x}</li>`).join("");
}

// Messages from the planner core stay in English (agents read them too).
// On the page they are shown in the visitor's language.
const REASON_UK = [
  [/^Battery capacity must be between 1 and 100000 Wh\.$/, () => "Ємність батареї має бути від 1 до 100000 Вт·год."],
  [/^Charge level must be 0–100 %\.$/, () => "Заряд має бути 0–100 %."],
  [/^Reserve must be 0–99 %\.$/, () => "Резерв має бути 0–99 %."],
  [/^Charging power must be 0–50000 W\.$/, () => "Потужність заряду має бути 0–50000 Вт."],
  [/^Efficiency must be between 0\.5 and 1\.$/, () => "ККД має бути від 0,5 до 1."],
  [/^Inverter self-use must be 0–500 W\.$/, () => "Власне споживання інвертора має бути 0–500 Вт."],
  [/^Measured load must be 1–20000 W\.$/, () => "Виміряне навантаження має бути 1–20000 Вт."],
  [/^Set the battery capacity first\.$/, () => "Спершу вкажіть ємність батареї."],
  [/^Charge levels must be 0–100 %\.$/, () => "Заряд має бути 0–100 %."],
  [/^The charge at the end must be lower than at the start\.$/, () => "Заряд у кінці має бути меншим, ніж на початку."],
  [/^The outage must last between a few minutes and 48 hours\.$/, () => "Відключення має тривати від кількох хвилин до 48 годин."],
  [/^Give the times like 18:00 and 22:00\.$/, () => "Вкажіть час так: 18:00 і 22:00."],
  [/^Give the device a name\.$/, () => "Вкажіть назву приладу."],
  [/^(.+): power must be 1–10000 W\.$/, (m) => `${deviceName(m[1])}: потужність має бути 1–10000 Вт.`],
  [/^(.+): hours per day must be above 0 and at most 24\.$/, (m) => `${deviceName(m[1])}: годин на добу — більше 0 і не більше 24.`],
  [/^Give a list of at most 30 devices\.$/, () => "Не більше 30 приладів у списку."],
  [/^Outages must be a list\.$/, () => "Відключення мають бути списком."],
  [/^At most 24 outage windows\.$/, () => "Не більше 24 відключень."],
  [/^Day must be 0 \(today\) or 1 \(tomorrow\)\.$/, () => "День має бути 0 (сьогодні) або 1 (завтра)."],
  [/^Times must look like 08:00, got (.*)\.$/, (m) => `Час має бути у форматі 08:00, а вказано ${m[1]}.`],
  [/^Outage (.*) has no length\.$/, (m) => `Відключення ${m[1]} не має тривалості.`],
  [/^Row (\d+): pick both times\.$/, (m) => `Рядок ${m[1]}: оберіть обидва часи.`],
  [/^Row (\d+): the outage has no length\.$/, (m) => `Рядок ${m[1]}: відключення не має тривалості.`],
  [/^No times found\..*$/, () => "Години не знайдено. Напишіть так: 08:00–11:30, 18:00–22:00."],
  [/^The post lists several groups \((.*)\)\. Say which one is yours\.$/, (m) => `У пості кілька черг (${m[1]}). Вкажіть свою.`],
  [/^Group (.+) is not in this post\. It lists: (.*)\.$/, (m) => `Черги ${m[1]} немає в цьому пості. Є: ${m[2]}.`],
  [/^Group (.+) is named, but no times were found for it\.$/, (m) => `Чергу ${m[1]} названо, але годин для неї не знайдено.`],
  [/^No published schedule is loaded\..*$/, () => "Опублікований графік не завантажено. Введіть години відключень вручну."],
  [/^The published schedule has no data for (.+)\. Enter today's outage times by hand\.$/, (m) => `В опублікованому графіку немає даних на ${m[1]}. Введіть сьогоднішні години вручну.`],
  [/^Group (.+) is not in the published schedule\. Groups: (.*)\.$/, (m) => `Черги ${m[1]} немає в опублікованому графіку. Є черги: ${m[2]}.`],
  [/^"(.+)" is not a group name like 3\.1\.$/, (m) => `«${m[1]}» — не схоже на номер черги (наприклад, 3.1).`],
];
export function trReason(msg) {
  const text = String(msg ?? "");
  if (current !== "uk") return text;
  for (const [re, f] of REASON_UK) { const m = text.match(re); if (m) return f(m); }
  return text;
}
