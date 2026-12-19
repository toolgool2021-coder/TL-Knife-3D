import * as T from "./vendor/three.js";
import { relay } from "./relay.js";
import { group, mesh } from "./models.js";

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const percent = (f) => Math.min(100, Math.floor(100 * f)) + "%";
export class Objective {
  constructor(scene, map) {
    this.root = group(scene);
    const glow = (color) =>
      new T.MeshBasicMaterial({ color, toneMapped: false });
    const gold = glow(0xffb52c),
      ice = glow(0x24efff);
    this.sites = map.sites.map(([x, z], i) => {
      const pad = group(this.root, x, 0.038, z),
        color = i ? ice : gold;
      mesh(pad, new T.RingGeometry(2.24, 2.38, 48), color).rotation.x =
        -Math.PI / 2;
      for (let k = 0; k < 8; k++) {
        const tick = group(pad);
        tick.rotation.y = (k * Math.PI) / 4;
        mesh(tick, new T.BoxGeometry(0.156, 0.038, 0.56), color).position.z =
          2.28;
      }
      pad.name = i ? "B" : "A";
      if (typeof document !== "undefined") {
        const c = document.createElement("canvas");
        c.width = c.height = 128;
        const g = c.getContext("2d");
        g.fillStyle = "#101827eb";
        g.beginPath();
        g.arc(64, 64, 59, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = g.fillStyle = i ? "#24efff" : "#ffb52c";
        g.lineWidth = 5;
        g.stroke();
        g.font = "bold 80px sans-serif";
        g.textAlign = "center";
        g.fillText(pad.name, 64, 91);
        const tex = new T.CanvasTexture(c);
        tex.colorSpace = T.SRGBColorSpace;
        const sign = new T.Sprite(
          new T.SpriteMaterial({ map: tex, toneMapped: false }),
        );
        sign.scale.setScalar(1.75);
        sign.position.y = 3.24;
        pad.add(sign);
      }
      return pad;
    });
    this.device = relay(this.root);
    this.core = this.device.root;
    this.ring = mesh(
      this.root,
      new T.RingGeometry(0.82, 0.88, 44),
      glow(0xff4e2e),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.reset(false);
  }
  reset(enabled, game) {
    this.root.visible = enabled;
    this.core.visible = false;
    this.core.scale.setScalar(1);
    this.ring.visible = false;
    this.core.rotation.set(0, 0, 0);
    this.device.display(42, 0, "idle");
    this.action = null;
    this.stage = enabled ? "carry" : "off";
    this.attackSide = !enabled || game.round % 2 === 1;
    this.player = game?.player;
    this.nav = game?.nav;
    this.destination = this.sites[Math.floor((game?.round || 1) / 2) % 2];
    this.carrier = enabled
      ? this.attackSide
        ? this.player
        : game.bots[0]
      : null;
    this.runner = this.defuser = this.site = null;
    this.timer = game?.roundSeconds ?? 360;
    this.plantTime = 2.8;
    this.fuse = 42;
    this.progress = this.disarm = this.delay = this.bar = this.beep = 0;
    this.hint = "";
    this.interact = false;
  }
  isAttacker(actor) {
    return (actor === this.player || !!actor.ally) === this.attackSide;
  }
  drop(actor) {
    if (this.stage !== "carry" || this.carrier !== actor) return false;
    this.stage = "drop";
    this.action = null;
    this.carrier = null;
    this.progress = 0;
    const nav = this.nav;
    const p = actor.p;
    const floor = nav.free[nav.index(p)] ? p : nav.point(nav.closest(p));
    this.core.position.copy(floor);
    this.core.position.y = 0.6;
    this.core.visible = true;
    this.delay = 0.5;
    return true;
  }
  update(dt, g, use) {
    if (!this.root.visible || g.dead) return;
    const { player, bots, time } = g,
      pos = this.core.position;
    const living = bots.filter((b) => b.root.visible);
    const players = g.hp > 0 ? [player, ...living] : living;
    const finish = (attackWins, msg) =>
      g.finish(attackWins === this.attackSide, msg);
    if (!players.some((a) => !this.isAttacker(a)))
      return finish(true, "Защита выбыла");
    if (this.stage !== "defend" && !players.some((a) => this.isAttacker(a)))
      return finish(false, "Атака выбыла");
    this.timer -= dt;
    this.bar = 0;
    this.interact = false;
    this.action = null;
    if (this.stage !== "defend") this.core.rotation.y = time * 1.55;
    if (this.stage === "carry" && this.carrier === player) {
      const closest = this.sites.reduce((a, b) =>
        distance(a.position, player.p) < distance(b.position, player.p) ? a : b,
      );
      if (
        distance(closest.position, player.p) + 3 <
        distance(this.destination.position, player.p)
      )
        this.destination = closest;
    }
    const near = (actor, p, r) =>
      !!actor && !actor.stun && actor.p.y < 0.48 && distance(actor.p, p) < r;
    const operating = use && g.hp > 0 && player.ground && player.speed < 0.45;
    const reachable = (actor) =>
      !!actor && g.clearPath(actor.p.clone().setY(1.1), pos);
    if (this.timer <= 0) {
      if (this.stage === "defend") {
        g.gear.blast(pos, "core");
        this.core.visible = this.ring.visible = false;
        return finish(true, "Взрыв на точке " + this.site.name);
      }
      return finish(false, "Время вышло");
    }
    if (this.stage === "drop" || this.stage === "defend") {
      const retrieve = this.stage === "drop";
      if (
        !this.runner?.root.visible ||
        this.runner.stun ||
        this.isAttacker(this.runner) !== retrieve
      ) {
        const field = g.nav.field(pos);
        const cost = (b) => field[g.nav.closest(b.p)];
        this.runner = living
          .filter(
            (b) => !b.stun && this.isAttacker(b) === retrieve && cost(b) >= 0,
          )
          .sort((a, b) => cost(a) - cost(b))[0];
      }
    }
    if (this.stage === "drop") {
      this.delay -= dt;
      pos.y = 0.62 + Math.sin(time * 3) * 0.12;
      const canTake =
        g.hp > 0 &&
        this.attackSide &&
        near(player, pos, 2) &&
        reachable(player);
      this.interact = canTake;
      this.hint = this.attackSide
        ? canTake
          ? "{use} · Подобрать бомбу"
          : "Подберите бомбу · " + Math.ceil(distance(pos, player.p)) + " м"
        : "Охраняйте выпавшую бомбу";
      if (this.delay <= 0 || (canTake && use)) {
        const actor =
          canTake && use
            ? player
            : near(this.runner, pos, 1.72) && reachable(this.runner)
              ? this.runner
              : null;
        if (actor) {
          this.core.visible = actor !== player;
          this.interact = false;
          this.carrier = actor;
          this.runner = null;
          this.stage = "carry";
          if (actor === player) g.emit("pickup");
        }
      }
    } else if (this.stage === "carry") {
      const human = this.carrier === player;
      this.core.visible = !human;
      pos.copy(this.carrier.p);
      pos.y = 2.69 + Math.sin(time * 3) * 0.14;
      const point = this.sites.find((s) =>
        near(this.carrier, s.position, 2.36),
      );
      this.interact = human && !!point;
      this.progress =
        point &&
        (human ? operating : distance(this.carrier.p, point.position) < 1.22)
          ? this.progress + dt
          : 0;
      this.bar = this.progress / this.plantTime;
      if (human && this.progress > 0) {
        this.action = { seconds: this.fuse, ratio: this.bar, defusing: false };
        if (this.progress === dt) g.emit("startUse");
      }
      this.hint = human
        ? point
          ? this.progress > 0
            ? "Установка на " + point.name + " · " + percent(this.bar)
            : "Остановитесь и удерживайте {use} · Установить на " + point.name
          : "Бомба у вас   ·   " +
            this.sites
              .map(
                (s) =>
                  s.name +
                  "  " +
                  Math.ceil(distance(s.position, player.p)) +
                  " м",
              )
              .join("   /   ")
        : this.attackSide
          ? "Прикройте союзника с бомбой"
          : "Защищайте A и B";
      if (this.progress >= this.plantTime) {
        // Leave the device where the carrier stopped, including off-centre plants.
        pos.copy(this.carrier.p);
        pos.y = 0.24;
        this.core.rotation.set(-Math.PI / 2, this.carrier.yaw || 0, 0, "YXZ");
        this.ring.position.copy(pos).setY(0.057);
        this.ring.visible = true;
        this.device.display(this.fuse, 1, "armed");
        this.action = null;
        this.interact = false;
        this.progress = 0;
        this.stage = "defend";
        this.site = point;
        this.carrier = null;
        this.timer = this.fuse;
        this.bar = 0;
        this.core.visible = true;
        this.hint = this.attackSide
          ? "Удерживайте " + point.name
          : "Обезвредьте бомбу на " + point.name;
        g.emit("armed", point.name);
      }
    } else if (this.stage === "defend") {
      this.beep -= dt;
      if (this.beep <= 0) {
        this.beep = Math.min(1, 0.18 + this.timer / 18);
        g.emit("tick");
      }
      this.device.display(this.timer, this.timer / this.fuse, "armed");
      this.ring.scale.setScalar(
        1.35 + 0.38 * Math.sin(time * (this.timer < 10 ? 11 : 6)),
      );
      const canUse =
        !this.attackSide &&
        g.hp > 0 &&
        near(player, pos, 2.18) &&
        reachable(player);
      this.interact = canUse;
      const actor =
        canUse && operating
          ? player
          : near(this.runner, pos, 1.65) && reachable(this.runner)
            ? this.runner
            : null;
      if (actor !== this.defuser) this.disarm = 0;
      this.defuser = actor;
      if (actor) this.disarm += dt;
      this.bar = this.disarm / (actor === player && g.gear.kit ? 2.8 : 5.6);
      if (actor === player) {
        this.action = { seconds: this.timer, ratio: this.bar, defusing: true };
        if (this.disarm === dt) g.emit("startUse");
      }
      this.hint = actor
        ? (actor === player
            ? "Обезвреживание"
            : actor.ally
              ? "Союзник обезвреживает"
              : "Противник обезвреживает") +
          " · " +
          percent(this.bar)
        : this.attackSide
          ? "Удерживайте " + this.site.name
          : canUse
            ? "Стойте и держите {use} для обезвреживания"
            : "Обезвредьте бомбу на " + this.site.name;
      if (this.bar >= 1) finish(false, "Бомба обезврежена");
    }
  }
}
