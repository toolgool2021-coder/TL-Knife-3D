const masterVolume = 0.64;

export class Sound {
  // Call from a user gesture so mobile browsers can unlock audio.
  enable(on) {
    this.enabled = false;
    if (!on && !this.ctx) return;
    try {
      if (!this.ctx) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        const ctx = new Audio({ latencyHint: "interactive" });
        this.master = ctx.createGain();
        this.master.gain.value = masterVolume;
        this.master.connect(ctx.destination);
        this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = this.noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        this.ctx = ctx;
      }
      this.master.gain.setTargetAtTime(on ? masterVolume : 0, this.ctx.currentTime, 0.006);
      if (on && this.ctx.state !== "running") this.ctx.resume().catch(() => {});
      this.enabled = on;
    } catch {
      // Audio may be unavailable in a restricted or embedded browser.
    }
  }

  play(name) {
    const ctx = this.ctx;
    if (!this.enabled || ctx.state !== "running") return;
    const now = ctx.currentTime;
    // Short, scheduled one-shots keep slides and impacts in sync at low FPS.
    const voice = (noise, delay, length, from, to, volume, attack = 0.002) => {
      const start = now + delay,
        end = start + length;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume, start + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      gain.connect(this.master);
      const src = noise ? ctx.createBufferSource() : ctx.createOscillator();
      const node = noise ? ctx.createBiquadFilter() : src;
      if (noise) {
        src.buffer = this.noise;
        node.type = "bandpass";
        node.Q.value = 0.75;
        src.connect(node);
      }
      node.frequency.setValueAtTime(from, start);
      node.frequency.exponentialRampToValueAtTime(to, end);
      node.connect(gain);
      if (noise) src.start(start, Math.random() * (1 - length));
      else src.start(start);
      src.stop(end);
    };
    const hiss = (...p) => voice(true, ...p);
    const tone = (...p) => voice(false, ...p);
    const click = (delay, pitch, volume) => {
      hiss(delay, 0.075, pitch, pitch * 0.6, volume);
      tone(delay, 0.09, pitch, pitch * 0.93, volume * 0.22);
    };
    switch (name) {
      case "fire":
        hiss(0, 0.105, 4200, 950, 0.74);
        tone(0, 0.26, 148, 35, 0.6);
        hiss(0.006, 0.51, 870, 140, 0.85);
        hiss(0.085, 0.48, 1400, 370, 0.21);
        click(0.11, 2330, 0.18);
        break;
      case "hit":
        click(0.035, 1450, 0.42);
        tone(0.04, 0.14, 1020, 620, 0.13);
        break;
      case "kill":
      case "headshot":
        click(0.035, 2300, 0.38);
        tone(0.046, 0.19, 880, 880, 0.18);
        tone(0.109, 0.28, 1320, 1320, 0.15);
        if (name === "headshot") tone(0.17, 0.35, 1760, 1760, 0.12);
        break;
      case "slash":
      case "toss":
        hiss(0, 0.32, 560, 3600, 0.3, 0.085);
        if (name === "toss") click(0.05, 2780, 0.19);
        break;
      case "reload":
      case "equip":
        hiss(0, 0.24, 920, 2200, 0.18, 0.057);
        click(0.09, 1870, 0.23);
        if (name === "reload") {
          click(0.45, 1050, 0.31);
          click(0.54, 2580, 0.26);
        }
        break;
      case "catch":
        click(0, 1240, 0.32);
        click(0.032, 2430, 0.21);
        break;
      case "empty":
        click(0, 1620, 0.21);
        break;
      case "land":
        tone(0, 0.15, 104, 51, 0.17);
        hiss(0, 0.2, 790, 300, 0.26);
        break;
      case "jump":
        hiss(0, 0.22, 480, 1580, 0.13, 0.048);
        break;
    }
  }
}
