// All effects are synthesized locally after user interaction.
let ctx, noise;
export function enableAudio() {
  if (!window.AudioContext) return;
  ctx ??= new AudioContext();
  ctx.resume().catch(() => {});
  if (noise) return;
  noise = ctx.createBuffer(1, ctx.sampleRate * 0.42, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
}
function voice(start, end, level, duration, delay = 0, type = "sine") {
  const t = ctx.currentTime + delay,
    amp = ctx.createGain();
  let source, freq;
  if (type === "noise") {
    source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    freq = filter.frequency;
    source.connect(filter).connect(amp);
  } else {
    source = ctx.createOscillator();
    source.type = type;
    freq = source.frequency;
    source.connect(amp);
  }
  freq.setValueAtTime(start, t);
  freq.exponentialRampToValueAtTime(end, t + duration);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(level, t + 0.006);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  amp.connect(ctx.destination);
  source.start(t);
  source.stop(t + duration);
}
export function sound(event, weapon) {
  if (!ctx) return;
  const air = (delay = 0) => voice(4800, 330, 0.16, 0.235, delay, "noise");
  const click = (delay = 0) => voice(1750, 440, 0.058, 0.11, delay, "triangle");
  switch (event) {
    case "drop":
      click();
      click(0.075);
      break;
    case "startUse":
      click();
      voice(345, 620, 0.078, 0.35);
      break;
    case "tick":
      voice(1030, 990, 0.033, 0.094);
      break;
    case "core":
    case "burst":
      voice(130, 26, 0.42, 0.7);
      voice(940, 130, 0.75, 0.41, 0, "noise");
      voice(330, 55, 0.44, 0.4, 0.12, "noise");
      break;
    case "smoke":
      voice(4100, 430, 0.28, 0.41, 0, "noise");
      break;
    case "emp":
      voice(1460, 77, 0.12, 0.57, 0, "triangle");
      break;
    case "fire":
      if (weapon?.type !== "deagle") {
        const k = weapon.interval;
        voice(108 + weapon.capacity * 2, 37, 0.24, Math.min(0.37, k * 1.77));
        voice(
          4500 + weapon.damage * 21,
          610,
          0.54,
          Math.min(0.39, k * 1.82),
          0,
          "noise",
        );
        break;
      }
      voice(166, 33, 0.39, 0.34);
      voice(6700, 480, 0.69, 0.36, 0, "noise");
      click(0.107);
      break;
    case "Trick":
      air(0.08);
      break;
    case "Inspect":
      air(0.12);
      click(0.46);
      break;
    case "reload":
      air();
      break;
    case "magOut":
      click();
      voice(570, 160, 0.055, 0.135);
      break;
    case "magIn":
      click();
      voice(270, 75, 0.066, 0.24);
      break;
    case "rack":
      voice(2100, 490, 0.068, 0.105, 0, "noise");
      click(0.052);
      break;
    case "toss":
      air();
      break;
    case "hinge":
      voice(2100, 870, 0.023, 0.06);
      voice(1410, 690, 0.021, 0.044, 0.032);
      break;
    case "catch":
      click();
      break;
    case "slash":
      air();
      break;
    case "bolt":
      voice(470, 100, 0.033, 0.28);
      break;
    case "hurt":
      voice(109, 48, 0.11, 0.26, 0, "triangle");
      break;
    case "critical":
    case "kill":
      voice(815, 846, 0.082, 0.15, 0.045);
      voice(1190, event === "kill" ? 1260 : 1770, 0.067, 0.28, 0.136);
      break;
    case "hit":
      click(0.06);
      break;
    case "win":
    case "armed":
    case "pickup":
    case "advance":
    case "wave":
      voice(430, 897, 0.047, 0.39);
      break;
    case "jump":
      voice(245, 670, 0.082, 0.19, 0, "noise");
      break;
  }
}
