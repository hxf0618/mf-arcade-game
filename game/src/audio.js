// All sound is synthesized with WebAudio oscillators — no audio files, no
// network. The context is created on the first user gesture (browsers refuse
// audio before one), and every effect is a short envelope on an oscillator so
// nothing keeps ringing after its moment has passed.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') void context.resume();
      return context;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0.16;
    master.connect(context.destination);
    return context;
  }

  /** One blip: an oscillator that slides from `from` Hz to `to` Hz over `seconds`. */
  function blip({ from, to, seconds, type = 'square', gain = 1 }) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(1, from), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + seconds);
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(amp);
    amp.connect(master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  /** A noisy burst for explosions: a sawtooth falling fast, plus a low thump. */
  function boom() {
    blip({ from: 220, to: 38, seconds: 0.28, type: 'sawtooth', gain: 0.9 });
    blip({ from: 90, to: 30, seconds: 0.2, type: 'sine', gain: 0.9 });
  }

  return {
    /** Call from any key or pointer handler: unlocks audio for the session. */
    unlock() {
      ensure();
    },
    shoot() {
      blip({ from: 920, to: 340, seconds: 0.07, type: 'square', gain: 0.35 });
    },
    pop() {
      boom();
    },
    hit() {
      blip({ from: 320, to: 70, seconds: 0.35, type: 'sawtooth', gain: 0.8 });
      blip({ from: 160, to: 40, seconds: 0.3, type: 'sine', gain: 0.7 });
    },
    gem() {
      blip({ from: 1180, to: 1180, seconds: 0.07, type: 'sine', gain: 0.5 });
      setTimeout(() => blip({ from: 1560, to: 1560, seconds: 0.1, type: 'sine', gain: 0.5 }), 60);
    },
    nova() {
      blip({ from: 180, to: 1400, seconds: 0.4, type: 'sawtooth', gain: 0.5 });
      setTimeout(boom, 120);
    },
    wave() {
      blip({ from: 392, to: 392, seconds: 0.12, type: 'triangle', gain: 0.6 });
      setTimeout(() => blip({ from: 523, to: 523, seconds: 0.18, type: 'triangle', gain: 0.6 }), 130);
    },
    over() {
      const notes = [392, 311, 233, 175];
      notes.forEach((note, i) => {
        setTimeout(() => blip({ from: note, to: note * 0.94, seconds: 0.34, type: 'triangle', gain: 0.6 }), i * 190);
      });
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
