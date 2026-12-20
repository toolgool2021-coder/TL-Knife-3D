import { collection, loadout, firearms, extras } from "./catalog.js";
import { maps } from "./arenas.js";
export const $ = (id) => document.getElementById(id);
const defaults = {
  forward: "KeyW",
  back: "KeyS",
  left: "KeyA",
  right: "KeyD",
  jump: "Space",
  walk: "ShiftLeft",
  duck: "ControlLeft",
  run: "CapsLock",
  inspect: "KeyF",
  trick: "KeyQ",
  slow: "KeyZ",
  switch: "KeyE",
  reload: "KeyR",
  use: "KeyG",
  drop: "KeyX",
  bomb: "KeyT",
  throw: "KeyV",
  shop: "KeyB",
  inventory: "KeyI",
  pause: "Escape",
};
for (let i = 1; i <= 4; i++) defaults["slot" + i] = "Digit" + i;
const titles = {
  forward: "Вперёд",
  back: "Назад",
  left: "Влево",
  right: "Вправо",
  jump: "Прыжок",
  walk: "Шаг",
  duck: "Присед",
  run: "Бег",
  inspect: "Осмотр",
  trick: "Трюк",
  slow: "Замедление времени",
  switch: "Оружие / нож",
  reload: "Перезарядка",
  use: "Подбор / действие",
  drop: "Выбросить предмет",
  bomb: "Передать бомбу",
  throw: "Бросить гранату",
  slot1: "Основное оружие",
  slot2: "Пистолет",
  slot3: "Нож",
  slot4: "Сменить гранату",
  shop: "Магазин",
  inventory: "Коллекция",
  pause: "Пауза",
};
export const mobile = matchMedia("(pointer:coarse)").matches;
let saved = {};
try {
  saved = JSON.parse(localStorage.getItem("tl-studio-1")) || {};
} catch {}
export const settings = {
  quality: mobile ? "low" : "high",
  fov: mobile ? 87 : 77,
  weaponFov: mobile ? 61 : 54,
  sensitivity: 100,
  button: 51,
  floating: true,
  autoSprint: true,
  lookButtons: ["shoot", "aim", "jump"],
  toggles: ["aim"],
  hud: {},
  sizes: {},
  spread: 0,
  motion: !matchMedia("(prefers-reduced-motion: reduce)").matches,
  mode: "waves",
  map: "dust",
  shake: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 35,
  minutes: 6,
  slowRate: 35,
  recoil: 45,
  patrols: true,
  solar: true,
  audio: true,
  ...saved.settings,
};
if (!Object.hasOwn(maps, settings.map)) settings.map = "dust";
export const bindings = { ...defaults };
for (const key of Object.keys(defaults)) {
  const code = saved.bindings?.[key];
  if (!code) continue;
  const conflict = Object.keys(bindings).find((k) => bindings[k] === code);
  if (conflict) bindings[conflict] = bindings[key];
  bindings[key] = code;
}
export function save() {
  try {
    localStorage.setItem("tl-studio-1", JSON.stringify({ settings, bindings }));
  } catch {}
}
export function label(code) {
  return code
    .replace(/^Key|^Digit/, "")
    .replace("Left", " L")
    .replace("Right", " R");
}
export function menu(tab) {
  $("cover").hidden = false;
  $("panel").scrollTop = 0;
  document.body.classList.add("menu");
  $("touch").hidden = true;
  for (const name of ["home", "inventory", "settings", "shop"])
    $(name).hidden = name !== tab;
  document
    .querySelectorAll("[data-tab]")
    .forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  $("resume").hidden = tab === "home";
  const [name, desc] = modes[settings.mode];
  $("mode").textContent = name;
  $("home").querySelector("p").textContent = desc;
  document
    .querySelectorAll("[data-mode]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.mode === settings.mode)),
    );
  if (tab === "shop") renderShop();
  $("hint").replaceChildren();
  if (mobile)
    $("hint").textContent =
      "Слева — движение, справа — обзор. Удерживай прыжок для банихопа. Настрой кнопки в редакторе HUD.";
  else
    for (const [key, title] of [
      ["ЛКМ", "Атака"],
      ["ПКМ", "Прицел"],
      ["shop", "Магазин"],
      ["drop", "Бросить"],
      ["use", "Подбор / бомба"],
      ["reload", "Зарядить"],
      ["trick", "Трюк"],
      ["slow", "Замедление"],
      ["inspect", "Осмотр"],
      ["jump", "Банихоп"],
      ["bomb", "Передать бомбу"],
      ["throw", "Граната"],
    ]) {
      const chip = document.createElement("span"),
        kbd = document.createElement("kbd");
      kbd.textContent = bindings[key] ? label(bindings[key]) : key;
      chip.append(kbd, title);
      $("hint").append(chip);
    }
}
export function choose(i) {
  selected = i;
  if (!$("shop").hidden) renderShop();
  const d = loadout[i];
  $("pistol").classList.toggle("active", d.type === "deagle");
  $("name").textContent = d.name;
  $("finish").textContent =
    d.type === "deagle" && settings.solar
      ? "SOLAR FLARE"
      : d.finish.toUpperCase();
  $("pistol").querySelector("small").textContent = settings.solar
    ? "SOLAR FLARE"
    : "ION SHIFT";
  [...$("cards").children].forEach((b, j) =>
    b.classList.toggle("active", i === j),
  );
}
let current;
export function setupUI(select, apply, modeChange, getGame) {
  current = getGame;
  function mapLabel() {
    const map = maps[settings.map];
    const [a, b] = map.title.toUpperCase().split(" ");
    document.title = "TL Knife 3D | " + map.title;
    document.querySelector("header small").textContent =
      map.title.toUpperCase();
    document.querySelector("h1").firstChild.textContent = a;
    document.querySelector("h1 em").textContent = b;
    document.documentElement.style.setProperty("--accent", map.tint);
    for (const button of $("maps").children)
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.map === settings.map),
      );
  }
  for (const [id, map] of Object.entries(maps)) {
    const b = document.createElement("button");
    b.dataset.map = id;
    b.textContent = map.title;
    b.style.setProperty("--tint", map.tint);
    b.onclick = () => {
      if (settings.map === id) return;
      settings.map = id;
      save();
      mapLabel();
      modeChange();
      menu("home");
    };
    $("maps").append(b);
  }
  mapLabel();
  document.querySelectorAll("[data-mode]").forEach(
    (b) =>
      (b.onclick = () => {
        if (b.dataset.mode === settings.mode) return;
        settings.mode = b.dataset.mode;
        save();
        modeChange();
        menu("home");
      }),
  );
  setupShop(select);
  document
    .querySelectorAll("[data-tab]")
    .forEach((b) => (b.onclick = () => menu(b.dataset.tab)));
  $("pistol").onclick = () =>
    current().gear.slots[2] ? select(collection.length) : menu("shop");
  collection.forEach((d, i) => {
    const b = document.createElement("button"),
      c = document.createElement("canvas");
    c.width = 240;
    c.height = 64;
    const g = c.getContext("2d");
    g.translate(90, 38);
    g.scale(139, -95);
    g.fillStyle = d.color;
    g.fillRect(-0.54, -0.047, 0.55, 0.095);
    g.beginPath();
    d.stations.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y)));
    [...d.stations].reverse().forEach(([x, , y]) => g.lineTo(x, y));
    g.closePath();
    const grad = g.createLinearGradient(0, -0.14, 0, 0.14);
    grad.addColorStop(0, "#7b8990");
    grad.addColorStop(0.43, "#edf1ec");
    grad.addColorStop(0.5, "#9dabb0");
    grad.addColorStop(1, "#d6dacc");
    g.fillStyle = grad;
    g.fill();
    const name = document.createElement("b"),
      finish = document.createElement("small");
    name.textContent = d.name;
    finish.textContent = d.finish.toUpperCase();
    b.append(c, finish, name);
    b.onclick = () => select(i);
    $("cards").append(b);
  });
  const options = [
    ["solar", "Отделка дигла Solar Flare"],
    ["patrols", "Мишени в тренировке"],
    ["audio", "Звуковые эффекты"],
    ["quality", "Графика", ["low", "medium", "high"]],
    ["fov", "Обзор мира, °", 60, 115],
    ["weaponFov", "Обзор рук, °", 45, 80],
    ["sensitivity", "Чувствительность", 30, 220],
    ...(mobile
      ? [
          ["button", "Размер кнопок", 38, 72],
          ["floating", "Плавающий джойстик"],
          ["autoSprint", "Бег при полном отклонении"],
        ]
      : []),
    ["motion", "Анимации и световые следы"],
    ["spread", "Разброс, %", 0, 100],
    ["slowRate", "Скорость при замедлении, %", 15, 80],
    ["recoil", "Отдача прицела, %", 0, 100],
    ["shake", "Тряска камеры", 0, 100],
    ["minutes", "Лимит раунда с бомбой, мин", 2, 10],
  ];
  for (const [key, title, min, max] of options) {
    const row = document.createElement("label");
    row.textContent = title;
    const input = document.createElement(
      Array.isArray(min) ? "select" : "input",
    );
    input.id = "option-" + key;
    const out = document.createElement("output");
    if (Array.isArray(min)) {
      min.forEach((v, i) =>
        input.add(new Option(["Низкая", "Средняя", "Высокая"][i], v)),
      );
      input.value = settings[key];
    } else if (max) {
      input.type = "range";
      input.min = min;
      input.max = max;
      input.value = settings[key];
      out.textContent = input.value;
    } else {
      input.type = "checkbox";
      input.checked = settings[key];
    }
    input.oninput = () => {
      settings[key] =
        input.type === "checkbox"
          ? input.checked
          : max
            ? Number(input.value)
            : input.value;
      out.textContent = input.value;
      save();
      apply();
    };
    row.append(input);
    if (max) row.append(out);
    $("options").append(row);
  }
  let waiting = null;
  const buttons = {};
  for (const key of Object.keys(defaults)) {
    const row = document.createElement("label"),
      b = document.createElement("button");
    row.textContent = titles[key] || "Слот " + key.slice(4);
    buttons[key] = b;
    b.textContent = label(bindings[key]);
    b.onclick = () => {
      if (waiting) buttons[waiting].textContent = label(bindings[waiting]);
      waiting = key;
      b.textContent = "…";
    };
    row.append(b);
    $("bindings").append(row);
  }
  window.addEventListener(
    "keydown",
    (e) => {
      if (!waiting || $("settings").hidden || $("cover").hidden) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const other = Object.keys(bindings).find((k) => bindings[k] === e.code);
      if (other) {
        bindings[other] = bindings[waiting];
        buttons[other].textContent = label(bindings[other]);
      }
      bindings[waiting] = e.code;
      buttons[waiting].textContent = label(e.code);
      waiting = null;
      save();
    },
    true,
  );
}

