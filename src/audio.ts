let ctx: AudioContext | null = null;
let muted = false;

function tone(freq: number, dur: number, vol: number, type: OscillatorType = 'sine') {
  if (muted) return;
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    } catch (e) {
      return;
    }
  }
  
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

export const playSound = {
  ensure: () => {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      } catch (e) {}
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume();
    }
  },
  
  setMuted: (v: boolean) => {
    muted = v;
  },
  
  isMuted: () => {
    return muted;
  },

  towerFire: (type: string) => {
    const frequencies: Record<string, number> = {
      blaster: 440,
      pulse: 320,
      sniper: 210,
      frost: 520,
      chain: 660,
      poison: 380,
      beacon: 120
    };
    const f = frequencies[type] || 440;
    tone(f, 0.06, 0.015, 'square');
  },
  
  enemyHit: () => {
    tone(700, 0.05, 0.01, 'sine');
  },
  
  enemyDeath: () => {
    tone(300, 0.12, 0.02, 'sine');
  },
  
  shieldBreak: () => {
    tone(900, 0.15, 0.03, 'triangle');
  },
  
  splitterSplit: () => {
    tone(500, 0.1, 0.02, 'square');
    setTimeout(() => tone(560, 0.1, 0.02, 'square'), 60);
  },
  
  leak: () => {
    tone(140, 0.25, 0.04, 'sawtooth');
  },
  
  place: () => {
    tone(300, 0.08, 0.03, 'square');
  },
  
  upgrade: () => {
    tone(520, 0.12, 0.03, 'triangle');
  },
  
  sell: () => {
    tone(260, 0.1, 0.02, 'triangle');
  },
  
  waveStart: () => {
    tone(440, 0.15, 0.03, 'triangle');
  },
  
  waveClear: () => {
    tone(500, 0.1, 0.03, 'triangle');
    setTimeout(() => tone(700, 0.15, 0.03, 'triangle'), 100);
  },
  
  ability: () => {
    tone(200, 0.3, 0.05, 'sawtooth');
    setTimeout(() => tone(320, 0.2, 0.04, 'sawtooth'), 80);
  },
  
  gameOver: () => {
    tone(160, 0.6, 0.06, 'sawtooth');
  },
  
  victory: () => {
    tone(660, 0.15, 0.05, 'triangle');
    setTimeout(() => tone(880, 0.25, 0.05, 'triangle'), 150);
  },
  
  insufficientFunds: () => {
    tone(180, 0.12, 0.03, 'square');
  }
};
