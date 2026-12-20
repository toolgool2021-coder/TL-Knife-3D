import { $, settings, save, menu, mobile } from "./ui.js";

export function fullscreenButton() {
  const button = $("fullscreen");
  if (!document.fullscreenEnabled) {
    button.hidden = true;
    return;
  }
  const update = () =>
    (button.textContent = document.fullscreenElement
      ? "Выйти из полного экрана"
      : "На весь экран");
  update();
  document.addEventListener("fullscreenchange", update);
  button.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      button.textContent = "Полный экран недоступен";
    }
  };
}

export function setupTouch(canvas, active, held, trigger, look) {
  const stick = $("stick"),
    pad = $("touch"),
    toolbar = $("editor");
  const input = { x: 0, y: 0, editing: false, clear, stop };
  const continuous = ["shoot", "aim", "jump", "trick", "duck", "use"];
  const toggle = (el) => settings.toggles.includes(key(el));
  const buttons = [...pad.querySelectorAll("[data-act]")];
  const controls = [...buttons, stick, $("slots")];
  const taps = new Map();
  const key = (el) => el.dataset.act || el.id;
  const profile = () => (innerWidth >= innerHeight ? "wide" : "tall");
  let moveId = null,
    lookId = null,
    baseX,
    baseY,
    lastX,
    lastY;
  const presses = new Map();
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const canDrag = (button) => settings.lookButtons.includes(key(button));
  function center() {
    moveId = null;
    input.x = input.y = 0;
    stick.style.translate = "";
    stick.firstElementChild.style.transform = "";
    stick.classList.remove("fast");
  }
  function stop(...ids) {
    for (const id of ids) {
      held.delete(id);
      pad.querySelector('[data-act="' + id + '"]')?.classList.remove("held");
    }
  }
  function clear() {
    center();
    lookId = null;
    presses.clear();
    taps.clear();
    buttons.forEach((b) => b.classList.remove("held"));
    held.clear();
  }
  function beginLook(e) {
    if (lookId !== null) return;
    lookId = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
  }
  function beginMove(e, floating) {
    if (moveId !== null) return;
    const r = stick.getBoundingClientRect();
    const cx = r.left + r.width / 2,
      cy = r.top + r.height / 2;
    baseX = floating ? e.clientX : cx;
    baseY = floating ? e.clientY : cy;
    moveId = e.pointerId;
    stick.style.translate = baseX - cx + "px " + (baseY - cy) + "px";
    move(e);
  }
  function move(e) {
    const tap = taps.get(e.pointerId);
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 7)
      taps.delete(e.pointerId);
    if (e.pointerId === lookId) {
      const x = e.clientX, y = e.clientY;
      // A captured pointer can jump when a finger briefly leaves the screen,
      // another control changes, or the browser resumes coalesced events.
      // Ignore that discontinuity rather than teleporting the camera.
      const dx = x - lastX, dy = y - lastY;
      lastX = x;
      lastY = y;
      if (Math.hypot(dx, dy) <= 80) {
        const factor = 1.92 / clamp(Math.min(innerWidth, innerHeight), 320, 580);
        look(dx, dy, factor);
      }
    }
    if (e.pointerId !== moveId) return;
    const x = e.clientX - baseX,
      y = e.clientY - baseY;
    const distance = Math.hypot(x, y);
    const power = clamp(
      (distance - 4) / (stick.getBoundingClientRect().width * 0.34),
      0,
      1,
    );
    const scale = power / Math.max(1, distance);
    input.x = x * scale;
    input.y = y * scale;
    const radius = stick.offsetWidth * 0.32;
    stick.firstElementChild.style.transform =
      "translate(" + input.x * radius + "px," + input.y * radius + "px)";
    stick.classList.toggle("fast", settings.autoSprint && power > 0.91);
  }
  function release(e) {
    if (e.pointerId === moveId) center();
    if (e.pointerId === lookId) lookId = null;
    const tap = taps.get(e.pointerId);
    taps.delete(e.pointerId);
    if (tap && e.type === "pointerup" && active()) trigger(tap.action);
    const b = presses.get(e.pointerId);
    if (!b) return;
    presses.delete(e.pointerId);
    if (
      (!toggle(b) || e.type === "pointercancel") &&
      ![...presses.values()].includes(b)
    ) {
      held.delete(key(b));
      b.classList.remove("held");
    }
  }
  function press(e) {
    if (!active() || input.editing || !mobile) return;
    e.preventDefault();
    const b = e.currentTarget;
    b.setPointerCapture(e.pointerId);
    if (b === stick) beginMove(e, false);
    else if (b === canvas) {
      if (settings.floating && e.clientX < innerWidth * 0.37 && moveId === null)
        beginMove(e, true);
      else beginLook(e);
    } else {
      const slot = e.target.closest("[data-slot]")?.dataset.slot;
      if (b.id === "slots" && !slot) return;
      const action = slot ? "slot" + slot : key(b);
      if (canDrag(b)) {
        beginLook(e);
        // Tapping opens a menu, swiping from that same key keeps the game active.
        if (["shop", "inventory", "pause", "slots"].includes(key(b))) {
          taps.set(e.pointerId, { action, x: e.clientX, y: e.clientY });
          return;
        }
      }
      if (b.id === "slots") {
        trigger(action);
        return;
      }
      presses.set(e.pointerId, b);
      if (toggle(b) && held.has(key(b))) stop(key(b));
      else {
        held.add(key(b));
        b.classList.add("held");
        trigger(key(b));
      }
    }
  }
  for (const el of [canvas, ...controls]) {
    el.addEventListener("pointerdown", press);
    el.addEventListener("pointermove", move);
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
      el.addEventListener(event, release);
    if (mobile) el.oncontextmenu = (e) => e.preventDefault();
  }
  // Store centres as viewport fractions. The two orientations have independent layouts.
  let selection, drag, snapshot;
  const layout = () => (settings.hud[profile()] ??= {});
  function applyPosition(el, point) {
    if (!point) {
      el.style.removeProperty("inset");
      el.style.removeProperty("transform");
      return;
    }
    const w = el.offsetWidth,
      h = el.offsetHeight;
    const extra = ((settings.sizes[key(el)] ?? 100) / 100 - 1) / 2;
    el.style.inset =
      clamp(
        point[1] * innerHeight - h / 2,
        3 + extra * h,
        innerHeight - h - 3 - extra * h,
      ) +
      "px auto auto " +
      clamp(
        point[0] * innerWidth - w / 2,
        3 + extra * w,
        innerWidth - w - 3 - extra * w,
      ) +
      "px";
    el.style.transform = "none";
  }
  function place() {
    if (!mobile) return;
    for (const el of controls) {
      el.style.scale = (settings.sizes[key(el)] ?? 100) / 100;
      if (el.id === "slots")
        el.style.setProperty("--slotScale", el.style.scale);
      applyPosition(el, layout()[key(el)]);
    }
  }
  input.place = place;
  // Context actions may appear for the first time long after resuming play.
  // ResizeObserver gives the actual dimensions once a hidden button appears.
  if (mobile) {
    const observer = new ResizeObserver((entries) => {
      for (const { target } of entries) {
        const point = layout()[key(target)];
        if (point && target.offsetWidth) applyPosition(target, point);
      }
    });
    controls.forEach((control) => observer.observe(control));
  }
  function select(el) {
    selection?.classList.remove("chosen");
    selection = el;
    selection.classList.add("chosen");
    $("lookChoice").hidden = el === stick;
    $("canLook").checked = canDrag(el);
    $("holdChoice").hidden = !continuous.includes(key(el));
    $("latch").checked = toggle(el);
    $("editTitle").textContent =
      el.getAttribute("aria-label") || el.textContent.trim();
    $("controlScale").value = settings.sizes[key(el)] ?? 100;
    $("scaleText").textContent = $("controlScale").value + "%";
  }
  $("controlScale").oninput = () => {
    settings.sizes[key(selection)] = Number($("controlScale").value);
    $("scaleText").textContent = $("controlScale").value + "%";
    place();
  };
  $("latch").onchange = () => {
    settings.toggles = settings.toggles.filter((k) => k !== key(selection));
    if ($("latch").checked) settings.toggles.push(key(selection));
  };
  $("canLook").onchange = () => {
    const id = key(selection);
    settings.lookButtons = settings.lookButtons.filter((k) => k !== id);
    if ($("canLook").checked) settings.lookButtons.push(id);
  };
  for (const el of controls) {
    el.addEventListener(
      "pointerdown",
      (e) => {
        if (!input.editing) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        select(el);
        el.setPointerCapture(e.pointerId);
        const rect = el.getBoundingClientRect();
        drag = {
          id: e.pointerId,
          x: rect.left + rect.width / 2 - e.clientX,
          y: rect.top + rect.height / 2 - e.clientY,
        };
      },
      true,
    );
    el.addEventListener("pointermove", (e) => {
      if (!input.editing || drag?.id !== e.pointerId || el !== selection)
        return;
      const point = [
        (e.clientX + drag.x) / innerWidth,
        (e.clientY + drag.y) / innerHeight,
      ];
      layout()[key(el)] = point;
      applyPosition(el, point);
    });
    el.addEventListener("lostpointercapture", () => (drag = null));
    el.addEventListener(
      "click",
      (e) => {
        if (input.editing) {
          e.stopImmediatePropagation();
          e.preventDefault();
        }
      },
      true,
    );
  }
  $("editHUD").hidden = !mobile;
  $("editHelp").hidden = !mobile;
  $("editHUD").onclick = () => {
    clear();
    input.editing = true;
    pad.querySelector("[data-act=aim]").disabled = false;
    snapshot = JSON.stringify([
      settings.hud,
      settings.lookButtons,
      settings.toggles,
      settings.sizes,
    ]);
    $("cover").hidden = true;
    document.body.classList.remove("menu");
    document.body.classList.add("editing");
    pad.hidden = toolbar.hidden = false;
    select(pad.querySelector("[data-act=shoot]"));
    place();
  };
  $("resetHUD").onclick = () => {
    settings.hud[profile()] = {};
    settings.lookButtons = ["shoot", "aim", "jump"];
    settings.toggles = ["aim"];
    settings.sizes = {};
    place();
    select(selection);
  };
  input.finish = (commit) => {
    if (commit) save();
    else
      [settings.hud, settings.lookButtons, settings.toggles, settings.sizes] =
        JSON.parse(snapshot);
    input.editing = false;
    drag = null;
    toolbar.hidden = true;
    selection.classList.remove("chosen");
    document.body.classList.remove("editing");
    menu("settings");
    place();
  };
  $("moveEditor").onclick = () => toolbar.classList.toggle("lower");
  $("saveHUD").onclick = () => input.finish(true);
  $("cancelHUD").onclick = () => input.finish(false);
  window.addEventListener("resize", () => {
    if (mobile) {
      clear();
      place();
    }
  });
  return input;
}
