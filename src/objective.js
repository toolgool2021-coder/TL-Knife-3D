import * as T from "./vendor/three.js";
import { group, mesh, mat } from "./models.js";

// The arena has two marked capture zones. The carrier drops a glowing core.
export class Objective {
  constructor(scene) {
    this.root = group(scene);
    const gold = new T.MeshBasicMaterial({
      color: 0xffb52c,
      toneMapped: false,
    });
    const ice = new T.MeshBasicMaterial({ color: 0x24efff, toneMapped: false });
    this.sites = [
      [0, 9],
      [14, 20],
    ].map(([x, z], i) => {
      const pad = group(this.root, x, 0.038, z);
      const color = i ? ice : gold;
      mesh(pad, new T.RingGeometry(2.24, 2.38, 48), color).rotation.x =
        -Math.PI / 2;
      for (let k = 0; k < 4; k++) {
        const tick = group(pad);
        tick.rotation.y = (k * Math.PI) / 2;
        mesh(tick, new T.BoxGeometry(0.156, 0.038, 0.56), color).position.z =
          2.28;
      }
      pad.name = i ? "B" : "A";
      return pad;
    });
    this.core = group(this.root);
    mesh(this.core, new T.OctahedronGeometry(0.346), mat("#202a44", 0.25, 0.8));
    mesh(
      this.core,
      new T.OctahedronGeometry(0.372),
      new T.MeshBasicMaterial({ color: 0xffcb40, wireframe: true }),
    );
    mesh(this.core, new T.TorusGeometry(0.373, 0.034, 8, 24), gold).rotation.x =
      Math.PI / 2;
    this.reset(false);
  }
  reset(enabled) {
    this.root.visible = enabled;
    this.core.visible = false;
    this.core.scale.setScalar(1);
    this.stage = enabled ? "carrier" : "off";
    this.timer = 85;
    this.progress = 0;
    this.disarm = 0;
    this.site = null;
    this.carrier = null;
    this.hint = "";
  }
  drop(bot) {
    if (this.stage !== "carrier" || this.carrier !== bot) return;
    this.core.position.copy(bot.p);
    this.stage = "drop";
    this.core.visible = true;
    this.carrier = null;
  }
  update(dt, game, use) {
    if (!this.root.visible || game.dead) return;
    const { player, bots, time } = game,
      pos = this.core.position;
    this.timer -= dt;
    this.core.rotation.y = time * 2.2;
    const distance = (o) => Math.hypot(player.p.x - o.x, player.p.z - o.z);
    if (this.stage === "carrier") {
      this.carrier ??= bots.find((b) => b.root.visible);
      if (!this.carrier) return;
      this.core.visible = true;
      pos.copy(this.carrier.p);
      pos.y = 2.76 + Math.sin(time * 3) * 0.14;
      this.hint = "Сбейте носителя бомбы";
    } else if (this.stage === "drop") {
      pos.y = 0.66 + Math.sin(time * 3) * 0.14;
      this.hint = "Подберите бомбу · " + Math.ceil(distance(pos)) + " м";
      if (player.p.y < 1.5 && distance(pos) < 1.85) {
        this.core.visible = false;
        this.stage = "carry";
        game.emit("pickup");
      }
    } else if (this.stage === "carry") {
      const near = this.sites.find(
        (s) => distance(s.position) < 2.38 && player.p.y < 0.45,
      );
      this.progress = near && use ? this.progress + dt : 0;
      this.hint = near
        ? "Удерживайте {use} · " + Math.floor((this.progress / 1.5) * 100) + "%"
        : "Доставьте бомбу   A · " +
          Math.ceil(distance(this.sites[0].position)) +
          " м   B · " +
          Math.ceil(distance(this.sites[1].position)) +
          " м";
      if (this.progress >= 1.5) {
        this.stage = "defend";
        this.site = near;
        this.timer = 16;
        this.core.visible = true;
        pos.copy(near.position);
        pos.y = 0.43;
        game.emit("armed", near.name);
      }
    } else if (this.stage === "defend") {
      const close = bots.some(
        (b) => b.root.visible && b.p.distanceTo(pos) < 1.84,
      );
      this.disarm = close ? this.disarm + dt : 0;
      this.hint = close
        ? "Роботы отключают · " + Math.floor((this.disarm / 4) * 100) + "%"
        : "Защищайте точку " + this.site.name;
      this.core.scale.setScalar(0.95 + 0.21 * Math.sin(time * 9));
      if (this.disarm >= 4) return game.finish(false, "Роботы отключили бомбу");
    }
    if (this.timer <= 0) {
      const win = this.stage === "defend";
      if (win) game.fx.burst(pos, 87, true);
      game.finish(win, win ? "Точка захвачена" : "Время вышло");
    }
  }
}
