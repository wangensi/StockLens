const ALERT_NOTES = [880, 1100, 1320]; // A5, C#6, E6 - attention-grabbing

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext {
  if (!audioCtx) {
    audioCtx = new AudioContext();
  }
  return audioCtx;
}

export function playAlertSound(): void {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;

    // Play a sequence of 3 rising tones
    ALERT_NOTES.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.15);
      gain.gain.setValueAtTime(0, now + i * 0.15);
      gain.gain.linearRampToValueAtTime(0.3, now + i * 0.15 + 0.05);
      gain.gain.linearRampToValueAtTime(0, now + i * 0.15 + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.15);
      osc.stop(now + i * 0.15 + 0.13);
    });

    // Add a second set of tones for urgency (repeated pattern)
    [1100, 1320, 1760].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + 0.5 + i * 0.12);
      gain.gain.setValueAtTime(0, now + 0.5 + i * 0.12);
      gain.gain.linearRampToValueAtTime(0.25, now + 0.5 + i * 0.12 + 0.04);
      gain.gain.linearRampToValueAtTime(0, now + 0.5 + i * 0.12 + 0.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + 0.5 + i * 0.12);
      osc.stop(now + 0.5 + i * 0.12 + 0.11);
    });
  } catch {
    // Audio not available
  }
}

export function playSimpleAlert(): void {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;

    // Single sharp alert tone
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(1000, now);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.3, now + 0.03);
    gain.gain.linearRampToValueAtTime(0, now + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  } catch {
    // Audio not available
  }
}

// Resume audio context on user interaction
if (typeof window !== "undefined") {
  document.addEventListener(
    "click",
    () => {
      if (audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume();
      }
    },
    { once: true }
  );
}
