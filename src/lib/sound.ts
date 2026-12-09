/**
 * Bộ hiệu ứng âm thanh Web Audio API nhẹ kiểu Duolingo (không cần file mp3,
 * an toàn tuyệt đối trên iPhone Safari).
 */
let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = "sine",
  gainPeak = 0.08,
  delaySec = 0
) {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // Ignore audio errors
  }
}

export const thamieSound = {
  click(enabled: boolean) {
    if (!enabled) return;
    playTone(540, 0.07, "triangle", 0.05);
  },
  success(enabled: boolean) {
    if (!enabled) return;
    playTone(587.33, 0.14, "sine", 0.08, 0); // D5
    playTone(880, 0.22, "sine", 0.09, 0.1); // A5
  },
  unlock(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 0.12, "sine", 0.08, 0); // C5
    playTone(659.25, 0.12, "sine", 0.08, 0.09); // E5
    playTone(783.99, 0.14, "sine", 0.08, 0.18); // G5
    playTone(1046.5, 0.28, "sine", 0.09, 0.27); // C6
  },
  alert(enabled: boolean) {
    if (!enabled) return;
    playTone(392, 0.16, "triangle", 0.07, 0); // G4
    playTone(311.13, 0.22, "triangle", 0.07, 0.14); // Eb4
  },
};
