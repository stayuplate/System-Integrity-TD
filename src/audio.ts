let ctx: AudioContext | null = null;
let muted = false;

// Background Drone nodes
let droneOsc1: OscillatorNode | null = null;
let droneOsc2: OscillatorNode | null = null;
let droneLfo: OscillatorNode | null = null;
let droneFilter: BiquadFilterNode | null = null;
let droneGain: GainNode | null = null;
let droneLfoGain: GainNode | null = null;
let currentWaveIntensity = 0;

function initAudioContext() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    } catch (e) {
      console.warn('Web Audio API not supported in this browser.', e);
    }
  }
}

function tone(freq: number, dur: number, vol: number, type: OscillatorType = 'sine') {
  if (muted) return;
  initAudioContext();
  if (!ctx) return;
  
  if (ctx.state === 'suspended') {
    ctx.resume();
  }

  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch (e) {
    // Suppress Web Audio exceptions
  }
}

// Deep resonant synth-bass sub sweep for heavy impacts
function synthBassGrowl(freq: number, dur: number, vol: number) {
  if (muted) return;
  initAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    ctx.resume();
  }

  try {
    const now = ctx.currentTime;
    
    // Detuned sawtooth oscillators for rich harmonics
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(freq, now);
    osc1.frequency.exponentialRampToValueAtTime(freq * 0.4, now + dur);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq - 3, now);
    osc2.frequency.exponentialRampToValueAtTime((freq - 3) * 0.4, now + dur);

    // Resonant lowpass filter sweep
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(10, now); // high resonance growl
    filter.frequency.setValueAtTime(freq * 5, now);
    filter.frequency.exponentialRampToValueAtTime(50, now + dur);

    // Fade out volume envelope
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc1.start();
    osc2.start();
    osc1.stop(now + dur);
    osc2.stop(now + dur);
  } catch (e) {
    // Suppress exceptions
  }
}

// Retro computer S&H (Sample and Hold) digital glitch sounds
function playGlitchSfx(freqBase: number, dur: number, vol: number) {
  if (muted) return;
  initAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    ctx.resume();
  }

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    // Glitchy square/sawwave mix
    osc.type = Math.random() > 0.5 ? 'square' : 'sawtooth';
    
    // Set up rapid random frequency jumps (Sample & Hold style)
    const steps = 6;
    const stepDur = dur / steps;
    
    for (let i = 0; i < steps; i++) {
      const stepTime = now + i * stepDur;
      const pitchMultiplier = 0.5 + Math.random() * 2.5;
      const freq = freqBase * pitchMultiplier;
      osc.frequency.setValueAtTime(freq, stepTime);
    }

    // Highpass or bandpass filter to sound mechanical and digitized
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freqBase * 1.5, now);
    filter.frequency.linearRampToValueAtTime(freqBase * 0.5, now + dur);
    filter.Q.setValueAtTime(4, now);

    // Stepped volume drops to give it a "bitcrushed" sample-rate look
    gain.gain.setValueAtTime(vol, now);
    for (let i = 1; i < steps; i++) {
      const stepTime = now + i * stepDur;
      gain.gain.setValueAtTime(vol * (1 - (i / steps)), stepTime);
    }
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(now + dur);
  } catch (e) {
    // Suppress exceptions
  }
}

