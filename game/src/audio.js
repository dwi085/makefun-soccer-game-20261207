// Striker Showdown — all sound is synthesised with WebAudio, no audio files.
// A tiny synth: short oscillator blips for kicks, a two-tone whistle, and a
// rising arpeggio when a goal goes in. Created lazily on the first user
// gesture, so browsers never block it, and silenced with M.

export function createSound() {
  const s = { ctx: null, muted: false };

  s.ensure = function ensure() {
    if (!s.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        s.ctx = new AC();
      } catch (e) { /* no audio on this machine: the game stays silent */ }
    }
    if (s.ctx && s.ctx.state === 'suspended') s.ctx.resume();
    return s.ctx;
  };

  function tone(freq, dur, type, vol, when = 0, slideTo = 0) {
    if (s.muted) return;
    const ctx = s.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  // A low thump when a foot meets the ball.
  s.kick = function kick(hard = false) {
    tone(hard ? 150 : 110, 0.09, 'sine', 0.5, 0, 55);
  };

  // A referee's whistle: two blasts, the second longer.
  s.whistle = function whistle(long = false) {
    tone(2350, 0.16, 'square', 0.12);
    tone(2350, long ? 0.55 : 0.16, 'square', 0.12, 0.22);
  };

  // Goal cheer: a quick rising arpeggio over a noise swell.
  s.goal = function goal() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.28, i * 0.09));
    tone(1319, 0.5, 'triangle', 0.22, 0.38);
  };

  s.click = function click() { tone(880, 0.05, 'sine', 0.2); };

  return s;
}