const modes = {
  waves: [
    "Выживание  /  Волны",
    "Закупайся в начале волны и отражай атаки роботов. За каждую победу над роботом получишь 150 очков.",
  ],
  practice: [
    "Тренировка  /  Арсенал",
    "Все модели открыты. Подвижные мишени можно отключить в настройках.",
  ],
  race: [
    "Гонка вооружений",
    "Каждая победа над роботом меняет оружие. Пройди девять моделей и закончи гонку ножом.",
  ],
  bomb: [
    "Операция  /  Бомба",
    "4 на 4 до пяти побед. Стороны меняются каждый раунд. Удерживай кнопку действия на A или B для установки или обезвреживания.",
  ],
};
if (!Object.hasOwn(modes, settings.mode)) settings.mode = "waves";
let selected = collection.length;
const stock = [...firearms, ...extras];
function setupShop(select) {
  for (const d of stock) {
    const b = document.createElement("button");
    const gun = !!d.capacity;
    if (gun) b.dataset.weapon = d.type;
    else b.dataset.extra = d.type;
    b.style.setProperty("--tint", d.color);
    const title = document.createElement("b"),
      meta = document.createElement("small"),
      price = document.createElement("span");
    title.textContent = d.name;
    meta.textContent = gun
      ? d.category + " · " + d.capacity + (d.sight ? " / ×" + d.zoom : "")
      : d.finish;
    b.append(title);
    if (gun) b.append(previewWeapon(d));
    b.append(meta, price);
    b.onclick = () => {
      const gear = current().gear;
      if ((!gear.owned(d) || d.grenade) && !gear.buy(d)) return;
      if (gun) select(loadout.indexOf(d));
      renderShop();
    };
    $(gun ? "weapons" : "extras").append(b);
  }
}
function renderShop() {
  const g = current(),
    gear = g.gear,
    race = g.mode === "race",
    practice = g.mode === "practice";
  $("shop").querySelector("h2").textContent =
    g.mode === "bomb"
      ? (g.objective.attackSide ? "Атака" : "Защита") + " · " + g.round
      : "Арсенал";
  $("wallet").textContent = practice
    ? "Свободный доступ"
    : race
      ? "Гонка"
      : g.cash + " ОЧК.";
  $("storeNote").textContent = race
    ? "В гонке оружие меняется автоматически."
    : practice
      ? "Тренировка · всё снаряжение бесплатно"
      : !g.hp || g.dead
        ? "Дождитесь следующего раунда"
        : gear.buyRemaining > 0
          ? "Закупка · " +
            Math.ceil(gear.buyRemaining) +
            " с   /   " +
            (mobile
              ? "Выбирай оружие на панели слотов"
              : "1  Основное    2  Пистолет    3  Нож    4  Гранаты")
          : "Закупка закрыта до следующего раунда или волны";
  [...$("weapons").children, ...$("extras").children].forEach((b, i) => {
    const d = stock[i],
      owned = gear.owned(d),
      active = loadout[selected] === d;
    const canBuy = gear.canBuy(d);
    b.disabled = race || (!canBuy && !(d.capacity && owned && g.hp && !g.dead));
    b.classList.toggle("active", active || (!d.capacity && !!owned));
    b.lastElementChild.textContent = race
      ? d.capacity
        ? "Этап " + (i + 1)
        : "—"
      : d.grenade
        ? owned +
          "/2" +
          (owned < 2 ? "  ·  " + (practice ? "Взять" : String(d.price)) : "")
        : owned
          ? d.capacity
            ? active
              ? "В руках"
              : "Взять"
            : "Куплено"
          : d.type === "kit" && (g.mode !== "bomb" || g.objective.attackSide)
            ? "Для защиты"
            : practice
              ? "Взять"
              : "Купить · " + d.price;
  });
}

