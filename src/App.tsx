import { useState, useEffect, useRef, MouseEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Activity,
  Volume2,
  VolumeX,
  Bomb
} from 'lucide-react';
import { playSound } from './audio';
import { COLS, ROWS, MAX_WAVES, TOWER_DEFS, ENEMY_DEFS, DIFFICULTY, LANES, FLYING_PATH } from './constants';
import { Tower, Enemy, Projectile, EffectVisual, DifficultyType, TowerType } from './types';
import {
  getDistance,
  LANE_A_CELLS,
  LANE_B_CELLS,
  FLYING_PATH_CELLS,
  PATH_TILES_SET,
  positionAlong,
  highscores,
  updateBeaconBuffs
} from './utils';

// Import our modularized sub-components
import SelectScreen from './components/SelectScreen';
import EndScreen from './components/EndScreen';
import PlayHud from './components/PlayHud';
import UpgradePanel from './components/UpgradePanel';
import ArmoryPanel from './components/ArmoryPanel';

const CELL_SIZE = 46;

export default function App() {
  // Persistence high scores state
  const [easyHighScore, setEasyHighScore] = useState<number>(0);
  const [normalHighScore, setNormalHighScore] = useState<number>(0);
  const [hardHighScore, setHardHighScore] = useState<number>(0);

  // Core Game State
  const [gameState, setGameState] = useState<'select_difficulty' | 'playing' | 'victory' | 'game_over'>('select_difficulty');
  const [difficulty, setDifficulty] = useState<DifficultyType>('easy');
  const [gold, setGold] = useState<number>(200);
  const [lives, setLives] = useState<number>(20);
  const [wave, setWave] = useState<number>(0);
  const [waveActive, setWaveActive] = useState<boolean>(false);
  
  // Selection States
  const [selectedShopTower, setSelectedShopTower] = useState<TowerType | 'airstrike' | null>(null);
  const [selectedTower, setSelectedTower] = useState<Tower | null>(null);
  const [selectedCell, setSelectedCell] = useState<{ col: number; row: number } | null>(null);
  const [enemyCount, setEnemyCount] = useState<number>(0);

  // Active abilities timers and cooldowns
  const [airstrikeCooldown, setAirstrikeCooldown] = useState<number>(0);
  const [overclockCooldown, setOverclockCooldown] = useState<number>(0);
  const [overclockTimer, setOverclockTimer] = useState<number>(0);

  // Sound/Mute preference
  const [audioMuted, setAudioMuted] = useState<boolean>(false);

  // Game Engine High Frequency entity references (bypasses React lag)
  const towersRef = useRef<Tower[]>([]);
  const enemiesRef = useRef<Enemy[]>([]);
  const projectilesRef = useRef<Projectile[]>([]);
  const effectsRef = useRef<EffectVisual[]>([]);
  
  // Spawning Queue references
  const enemySpawningQueueRef = useRef<{ type: any; lane: string; delay: number }[]>([]);
  const spawnTimerRef = useRef<number>(0);

  // Render & Camera Refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const screenShakeRef = useRef<number>(0);
  const glitchTimerRef = useRef<number>(0);

  // Load Highscores
  useEffect(() => {
    setEasyHighScore(highscores.getBest('easy'));
    setNormalHighScore(highscores.getBest('normal'));
    setHardHighScore(highscores.getBest('hard'));
  }, []);

  // Set Mute in Audio Engine
  useEffect(() => {
    playSound.setMuted(audioMuted);
  }, [audioMuted]);

  // Audio initial start ambient drones
  useEffect(() => {
    if (gameState === 'playing') {
      playSound.startDrone();
    } else {
      playSound.stopDrone();
    }
  }, [gameState]);

  // Toggle Mute
  const handleToggleMute = () => {
    setAudioMuted(prev => !prev);
    playSound.ensure();
  };

  // Keyboard controls listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'playing') return;

      if (e.key === '1') handleAirstrikeBtn();
      if (e.key === '2') handleOverclockBtn();

      const key = e.key.toLowerCase();
      if (key === 'q') setSelectedShopTower('blaster');
      if (key === 'w') setSelectedShopTower('pulse');
      if (key === 'e') setSelectedShopTower('sniper');
      if (key === 'r') setSelectedShopTower('frost');
      if (key === 't') setSelectedShopTower('chain');
      if (key === 'y') setSelectedShopTower('poison');
      if (key === 'u') setSelectedShopTower('beacon');

      if (e.key === 'Escape') {
        setSelectedShopTower(null);
        setSelectedTower(null);
        setSelectedCell(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, airstrikeCooldown, overclockTimer, overclockCooldown, selectedTower, selectedShopTower]);

  // Starts the simulation
  const handleStartGame = (diff: DifficultyType) => {
    playSound.ability();
    setDifficulty(diff);
    
    const cfg = DIFFICULTY[diff];
    setGold(cfg.startGold);
    setLives(cfg.startLives);
    setWave(0);
    setWaveActive(false);
    setSelectedShopTower(null);
    setSelectedTower(null);
    setSelectedCell(null);
    
    towersRef.current = [];
    enemiesRef.current = [];
    projectilesRef.current = [];
    effectsRef.current = [];
    enemySpawningQueueRef.current = [];
    
    setGameState('playing');
  };

  // Restarts the exact simulation difficulty
  const handleRestart = () => {
    handleStartGame(difficulty);
  };

  // Back to Menu screen
  const handleBackToMenu = () => {
    playSound.ensure();
    setGameState('select_difficulty');
  };

  // Select shop item program
  const handleSelectShopTower = (type: TowerType | null) => {
    setSelectedShopTower(type);
    setSelectedTower(null);
  };

  // Deploys a vertical Orbital Airstrike payload
  const triggerAirstrike = (col: number) => {
    if (airstrikeCooldown > 0) return;
    setAirstrikeCooldown(24);
    setSelectedShopTower(null);
    playSound.ability();

    const targetX = (col + 0.5) * CELL_SIZE;

    // Place warning target indicators
    for (let r = 0; r < ROWS; r++) {
      const targetY = (r + 0.5) * CELL_SIZE;
      effectsRef.current.push({
        id: `air_marker_${r}_${Math.random()}`,
        type: 'airstrike_marker',
        x: targetX,
        y: targetY,
        color: '#ffb454',
        size: 0,
        maxSize: 18,
        duration: 1.2,
        age: 0
      });
    }

    // Trigger bombs delay drops
    for (let r = 0; r < ROWS; r++) {
      const targetY = (r + 0.5) * CELL_SIZE;
      setTimeout(() => {
        if (gameState !== 'playing') return;
        playSound.leak();
        screenShakeRef.current = Math.min(30, screenShakeRef.current + 8);
        glitchTimerRef.current = Math.max(glitchTimerRef.current, 0.22);

        // Visual bomb animation
        effectsRef.current.push({
          id: `air_bomb_${r}_${Math.random()}`,
          type: 'airstrike_bomb',
          x: targetX,
          y: targetY,
          color: '#ffb454',
          size: 5,
          maxSize: 42,
          duration: 0.45,
          age: 0
        });

        // Damage ground and air units
        enemiesRef.current.forEach(enemy => {
          const d = getDistance(enemy.x, enemy.y, targetX, targetY);
          if (d <= 55) {
            dealDamageToEnemy(enemy, 160);
          }
        });
      }, 1200 + r * 140);
    }
  };

  // Buttons triggers
  const handleAirstrikeBtn = () => {
    if (airstrikeCooldown > 0) return;
    playSound.ensure();
    setSelectedShopTower('airstrike');
    setSelectedTower(null);
  };

  const handleOverclockBtn = () => {
    if (overclockCooldown > 0) return;
    playSound.ensure();
    playSound.ability();
    setOverclockTimer(6.5);
    setOverclockCooldown(20);
    glitchTimerRef.current = Math.max(glitchTimerRef.current, 0.15);
  };

  // Upgrades selected tower
  const handleUpgradeTower = (tower: Tower) => {
    const def = TOWER_DEFS[tower.type];
    const cost = Math.round(def.cost * 0.8 * tower.level);
    
    if (gold < cost) {
      playSound.insufficientFunds();
      return;
    }

    playSound.upgrade();
    setGold(prev => prev - cost);
    
    tower.level += 1;
    tower.totalInvested += cost;

    // Amplify stats
    tower.damage = Math.round(tower.damage * 1.35);
    tower.range = tower.range * 1.05;
    tower.cooldown = tower.cooldown * 0.93;

    updateBeaconBuffs(towersRef.current, CELL_SIZE);
    setSelectedTower({ ...tower }); // trigger re-render
  };

  // Sells (recycles) selected tower
  const handleSellTower = (tower: Tower) => {
    const refund = Math.round(tower.totalInvested * 0.6);
    playSound.sell();
    setGold(prev => prev + refund);

    towersRef.current = towersRef.current.filter(t => t.id !== tower.id);
    setSelectedTower(null);
    updateBeaconBuffs(towersRef.current, CELL_SIZE);
  };

  // Handle grid constructs / selections / airstrikes clicks
  const handleGridClick = (e: MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const col = Math.floor(x / CELL_SIZE);
    const row = Math.floor(y / CELL_SIZE);

    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return;

    // Handle orbital airstrike trigger
    if (selectedShopTower === 'airstrike') {
      triggerAirstrike(col);
      return;
    }

    // Check if clicking existing tower
    const clickedTower = towersRef.current.find(t => t.col === col && t.row === row);
    if (clickedTower) {
      playSound.ensure();
      setSelectedTower(clickedTower);
      setSelectedShopTower(null);
      return;
    }

    // Try constructing weapon module
    if (selectedShopTower) {
      const type = selectedShopTower as TowerType;
      const def = TOWER_DEFS[type];

      // Check cost
      if (gold < def.cost) {
        playSound.insufficientFunds();
        return;
      }

      // Check if coordinate is occupied by paths or other structures
      const isPath = PATH_TILES_SET.has(`${col},${row}`);
      if (isPath) {
        playSound.insufficientFunds(); // represents illegal coordinate audio
        return;
      }

      playSound.place();
      setGold(prev => prev - def.cost);

      const newTower: Tower = {
        id: 't_' + Math.random().toString(36).substring(2, 9),
        col,
        row,
        type,
        level: 1,
        cooldownTimer: 0,
        totalInvested: def.cost,
        antiAir: def.antiAir,
        color: def.color,
        damage: def.damage,
        range: def.range,
        cooldown: def.cooldown,
        splash: def.splash,
        slowFactor: def.slowFactor,
        slowDuration: def.slowDuration,
        chainCount: def.chainCount,
        chainFalloff: def.chainFalloff,
        chainRange: def.chainRange,
        poisonDamage: def.poisonDamage,
        poisonTicks: def.poisonTicks,
        poisonTickInterval: def.poisonTickInterval,
        maxStacks: def.maxStacks,
        buffAuraDamageMult: def.buffDamageBase,
        buffAuraCooldownMult: def.buffCooldownBase,
        buffDamageMult: 1.0,
        buffCooldownMult: 1.0
      };

      towersRef.current.push(newTower);
      updateBeaconBuffs(towersRef.current, CELL_SIZE);
      
      // Keep shop item selected for quick-build unless shift is released, but here we can keep it active
      setSelectedShopTower(null);
      return;
    }

    // Deselect
    setSelectedTower(null);
    setSelectedShopTower(null);
  };

  // Deploy Next Wave sector
  const handleDeployWave = () => {
    if (waveActive) return;
    playSound.waveStart();

    const nextWave = wave + 1;
    setWave(nextWave);
    setWaveActive(true);

    const isBossWave = nextWave % 5 === 0;
    const count = 4 + nextWave * 3;
    const interval = Math.max(0.24, 0.95 - nextWave * 0.035);

    const queue: { type: any; lane: string; delay: number }[] = [];

    // Formulate spawn intervals & layout
    if (isBossWave) {
      queue.push({ type: 'boss', lane: 'A', delay: 1.0 });
    } else {
      for (let i = 0; i < count; i++) {
        let type: any = 'basic';
        const rand = Math.random();

        if (nextWave >= 2 && rand > 0.8) type = 'fast';
        if (nextWave >= 4 && rand > 0.65 && type === 'basic') type = 'tank';
        if (nextWave >= 6 && rand > 0.55 && type === 'basic') type = 'splitter';
        if (nextWave >= 8 && rand > 0.5 && type === 'basic') type = 'flying';
        if (nextWave >= 11 && rand > 0.45 && type === 'basic') type = 'shielded';

        const lane = Math.random() > 0.5 ? 'A' : 'B';
        queue.push({ type, lane, delay: i === 0 ? 0.3 : interval });
      }
    }

    enemySpawningQueueRef.current = queue;
    spawnTimerRef.current = 0;
  };

  // Damage program
  function dealDamageToEnemy(enemy: Enemy, damage: number, bypassShield = false) {
    if (enemy.hp <= 0) return;

    if (bypassShield) {
      enemy.hp -= damage;
    } else {
      enemy.shieldRegenTimer = ENEMY_DEFS[enemy.type].shieldRegenDelay ?? 3;
      if (enemy.shield > 0) {
        if (damage >= enemy.shield) {
          const rem = damage - enemy.shield;
          enemy.shield = 0;
          enemy.hp -= rem;

          // Shield break particles
          const shards: any[] = [];
          for (let i = 0; i < 6; i++) {
            shards.push({
              x: 0,
              y: 0,
              vx: (Math.random() - 0.5) * 80,
              vy: (Math.random() - 0.5) * 80,
              angle: Math.random() * Math.PI,
              vAngle: (Math.random() - 0.5) * 5,
              points: [
                { x: -3, y: -3 },
                { x: 3, y: -2 },
                { x: 0, y: 3 }
              ]
            });
          }

          effectsRef.current.push({
            id: 'shatter_' + Math.random().toString(36).substring(2, 9),
            type: 'shatter',
            x: enemy.x,
            y: enemy.y,
            color: '#38bdf8',
            size: 1,
            maxSize: 1,
            duration: 0.45,
            age: 0,
            shards
          });
        } else {
          enemy.shield -= damage;
        }
      } else {
        enemy.hp -= damage;
      }
    }

    // Impact splatters
    effectsRef.current.push({
      id: 'imp_' + Math.random().toString(36).substring(2, 9),
      type: 'impact',
      x: enemy.x + (Math.random() - 0.5) * 6,
      y: enemy.y + (Math.random() - 0.5) * 6,
      color: enemy.color,
      size: 1.5,
      maxSize: 8,
      duration: 0.12,
      age: 0
    });

    // Boss Enrage alert
    if (enemy.type === 'boss' && !enemy.enraged) {
      const threshold = ENEMY_DEFS.boss.enrageThreshold ?? 0.3;
      if (enemy.hp / enemy.maxHp <= threshold) {
        enemy.enraged = true;
        playSound.ability();
        screenShakeRef.current = 14;
      }
    }
  }

  // Physics simulation loop (updates every frame)
  useEffect(() => {
    if (gameState !== 'playing') return;

    let lastTime = performance.now();
    let animId: number;

    const tick = (now: number) => {
      let dt = (now - lastTime) / 1000;
      if (dt > 0.15) dt = 0.15; // prevent huge physics jumps on tab backgrounding
      lastTime = now;

      // 1. Decrement cooldowns
      if (airstrikeCooldown > 0) {
        setAirstrikeCooldown(prev => Math.max(0, prev - dt));
      }
      if (overclockCooldown > 0) {
        setOverclockCooldown(prev => Math.max(0, prev - dt));
      }
      if (overclockTimer > 0) {
        setOverclockTimer(prev => Math.max(0, prev - dt));
      }

      // 2. Spawn next enemy in queue
      if (waveActive && enemySpawningQueueRef.current.length > 0) {
        spawnTimerRef.current += dt;
        const nextInQueue = enemySpawningQueueRef.current[0];

        if (spawnTimerRef.current >= nextInQueue.delay) {
          spawnTimerRef.current = 0;
          enemySpawningQueueRef.current.shift(); // remove from queue

          const eDef = ENEMY_DEFS[nextInQueue.type];

          // HP & Reward Scaling
          const diffCfg = DIFFICULTY[difficulty];
          const hpScale = 1 + diffCfg.hpScaleRate * (wave - 1);
          const rScale = 1 + diffCfg.rewardScaleRate * (wave - 1);

          const finalHp = Math.round(eDef.hp * hpScale);
          const finalShield = eDef.shield ? Math.round(eDef.shield * hpScale) : 0;
          const finalReward = Math.round(eDef.reward * rScale);

          const newEnemy: Enemy = {
            id: 'e_' + Math.random().toString(36).substring(2, 9),
            type: nextInQueue.type,
            lane: nextInQueue.lane === 'F' ? 'A' : (nextInQueue.lane as 'A' | 'B'),
            flies: !!eDef.flies,
            hp: finalHp,
            maxHp: finalHp,
            shield: finalShield,
            maxShield: finalShield,
            speed: eDef.speed,
            reward: finalReward,
            leak: eDef.leak,
            color: eDef.color,
            progress: 0,
            x: -20,
            y: -20,
            slowTimer: 0,
            slowFactor: 0,
            poisonEffects: [],
            shieldRegenTimer: 0,
            enraged: false,
            splitsInto: eDef.splitsInto,
            splitCount: eDef.splitCount
          };

          const pathCells = newEnemy.flies ? FLYING_PATH_CELLS : newEnemy.lane === 'A' ? LANE_A_CELLS : LANE_B_CELLS;
          const pos = positionAlong(pathCells, 0, CELL_SIZE);
          newEnemy.x = pos.x;
          newEnemy.y = pos.y;
          enemiesRef.current.push(newEnemy);
        }
      }

      const activeEnemies: Enemy[] = [];
      const pendingSplits: { parent: Enemy }[] = [];

      enemiesRef.current.forEach(enemy => {
        // Handle Poison
        if (enemy.poisonEffects.length > 0) {
          enemy.poisonEffects.forEach(effect => {
            effect.timer += dt;
            if (effect.timer >= effect.tickInterval) {
              effect.timer = 0;
              effect.ticksRemaining--;
              dealDamageToEnemy(enemy, effect.damagePerTick, true);
            }
          });
          enemy.poisonEffects = enemy.poisonEffects.filter(effect => effect.ticksRemaining > 0);
        }

        // Handle Slows
        if (enemy.slowTimer > 0) {
          enemy.slowTimer -= dt;
          if (enemy.slowTimer <= 0) {
            enemy.slowFactor = 0;
          }
        }

        // Handle Shield Regen
        if (enemy.shield < enemy.maxShield) {
          if (enemy.shieldRegenTimer > 0) {
            enemy.shieldRegenTimer -= dt;
          } else {
            const regenRate = ENEMY_DEFS[enemy.type].shieldRegenRate ?? 10;
            enemy.shield = Math.min(enemy.maxShield, enemy.shield + regenRate * dt);
          }
        }

        // Check Death
        if (enemy.hp <= 0) {
          setGold(prev => prev + enemy.reward);
          playSound.enemyDeath();

          glitchTimerRef.current = Math.max(glitchTimerRef.current, enemy.type === 'boss' ? 0.45 : 0.15);

          const isBoss = enemy.type === 'boss';
          const shardCount = isBoss ? 24 : 8;
          const shards: any[] = [];

          for (let i = 0; i < shardCount; i++) {
            const angle = (i / shardCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
            const velocity = (isBoss ? 50 : 30) + Math.random() * (isBoss ? 120 : 60);
            const vx = Math.cos(angle) * velocity;
            const vy = Math.sin(angle) * velocity;
            const size = (isBoss ? 4 : 2.5) + Math.random() * (isBoss ? 11 : 4.5);

            const points = [
              { x: -size + Math.random() * size, y: -size + Math.random() * size },
              { x: size * 1.6 * Math.cos(0.6) + Math.random() * 3, y: -size * 0.5 + Math.random() * 3 },
              { x: -size * 0.5 + Math.random() * 3, y: size * 1.6 * Math.sin(0.6) + Math.random() * 3 }
            ];

            shards.push({
              x: 0,
              y: 0,
              vx,
              vy,
              angle: Math.random() * Math.PI * 2,
              vAngle: (Math.random() - 0.5) * (isBoss ? 16 : 8),
              points
            });
          }

          effectsRef.current.push({
            id: 'shatter_' + Math.random().toString(36).substring(2, 9),
            type: 'shatter',
            x: enemy.x,
            y: enemy.y,
            color: enemy.color,
            size: 1,
            maxSize: 1,
            duration: isBoss ? 1.5 : 0.85,
            age: 0,
            shards
          });

          if (enemy.splitsInto && enemy.splitCount) {
            pendingSplits.push({ parent: enemy });
          }
          return;
        }

        // Handle Movement
        const path = enemy.flies ? FLYING_PATH_CELLS : enemy.lane === 'A' ? LANE_A_CELLS : LANE_B_CELLS;
        const slowMult = 1 - enemy.slowFactor;
        const currentSpeed = enemy.speed * (enemy.enraged ? 1.7 : 1) * slowMult;
        const progressIncrement = (currentSpeed / CELL_SIZE) * dt;

        enemy.progress += progressIncrement;

        if (enemy.progress >= path.length - 0.5) {
          setLives(prev => {
            const nextLives = prev - enemy.leak;
            if (nextLives <= 0) {
              setGameState('game_over');
              playSound.gameOver();
              highscores.reportWave(difficulty, wave);
              if (difficulty === 'easy') setEasyHighScore(Math.max(easyHighScore, wave));
              if (difficulty === 'normal') setNormalHighScore(Math.max(normalHighScore, wave));
              if (difficulty === 'hard') setHardHighScore(Math.max(hardHighScore, wave));
              setWaveActive(false);
            }
            return Math.max(0, nextLives);
          });
          playSound.leak();
          glitchTimerRef.current = Math.max(glitchTimerRef.current, 0.45);
          return;
        }

        const nextPos = positionAlong(path, enemy.progress, CELL_SIZE);
        enemy.x = nextPos.x;
        enemy.y = nextPos.y;
        activeEnemies.push(enemy);
      });

      // Handle Splits
      pendingSplits.forEach(({ parent }) => {
        playSound.splitterSplit();
        const splitType = parent.splitsInto!;
        const splitCount = parent.splitCount!;
        const splitDef = ENEMY_DEFS[splitType];

        for (let i = 0; i < splitCount; i++) {
          const splitEnemy: Enemy = {
            id: 'e_split_' + Math.random().toString(36).substring(2, 9),
            type: splitType,
            lane: parent.lane,
            flies: !!splitDef.flies,
            hp: splitDef.hp,
            maxHp: splitDef.hp,
            shield: 0,
            maxShield: 0,
            speed: splitDef.speed,
            reward: splitDef.reward,
            leak: splitDef.leak,
            color: splitDef.color,
            progress: Math.max(0, parent.progress - i * 0.15 - 0.1),
            x: parent.x,
            y: parent.y,
            slowTimer: 0,
            slowFactor: 0,
            poisonEffects: [],
            shieldRegenTimer: 0,
            enraged: false
          };
          activeEnemies.push(splitEnemy);
        }
      });

      enemiesRef.current = activeEnemies;
      setEnemyCount(activeEnemies.length);

      // Handle Projectiles
      const nextProjectiles: Projectile[] = [];
      projectilesRef.current.forEach(proj => {
        let reached = false;
        const target = enemiesRef.current.find(e => e.id === proj.targetEnemyId);

        if (target) {
          proj.targetX = target.x;
          proj.targetY = target.y;
        }

        const dist = getDistance(proj.x, proj.y, proj.targetX, proj.targetY);
        const step = proj.speed * dt;

        if (step >= dist) {
          reached = true;
          proj.x = proj.targetX;
          proj.y = proj.targetY;
        } else {
          const dirX = (proj.targetX - proj.x) / dist;
          const dirY = (proj.targetY - proj.y) / dist;
          proj.x += dirX * step;
          proj.y += dirY * step;
        }

        if (reached) {
          if (proj.splash > 0) {
            const radius = proj.splash * CELL_SIZE;
            effectsRef.current.push({
              id: 'exp_' + Math.random().toString(36).substring(2, 9),
              type: 'explosion',
              x: proj.x,
              y: proj.y,
              color: proj.color,
              size: 5,
              maxSize: radius,
              duration: 0.4,
              age: 0
            });

            enemiesRef.current.forEach(enemy => {
              if (enemy.flies) return;
              if (getDistance(enemy.x, enemy.y, proj.x, proj.y) <= radius) {
                dealDamageToEnemy(enemy, proj.damage);
                if (proj.slowFactor && proj.slowDuration) {
                  enemy.slowTimer = proj.slowDuration;
                  enemy.slowFactor = Math.max(enemy.slowFactor, proj.slowFactor);
                }
              }
            });
          } else {
            if (target) {
              dealDamageToEnemy(target, proj.damage);
              if (proj.type === 'poison_dart' && proj.poisonDamage && proj.poisonTicks && proj.poisonTickInterval) {
                const maxStacks = TOWER_DEFS.poison.maxStacks ?? 3;
                if (target.poisonEffects.length < maxStacks) {
                  target.poisonEffects.push({
                    damagePerTick: proj.poisonDamage,
                    ticksRemaining: proj.poisonTicks,
                    tickInterval: proj.poisonTickInterval,
                    timer: 0
                  });
                }
              }
            }
          }
        } else {
          nextProjectiles.push(proj);
        }
      });
      projectilesRef.current = nextProjectiles;

      // Handle Towers firing
      towersRef.current.forEach(tower => {
        if (tower.type === 'beacon') return;

        if (tower.cooldownTimer > 0) {
          tower.cooldownTimer -= dt;
        }

        if (tower.cooldownTimer <= 0) {
          const rangePx = tower.range * CELL_SIZE;
          const tx = (tower.col + 0.5) * CELL_SIZE;
          const ty = (tower.row + 0.5) * CELL_SIZE;

          let target: Enemy | null = null;
          let bestProgress = -1;

          enemiesRef.current.forEach(enemy => {
            if (enemy.flies && !tower.antiAir) return;
            const d = getDistance(tx, ty, enemy.x, enemy.y);
            if (d <= rangePx && enemy.progress > bestProgress) {
              bestProgress = enemy.progress;
              target = enemy;
            }
          });

          if (target) {
            const activeCd = tower.cooldown * tower.buffCooldownMult * (overclockTimer > 0 ? 0.714 : 1);
            tower.cooldownTimer = activeCd;
            const currentDmg = Math.round(tower.damage * tower.buffDamageMult);

            playSound.towerFire(tower.type);
            glitchTimerRef.current = Math.max(
              glitchTimerRef.current,
              tower.type === 'sniper' ? 0.16 : tower.type === 'pulse' ? 0.11 : 0.05
            );

            if (tower.type === 'chain') {
              const hitEnemyIds = [target.id];
              dealDamageToEnemy(target, currentDmg);

              const points = [
                { x: tx, y: ty },
                { x: target.x, y: target.y }
              ];

              let currentChainTarget = target;
              let chainCount = (tower.chainCount ?? 2) - 1;
              let chainDmg = currentDmg * (tower.chainFalloff ?? 0.7);
              const chainRangePx = (tower.chainRange ?? tower.range) * CELL_SIZE;

              while (chainCount > 0) {
                let nextChainTarget: Enemy | null = null;
                let closestDist = Infinity;

                enemiesRef.current.forEach(enemy => {
                  if (hitEnemyIds.includes(enemy.id) || (enemy.flies && !tower.antiAir)) return;
                  const d = getDistance(currentChainTarget.x, currentChainTarget.y, enemy.x, enemy.y);
                  if (d <= chainRangePx && d < closestDist) {
                    closestDist = d;
                    nextChainTarget = enemy;
                  }
                });

                if (nextChainTarget) {
                  hitEnemyIds.push(nextChainTarget.id);
                  dealDamageToEnemy(nextChainTarget, Math.round(chainDmg));
                  points.push({ x: nextChainTarget.x, y: nextChainTarget.y });
                  chainDmg *= (tower.chainFalloff ?? 0.7);
                  currentChainTarget = nextChainTarget;
                  chainCount--;
                } else {
                  break;
                }
              }

              effectsRef.current.push({
                id: 'lightning_' + Math.random().toString(36).substring(2, 9),
                type: 'lightning',
                x: tx,
                y: ty,
                color: tower.color,
                size: 3,
                maxSize: 3,
                duration: 0.15,
                age: 0,
                points
              });
            } else {
              let projType: 'bullet' | 'missile' | 'laser_beam' | 'poison_dart' = 'bullet';
              let speed = 380;

              if (tower.type === 'pulse') {
                projType = 'missile';
                speed = 240;
              } else if (tower.type === 'poison') {
                projType = 'poison_dart';
                speed = 340;
              } else if (tower.type === 'sniper') {
                projType = 'laser_beam';
                speed = 1600;
              }

              projectilesRef.current.push({
                id: 'p_' + Math.random().toString(36).substring(2, 9),
                type: projType,
                x: tx,
                y: ty,
                targetX: target.x,
                targetY: target.y,
                speed,
                color: tower.color,
                damage: currentDmg,
                splash: tower.splash ?? 0,
                targetEnemyId: target.id,
                slowFactor: tower.slowFactor,
                slowDuration: tower.slowDuration,
                poisonDamage: tower.poisonDamage ? Math.round(tower.poisonDamage * tower.buffDamageMult) : undefined,
                poisonTicks: tower.poisonTicks,
                poisonTickInterval: tower.poisonTickInterval
              });
            }
          }
        }
      });

      // Handle Effects animation
      const nextEffects: EffectVisual[] = [];
      effectsRef.current.forEach(eff => {
        eff.age += dt;
        if (eff.age < eff.duration) {
          if (eff.type === 'explosion' || eff.type === 'impact') {
            const ratio = eff.age / eff.duration;
            eff.size = eff.maxSize * ratio;
          } else if (eff.type === 'airstrike_marker') {
            eff.size = eff.maxSize * Math.sin((eff.age / eff.duration) * Math.PI);
          } else if (eff.type === 'airstrike_bomb') {
            const ratio = eff.age / eff.duration;
            eff.size = eff.maxSize * ratio;
          } else if (eff.type === 'shatter' && eff.shards) {
            eff.shards.forEach(shard => {
              shard.x += shard.vx * dt;
              shard.y += shard.vy * dt;
              shard.angle += shard.vAngle * dt;
              shard.vx *= 0.94;
              shard.vy *= 0.94;
            });
          }
          nextEffects.push(eff);
        }
      });
      effectsRef.current = nextEffects;

      // Handle Screen Shake & Glitch Decay
      if (screenShakeRef.current > 0) {
        screenShakeRef.current = Math.max(0, screenShakeRef.current - dt * 35);
      }
      if (glitchTimerRef.current > 0) {
        glitchTimerRef.current = Math.max(0, glitchTimerRef.current - dt);
      }

      // Check wave clear
      if (waveActive && enemySpawningQueueRef.current.length === 0 && enemiesRef.current.length === 0) {
        setWaveActive(false);
        playSound.waveClear();
        const waveBonus = 40 + wave * 5;
        setGold(prev => prev + waveBonus);

        if (wave === MAX_WAVES) {
          setGameState('victory');
          playSound.victory();
          highscores.reportWave(difficulty, wave);
          if (difficulty === 'easy') setEasyHighScore(Math.max(easyHighScore, wave));
          if (difficulty === 'normal') setNormalHighScore(Math.max(normalHighScore, wave));
          if (difficulty === 'hard') setHardHighScore(Math.max(hardHighScore, wave));
        }
      }

      renderCanvas();
      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [gameState, waveActive, wave, difficulty, gold, lives]);

  // Visual rendering engine (handles grid, towers, enemies, projectiles, particles, HUD, etc.)
  const renderCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.save();

    // Screen Shake
    if (screenShakeRef.current > 0) {
      const dx = (Math.random() - 0.5) * screenShakeRef.current;
      const dy = (Math.random() - 0.5) * screenShakeRef.current;
      ctx.translate(dx, dy);
    }

    // VHS / CRT screen glitch
    if (glitchTimerRef.current > 0 && Math.random() > 0.4) {
      const offset = (Math.random() - 0.5) * 12 * glitchTimerRef.current;
      ctx.translate(offset, 0);
    }

    // Render paths
    const drawPath = (path: { col: number; row: number }[], glowColor: string, color: string) => {
      ctx.save();

      // Thick background track
      ctx.lineWidth = 14;
      ctx.strokeStyle = '#0a0f0d';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      path.forEach((node, idx) => {
        const tx = (node.col + 0.5) * CELL_SIZE;
        const ty = (node.row + 0.5) * CELL_SIZE;
        if (idx === 0) ctx.moveTo(tx, ty);
        else ctx.lineTo(tx, ty);
      });
      ctx.stroke();

      // Core pipeline
      ctx.lineWidth = 16;
      ctx.strokeStyle = '#18221e';
      ctx.beginPath();
      path.forEach((node, idx) => {
        const tx = (node.col + 0.5) * CELL_SIZE;
        const ty = (node.row + 0.5) * CELL_SIZE;
        if (idx === 0) ctx.moveTo(tx, ty);
        else ctx.lineTo(tx, ty);
      });
      ctx.stroke();

      // Neon pulsing outline
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
      ctx.lineWidth = 3;
      ctx.strokeStyle = color + '40'; // low alpha
      ctx.setLineDash([12, 18]);
      ctx.lineDashOffset = -Math.round(Date.now() / 35) % 30;
      ctx.beginPath();
      path.forEach((node, idx) => {
        const tx = (node.col + 0.5) * CELL_SIZE;
        const ty = (node.row + 0.5) * CELL_SIZE;
        if (idx === 0) ctx.moveTo(tx, ty);
        else ctx.lineTo(tx, ty);
      });
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.shadowBlur = 0;

      // Fine central conduit
      ctx.lineWidth = 1;
      ctx.strokeStyle = color + '90';
      ctx.beginPath();
      path.forEach((node, idx) => {
        const tx = (node.col + 0.5) * CELL_SIZE;
        const ty = (node.row + 0.5) * CELL_SIZE;
        if (idx === 0) ctx.moveTo(tx, ty);
        else ctx.lineTo(tx, ty);
      });
      ctx.stroke();

      ctx.restore();
    };

    drawPath(LANE_A_CELLS, 'rgba(255, 180, 84, 0.1)', '#ffb454');
    drawPath(LANE_B_CELLS, 'rgba(255, 180, 84, 0.1)', '#ffb454');
    drawPath(FLYING_PATH_CELLS, 'rgba(199, 125, 255, 0.08)', '#c77dff');

    // Draw Beacons ranges / auras
    towersRef.current.forEach(tower => {
      if (tower.type === 'beacon') {
        ctx.beginPath();
        ctx.arc((tower.col + 0.5) * CELL_SIZE, (tower.row + 0.5) * CELL_SIZE, tower.range * CELL_SIZE, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 95, 168, 0.2)';
        ctx.fillStyle = 'rgba(255, 95, 168, 0.03)';
        ctx.fill();
        ctx.stroke();
      }
    });

    // Draw Effects (e.g., airstrike markers, lightning etc.)
    effectsRef.current.forEach(effect => {
      if (effect.type === 'airstrike_marker') {
        ctx.save();
        ctx.shadowColor = effect.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size, 0, Math.PI * 2);
        ctx.strokeStyle = effect.color;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(effect.x - effect.size, effect.y);
        ctx.lineTo(effect.x + effect.size, effect.y);
        ctx.moveTo(effect.x, effect.y - effect.size);
        ctx.lineTo(effect.x, effect.y + effect.size);
        ctx.stroke();
        ctx.restore();
      }

      if (effect.type === 'lightning' && effect.points && effect.points.length > 1) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(effect.points[0].x, effect.points[0].y);
        for (let i = 1; i < effect.points.length; i++) {
          const ptPrev = effect.points[i - 1];
          const ptCurr = effect.points[i];
          const midX = (ptPrev.x + ptCurr.x) / 2 + (Math.random() - 0.5) * 16;
          const midY = (ptPrev.y + ptCurr.y) / 2 + (Math.random() - 0.5) * 16;
          ctx.lineTo(midX, midY);
          ctx.lineTo(ptCurr.x, ptCurr.y);
        }
        ctx.strokeStyle = '#fff066';
        ctx.lineWidth = 3;
        ctx.shadowColor = '#fff066';
        ctx.shadowBlur = 12;
        ctx.stroke();
        ctx.restore();
      }
    });

    // Draw Towers pedestals
    [...towersRef.current]
      .sort((a, b) => a.row - b.row)
      .forEach(tower => {
        const tx = (tower.col + 0.5) * CELL_SIZE;
        const ty = (tower.row + 0.5) * CELL_SIZE;
        const height = 15 + tower.level * 3.5;
        const color = tower.color;

        ctx.save();

        // Screen-tearing glitch effect on towers when firing
        if (glitchTimerRef.current > 0 && Math.random() > 0.5) {
          ctx.shadowColor = '#ff2a2a';
          ctx.shadowBlur = 10;
          ctx.translate((Math.random() - 0.5) * 3, 0);
        } else {
          ctx.shadowColor = color;
          ctx.shadowBlur = 8;
        }

        // Base Shadow
        ctx.beginPath();
        ctx.ellipse(tx + 3, ty + 3, 17, 11, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
        ctx.fill();

        // 3D Hexagonal Pedestal Cylinder
        const basePts: { x: number; y: number }[] = [];
        const topPts: { x: number; y: number }[] = [];

        for (let i = 0; i < 6; i++) {
          const theta = (i * Math.PI) / 3;
          const rx = 15;
          const ry = 9;
          const bx = tx + Math.cos(theta) * rx;
          const by = ty + Math.sin(theta) * ry;
          basePts.push({ x: bx, y: by });
          topPts.push({ x: bx, y: by - height });
        }

        // Draw vertical side panels
        for (let i = 0; i < 6; i++) {
          const nextIdx = (i + 1) % 6;
          const bp1 = basePts[i];
          const bp2 = basePts[nextIdx];
          const tp1 = topPts[i];
          const tp2 = topPts[nextIdx];

          ctx.beginPath();
          ctx.moveTo(bp1.x, bp1.y);
          ctx.lineTo(bp2.x, bp2.y);
          ctx.lineTo(tp2.x, tp2.y);
          ctx.lineTo(tp1.x, tp1.y);
          ctx.closePath();

          let brightness = 0.15;
          if (i === 1 || i === 2 || i === 3) brightness = 0.38;
          else if (i === 0 || i === 4) brightness = 0.25;
          else brightness = 0.12;

          ctx.fillStyle = `rgba(${Math.min(255, parseInt(color.slice(1, 3), 16) * brightness)}, ${Math.min(
            255,
            parseInt(color.slice(3, 5), 16) * brightness
          )}, ${Math.min(255, parseInt(color.slice(5, 7), 16) * brightness)}, 0.95)`;
          ctx.strokeStyle = color + '50';
          ctx.lineWidth = 1;
          ctx.fill();
          ctx.stroke();
        }

        // Top hexagon cap
        ctx.beginPath();
        ctx.moveTo(topPts[0].x, topPts[0].y);
        for (let i = 1; i < 6; i++) {
          ctx.lineTo(topPts[i].x, topPts[i].y);
        }
        ctx.closePath();
        ctx.fillStyle = '#060a08';
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Inner glowing ring on cap
        ctx.beginPath();
        ctx.ellipse(tx, ty - height, 8, 5, 0, 0, Math.PI * 2);
        ctx.fillStyle = color + '40';
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.stroke();

        // Floating particle orb above cap
        const floatY = ty - height - 8 - Math.sin(Date.now() / 240) * 2.5;
        ctx.beginPath();
        ctx.ellipse(tx, floatY, 11, 7, 0, 0, Math.PI * 2);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.restore();
      });

    // Draw Enemies
    enemiesRef.current.forEach(enemy => {
      const ex = enemy.x;
      const ey = enemy.y;

      ctx.save();
      ctx.translate(ex, ey);

      // Ice chilling effect rings
      if (enemy.slowFactor > 0) {
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(125, 232, 255, 0.15)';
        ctx.strokeStyle = 'rgba(125, 232, 255, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.fill();
        ctx.stroke();
      }

      // Poison bubble glow aura
      if (enemy.poisonEffects.length > 0) {
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(139, 212, 80, 0.18)';
        ctx.fill();
      }

      // Enraged outer spinning indicator
      if (enemy.enraged) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 42, 42, 0.75)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.restore();
      }

      // Spinning enemy visual anomaly geometry
      const rotSpeed = (enemy.speed / 40) * 0.8;
      const angle = (Date.now() / 1000) * rotSpeed * (enemy.id.charCodeAt(3) % 2 === 0 ? 1 : -1);

      const drawAnomaly = (ox: number, oy: number, customColor?: string) => {
        ctx.save();
        ctx.translate(ox, oy);
        const color = customColor || enemy.color;
        ctx.strokeStyle = color;
        ctx.fillStyle = color + '12';
        ctx.lineWidth = 1.8;

        const baseSize = enemy.type === 'boss' ? 24 : enemy.type === 'tank' ? 14 : 9.5;
        const breath = 1 + Math.sin(Date.now() / 110 + enemy.progress * 4.5) * 0.12;
        const s = baseSize * breath;

        ctx.rotate(angle);

        if (enemy.type === 'fast') {
          // Sharp cross / windmill lines
          ctx.beginPath();
          for (let i = 0; i < 4; i++) {
            const rot = (i * Math.PI) / 2;
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(rot) * s * 1.5, Math.sin(rot) * s * 1.5);
          }
          ctx.stroke();

          // Inner shifting triangle
          ctx.rotate(-angle * 2);
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.lineTo(s * 0.65, s * 0.45);
          ctx.lineTo(-s * 0.65, s * 0.45);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (enemy.type === 'tank') {
          // Hexagonal fortified geometry
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const rot = (i * Math.PI) / 3;
            ctx.lineTo(Math.cos(rot) * s, Math.sin(rot) * s);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Outer shield dashed line
          ctx.beginPath();
          ctx.arc(0, 0, s * 1.35, 0, Math.PI * 2);
          ctx.setLineDash([4, 5]);
          ctx.stroke();
          ctx.setLineDash([]);

          // Shifting inner command block
          ctx.rotate(-angle * 1.6);
          ctx.beginPath();
          ctx.rect(-s / 3.5, -s / 3.5, (s * 2) / 3.5, (s * 2) / 3.5);
          ctx.fillStyle = '#0a0f0d';
          ctx.fill();
          ctx.stroke();
        } else if (enemy.type === 'flying') {
          // Sharp double-diamond geometry (representing air drone)
          ctx.beginPath();
          for (let i = 0; i < 4; i++) {
            const rot = (i * Math.PI) / 2;
            ctx.lineTo(Math.cos(rot) * s * 1.3, Math.sin(rot) * s * 1.3);
          }
          ctx.closePath();
          ctx.stroke();

          ctx.beginPath();
          ctx.rect(-s * 0.55, -s * 0.55, s * 1.1, s * 1.1);
          ctx.stroke();

          for (let i = 0; i < 4; i++) {
            const rot = (i * Math.PI) / 2 + Math.PI / 4;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(rot) * s * 1.5, Math.sin(rot) * s * 1.5);
            ctx.stroke();
          }
        } else if (enemy.type === 'shielded') {
          // Shifting double concentric circles and outer squares
          ctx.beginPath();
          ctx.arc(0, 0, s * 1.25, 0, Math.PI * 2);
          ctx.stroke();

          ctx.rotate(-angle * 2.2);
          ctx.beginPath();
          ctx.rect(-s * 0.65, -s * 0.65, s * 1.3, s * 1.3);
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(0, 0, s * 0.45, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.fill();
        } else if (enemy.type === 'splitter' || enemy.type === 'splitling') {
          // Double circle split cells
          ctx.beginPath();
          ctx.ellipse(-s * 0.4, 0, s * 0.55, s * 0.55, 0, 0, Math.PI * 2);
          ctx.ellipse(s * 0.4, 0, s * 0.55, s * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(-s * 0.4, 0, 2, 0, Math.PI * 2);
          ctx.arc(s * 0.4, 0, 2, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
        } else if (enemy.type === 'boss') {
          // Megalithic central core with floating orbital shards
          ctx.beginPath();
          ctx.arc(0, 0, s, 0, Math.PI * 2);
          ctx.stroke();

          for (let i = 0; i < 12; i++) {
            const rot = (i * Math.PI) / 6;
            ctx.beginPath();
            ctx.moveTo(Math.cos(rot) * s * 0.3, Math.sin(rot) * s * 0.3);
            ctx.lineTo(Math.cos(rot) * s * 1.15, Math.sin(rot) * s * 1.15);
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(Math.cos(rot) * s * 1.15, Math.sin(rot) * s * 1.15, 3.5, 0, Math.PI * 2);
            ctx.fillStyle = color;
            ctx.fill();
          }

          ctx.rotate(-angle * 1.5);
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const rot = (i * Math.PI) / 4;
            ctx.lineTo(Math.cos(rot) * s * 0.7, Math.sin(rot) * s * 0.7);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(0, 0, s * 0.3, 0, Math.PI * 2);
          ctx.fillStyle = '#060a08';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else {
          // Standard core diamond shape
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.lineTo(s, 0);
          ctx.lineTo(0, s);
          ctx.lineTo(-s, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.rotate(-angle * 2);
          ctx.beginPath();
          ctx.rect(-s * 0.42, -s * 0.42, s * 0.84, s * 0.84);
          ctx.stroke();
        }

        ctx.restore();
      };

      // Chromatic Aberration glitch for enemies on crash/shake
      if (glitchTimerRef.current > 0 && Math.random() > 0.4) {
        drawAnomaly(-2, 0, '#ff3366');
        drawAnomaly(2, 0, '#00f0ff');
      } else {
        ctx.shadowColor = enemy.color;
        ctx.shadowBlur = 8;
        drawAnomaly(0, 0);
        ctx.shadowBlur = 0;
      }

      ctx.restore();

      // Health and Shield Status Bars (centered above enemy)
      const barW = 20;
      const barH = 3;
      const barX = ex - barW / 2;
      const barY = ey - 13;

      if (enemy.maxShield > 0) {
        const sY = barY - 4;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
        ctx.fillRect(barX, sY, barW, barH - 1);
        ctx.fillStyle = '#38bdf8';
        const shieldPct = (enemy.shield / enemy.maxShield) * barW;
        ctx.fillRect(barX, sY, shieldPct, barH - 1);
      }

      ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
      ctx.fillRect(barX, barY, barW, barH);
      ctx.fillStyle = enemy.enraged ? '#ff2a2a' : '#ff5f5a';
      const hpPct = (enemy.hp / enemy.maxHp) * barW;
      ctx.fillRect(barX, barY, hpPct, barH);

      // Stacked Acid Poison Bubbles
      if (enemy.poisonEffects.length > 0) {
        ctx.fillStyle = '#8bd450';
        for (let i = 0; i < enemy.poisonEffects.length; i++) {
          ctx.beginPath();
          ctx.arc(barX + 3 + i * 4, barY - 6, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });

    // Draw Projectiles
    projectilesRef.current.forEach(proj => {
      const px = proj.x;
      const py = proj.y;

      ctx.save();
      ctx.shadowColor = proj.color;
      ctx.shadowBlur = 8;
      ctx.fillStyle = proj.color;
      ctx.strokeStyle = proj.color;

      if (proj.type === 'missile') {
        const dx = proj.targetX - proj.x;
        const dy = proj.targetY - proj.y;
        const angle = Math.atan2(dy, dx);
        ctx.translate(proj.x, proj.y);
        ctx.rotate(angle);

        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(-6, -4);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-6, 4);
        ctx.closePath();
        ctx.fill();

        // Shifting missile engine fire trail
        ctx.shadowBlur = 12;
        ctx.shadowColor = '#ff8a4f';
        ctx.fillStyle = '#ff8a4f';
        ctx.beginPath();
        ctx.arc(-8 - Math.random() * 4, (Math.random() - 0.5) * 3, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (proj.type === 'poison_dart') {
        const dx = proj.targetX - proj.x;
        const dy = proj.targetY - proj.y;
        const angle = Math.atan2(dy, dx);
        ctx.translate(proj.x, proj.y);
        ctx.rotate(angle);

        ctx.beginPath();
        ctx.ellipse(0, 0, 5, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Glowing white tip
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(2, 0, 1, 0, Math.PI * 2);
        ctx.fill();
      } else if (proj.type === 'laser_beam') {
        ctx.shadowBlur = 14;
        ctx.shadowColor = '#c77dff';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.beginPath();
        ctx.moveTo(proj.x, proj.y);
        const jitterX = (Math.random() - 0.5) * 2;
        const jitterY = (Math.random() - 0.5) * 2;
        ctx.lineTo(proj.x + jitterX, proj.y + jitterY);
        ctx.stroke();
      } else {
        // Standard fast bullet capsule
        const dx = proj.targetX - proj.x;
        const dy = proj.targetY - proj.y;
        const angle = Math.atan2(dy, dx);
        ctx.translate(proj.x, proj.y);
        ctx.rotate(angle);

        ctx.beginPath();
        ctx.roundRect(-4.5, -1.8, 9, 3.6, 1.8);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(-2.2, -0.8, 5.5, 1.6, 0.8);
        ctx.fill();
      }

      ctx.restore();
    });

    // Draw explosions and impact effects
    effectsRef.current.forEach(effect => {
      if (effect.type === 'explosion') {
        ctx.save();
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size, 0, Math.PI * 2);
        ctx.strokeStyle = effect.color;
        ctx.lineWidth = 3.5 * (1 - effect.age / effect.duration);
        ctx.fillStyle = 'rgba(255, 138, 79, 0.1)';
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (effect.type === 'airstrike_bomb') {
        ctx.save();
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 180, 84, 0.18)';
        ctx.strokeStyle = '#ffb454';
        ctx.lineWidth = 2.5;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (effect.type === 'impact') {
        ctx.save();
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size / 1.8, 0, Math.PI * 2);
        ctx.strokeStyle = effect.color;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }

      if (effect.type === 'shatter' && effect.shards) {
        const opacity = 1 - effect.age / effect.duration;
        ctx.save();
        ctx.globalAlpha = opacity;
        effect.shards.forEach(shard => {
          ctx.save();
          ctx.translate(effect.x + shard.x, effect.y + shard.y);
          ctx.rotate(shard.angle);
          ctx.beginPath();
          ctx.moveTo(shard.points[0].x, shard.points[0].y);
          for (let i = 1; i < shard.points.length; i++) {
            ctx.lineTo(shard.points[i].x, shard.points[i].y);
          }
          ctx.closePath();
          ctx.fillStyle = effect.color + '25';
          ctx.strokeStyle = effect.color;
          ctx.lineWidth = 1.5;
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        });
        ctx.restore();
      }
    });

    ctx.restore();

    // Subtle CRT horizontal scanlines overlay
    ctx.save();
    ctx.strokeStyle = 'rgba(10, 15, 13, 0.13)';
    ctx.lineWidth = 1.2;
    for (let y = 0; y < canvas.height; y += 3) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    // VHS full horizontal screen glitch lines
    if (glitchTimerRef.current > 0) {
      for (let i = 0; i < 2; i++) {
        const y = Math.random() * canvas.height;
        const h = 2 + Math.random() * 12;
        ctx.fillStyle = i === 0 ? 'rgba(255, 95, 168, 0.12)' : 'rgba(125, 232, 255, 0.12)';
        ctx.fillRect(0, y, canvas.width, h);

        ctx.strokeStyle = i === 0 ? 'rgba(255, 95, 168, 0.35)' : 'rgba(125, 232, 255, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  // Render main screen layouts
  return (
    <div className="min-h-screen bg-[#070b09] text-[#e6ece9] p-4 flex flex-col items-center justify-start relative overflow-x-hidden selection:bg-[#ffb454]/30 selection:text-white">
      {/* HUD Bar */}
      <header className="w-full max-w-5xl flex items-center justify-between border-b border-[#24302b] pb-4 mb-6">
        <div className="flex items-center gap-3">
          <Activity className="w-6 h-6 text-[#ffb454] animate-pulse" />
          <div>
            <h1 className="font-mono text-xl font-bold tracking-widest text-[#e6ece9]">
              SYSTEM INTEGRITY
            </h1>
            <p className="text-[10px] text-[#7f938c] font-mono uppercase tracking-wider">
              Channel Defense Terminal v4.8
            </p>
          </div>
        </div>

        {/* Audio / Mute controls */}
        <button
          onClick={handleToggleMute}
          title={audioMuted ? 'Unmute Audio' : 'Mute Audio'}
          className="p-2 border border-[#24302b] hover:border-[#ffb454]/40 rounded-lg bg-[#131a17] transition cursor-pointer text-gray-400 hover:text-white focus:outline-none"
        >
          {audioMuted ? <VolumeX className="w-4 h-4 text-gray-500" /> : <Volume2 className="w-4 h-4 text-[#ffb454]" />}
        </button>
      </header>

      {/* Main Container */}
      <main className="w-full max-w-5xl flex flex-col gap-6">
        <AnimatePresence mode="wait">
          {gameState === 'select_difficulty' && (
            <SelectScreen
              easyHighScore={easyHighScore}
              normalHighScore={normalHighScore}
              hardHighScore={hardHighScore}
              onStartGame={handleStartGame}
            />
          )}

          {gameState === 'playing' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col gap-6"
            >
              {/* Play HUD */}
              <PlayHud
                wave={wave}
                gold={gold}
                lives={lives}
                enemyCount={enemyCount}
                overclockTimer={overclockTimer}
              />

              {/* Grid Canvas Zone */}
              <div className="flex flex-col items-center justify-center relative">
                <div
                  id="boardWrap"
                  className="relative bg-[#0a0f0d] border border-[#24302b] rounded-xl overflow-visible shadow-2xl mx-auto cursor-crosshair select-none transition-all duration-300"
                  style={{
                    width: `${COLS * CELL_SIZE}px`,
                    height: `${ROWS * CELL_SIZE}px`,
                    boxShadow: '0 20px 50px rgba(0, 0, 0, 0.75), inset 0 0 30px rgba(255, 180, 84, 0.05)'
                  }}
                >
                  <canvas
                    ref={canvasRef}
                    width={COLS * CELL_SIZE}
                    height={ROWS * CELL_SIZE}
                    onClick={handleGridClick}
                    className="absolute inset-0 z-10"
                  />

                  {/* HTML overlay highlights (e.g. towers selector range or rings) */}
                  {towersRef.current.map(tower => {
                    const isSelected = selectedTower?.id === tower.id;
                    return (
                      <div
                        key={tower.id}
                        onClick={() => setSelectedTower(tower)}
                        className={`absolute z-20 rounded-full cursor-pointer transition ${
                          isSelected ? 'border border-[#ffb454]' : ''
                        }`}
                        style={{
                          left: `${tower.col * CELL_SIZE}px`,
                          top: `${tower.row * CELL_SIZE}px`,
                          width: `${CELL_SIZE}px`,
                          height: `${CELL_SIZE}px`
                        }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Ability Bar & Upgrade Section */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Abilities */}
                <div className="bg-[#131a17] border border-[#24302b] rounded-xl p-5 flex flex-col gap-3">
                  <h3 className="font-mono text-xs text-[#ffb454] uppercase tracking-wider">
                    SYSTEM ABILITIES
                  </h3>

                  <div className="flex flex-col gap-2">
                    <button
                      onClick={handleAirstrikeBtn}
                      disabled={airstrikeCooldown > 0}
                      className="group p-3 border border-[#24302b] hover:border-amber-500/40 rounded-lg bg-[#1a2320] text-left transition disabled:opacity-40 flex items-center justify-between cursor-pointer focus:outline-none"
                    >
                      <div>
                        <div className="font-mono text-xs font-bold text-[#e6ece9] flex items-center gap-1.5 uppercase">
                          <Bomb className={`w-4 h-4 ${selectedShopTower === 'airstrike' ? 'text-amber-500' : ''}`} />
                          1. Orbital Airstrike
                        </div>
                        <p className="text-[10px] text-[#7f938c] mt-1 leading-relaxed">
                          Launches a payload of explosive charges across a vertical column.
                        </p>
                      </div>
                      <div className="font-mono text-xs text-[#ffb454]">
                        {airstrikeCooldown > 0 ? `${airstrikeCooldown.toFixed(1)}s` : 'READY [1]'}
                      </div>
                    </button>

                    <button
                      onClick={handleOverclockBtn}
                      disabled={overclockCooldown > 0}
                      className="group p-3 border border-[#24302b] hover:border-[#ff5fa8]/40 rounded-lg bg-[#1a2320] text-left transition disabled:opacity-40 flex items-center justify-between cursor-pointer focus:outline-none"
                    >
                      <div>
                        <div className="font-mono text-xs font-bold text-[#e6ece9] flex items-center gap-1.5 uppercase">
                          <Activity className="w-4 h-4 text-[#ff5fa8]" />
                          2. System Overclock
                        </div>
                        <p className="text-[10px] text-[#7f938c] mt-1 leading-relaxed">
                          Increases reload velocity of all units by +40% for 6.5s.
                        </p>
                      </div>
                      <div className="font-mono text-xs text-[#ff5fa8]">
                        {overclockCooldown > 0 ? `${overclockCooldown.toFixed(1)}s` : 'READY [2]'}
                      </div>
                    </button>
                  </div>
                </div>

                {/* Sell / Upgrade Panel or Armory Panel */}
                <div className="md:col-span-2">
                  <AnimatePresence mode="wait">
                    {selectedTower ? (
                      <div key="upgrade">
                        <UpgradePanel
                          selectedTower={selectedTower}
                          gold={gold}
                          onUpgrade={handleUpgradeTower}
                          onSell={handleSellTower}
                          onClose={() => setSelectedTower(null)}
                        />
                      </div>
                    ) : (
                      <div key="armory">
                        <ArmoryPanel
                          gold={gold}
                          selectedShopTower={selectedShopTower as TowerType}
                          onSelectShopTower={handleSelectShopTower}
                          waveActive={waveActive}
                          wave={wave}
                          onDeployWave={handleDeployWave}
                        />
                      </div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
          )}

          {(gameState === 'victory' || gameState === 'game_over') && (
            <EndScreen
              gameState={gameState}
              difficulty={difficulty}
              wave={wave}
              easyHighScore={easyHighScore}
              normalHighScore={normalHighScore}
              hardHighScore={hardHighScore}
              onRestart={handleRestart}
              onBackToMenu={handleBackToMenu}
            />
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
