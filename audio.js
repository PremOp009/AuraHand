/**
 * ============================================================
 * AuraHands — Sound Effects Engine (audio.js)
 * ============================================================
 * Procedural audio synthesis using Web Audio API.
 * All sounds are generated in real-time — no external files.
 *
 * Sound types:
 *   - Ambient drone (mode-specific)
 *   - Fingertip movement tones
 *   - Gesture change chimes
 *   - Mode switch swoosh
 *   - Speed burst impacts
 *   - Lightning crackle
 *   - Portal hum
 * ============================================================
 */

class AuraAudio {
  constructor() {
    this.ctx = null;          // AudioContext (created on user interaction)
    this.masterGain = null;   // Master volume
    this.enabled = false;
    this.initialized = false;

    // Ambient drone nodes
    this.ambientOsc1 = null;
    this.ambientOsc2 = null;
    this.ambientGain = null;
    this.ambientFilter = null;

    // Volume levels
    this.masterVolume = 0.35;
    this.ambientVolume = 0.12;

    // Throttle: prevent sound spam
    this._lastTone = 0;
    this._lastBurst = 0;
    this._lastCrackle = 0;

    // Mode-specific drone frequencies
    this.modeFreqs = {
      cyberpunk: { f1: 55, f2: 82.5, filter: 400, type1: 'sawtooth', type2: 'square' },
      galaxy:    { f1: 65, f2: 98,   filter: 300, type1: 'sine', type2: 'sine' },
      fire:      { f1: 45, f2: 67.5, filter: 500, type1: 'sawtooth', type2: 'sawtooth' },
      electric:  { f1: 60, f2: 90,   filter: 600, type1: 'square', type2: 'sawtooth' },
      magic:     { f1: 72, f2: 108,  filter: 350, type1: 'sine', type2: 'triangle' },
      hologram:  { f1: 50, f2: 75,   filter: 450, type1: 'triangle', type2: 'sine' },
    };

    // Pre-generated noise buffer for crackle/burst effects
    this._noiseBuffer = null;
  }

