import * as T from "./vendor/three.js";
import { Bots } from "./bots.js";
import { Combat, ladder } from "./combat.js";
import { enableAudio, sound } from "./sound.js";
import { loadout, pistol } from "./catalog.js";
import { skyline } from "./sky.js";
import { arena } from "./world.js";
import { Player } from "./player.js";
import { View } from "./view.js";
import {
  $,
  settings,
  bindings,
  mobile,
  menu,
  setupUI,
  choose,
  award,
  available,
} from "./ui.js";
function startRenderer() {
  try {
    return new T.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
  } catch (error) {
    $("hint").textContent =
      "Для арены нужен WebGL. Включи аппаратное ускорение в браузере и обнови страницу.";
    $("play").disabled = true;
    document.querySelector("nav").hidden = true;
    return null;
  }
}
const renderer = startRenderer();
if (renderer) startGame(renderer);
function startGame(renderer) {
  renderer.autoClear = false;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  document.body.prepend(renderer.domElement);
  const scene = new T.Scene();
  scene.fog = new T.FogExp2("#efceaa", 0.0105);
  const camera = new T.PerspectiveCamera(77, 1, 0.06, 420);
  camera.rotation.order = "YXZ";
  scene.add(new T.HemisphereLight(0xcedfff, 0x958888, 1.92));
  const sun = new T.DirectionalLight(0xffce88, 3.65);
  sun.position.set(56, 78, -75);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -100,
    right: 100,
    top: 100,
    bottom: -100,
  });
  sun.shadow.bias = -0.0003;
  scene.add(sun);
  const solids = arena(scene);
  skyline(scene, solids);
  const player = new Player(solids),
    view = new View(renderer),
    game = new Combat(scene, player, feedback);
  const practice = new T.Group();
  scene.add(practice);
  const patrols = new Bots(practice, solids);
  practice.shoot = (melee) => patrols.shoot(camera, melee);
  view.onCue = (cue) => {
    if (cue !== "slash") playSound(cue);
  };
  const gun = () => !!loadout[selected].capacity;
  const pistolSlot = loadout.indexOf(pistol);
  let lastGun = pistolSlot,
    zoom = 1,
    touchAim = false,
    scoped = false;
  let lastKnife = 0,
    attackQueued = false,
    reloadQueued = false,
    cameraKick = 0,
    started = false;
  function playSound(event) {
    if (settings.audio) sound(event, game.weapon);
  }
  function gesture(name) {
    if (
      !game.dead &&
      !game.reload &&
      view.play(name) &&
      (gun() || name === "Inspect")
    )
      playSound(name);
  }
  function flash(id, duration) {
    const el = $(id);
    el.getAnimations().forEach((a) => a.cancel());
    el.animate([{ opacity: 1 }, { opacity: 1, offset: 0.33 }, { opacity: 0 }], {
      duration,
    });
  }
  function feedback(event, value) {
    playSound(event);
    if (event === "reload") view.play("Reload");
    if (event === "fire" || event === "slash") {
      view.play(event === "fire" ? "Fire" : "Slash");
      if (event === "fire") {
        cameraKick = settings.motion
          ? Math.min(0.018, game.weapon.interval * 0.047)
          : 0;
        $("dot").animate([{ scale: 1.8 }, { scale: 1 }], { duration: 255 });
      }
    }
    if (["kill", "critical", "hit"].includes(event)) {
      $("mark").dataset.kind = event;
      flash("mark", 240);
      if (event !== "hit") {
        if (game.enabled) award(150);
        $("notice").textContent =
          event === "critical" ? "В ГОЛОВУ  +1" : "РОБОТ УНИЧТОЖЕН  +1";
        flash("notice", 880);
      }
    }
    if (event === "hurt") flash("damage", 385);
    if (event === "advance") {
      select(value ? loadout.indexOf(value) : lastKnife, true);
    }
    if (event === "pickup" || event === "armed") {
      $("notice").textContent =
        event === "pickup" ? "БОМБА У ВАС" : "ТОЧКА " + value;
      flash("notice", 1200);
    }
    if (event === "defeat" || event === "win") {
      $("defeat").querySelector("strong").textContent =
        event === "win" ? "Победа" : "Поражение";
      $("result").textContent =
        (value || "Волна " + game.wave) + "   /   Сбито " + game.kills;
      $("defeat").hidden = false;
    }
    if (event === "respawn") {
      Object.assign(player, new Player(solids));
      $("defeat").hidden = true;
      clock = 0;
      acc = 0;
      if (game.mode === "race") select(pistolSlot, true);
      view.pending = null;
      view.swap(loadout[selected]);
      touchAim = false;
      attackQueued = reloadQueued = false;
    }
    if (event === "wave") {
      $("banner").textContent = "ВОЛНА " + String(value).padStart(2, "0");
      flash("banner", 1450);
    }
  }
  let selected = 0,
    active = false,
    sprint = false,
    clock = 0,
    acc = 0,
    joyX = 0,
    joyY = 0,
    deltaX = 0,
    deltaY = 0,
    queuedJump = false;
  const held = new Set(),
    touchHeld = new Set();
  function configure() {
    game.setEnabled(settings.mode !== "practice");
    $("score").hidden = !game.enabled;
    $("health").hidden = !game.enabled;
    $("defeat").hidden = !game.dead;
    if (view.solar !== settings.solar) {
      view.solar = settings.solar;
      if (view.data === pistol && !view.pending) {
        view.swap(pistol);
        choose(selected);
      }
    }
    practice.visible = settings.mode === "practice" && settings.patrols;
    $("score").hidden = !game.enabled && !practice.visible;
    const quality = settings.quality;
    renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        quality === "high" ? 1.75 : quality === "medium" ? 1.25 : 1,
      ),
    );
    renderer.setSize(innerWidth, innerHeight);
    renderer.shadowMap.enabled = quality !== "low";
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    const size = quality === "high" ? 2048 : 1024;
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.mapSize.set(size, size);
    }
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    camera.aspect = innerWidth / innerHeight;
    camera.fov = settings.fov;
    camera.updateProjectionMatrix();
    $("touch").style.setProperty("--button", settings.button + "px");
  }
  function select(i, force = false) {
    if (game.mode === "race" && !force) {
      if (i >= pistolSlot) return;
      lastKnife = i;
      if (game.kills < ladder.length - 1) {
        $("knifeHeading").textContent = "Финал · " + loadout[i].name;
        [...$("cards").children].forEach((b, j) =>
          b.classList.toggle("active", j === i),
        );
        return;
      }
    }
    if (!force && !available(loadout[i])) return;
    selected = i;
    touchAim = false;
    if (gun()) lastGun = i;
    if (view.gun?.action === "Reload") view.gun.reset();
    game.equip(loadout[selected]);
    if (!gun()) {
      lastKnife = selected;
    }
    attackQueued = reloadQueued = false;
    view.select(loadout[selected]);
    choose(selected);
  }
  function changeMode() {
    const wasRace = game.mode === "race";
    $("knifeHeading").textContent =
      settings.mode === "race"
        ? "Финал · " + loadout[lastKnife].name
        : "Коллекция";
    $("pistol").hidden = settings.mode === "race";
    game.setMode(settings.mode);
    game.reset();
    Object.assign(player, new Player(solids));
    clock = acc = 0;
    started = false;
    $("play").firstChild.textContent = "На арену ";
    $("defeat").hidden = true;
    if (wasRace || !available(loadout[lastGun])) lastGun = pistolSlot;
    select(
      wasRace || game.mode === "race" || !available(loadout[selected])
        ? pistolSlot
        : selected,
      true,
    );
    configure();
  }
  setupUI(select, configure, changeMode);
  selected = pistolSlot;
  changeMode();
  menu("home");
  function pause(tab = "home") {
    active = false;
    touchAim = false;
    held.clear();
    touchHeld.clear();
    joyX = joyY = 0;
    attackQueued = reloadQueued = queuedJump = false;
    player.jumpBuffer = 0;
    player.jumpHeld = false;
    lookId = stickId = null;
    $("stick").firstElementChild.style.transform = "";
    if (document.pointerLockElement) document.exitPointerLock();
    menu(tab);
  }
  function begin() {
    if (settings.audio) enableAudio();
    if (!started) view.offset = 0.67;
    active = started = true;
    $("play").firstChild.textContent = "Продолжить ";

    $("cover").hidden = true;
    document.body.classList.remove("menu");
    $("touch").hidden = !mobile;
    if (!mobile) renderer.domElement.requestPointerLock?.()?.catch(() => {});
  }
  $("play").onclick = $("resume").onclick = begin;
  $("pauseTouch").onclick = () => pause();
  function trigger(action) {
    if (action === "run") {
      sprint = !sprint;
      document
        .querySelector("[data-act=run]")
        .classList.toggle("active", sprint);
    }
    if (action === "inspect" || action === "trick")
      gesture(action === "inspect" ? "Inspect" : "Trick");
    if (action === "switch" && game.mode !== "race")
      select(gun() ? lastKnife : lastGun);
    if (action === "shop") pause("shop");
    if (action === "aim" && gun()) touchAim = !touchAim;
    if (action === "shoot") attackQueued = true;
    if (action === "reload" && gun()) reloadQueued = true;
    if (action === "jump") queuedJump = true;
    if (action === "inventory" || action === "pause")
      pause(action === "inventory" ? "inventory" : "home");
    if (action?.startsWith("slot")) select(Number(action.slice(4)) - 1);
  }
  addEventListener("keydown", (e) => {
    if (!active) return;
    const action = Object.keys(bindings).find((k) => bindings[k] === e.code);
    if (action) {
      e.preventDefault();
      held.add(e.code);
      if (!e.repeat) trigger(action);
    }
  });
  addEventListener("keyup", (e) => held.delete(e.code));
  addEventListener("blur", () => {
    if (active) pause();
  });
  document.addEventListener("pointerlockchange", () => {
    if (active && !mobile && !document.pointerLockElement) pause();
  });
  function look(x, y, k) {
    const scale = (k * settings.sensitivity) / (100 * zoom);
    player.yaw -= x * scale;
    player.pitch = T.MathUtils.clamp(player.pitch - y * scale, -1.43, 1.43);
    deltaX += x * scale;
    deltaY += y * scale;
  }
  addEventListener("mousemove", (e) => {
    if (active && (document.pointerLockElement || e.buttons & 2))
      look(e.movementX, e.movementY, 0.0022);
  });
  renderer.domElement.onwheel = (e) => {
    if (active) {
      e.preventDefault();
      if (game.mode === "race") return;
      let next = selected;
      do {
        next = (next + Math.sign(e.deltaY) + loadout.length) % loadout.length;
      } while (!available(loadout[next]));
      select(next);
    }
  };
  renderer.domElement.oncontextmenu = (e) => e.preventDefault();
  renderer.domElement.onmousedown = (e) => {
    if (active && e.button === 2) touchHeld.add("aim");
    if (active && !mobile && e.button === 0) {
      attackQueued = true;
      touchHeld.add("shoot");
    }
  };
  addEventListener("mouseup", (e) => {
    if (e.button === 0) touchHeld.delete("shoot");
    if (e.button === 2) touchHeld.delete("aim");
  });
  let lookId = null,
    stickId = null,
    lastX = 0,
    lastY = 0;
  const screen = renderer.domElement,
    stick = $("stick");
  screen.onpointerdown = (e) => {
    if (active && mobile && lookId === null && e.clientX > innerWidth * 0.35) {
      lookId = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
      screen.setPointerCapture(lookId);
    }
  };
  screen.onpointermove = (e) => {
    if (e.pointerId === lookId) {
      look(e.clientX - lastX, e.clientY - lastY, 0.0045);
      lastX = e.clientX;
      lastY = e.clientY;
    }
  };
  screen.onlostpointercapture = (e) => {
    if (e.pointerId === lookId) lookId = null;
  };
  function drag(e) {
    const r = stick.getBoundingClientRect(),
      x = (e.clientX - r.left - r.width / 2) / (r.width * 0.4),
      y = (e.clientY - r.top - r.height / 2) / (r.height * 0.4),
      k = Math.max(1, Math.hypot(x, y));
    joyX = x / k;
    joyY = y / k;
    stick.firstElementChild.style.transform =
      "translate(" +
      joyX * r.width * 0.33 +
      "px," +
      joyY * r.height * 0.33 +
      "px)";
  }
  stick.onpointerdown = (e) => {
    if (stickId !== null) return;
    stickId = e.pointerId;
    stick.setPointerCapture(stickId);
    drag(e);
  };
  stick.onpointermove = (e) => {
    if (stickId === e.pointerId) drag(e);
  };
  stick.onlostpointercapture = () => {
    stickId = null;
    joyX = joyY = 0;
    stick.firstElementChild.style.transform = "";
  };
  document.querySelectorAll("[data-act]").forEach((b) => {
    const a = b.dataset.act;
    b.onpointerdown = (e) => {
      if (!active) return;
      b.setPointerCapture(e.pointerId);
      if (a === "shoot" && lookId === null) {
        lookId = e.pointerId;
        lastX = e.clientX;
        lastY = e.clientY;
      }
      touchHeld.add(a);
      trigger(a);
    };
    if (a === "shoot") b.onpointermove = screen.onpointermove;
    b.onlostpointercapture = (e) => {
      if (e.pointerId === lookId) lookId = null;
      touchHeld.delete(a);
    };
  });
  const down = (k) => held.has(bindings[k]) || touchHeld.has(k);
  const ctx = $("radar").getContext("2d");
  function radar() {
    ctx.fillStyle = "#29312c";
    ctx.fillRect(0, 0, 160, 160);
    ctx.save();
    ctx.translate(80, 80);
    ctx.rotate(player.yaw);
    ctx.scale(1.85, 1.85);
    ctx.translate(-player.p.x, -player.p.z);
    ctx.fillStyle = "#acaa95";
    for (const s of solids)
      if (s.h > 6) ctx.fillRect(s.x - s.w / 2, s.z - s.d / 2, s.w, s.d);
    ctx.fillStyle = "#ff563e";
    for (const b of game.bots)
      if (b.root.visible) {
        ctx.beginPath();
        ctx.arc(b.p.x, b.p.z, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    const objective = game.objective;
    if (objective.root.visible) {
      for (const site of objective.sites) {
        ctx.fillStyle = site.name === "A" ? "#ffbd4a" : "#8df7ff";
        ctx.beginPath();
        ctx.arc(site.position.x, site.position.z, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
      if (objective.core.visible) {
        const p = objective.core.position;
        ctx.fillStyle = "#fff";
        ctx.fillRect(p.x - 2, p.z - 2, 4, 4);
      }
    }
    if (practice.visible)
      for (const { x, z } of patrols.positions()) {
        ctx.fillStyle = "#ff563e";
        ctx.fillRect(x - 1.9, z - 1.9, 3.8, 3.8);
      }
    ctx.restore();
    ctx.fillStyle = "#ffce77";
    ctx.beginPath();
    ctx.moveTo(80, 72);
    ctx.lineTo(75, 85);
    ctx.lineTo(85, 85);
    ctx.fill();
  }
  function show(id, value) {
    const el = $(id);
    if (el.textContent !== String(value)) el.textContent = value;
  }
  function status() {
    show("hp", game.hp);
    show("wave", practice.visible ? "—" : game.wave);
    $("dot").hidden = !!(
      (view.gun && gun() && ["Inspect", "Trick"].includes(view.gun.action)) ||
      (!gun() &&
        view.anim?.action.isRunning() &&
        view.anim.action.getClip().name.startsWith("Trick"))
    );
    show("kills", game.kills);
    show(
      "ammo",
      !gun()
        ? ""
        : game.reload
          ? "ЗАРЯДКА…"
          : game.ammo + " / " + game.weapon.capacity,
    );
    const o = game.objective;
    let mission = "";
    if (game.mode === "race") {
      mission =
        "ГОНКА   " +
        Math.min(game.kills + 1, ladder.length) +
        " / " +
        ladder.length +
        "   ·   " +
        (game.kills >= ladder.length - 1 ? "Финал с ножом" : game.weapon.name);
    }
    if (o.root.visible)
      mission =
        Math.max(0, Math.ceil(o.timer)) +
        " с   /   " +
        o.hint.replace(
          "{use}",
          mobile ? "«Точка»" : bindings.use.replace(/^Key/, ""),
        );
    show("mission", mission);
    document.querySelector("[data-act=use]").hidden = o.stage !== "carry";
    document
      .querySelector("[data-act=aim]")
      .classList.toggle("active", touchAim);
    show("chain", player.hops > 1 ? "BHOP ×" + player.hops : "");
    $("health").style.setProperty("--hp", game.hp + "%");
  }
  const direction = new T.Vector3();
  let last = performance.now(),
    hud = 0,
    frames = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const real = Math.max(0, (now - last) / 1000),
      dt = Math.min(0.25, real);
    last = now;
    if (active && !game.dead) {
      clock += real;
      acc += dt;
      const input = {
        forward: Number(down("forward")) - Number(down("back")) - joyY,
        side: Number(down("right")) - Number(down("left")) + joyX,
        duck: down("duck"),
        walk: down("walk"),
        jump: down("jump") || queuedJump,
        run: sprint,
      };
      while (acc >= 1 / 120) {
        const wasGround = player.ground;
        player.tick(1 / 120, input);
        if (wasGround && player.v.y > 0) playSound("jump");
        queuedJump = false;
        input.jump = down("jump");
        acc -= 1 / 120;
      }
    }
    const speed = player.speed || 0;
    camera.position.copy(player.p);
    camera.position.y +=
      player.height -
      player.impact +
      (player.ground
        ? Math.sin(player.step * 3.1) * Math.min(0.024, speed * 0.0025)
        : 0);
    cameraKick *= Math.exp(-dt * 16);
    camera.rotation.set(player.pitch + cameraKick, player.yaw, 0);
    const rush = settings.motion ? Math.max(0, speed - 8) * 0.51 : 0;
    const aiming =
      active &&
      !game.dead &&
      gun() &&
      !game.reload &&
      !view.pending &&
      (touchAim || (!mobile && down("aim"))) &&
      (!view.gun?.action || view.gun.action === "Fire");
    zoom = T.MathUtils.damp(zoom, aiming ? game.weapon.zoom : 1, 18, dt);
    scoped = aiming && game.weapon.zoom >= 2;
    $("scope").hidden = !scoped;
    camera.fov = T.MathUtils.damp(
      camera.fov,
      (settings.fov + rush) / zoom,
      16,
      dt,
    );
    camera.updateProjectionMatrix();
    const pose = {
      speed: active ? speed : 0,
      ground: player.ground,
      vY: player.v.y,
      crouch: down("duck"),
      sprint,
      dx: deltaX,
      dy: deltaY,
      motion: settings.motion,
      preview: !started && !active && innerWidth > 700,
      fov: settings.weaponFov,
      aspect: camera.aspect,
    };
    view.update(
      !active && started && !view.pending && view.offset < 0.002 ? 0 : dt,
      pose,
    );
    if (active) {
      if (practice.visible) patrols.update(dt, player);
      game.update(dt, gun() && !view.pending, down("use"));
      if (!game.dead && !view.pending && view.offset < 0.23) {
        if (reloadQueued && game.cooldown <= 0 && view.gun.ready()) {
          game.beginReload();
          reloadQueued = false;
        }
        if (attackQueued || down("shoot")) {
          const busy =
            !gun() &&
            view.anim?.action.isRunning() &&
            !view.anim.action.getClip().name.startsWith("Idle");
          if (!busy && (!gun() || view.gun.ready())) {
            if (
              game.attack(
                gun(),
                camera.position,
                camera.getWorldDirection(direction),
                practice.visible ? practice : null,
              )
            )
              view.update(0, pose);
            attackQueued = false;
          } else attackQueued = !busy;
        } else if (down("trick")) gesture("Trick");
      }
      status();
    }
    deltaX = deltaY = 0;
    renderer.clear();
    renderer.render(scene, camera);
    if (!scoped) view.render(renderer);
    frames++;
    hud += real;
    if (hud >= 0.25) {
      $("fps").textContent = Math.round(frames / hud) + " FPS";
      frames = hud = 0;
      $("speed").textContent = String(Math.round(speed * 50)).padStart(3, "0");
      $("state").textContent = !player.ground
        ? "AIR"
        : down("duck")
          ? "CROUCH"
          : sprint
            ? "SPRINT"
            : "GROUND";
      $("timer").textContent = [Math.floor(clock / 60), Math.floor(clock) % 60]
        .map((v) => String(v).padStart(2, "0"))
        .join(":");
      radar();
    }
  }
  addEventListener("resize", configure);
  requestAnimationFrame(loop);
}
