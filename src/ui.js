import { collection, loadout, firearms } from "./catalog.js";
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
  switch: "KeyE",
  reload: "KeyR",
  use: "KeyG",
  shop: "KeyB",
  inventory: "KeyI",
  pause: "Escape",
};
for (let i = 1; i <= 9; i++) defaults["slot" + i] = "Digit" + i;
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
  switch: "Оружие / нож",
  reload: "Перезарядка",
  use: "Установка",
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
  fov: 77,
  weaponFov: 54,
  sensitivity: 100,
  button: 51,
  motion: !matchMedia("(prefers-reduced-motion: reduce)").matches,
  mode: "waves",
  patrols: true,
  solar: true,
  audio: true,
  ...saved.settings,
};
export const bindings = { ...defaults, ...saved.bindings };
function save() {
  try {
    localStorage.setItem("tl-studio-1", JSON.stringify({ settings, bindings }));
  } catch {}
}
function label(code) {
  return code
    .replace(/^Key|^Digit/, "")
    .replace("Left", " L")
    .replace("Right", " R");
}
export function menu(tab) {
  $("cover").hidden = false;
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
      "Удерживай прыжок для банихопа. Веди пальцем справа для обзора.";
  else
    for (const [key, title] of [
      ["ЛКМ", "Атака"],
      ["ПКМ", "Прицел"],
      ["shop", "Магазин"],
      ["switch", "Оружие / нож"],
      ["reload", "Зарядить"],
      ["trick", "Трюк"],
      ["inspect", "Осмотр"],
      ["jump", "Банихоп"],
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
export function setupUI(select, apply, modeChange) {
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
  $("pistol").onclick = () => select(collection.length);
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
    ["fov", "Угол обзора", 60, 105],
    ["weaponFov", "Угол обзора рук", 45, 68],
    ["sensitivity", "Чувствительность", 30, 220],
    ["button", "Размер кнопок", 38, 65],
    ["motion", "Анимации и световые следы"],
  ];
  for (const [key, title, min, max] of options) {
    const row = document.createElement("label");
    row.textContent = title;
    const input = document.createElement(
      Array.isArray(min) ? "select" : "input",
    );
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
    "Сбивай роботов и зарабатывай очки на новое оружие. За каждую волну вернётся часть брони.",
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
    "Сбей носителя, забери бомбу и доставь её на точку A или B. Защищай точку 16 секунд.",
  ],
};
if (!Object.hasOwn(modes, settings.mode)) settings.mode = "waves";
let selected = collection.length;
let account = { credits: 1000, owned: [] };
try {
  const old = JSON.parse(localStorage.getItem("tl-arsenal"));
  if (Number.isSafeInteger(old?.credits) && Array.isArray(old.owned))
    account = old;
} catch {}
export function award(n) {
  account.credits += n;
  try {
    localStorage.setItem("tl-arsenal", JSON.stringify(account));
  } catch {}
}
export function available(d) {
  return (
    !d.price || settings.mode === "practice" || account.owned.includes(d.type)
  );
}
function setupShop(select) {
  for (const d of firearms) {
    const b = document.createElement("button");
    b.dataset.weapon = d.type;
    b.style.setProperty("--tint", d.color);
    const title = document.createElement("b"),
      meta = document.createElement("small"),
      price = document.createElement("span");
    title.textContent = d.name;
    meta.textContent = d.category + " · " + d.capacity;
    b.append(title, previewWeapon(d), meta, price);
    b.onclick = () => {
      if (!available(d)) {
        if (account.credits < d.price) return;
        account.owned.push(d.type);
        award(-d.price);
      }
      select(loadout.indexOf(d));
      renderShop();
    };
    $("weapons").append(b);
  }
}
function renderShop() {
  const race = settings.mode === "race",
    practice = settings.mode === "practice";
  $("wallet").textContent = practice
    ? "Свободный доступ"
    : account.credits + " ОЧК.";
  $("storeNote").textContent = race
    ? "В гонке оружие меняется автоматически."
    : practice
      ? "Выбери любую модель для тренировки."
      : "За каждого робота +150 очков. Покупки сохраняются в этом браузере.";
  [...$("weapons").children].forEach((b, i) => {
    const d = firearms[i],
      owned = available(d),
      active = loadout[selected] === d;
    b.disabled = race || (!owned && d.price > account.credits);
    b.classList.toggle("active", active);
    b.lastElementChild.textContent = active
      ? "В руках"
      : race
        ? "Этап " + (i + 1)
        : owned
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