export const playSound = {
  ensure: () => {
    initAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume();
    }
  },
  
  setMuted: (v: boolean) => {
    muted = v;
    if (muted) {
      playSound.stopDrone();
    } else {
      // If drone should be playing, resume/start it
      if (ctx && ctx.state === 'running' && currentWaveIntensity > 0) {
        playSound.startDrone();
      }
    }
  },
  
  isMuted: () => {
    return muted;
  },

  // Dark background industrial pulsing drone
  startDrone: () => {
    if (muted) return;
    initAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    // Prevent double creation
    if (droneOsc1 || droneOsc2) return;

    try {
      const now = ctx.currentTime;
      
      // Low base carrier oscillators (sub-basses)
      droneOsc1 = ctx.createOscillator();
      droneOsc2 = ctx.createOscillator();
      droneLfo = ctx.createOscillator();
      droneFilter = ctx.createBiquadFilter();
      droneGain = ctx.createGain();
      droneLfoGain = ctx.createGain();

      droneOsc1.type = 'sawtooth';
      // Low rumble tuned depending on active wave intensity
      const baseFreq = 48 + currentWaveIntensity * 1.5; // rising sub growl (F0 to G#0 range)
      droneOsc1.frequency.setValueAtTime(baseFreq, now);

      droneOsc2.type = 'triangle';
      droneOsc2.frequency.setValueAtTime(baseFreq * 1.5, now); // perfect fifth harmonic

      // Low pass resonant filter to keep it dark and warm
      droneFilter.type = 'lowpass';
      droneFilter.Q.setValueAtTime(8, now);
      // Filter frequency sweeps upwards as game gets intense
      const initialCutoff = 100 + currentWaveIntensity * 12;
      droneFilter.frequency.setValueAtTime(initialCutoff, now);

      // Low frequency oscillator (LFO) for deep breathing/pulse effect
      droneLfo.type = 'sine';
      droneLfo.frequency.setValueAtTime(0.4 + currentWaveIntensity * 0.05, now); // slightly speeds up in higher waves

      // Modulate the lowpass filter frequency with the LFO
      droneLfoGain.gain.setValueAtTime(45 + currentWaveIntensity * 3, now); // depth of the filter wobble
      
      // Ambient master volume level (very soft but felt)
      droneGain.gain.setValueAtTime(0.04 + (currentWaveIntensity * 0.004), now);

      // Connection layout:
      // droneLfo -> droneLfoGain -> droneFilter.frequency
      // droneOsc1/2 -> droneFilter -> droneGain -> destination
      droneLfo.connect(droneLfoGain);
      droneLfoGain.connect(droneFilter.frequency);
      
      droneOsc1.connect(droneFilter);
      droneOsc2.connect(droneFilter);
      droneFilter.connect(droneGain);
      droneGain.connect(ctx.destination);

      droneOsc1.start();
      droneOsc2.start();
      droneLfo.start();
    } catch (e) {
      console.error('Failed to start ambient drone', e);
    }
  },

  stopDrone: () => {
    try {
      if (droneOsc1) { droneOsc1.stop(); droneOsc1.disconnect(); droneOsc1 = null; }
      if (droneOsc2) { droneOsc2.stop(); droneOsc2.disconnect(); droneOsc2 = null; }
      if (droneLfo) { droneLfo.stop(); droneLfo.disconnect(); droneLfo = null; }
      if (droneFilter) { droneFilter.disconnect(); droneFilter = null; }
      if (droneGain) { droneGain.disconnect(); droneGain = null; }
      if (droneLfoGain) { droneLfoGain.disconnect(); droneLfoGain = null; }
    } catch (e) {}
  },

  setWaveIntensity: (waveNumber: number) => {
    currentWaveIntensity = Math.min(20, waveNumber);
    if (!muted && droneOsc1 && droneFilter && droneGain && ctx) {
      const now = ctx.currentTime;
      const baseFreq = 48 + currentWaveIntensity * 1.5;
      const filterCutoff = 100 + currentWaveIntensity * 12;
      const lfoSpeed = 0.4 + currentWaveIntensity * 0.05;
      const vol = 0.04 + (currentWaveIntensity * 0.004);

      // Smoothly transition parameters to build real escalating wave tension
      droneOsc1.frequency.exponentialRampToValueAtTime(baseFreq, now + 1.5);
      if (droneOsc2) droneOsc2.frequency.exponentialRampToValueAtTime(baseFreq * 1.5, now + 1.5);
      droneFilter.frequency.exponentialRampToValueAtTime(filterCutoff, now + 1.5);
      if (droneLfo) droneLfo.frequency.setValueAtTime(lfoSpeed, now);
      droneGain.gain.linearRampToValueAtTime(vol, now + 1.5);
    } else if (!muted && waveNumber > 0 && !droneOsc1) {
      playSound.startDrone();
    }
  },

  towerFire: (type: string) => {
    if (type === 'sniper') {
      // Massive sub growl laser railgun discharge
      synthBassGrowl(150, 0.55, 0.065);
    } else if (type === 'pulse') {
      // Ground shaking sonic pulse bomb
      synthBassGrowl(120, 0.4, 0.05);
    } else if (type === 'frost') {
      // Cold whistling freeze chord
      tone(480, 0.35, 0.015, 'sine');
      setTimeout(() => tone(640, 0.25, 0.01, 'sine'), 50);
    } else if (type === 'chain') {
      // Crackling high voltage electric snap
      playGlitchSfx(700, 0.08, 0.02);
    } else if (type === 'poison') {
      // Corrosive acid spray hiss
      tone(360, 0.12, 0.02, 'triangle');
    } else if (type === 'beacon') {
      // System diagnostics beep
      tone(880, 0.05, 0.015, 'sine');
    } else {
      // Blaster: classic quick micro-pulse round
      tone(380, 0.07, 0.015, 'square');
    }
  },
  
  enemyHit: () => {
    // Punchy electronic dynamic bass kick
    synthBassGrowl(90, 0.08, 0.015);
  },
  
  enemyDeath: () => {
    // Mechanical digital core deletion glitch
    playGlitchSfx(380, 0.18, 0.035);
  },
  
  shieldBreak: () => {
    // High-frequency glass shatter glitch
    playGlitchSfx(1100, 0.25, 0.045);
  },
  
  splitterSplit: () => {
    // Quick double splitting synth bip-bop
    playGlitchSfx(480, 0.14, 0.03);
  },
  
  leak: () => {
    // System core breach alarm horn
    synthBassGrowl(80, 0.45, 0.06);
    setTimeout(() => synthBassGrowl(70, 0.45, 0.06), 150);
  },
  
  place: () => {
    // Digital system mount click
    tone(420, 0.08, 0.03, 'triangle');
    setTimeout(() => tone(560, 0.1, 0.03, 'sine'), 60);
  },
  
  upgrade: () => {
    // Upward-sweeping power leveling sound
    tone(440, 0.1, 0.03, 'sine');
    setTimeout(() => tone(660, 0.15, 0.03, 'sine'), 80);
    setTimeout(() => tone(990, 0.2, 0.03, 'sine'), 160);
  },
  
  sell: () => {
    // Downward sweep de-allocation sound
    tone(400, 0.1, 0.03, 'sine');
    setTimeout(() => tone(250, 0.15, 0.03, 'sine'), 80);
  },
  
  waveStart: () => {
    // Digital warning chime for incoming threat wave
    tone(300, 0.2, 0.04, 'sawtooth');
    setTimeout(() => tone(450, 0.25, 0.04, 'sawtooth'), 120);
  },
  
  waveClear: () => {
    // Triumphant micro-melody
    tone(523.25, 0.12, 0.035, 'triangle'); // C5
    setTimeout(() => tone(659.25, 0.12, 0.035, 'triangle'), 80); // E5
    setTimeout(() => tone(783.99, 0.2, 0.04, 'triangle'), 160); // G5
  },
  
  ability: () => {
    // Massive tactical ability deployment drone
    synthBassGrowl(130, 0.5, 0.07);
    setTimeout(() => synthBassGrowl(220, 0.4, 0.06), 100);
  },
  
  gameOver: () => {
    playSound.stopDrone();
    // Heavy decrescendo death drone
    synthBassGrowl(100, 0.8, 0.08);
    setTimeout(() => synthBassGrowl(60, 1.2, 0.08), 200);
  },
  
  victory: () => {
    playSound.stopDrone();
    // System integrity secured triumphant neon fanfare
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((f, idx) => {
      setTimeout(() => tone(f, 0.3, 0.05, 'triangle'), idx * 120);
    });
  },
  
  insufficientFunds: () => {
    // Harsh error buzzy glitch
    tone(130, 0.12, 0.04, 'sawtooth');
  }
};
