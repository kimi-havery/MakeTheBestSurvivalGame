// Emberfall Isle — sound, synthesized with WebAudio. No audio files:
// every effect is a few oscillators or a burst of filtered noise, so
// the game ships no assets and loads nothing over the network.
export function createSound() {
  const sound = { ctx: null, enabled: true, crackleTimer: 0 };
  sound.unlock = () => {
    if (!sound.ctx) {
      try {
        sound.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        sound.ctx = null;
      }
    }
    if (sound.ctx && sound.ctx.state === 'suspended') sound.ctx.resume();
  };
  sound.blip = (freq, dur, type, vol, slideTo) => {
    if (!sound.ctx || !sound.enabled) return;
    const t = sound.ctx.currentTime;
    const osc = sound.ctx.createOscillator();
    const gain = sound.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol || 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(sound.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  };
  sound.noise = (dur, vol, lowpass) => {
    if (!sound.ctx || !sound.enabled) return;
    const t = sound.ctx.currentTime;
    const len = Math.floor(sound.ctx.sampleRate * dur);
    const buf = sound.ctx.createBuffer(1, len, sound.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = sound.ctx.createBufferSource();
    src.buffer = buf;
    const filter = sound.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 1200;
    const gain = sound.ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.1, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(sound.ctx.destination);
    src.start(t);
  };
  sound.play = (name) => {
    if (!sound.ctx) return;
    switch (name) {
      case 'chop': sound.noise(0.08, 0.16, 900); sound.blip(140, 0.08, 'triangle', 0.1, 70); break;
      case 'pickup': sound.blip(660, 0.09, 'sine', 0.1, 990); break;
      case 'craft': sound.blip(440, 0.12, 'triangle', 0.1, 660); sound.blip(660, 0.14, 'triangle', 0.08, 880); break;
      case 'hurt': sound.blip(220, 0.2, 'sawtooth', 0.12, 90); break;
      case 'bite': sound.noise(0.15, 0.18, 700); sound.blip(180, 0.15, 'sawtooth', 0.1, 60); break;
      case 'howl': sound.blip(300, 0.9, 'sine', 0.05, 520); sound.blip(310, 0.9, 'sine', 0.04, 540); break;
      case 'eat': sound.blip(520, 0.08, 'sine', 0.09, 700); break;
      case 'feed': sound.noise(0.25, 0.1, 500); break;
      case 'dawn': sound.blip(392, 0.3, 'triangle', 0.09, 523); sound.blip(523, 0.4, 'triangle', 0.08, 659); break;
      case 'dusk': sound.blip(330, 0.4, 'triangle', 0.08, 220); break;
      case 'win': [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => sound.blip(f, 0.35, 'triangle', 0.1), i * 140)); break;
      case 'wolfDown': sound.blip(160, 0.25, 'square', 0.08, 50); break;
      default: break;
    }
  };
  // A soft crackle while a fire burns nearby; called every frame.
  sound.crackle = (nearFire, dt) => {
    sound.crackleTimer -= dt;
    if (nearFire && sound.crackleTimer <= 0) {
      sound.noise(0.05, 0.03, 2400);
      sound.crackleTimer = 0.12 + Math.random() * 0.25;
    }
  };
  return sound;
}
