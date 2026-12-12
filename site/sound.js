// These voicings share notes so a chapter can change underneath a sustained tone.
const chords = [
  [50, 57, 61, 64], [47, 54, 57, 62], [43, 54, 59, 62],
  [45, 52, 59, 62], [40, 55, 59, 66], [38, 54, 57, 64],
];
const frequency = note => 440 * 2 ** ((note - 69) / 12);

function instrument(context) {
  const master = context.createGain();
  master.gain.value = 0;
  master.connect(context.destination);

  const warmth = context.createBiquadFilter();
  warmth.type = "lowpass";
  warmth.frequency.value = 780;
  warmth.Q.value = 0.45;
  warmth.connect(master);
  const breath = context.createOscillator();
  const depth = context.createGain();
  breath.frequency.value = 0.047;
  depth.gain.value = 180;
  breath.connect(depth).connect(warmth.frequency);
  breath.start();

  const echo = context.createDelay(1);
  const feedback = context.createGain();
  echo.delayTime.value = 0.56;
  feedback.gain.value = 0.23;
  echo.connect(feedback).connect(echo);
  feedback.connect(master);

  const voices = new Map();
  let scene = 0;
  let timer;
  let closed = false;

  function tone(note, pan, plucked) {
    const now = context.currentTime;
    const osc = context.createOscillator();
    const envelope = context.createGain();
    const position = context.createStereoPanner();
    osc.type = plucked || note < 50 ? "sine" : "triangle";
    osc.frequency.value = frequency(note);
    position.pan.value = pan;
    osc.connect(envelope).connect(position).connect(warmth);
    osc.onended = () => {
      osc.disconnect();
      envelope.disconnect();
      position.disconnect();
    };
    envelope.gain.setValueAtTime(0, now);
    if (plucked) {
      position.connect(echo);
      envelope.gain.linearRampToValueAtTime(0.068, now + 0.014);
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + 2.35);
      osc.start(now);
      osc.stop(now + 2.4);
    } else {
      envelope.gain.setTargetAtTime(0.045, now, 0.68);
      osc.start(now);
    }
    return () => {
      const end = context.currentTime;
      envelope.gain.setTargetAtTime(0, end, 0.32);
      osc.stop(end + 1.8);
    };
  }

  function tune(index) {
    scene = index;
    const chord = chords[index];
    for (const [note, release] of voices) {
      if (!chord.includes(note)) {
        release();
        voices.delete(note);
      }
    }
    chord.forEach((note, i) => {
      if (!voices.has(note)) voices.set(note, tone(note, [-0.1, 0.36, -0.46, 0.16][i], false));
    });
  }

  function pluck() {
    if (closed || document.hidden || context.state !== "running") return;
    const chord = chords[scene];
    const note = chord[1 + Math.floor(Math.random() * 3)] + 12;
    tone(note, Math.random() * 1.2 - 0.6, true);
    timer = setTimeout(pluck, 2900 + Math.random() * 3100);
  }

  function visibility() {
    clearTimeout(timer);
    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    if (document.hidden) {
      master.gain.setValueAtTime(0, now);
      context.suspend().catch(() => {});
      return;
    }
    context.resume().then(() => {
      if (closed || document.hidden) return;
      clearTimeout(timer);
      master.gain.setTargetAtTime(0.55, context.currentTime, 0.32);
      timer = setTimeout(pluck, 900);
    }).catch(() => {});
  }

  function stop() {
    closed = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", visibility);
    const now = context.currentTime;
    master.gain.setTargetAtTime(0, now, 0.035);
    const close = () => context.close().catch(() => {});
    if (context.state === "running") setTimeout(close, 220);
    else close();
  }

  document.addEventListener("visibilitychange", visibility);
  visibility();
  return { tune, stop };
}

export function createScore() {
  let scene = 0;
  let sound = null;
  return {
    get playing() { return sound !== null; },
    setScene(index) {
      if (!Number.isInteger(index) || !chords[index] || scene === index) return;
      scene = index;
      sound?.tune(scene);
    },
    toggle() {
      if (sound) {
        sound.stop();
        sound = null;
      } else {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return false;
        sound = instrument(new Context());
        sound.tune(scene);
      }
      return sound !== null;
    },
  };
}