// Compact silhouettes in the shop share the finish of the equipped model.
function previewWeapon(d) {
  const c = document.createElement("canvas");
  c.width = 320;
  c.height = 80;
  const g = c.getContext("2d");
  const scoped = d.zoom > 2,
    compact = d.type === "pulse" || d.type === "vortex";
  const end = scoped ? 227 : compact ? 212 : 244;
  g.translate(compact ? 29 : 4, 7);
  g.fillStyle = "#b9c5d3";
  if (d.type === "deagle") {
    g.fill(new Path2D("M80 6H220V24H152L141 41H119L112 64H75L86 26L76 20Z"));
    g.fillStyle = "#273045";
    g.fillRect(121, 26, 19, 10);
    g.fillStyle = d.color;
    g.fillRect(80, 6, 140, 11);
    for (let i = 0; i < 6; i++) g.fillRect(92 + 4 * i, 10, 2, 12);
  } else {
    g.fill(
      new Path2D(
        "M12 17L83 21L90 15L173 15L175 37L105 37L94 63H77L82 33L51 33L14 48Z",
      ),
    );
    g.fillRect(175, 20, scoped ? 130 : compact ? 55 : 113, 7);
    g.fillRect(91, 11, 56, 6);
    if (scoped) {
      g.fillRect(64, 2, 125, 8);
      g.fillRect(160, 0, 31, 13);
      g.fillRect(66, 0, 21, 13);
    }
    g.fillStyle = d.color;
    g.fillRect(97, 18, end - 97, 14);
    if (d.type === "ak")
      g.fill(new Path2D("M132 36H157Q157 53 174 60L162 70Q135 64 132 36Z"));
    else if (d.type === "pulse") g.fillRect(134, 33, 72, 14);
    else if (d.type === "vortex") g.fillRect(44, 8, 126, 8);
    else g.fillRect(131, 34, d.type === "atlas" ? 44 : 21, scoped ? 14 : 27);
    g.fillStyle = "#202638";
    for (let i = 0; i < 6; i++) g.fillRect(end - 51 + 8 * i, 21, 4, 8);
  }
  return c;
}