  /**
   * Initialize audio context (must be called from a user gesture)
   */
  init() {
    if (this.initialized) return;

    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      
      // Master gain
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;
      this.masterGain.connect(this.ctx.destination);

      // Generate noise buffer (1 second of white noise)
      this._noiseBuffer = this._createNoiseBuffer(1);

      this.initialized = true;
    } catch (e) {
      console.warn('Web Audio API not available for sound effects');
    }
  }

  /**
   * Enable/disable sound effects
   */
  toggle() {
    if (!this.initialized) this.init();

    this.enabled = !this.enabled;

    if (this.enabled) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      this._startAmbient('cyberpunk');
    } else {
      this._stopAmbient();
    }

    return this.enabled;
  }

  /**
   * Create white noise buffer
   * @param {number} duration — Duration in seconds
   * @returns {AudioBuffer}
   */
  _createNoiseBuffer(duration) {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  // ─── Ambient Drone ──────────────────────────────────────────

  /**
   * Start ambient drone for current mode
   * @param {string} mode — Mode name
   */
  _startAmbient(mode) {
    if (!this.enabled || !this.ctx) return;
    this._stopAmbient();

    const cfg = this.modeFreqs[mode] || this.modeFreqs.cyberpunk;

    // Low-pass filter for warmth
    this.ambientFilter = this.ctx.createBiquadFilter();
    this.ambientFilter.type = 'lowpass';
    this.ambientFilter.frequency.value = cfg.filter;
    this.ambientFilter.Q.value = 2;

    // Gain for ambient
    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0;
    this.ambientGain.connect(this.ambientFilter);
    this.ambientFilter.connect(this.masterGain);

    // Oscillator 1 — base
    this.ambientOsc1 = this.ctx.createOscillator();
    this.ambientOsc1.type = cfg.type1;
    this.ambientOsc1.frequency.value = cfg.f1;
    this.ambientOsc1.connect(this.ambientGain);
    this.ambientOsc1.start();

    // Oscillator 2 — harmony (slight detune for richness)
    this.ambientOsc2 = this.ctx.createOscillator();
    this.ambientOsc2.type = cfg.type2;
    this.ambientOsc2.frequency.value = cfg.f2;
    this.ambientOsc2.detune.value = 5; // Slight detune for width
    this.ambientOsc2.connect(this.ambientGain);
    this.ambientOsc2.start();

    // Fade in over 1 second
    this.ambientGain.gain.setTargetAtTime(this.ambientVolume, this.ctx.currentTime, 0.3);
  }

  /**
   * Stop ambient drone with fade out
   */
  _stopAmbient() {
    if (this.ambientGain) {
      try {
        this.ambientGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
        const osc1 = this.ambientOsc1;
        const osc2 = this.ambientOsc2;
        setTimeout(() => {
          try { osc1?.stop(); } catch(e) {}
          try { osc2?.stop(); } catch(e) {}
        }, 500);
      } catch(e) {}
    }
    this.ambientOsc1 = null;
    this.ambientOsc2 = null;
    this.ambientGain = null;
    this.ambientFilter = null;
  }

  // ─── Mode Switch Sound ──────────────────────────────────────

  /**
   * Play swoosh + chime when switching visual modes
   * @param {string} newMode — New mode name
   */
  playModeSwitch(newMode) {
    if (!this.enabled || !this.ctx) return;

    const now = this.ctx.currentTime;

    // Swoosh: filtered noise sweep
    const noiseSource = this.ctx.createBufferSource();
    noiseSource.buffer = this._noiseBuffer;

    const swooshFilter = this.ctx.createBiquadFilter();
    swooshFilter.type = 'bandpass';
    swooshFilter.frequency.value = 500;
    swooshFilter.Q.value = 5;
    // Sweep frequency up
    swooshFilter.frequency.setValueAtTime(200, now);
    swooshFilter.frequency.exponentialRampToValueAtTime(3000, now + 0.15);
    swooshFilter.frequency.exponentialRampToValueAtTime(800, now + 0.3);

    const swooshGain = this.ctx.createGain();
    swooshGain.gain.setValueAtTime(0.15, now);
    swooshGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    noiseSource.connect(swooshFilter);
    swooshFilter.connect(swooshGain);
    swooshGain.connect(this.masterGain);
    noiseSource.start(now);
    noiseSource.stop(now + 0.4);

    // Chime: two-note rising tone
    const cfg = this.modeFreqs[newMode] || this.modeFreqs.cyberpunk;
    const chime = this.ctx.createOscillator();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(cfg.f1 * 4, now + 0.05);
    chime.frequency.exponentialRampToValueAtTime(cfg.f2 * 4, now + 0.2);

    const chimeGain = this.ctx.createGain();
    chimeGain.gain.setValueAtTime(0.12, now + 0.05);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

    chime.connect(chimeGain);
    chimeGain.connect(this.masterGain);
    chime.start(now + 0.05);
    chime.stop(now + 0.55);

    // Update ambient drone
    this._startAmbient(newMode);
  }

  // ─── Gesture Sound ──────────────────────────────────────────

  /**
   * Play a distinct sound for each recognized gesture
   * @param {string} gesture — Gesture name
   */
  playGesture(gesture) {
    if (!this.enabled || !this.ctx) return;

    const now = this.ctx.currentTime;

    switch (gesture) {
      case 'open_palm':
        this._playChord([330, 415, 523], 'sine', 0.08, 0.4, now);  // Bright major chord
        break;

      case 'fist':
        this._playImpact(80, 0.2, now);  // Low thud
        break;

      case 'peace':
        // Two ascending tones
        this._playTone(523, 'triangle', 0.1, 0.2, now);
        this._playTone(659, 'triangle', 0.1, 0.2, now + 0.08);
        break;

      case 'thumbs_up':
        this._playZap(now);  // Electric zap
        break;

      case 'pointing':
        this._playLaser(now);  // Laser beep
        break;
    }
  }

  // ─── Fingertip Movement Tone ────────────────────────────────

  /**
   * Play subtle tone based on fingertip movement speed
   * @param {number} speed — 0-1 normalized speed
   * @param {number} x — Normalized x position (0-1) for stereo pan
   */
  playMovementTone(speed, x) {
    if (!this.enabled || !this.ctx) return;

    // Throttle: max one tone every 80ms
    const now = this.ctx.currentTime;
    if (now - this._lastTone < 0.08) return;
    this._lastTone = now;

    if (speed < 0.05) return; // Skip very slow movement

    // Map speed to frequency (slow = low, fast = high)
    const freq = 200 + speed * 600;
    const vol = 0.02 + speed * 0.04;
    const duration = 0.05 + (1 - speed) * 0.05;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    // Stereo panning based on hand position
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = (x - 0.5) * 1.6; // -0.8 to 0.8

    osc.connect(gain);
    gain.connect(panner);
    panner.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  // ─── Speed Burst Sound ──────────────────────────────────────

  /**
   * Play impact/burst sound on fast hand movement
   * @param {number} speed — 0-1 normalized speed
   */
  playBurst(speed) {
    if (!this.enabled || !this.ctx) return;

    const now = this.ctx.currentTime;
    if (now - this._lastBurst < 0.15) return;
    this._lastBurst = now;

    // Sub-bass thump
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(100 + speed * 80, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.15);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.15 + speed * 0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);

    // Noise burst layer
    const noise = this.ctx.createBufferSource();
    noise.buffer = this._noiseBuffer;

    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'highpass';
    noiseFilter.frequency.value = 2000 + speed * 3000;

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.06 + speed * 0.06, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.12);
  }

  // ─── Lightning Crackle ──────────────────────────────────────

  /**
   * Play electric crackle sound
   */
  playCrackle() {
    if (!this.enabled || !this.ctx) return;

    const now = this.ctx.currentTime;
    if (now - this._lastCrackle < 0.1) return;
    this._lastCrackle = now;

    // Short noise burst with resonant bandpass
    const noise = this.ctx.createBufferSource();
    noise.buffer = this._noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3000 + Math.random() * 4000;
    filter.Q.value = 10;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04 + Math.random() * 0.03);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.08);
  }

  // ─── Portal Hum ────────────────────────────────────────────

  /**
   * Play/update portal activation hum
   * @param {boolean} active — Whether portal is active
   */
  playPortalHum(active) {
    if (!this.enabled || !this.ctx) return;

    if (active && !this._portalOsc) {
      const now = this.ctx.currentTime;

      // Deep oscillating hum
      this._portalOsc = this.ctx.createOscillator();
      this._portalOsc.type = 'sine';
      this._portalOsc.frequency.value = 110;

      // LFO for wobble
      this._portalLFO = this.ctx.createOscillator();
      this._portalLFO.frequency.value = 4;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 15;
      this._portalLFO.connect(lfoGain);
      lfoGain.connect(this._portalOsc.frequency);
      this._portalLFO.start(now);

      // Second harmonic
      this._portalOsc2 = this.ctx.createOscillator();
      this._portalOsc2.type = 'triangle';
      this._portalOsc2.frequency.value = 165;

      this._portalGain = this.ctx.createGain();
      this._portalGain.gain.setValueAtTime(0, now);
      this._portalGain.gain.setTargetAtTime(0.07, now, 0.3);

      this._portalOsc.connect(this._portalGain);
      this._portalOsc2.connect(this._portalGain);
      this._portalGain.connect(this.masterGain);
      this._portalOsc.start(now);
      this._portalOsc2.start(now);
    }

    if (!active && this._portalOsc) {
      const now = this.ctx.currentTime;
      this._portalGain.gain.setTargetAtTime(0, now, 0.15);
      const osc = this._portalOsc;
      const osc2 = this._portalOsc2;
      const lfo = this._portalLFO;
      setTimeout(() => {
        try { osc.stop(); } catch(e) {}
        try { osc2.stop(); } catch(e) {}
        try { lfo.stop(); } catch(e) {}
      }, 400);
      this._portalOsc = null;
      this._portalOsc2 = null;
      this._portalLFO = null;
      this._portalGain = null;
    }
  }

  // ─── Screenshot / Record Sounds ─────────────────────────────

  /**
   * Camera shutter click sound
   */
  playShutter() {
    if (!this.enabled || !this.ctx) return;

    const now = this.ctx.currentTime;

    // Short click noise
    const noise = this.ctx.createBufferSource();
    noise.buffer = this._noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 4000;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.setValueAtTime(0.001, now + 0.02);
    gain.gain.setValueAtTime(0.1, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.12);
  }

  /**
   * Record start beep
   */
  playRecordStart() {
    if (!this.enabled || !this.ctx) return;
    this._playTone(880, 'sine', 0.12, 0.15, this.ctx.currentTime);
  }

  /**
   * Record stop beep (lower pitch)
   */
  playRecordStop() {
    if (!this.enabled || !this.ctx) return;
    this._playTone(440, 'sine', 0.12, 0.15, this.ctx.currentTime);
  }

  // ─── Helper: Play a single tone ────────────────────────────

  _playTone(freq, type, volume, duration, startTime) {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  // ─── Helper: Play a chord ──────────────────────────────────

  _playChord(frequencies, type, volume, duration, startTime) {
    for (const freq of frequencies) {
      this._playTone(freq, type, volume / frequencies.length, duration, startTime);
    }
  }

  // ─── Helper: Low impact thud ───────────────────────────────

  _playImpact(freq, volume, startTime) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    osc.frequency.exponentialRampToValueAtTime(20, startTime + 0.2);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.25);

    // Add distortion for punch
    const waveshaper = this.ctx.createWaveShaper();
    waveshaper.curve = this._makeDistortionCurve(8);

    osc.connect(waveshaper);
    waveshaper.connect(gain);
    gain.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + 0.3);
  }

  // ─── Helper: Electric zap ─────────────────────────────────

  _playZap(startTime) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(800, startTime);
    osc.frequency.exponentialRampToValueAtTime(100, startTime + 0.15);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.2);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1500;
    filter.Q.value = 3;

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + 0.25);
  }

  // ─── Helper: Laser beep ───────────────────────────────────

  _playLaser(startTime) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1200, startTime);
    osc.frequency.exponentialRampToValueAtTime(300, startTime + 0.12);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.1, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.15);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + 0.18);
  }

  // ─── Helper: Distortion curve ─────────────────────────────

  _makeDistortionCurve(amount) {
    const samples = 256;
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((Math.PI + amount) * x) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  /**
   * Clean up all audio nodes
   */
  destroy() {
    this._stopAmbient();
    this.playPortalHum(false);
    if (this.ctx) {
      this.ctx.close();
    }
  }
}
