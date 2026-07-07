import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Target,
  Sun,
  Crosshair,
  Snowflake,
  Zap,
  FlaskConical,
  Radio,
  Bomb,
  Rocket,
  Volume2,
  VolumeX,
  Play,
  RotateCcw,
  Trophy,
  Plus,
  Trash2,
  ArrowRight,
  Shield,
  Activity,
  Award,
  ZapOff
} from 'lucide-react';

import {
  COLS,
  ROWS,
  MAX_WAVES,
  BOSS_INTERVAL,
  TOWER_DEFS,
  ENEMY_DEFS,
  DIFFICULTY,
  LANES,
  FLYING_PATH
} from './constants';

import {
  DifficultyType,
  TowerType,
  Tower,
  Enemy,
  EnemyType,
  Projectile,
  EffectVisual,
  AbilityType,
  PoisonEffect
} from './types';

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

import { playSound } from './audio';

const CELL_SIZE = 46; // logical pixels used for rendering coordinates

export default function App() {
  // Game states
  const [gameState, setGameState] = useState<'select' | 'playing' | 'game_over' | 'victory'>('select');
  const [difficulty, setDifficulty] = useState<DifficultyType>('normal');
  const [gold, setGold] = useState(0);
  const [lives, setLives] = useState(0);
  const [wave, setWave] = useState(0);
  const [waveActive, setWaveActive] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  
  // High scores tracking for selected difficulty
  const [easyHighScore, setEasyHighScore] = useState(0);
  const [normalHighScore, setNormalHighScore] = useState(0);
  const [hardHighScore, setHardHighScore] = useState(0);

  // Selections
  const [selectedShopTower, setSelectedShopTower] = useState<TowerType | null>(null);
  const [selectedTower, setSelectedTower] = useState<Tower | null>(null);
  const [selectedCell, setSelectedCell] = useState<{ col: number; row: number } | null>(null);
  const [hoveredCell, setHoveredCell] = useState<{ col: number; row: number } | null>(null);
  const [activeAbility, setActiveAbility] = useState<AbilityType | null>(null);

  // Entities and physics in ref to avoid React render delays at 60 FPS
  const towersRef = useRef<Tower[]>([]);
  const enemiesRef = useRef<Enemy[]>([]);
  const projectilesRef = useRef<Projectile[]>([]);
  const effectsRef = useRef<EffectVisual[]>([]);
  const enemySpawningQueueRef = useRef<{ type: EnemyType; delay: number; lane: 'A' | 'B' | 'F' }[]>([]);
  const spawnTimerRef = useRef<number>(0);
  
  // State synchronized periodically to React for HUD/Shop rendering
  const [reactTowers, setReactTowers] = useState<Tower[]>([]);
  const [enemyCount, setEnemyCount] = useState(0);

  // Ability state
  const [overclockTimer, setOverclockTimer] = useState<number>(0); // active duration remaining
  const [airstrikeCooldown, setAirstrikeCooldown] = useState<number>(0);
  const [overclockCooldown, setOverclockCooldown] = useState<number>(0);

  // Canvas context
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const screenShakeRef = useRef<number>(0);
  const glitchTimerRef = useRef<number>(0);

  // Load high scores on mount
  useEffect(() => {
    setEasyHighScore(highscores.getBest('easy'));
    setNormalHighScore(highscores.getBest('normal'));
    setHardHighScore(highscores.getBest('hard'));
  }, []);

  // Sync mute state to audio player
  useEffect(() => {
    playSound.setMuted(isMuted);
  }, [isMuted]);

  // Start/Stop background drone based on game lifecycle and wave changes
  useEffect(() => {
    if (gameState === 'playing') {
      playSound.startDrone();
      playSound.setWaveIntensity(wave);
    } else {
      playSound.stopDrone();
    }
    return () => {
      playSound.stopDrone();
    };
  }, [gameState, wave]);

  // Handle game initialization
  const handleStartGame = (diff: DifficultyType) => {
    playSound.ensure();
    const config = DIFFICULTY[diff];
    setDifficulty(diff);
    setGold(config.startGold);
    setLives(config.startLives);
    setWave(0);
    setWaveActive(false);
    
    // Clear refs
    towersRef.current = [];
    enemiesRef.current = [];
    projectilesRef.current = [];
    effectsRef.current = [];
    enemySpawningQueueRef.current = [];
    spawnTimerRef.current = 0;
    
    setReactTowers([]);
    setSelectedShopTower(null);
    setSelectedTower(null);
    setSelectedCell(null);
    setActiveAbility(null);
    setOverclockTimer(0);
    setAirstrikeCooldown(0);
    setOverclockCooldown(0);

    setGameState('playing');
    playSound.waveStart();
  };

  // Select or place tower
  const handleCellClick = (col: number, row: number) => {
    playSound.ensure();
    const key = `${col},${row}`;
    
    // 1. Is an ability active?
    if (activeAbility === 'airstrike') {
      triggerAirstrike(col, row);
      return;
    }

    // Is the cell on the path? Towers cannot be placed here
    const isPath = PATH_TILES_SET.has(key);
    const existingTower = towersRef.current.find(t => t.col === col && t.row === row);

    if (existingTower) {
      setSelectedTower(existingTower);
      setSelectedCell({ col, row });
      setSelectedShopTower(null);
    } else {
      setSelectedTower(null);
      setSelectedCell({ col, row });
      
      if (selectedShopTower && !isPath) {
        // Buy a tower
        const def = TOWER_DEFS[selectedShopTower];
        if (gold >= def.cost) {
          const newTower: Tower = {
            id: 't_' + Math.random().toString(36).substring(2, 9),
            col,
            row,
            type: selectedShopTower,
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
          setReactTowers([...towersRef.current]);
          setGold(prev => prev - def.cost);
          playSound.place();
          
          // Clear shop selection unless shift key is down (shift-build)
          setSelectedShopTower(null);
        } else {
          playSound.insufficientFunds();
        }
      }
    }
  };

  const handleUpgradeTower = (tower: Tower) => {
    const cost = Math.round(TOWER_DEFS[tower.type].cost * 0.8 * tower.level);
    if (gold >= cost) {
      setGold(prev => prev - cost);
      tower.level++;
      tower.totalInvested += cost;
      
      // Scale tower stats with level
      const def = TOWER_DEFS[tower.type];
      const dmgMult = Math.pow(1.35, tower.level - 1);
      const rangeMult = Math.pow(1.06, tower.level - 1);
      
      tower.damage = Math.round(def.damage * dmgMult);
      tower.range = def.range * rangeMult;
      
      if (tower.splash) tower.splash = def.splash * Math.pow(1.12, tower.level - 1);
      if (tower.chainCount !== undefined && def.chainCount !== undefined) tower.chainCount = def.chainCount + (tower.level - 1);
      if (tower.chainRange !== undefined && def.chainRange !== undefined) tower.chainRange = def.chainRange * rangeMult;
      if (tower.poisonDamage !== undefined && def.poisonDamage !== undefined) tower.poisonDamage = Math.round(def.poisonDamage * dmgMult);
      
      // If beacon, upgrade buff values
      if (tower.type === 'beacon') {
        tower.buffAuraDamageMult = (def.buffDamageBase ?? 1.2) + 0.08 * (tower.level - 1);
        tower.buffAuraCooldownMult = Math.max(0.55, (def.buffCooldownBase ?? 0.88) - 0.04 * (tower.level - 1));
      }

      updateBeaconBuffs(towersRef.current, CELL_SIZE);
      setReactTowers([...towersRef.current]);
      setSelectedTower({ ...tower }); // update active details
      playSound.upgrade();
    } else {
      playSound.insufficientFunds();
    }
  };

  const handleSellTower = (tower: Tower) => {
    const refund = Math.round(tower.totalInvested * 0.6);
    setGold(prev => prev + refund);
    towersRef.current = towersRef.current.filter(t => t.id !== tower.id);
    
    updateBeaconBuffs(towersRef.current, CELL_SIZE);
    setReactTowers([...towersRef.current]);
    setSelectedTower(null);
    playSound.sell();
  };

  // Launch a new wave
  const startNextWave = () => {
    if (waveActive) return;
    playSound.ensure();
    
    const nextWave = wave + 1;
    setWave(nextWave);
    setWaveActive(true);
    playSound.waveStart();

    // Generate enemies list based on wave number
    const diffCfg = DIFFICULTY[difficulty];
    const enemiesQueue: { type: EnemyType; delay: number; lane: 'A' | 'B' | 'F' }[] = [];
    
    // Wave composition generator
    let count = 6 + nextWave * 2;
    let spawnDelay = Math.max(0.4, (1.2 - nextWave * 0.04) * diffCfg.spawnIntervalMult);

    if (nextWave % BOSS_INTERVAL === 0) {
      // BOSS WAVE!
      enemiesQueue.push({ type: 'boss', delay: 0.2, lane: 'A' });
      // add helper basic/fast escorts
      for (let i = 0; i < Math.floor(nextWave / 2); i++) {
        enemiesQueue.push({ type: 'fast', delay: 0.8, lane: i % 2 === 0 ? 'A' : 'B' });
      }
    } else {
      // General wave compositions
      for (let i = 0; i < count; i++) {
        let type: EnemyType = 'basic';
        let lane: 'A' | 'B' | 'F' = i % 2 === 0 ? 'A' : 'B';
        
        if (nextWave >= 3 && i % 3 === 0) {
          type = 'fast';
        }
        if (nextWave >= 5 && i % 4 === 0) {
          type = 'tank';
        }
        if (nextWave >= 7 && i % 5 === 0) {
          type = 'flying';
          lane = 'F'; // flying lane
        }
        if (nextWave >= 9 && i % 4 === 2) {
          type = 'shielded';
        }
        if (nextWave >= 11 && i % 6 === 0) {
          type = 'splitter';
        }

        enemiesQueue.push({ type, delay: spawnDelay, lane });
      }
    }

    enemySpawningQueueRef.current = enemiesQueue;
    spawnTimerRef.current = 0;
  };

  // Activate ability: Airstrike
  const handleAirstrikeBtn = () => {
    playSound.ensure();
    if (airstrikeCooldown > 0) return;
    if (activeAbility === 'airstrike') {
      setActiveAbility(null);
    } else {
      setActiveAbility('airstrike');
      setSelectedShopTower(null);
    }
  };

  // Trigger Airstrike execution
  const triggerAirstrike = (col: number, row: number) => {
    setActiveAbility(null);
    setAirstrikeCooldown(25); // 25s cooldown
    playSound.ability();

    const targetX = (col + 0.5) * CELL_SIZE;
    const targetY = (row + 0.5) * CELL_SIZE;

    // Add visual marker
    effectsRef.current.push({
      id: 'e_' + Math.random().toString(36).substring(2, 9),
      type: 'airstrike_marker',
      x: targetX,
      y: targetY,
      color: '#ff5f5a',
      size: 0,
      maxSize: CELL_SIZE * 2,
      duration: 1.0,
      age: 0
    });

    // Spawn bombing run (5 bomb effects arcing down from top)
    for (let i = 0; i < 5; i++) {
      const offsetOffsetX = (i - 2) * 20;
      const delayMs = i * 150;
      setTimeout(() => {
        if (gameState !== 'playing') return;
        
        effectsRef.current.push({
          id: 'bomb_' + Math.random().toString(36).substring(2, 9),
          type: 'airstrike_bomb',
          x: targetX + offsetOffsetX,
          y: targetY,
          color: '#ffb454',
          size: 4,
          maxSize: CELL_SIZE * 1.8,
          duration: 0.8,
          age: 0
        });

        // Shake screen
        screenShakeRef.current = 12;

        // Apply real damage to all ground enemies in area
        const blastRadiusPx = CELL_SIZE * 2.0;
        enemiesRef.current.forEach(enemy => {
          if (enemy.flies) return; // Immune to airstrikes
          const dist = getDistance(enemy.x, enemy.y, targetX + offsetOffsetX, targetY);
          if (dist <= blastRadiusPx) {
            dealDamageToEnemy(enemy, 150, false); // ignores shield? let's make it standard heavy damage
          }
        });
      }, delayMs);
    }
  };

  // Activate ability: Overclock
  const handleOverclockBtn = () => {
    playSound.ensure();
    if (overclockCooldown > 0) return;
    setOverclockCooldown(40); // 40s cooldown
    setOverclockTimer(8); // 8s duration
    playSound.ability();

    // Trigger overclock energy visuals on all towers
    towersRef.current.forEach(tower => {
      effectsRef.current.push({
        id: 'oc_' + Math.random().toString(36).substring(2, 9),
        type: 'impact',
        x: (tower.col + 0.5) * CELL_SIZE,
        y: (tower.row + 0.5) * CELL_SIZE,
        color: '#ff5fa8',
        size: 10,
        maxSize: CELL_SIZE * 1.3,
        duration: 0.5,
        age: 0
      });
    });
  };

  // Handle damage deals
  const dealDamageToEnemy = (enemy: Enemy, amount: number, bypassesShield = false) => {
    if (bypassesShield) {
      enemy.hp -= amount;
    } else {
      if (enemy.shield > 0) {
        enemy.shield -= amount;
        enemy.shieldRegenTimer = ENEMY_DEFS[enemy.type].shieldRegenDelay ?? 3;
        if (enemy.shield < 0) {
          enemy.hp += enemy.shield; // transfer leftover damage to hp
          enemy.shield = 0;
          playSound.shieldBreak();
        }
      } else {
        enemy.hp -= amount;
      }
    }

    // Trigger hit sound
    playSound.enemyHit();

    // Splatters & sparks
    effectsRef.current.push({
      id: 'hit_' + Math.random().toString(36).substring(2, 9),
      type: 'impact',
      x: enemy.x + (Math.random() - 0.5) * 12,
      y: enemy.y + (Math.random() - 0.5) * 12,
      color: enemy.color,
      size: 2,
      maxSize: 10,
      duration: 0.3,
      age: 0
    });

    // Enrage check for Boss
    if (enemy.type === 'boss' && !enemy.enraged) {
      if (enemy.hp / enemy.maxHp <= 0.3) {
        enemy.enraged = true;
        effectsRef.current.push({
          id: 'rage_' + Math.random().toString(36).substring(2, 9),
          type: 'impact',
          x: enemy.x,
          y: enemy.y,
          color: '#f43f5e',
          size: 15,
          maxSize: 60,
          duration: 0.8,
          age: 0
        });
      }
    }
  };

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

          // Setup starting coordinates
          const path = newEnemy.flies ? FLYING_PATH_CELLS : (newEnemy.lane === 'A' ? LANE_A_CELLS : LANE_B_CELLS);
          const startPos = positionAlong(path, 0, CELL_SIZE);
          newEnemy.x = startPos.x;
          newEnemy.y = startPos.y;

          enemiesRef.current.push(newEnemy);
        }
      }

      // 3. Move enemies & process status effects
      const remainingEnemies: Enemy[] = [];
      const splitQueue: { parent: Enemy }[] = [];

      enemiesRef.current.forEach(enemy => {
        // Poison damage processing
        if (enemy.poisonEffects.length > 0) {
          enemy.poisonEffects.forEach(poison => {
            poison.timer += dt;
            if (poison.timer >= poison.tickInterval) {
              poison.timer = 0;
              poison.ticksRemaining--;
              
              // bypass shields!
              dealDamageToEnemy(enemy, poison.damagePerTick, true);
            }
          });
          enemy.poisonEffects = enemy.poisonEffects.filter(p => p.ticksRemaining > 0);
        }

        // Slow updates
        if (enemy.slowTimer > 0) {
          enemy.slowTimer -= dt;
          if (enemy.slowTimer <= 0) {
            enemy.slowFactor = 0;
          }
        }

        // Shield regeneration
        if (enemy.shield < enemy.maxShield) {
          if (enemy.shieldRegenTimer > 0) {
            enemy.shieldRegenTimer -= dt;
          } else {
            const regenRate = ENEMY_DEFS[enemy.type].shieldRegenRate ?? 10;
            enemy.shield = Math.min(enemy.maxShield, enemy.shield + regenRate * dt);
          }
        }

        // Death Check
        if (enemy.hp <= 0) {
          setGold(prev => prev + enemy.reward);
          playSound.enemyDeath();
          
          // Trigger screen glitch on core deletion
          glitchTimerRef.current = Math.max(glitchTimerRef.current, enemy.type === 'boss' ? 0.45 : 0.15);

          // Generate detailed geometric low-poly shattered shards
          const isBoss = enemy.type === 'boss';
          const shardCount = isBoss ? 24 : 8;
          const shardsList = [];
          
          for (let i = 0; i < shardCount; i++) {
            const angle = (i / shardCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
            const speed = (isBoss ? 50 : 30) + Math.random() * (isBoss ? 120 : 60);
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed;
            
            // Randomized low-poly shard vertices
            const size = (isBoss ? 4 : 2.5) + Math.random() * (isBoss ? 11 : 4.5);
            const shardPoints = [
              { x: -size + Math.random() * size, y: -size + Math.random() * size },
              { x: size * 1.6 * Math.cos(0.6) + Math.random() * 3, y: -size * 0.5 + Math.random() * 3 },
              { x: -size * 0.5 + Math.random() * 3, y: size * 1.6 * Math.sin(0.6) + Math.random() * 3 }
            ];
            
            shardsList.push({
              x: 0,
              y: 0,
              vx,
              vy,
              angle: Math.random() * Math.PI * 2,
              vAngle: (Math.random() - 0.5) * (isBoss ? 16 : 8),
              points: shardPoints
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
            shards: shardsList
          });
          
          // Trigger Splitter splits
          if (enemy.splitsInto && enemy.splitCount) {
            splitQueue.push({ parent: enemy });
          }
          return; // skip pushing to remaining
        }

        // Movement
        const path = enemy.flies ? FLYING_PATH_CELLS : (enemy.lane === 'A' ? LANE_A_CELLS : LANE_B_CELLS);
        const speedFactor = 1 - enemy.slowFactor;
        const speedPxPerSec = enemy.speed * (enemy.enraged ? 1.7 : 1.0) * speedFactor;
        
        // speed value e.g. 55 maps to ~55 logical pixels per second
        const movementStep = (speedPxPerSec / CELL_SIZE) * dt;
        enemy.progress += movementStep;

        // Leak check
        if (enemy.progress >= path.length - 0.5) {
          setLives(prev => {
            const currentLives = prev - enemy.leak;
            if (currentLives <= 0) {
              // Game Over trigger
              setGameState('game_over');
              playSound.gameOver();
              // Save high score
              highscores.reportWave(difficulty, wave);
              if (difficulty === 'easy') setEasyHighScore(Math.max(easyHighScore, wave));
              if (difficulty === 'normal') setNormalHighScore(Math.max(normalHighScore, wave));
              if (difficulty === 'hard') setHardHighScore(Math.max(hardHighScore, wave));
              setWaveActive(false);
            }
            return Math.max(0, currentLives);
          });
          
          playSound.leak();
          glitchTimerRef.current = Math.max(glitchTimerRef.current, 0.45);
          return; // skip pushing to remaining
        }

        // Update exact x, y coordinates
        const currentPos = positionAlong(path, enemy.progress, CELL_SIZE);
        enemy.x = currentPos.x;
        enemy.y = currentPos.y;

        remainingEnemies.push(enemy);
      });

      // Handle splitlings spawning
      splitQueue.forEach(({ parent }) => {
        playSound.splitterSplit();
        const splitType = parent.splitsInto!;
        const splitCount = parent.splitCount!;
        const sDef = ENEMY_DEFS[splitType];

        for (let i = 0; i < splitCount; i++) {
          const splitEnemy: Enemy = {
            id: 'e_split_' + Math.random().toString(36).substring(2, 9),
            type: splitType,
            lane: parent.lane,
            flies: !!sDef.flies,
            hp: sDef.hp,
            maxHp: sDef.hp,
            shield: 0,
            maxShield: 0,
            speed: sDef.speed,
            reward: sDef.reward,
            leak: sDef.leak,
            color: sDef.color,
            // Stagger splitlings progress slightly backwards
            progress: Math.max(0, parent.progress - (i * 0.15) - 0.1),
            x: parent.x,
            y: parent.y,
            slowTimer: 0,
            slowFactor: 0,
            poisonEffects: [],
            shieldRegenTimer: 0,
            enraged: false
          };
          remainingEnemies.push(splitEnemy);
        }
      });

      enemiesRef.current = remainingEnemies;
      setEnemyCount(remainingEnemies.length);

      // 4. Update projectiles and collision checks
      const remainingProjectiles: Projectile[] = [];
      projectilesRef.current.forEach(proj => {
        let reachedTarget = false;
        
        // Follow target enemy if alive
        let targetEnemy = enemiesRef.current.find(e => e.id === proj.targetEnemyId);
        if (targetEnemy) {
          proj.targetX = targetEnemy.x;
          proj.targetY = targetEnemy.y;
        }

        const distanceToTarget = getDistance(proj.x, proj.y, proj.targetX, proj.targetY);
        const step = proj.speed * dt;

        if (step >= distanceToTarget) {
          reachedTarget = true;
          proj.x = proj.targetX;
          proj.y = proj.targetY;
        } else {
          const dx = (proj.targetX - proj.x) / distanceToTarget;
          const dy = (proj.targetY - proj.y) / distanceToTarget;
          proj.x += dx * step;
          proj.y += dy * step;
        }

        if (reachedTarget) {
          // Detonate!
          if (proj.splash > 0) {
            // Apply splash damage to all ground targets in vicinity
            const splashRadPx = proj.splash * CELL_SIZE;
            
            // Add blast FX
            effectsRef.current.push({
              id: 'exp_' + Math.random().toString(36).substring(2, 9),
              type: 'explosion',
              x: proj.x,
              y: proj.y,
              color: proj.color,
              size: 5,
              maxSize: splashRadPx,
              duration: 0.4,
              age: 0
            });

            enemiesRef.current.forEach(enemy => {
              if (enemy.flies) return; // splash is ground only
              const dist = getDistance(enemy.x, enemy.y, proj.x, proj.y);
              if (dist <= splashRadPx) {
                // Apply scaled splash damage
                dealDamageToEnemy(enemy, proj.damage);
                
                // If splash applies frost slow
                if (proj.slowFactor && proj.slowDuration) {
                  enemy.slowTimer = proj.slowDuration;
                  enemy.slowFactor = Math.max(enemy.slowFactor, proj.slowFactor);
                }
              }
            });
          } else {
            // Single target hit
            if (targetEnemy) {
              dealDamageToEnemy(targetEnemy, proj.damage);
              
              // Apply Poison debuff stack
              if (proj.type === 'poison_dart' && proj.poisonDamage && proj.poisonTicks && proj.poisonTickInterval) {
                const maxStacks = TOWER_DEFS.poison.maxStacks ?? 4;
                if (targetEnemy.poisonEffects.length < maxStacks) {
                  targetEnemy.poisonEffects.push({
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
          remainingProjectiles.push(proj);
        }
      });
      projectilesRef.current = remainingProjectiles;

      // 5. Update towers & attack actions
      towersRef.current.forEach(tower => {
        if (tower.type === 'beacon') return; // beacons don't attack

        if (tower.cooldownTimer > 0) {
          tower.cooldownTimer -= dt;
        }

        if (tower.cooldownTimer <= 0) {
          // Find potential targets in range
          const rangePx = tower.range * CELL_SIZE;
          const towerCenterX = (tower.col + 0.5) * CELL_SIZE;
          const towerCenterY = (tower.row + 0.5) * CELL_SIZE;

          let bestTarget: Enemy | null = null;
          let maximumProgress = -1;

          enemiesRef.current.forEach(enemy => {
            // Validate anti-air capability
            if (enemy.flies && !tower.antiAir) return;

            const dist = getDistance(towerCenterX, towerCenterY, enemy.x, enemy.y);
            if (dist <= rangePx) {
              // Priority is furthest along path
              if (enemy.progress > maximumProgress) {
                maximumProgress = enemy.progress;
                bestTarget = enemy;
              }
            }
          });

          // Fire at best target!
          if (bestTarget) {
            const finalCooldown = tower.cooldown * tower.buffCooldownMult * (overclockTimer > 0 ? 0.714 : 1.0);
            tower.cooldownTimer = finalCooldown;
            const finalDamage = Math.round(tower.damage * tower.buffDamageMult);

            playSound.towerFire(tower.type);
            
            // Add a visual glitch intensity based on weapon discharge
            glitchTimerRef.current = Math.max(glitchTimerRef.current, tower.type === 'sniper' ? 0.16 : (tower.type === 'pulse' ? 0.11 : 0.05));

            if (tower.type === 'chain') {
              // Chain lightning jumps instantly
              const hitEnemies: string[] = [bestTarget.id];
              dealDamageToEnemy(bestTarget, finalDamage);
              
              // Draw visual arc
              const points = [{ x: towerCenterX, y: towerCenterY }, { x: bestTarget.x, y: bestTarget.y }];

              let currentSource = bestTarget;
              let jumpsRemaining = (tower.chainCount ?? 2) - 1;
              let jumpDmg = finalDamage * (tower.chainFalloff ?? 0.7);
              const jumpRangePx = (tower.chainRange ?? tower.range) * CELL_SIZE;

              while (jumpsRemaining > 0) {
                let nextTarget: Enemy | null = null;
                let nextTargetDist = Infinity;

                enemiesRef.current.forEach(enemy => {
                  if (hitEnemies.includes(enemy.id)) return;
                  if (enemy.flies && !tower.antiAir) return;

                  const d = getDistance(currentSource.x, currentSource.y, enemy.x, enemy.y);
                  if (d <= jumpRangePx && d < nextTargetDist) {
                    nextTarget = enemy;
                    nextTargetDist = d;
                  }
                });

                if (nextTarget) {
                  hitEnemies.push(nextTarget.id);
                  dealDamageToEnemy(nextTarget, Math.round(jumpDmg));
                  points.push({ x: nextTarget.x, y: nextTarget.y });
                  jumpDmg *= (tower.chainFalloff ?? 0.7);
                  currentSource = nextTarget;
                  jumpsRemaining--;
                } else {
                  break; // no other valid targets nearby
                }
              }

              // Add electric chain FX
              effectsRef.current.push({
                id: 'lightning_' + Math.random().toString(36).substring(2, 9),
                type: 'lightning',
                x: towerCenterX,
                y: towerCenterY,
                color: tower.color,
                size: 3,
                maxSize: 3,
                duration: 0.15,
                age: 0,
                points
              });

            } else {
              // Create standard travelling projectile
              let projType: 'bullet' | 'missile' | 'laser_beam' | 'poison_dart' = 'bullet';
              let projSpeed = 380;
              
              if (tower.type === 'pulse') {
                projType = 'missile';
                projSpeed = 240;
              } else if (tower.type === 'poison') {
                projType = 'poison_dart';
                projSpeed = 340;
              } else if (tower.type === 'sniper') {
                projType = 'laser_beam';
                projSpeed = 1600; // super fast
              }

              projectilesRef.current.push({
                id: 'p_' + Math.random().toString(36).substring(2, 9),
                type: projType,
                x: towerCenterX,
                y: towerCenterY,
                targetX: bestTarget.x,
                targetY: bestTarget.y,
                speed: projSpeed,
                color: tower.color,
                damage: finalDamage,
                splash: tower.splash ?? 0,
                targetEnemyId: bestTarget.id,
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

      // 6. Update effects visuals
      const remainingEffects: EffectVisual[] = [];
      effectsRef.current.forEach(effect => {
        effect.age += dt;
        if (effect.age < effect.duration) {
          if (effect.type === 'explosion' || effect.type === 'impact') {
            const scale = effect.age / effect.duration;
            effect.size = effect.maxSize * scale;
          } else if (effect.type === 'airstrike_marker') {
            effect.size = effect.maxSize * Math.sin((effect.age / effect.duration) * Math.PI);
          } else if (effect.type === 'airstrike_bomb') {
            const progress = effect.age / effect.duration;
            effect.size = effect.maxSize * progress;
          } else if (effect.type === 'shatter' && effect.shards) {
            effect.shards.forEach(shard => {
              shard.x += shard.vx * dt;
              shard.y += shard.vy * dt;
              shard.angle += shard.vAngle * dt;
              shard.vx *= 0.94; // slow down velocity over time
              shard.vy *= 0.94;
            });
          }
          remainingEffects.push(effect);
        }
      });
      effectsRef.current = remainingEffects;

      // Handle screen shake cooldown
      if (screenShakeRef.current > 0) {
        screenShakeRef.current = Math.max(0, screenShakeRef.current - dt * 35);
      }

      // Handle digital glitch cooldown
      if (glitchTimerRef.current > 0) {
        glitchTimerRef.current = Math.max(0, glitchTimerRef.current - dt);
      }

      // 7. Check Wave cleared condition
      if (waveActive && enemySpawningQueueRef.current.length === 0 && enemiesRef.current.length === 0) {
        setWaveActive(false);
        playSound.waveClear();
        // wave completion award
        const waveGoldBonus = 40 + wave * 5;
        setGold(prev => prev + waveGoldBonus);

        // Check Victory
        if (wave === MAX_WAVES) {
          setGameState('victory');
          playSound.victory();
          highscores.reportWave(difficulty, wave);
          if (difficulty === 'easy') setEasyHighScore(Math.max(easyHighScore, wave));
          if (difficulty === 'normal') setNormalHighScore(Math.max(normalHighScore, wave));
          if (difficulty === 'hard') setHardHighScore(Math.max(hardHighScore, wave));
        }
      }

      // Render onto canvas
      renderCanvas();

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [gameState, waveActive, wave, difficulty]);

  // Canvas drawing instructions
  const renderCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    
    // Apply screen shake
    if (screenShakeRef.current > 0) {
      const shakeX = (Math.random() - 0.5) * screenShakeRef.current;
      const shakeY = (Math.random() - 0.5) * screenShakeRef.current;
      ctx.translate(shakeX, shakeY);
    }

    // Apply horizontal VHS tracking jitter during glitches
    if (glitchTimerRef.current > 0 && Math.random() > 0.4) {
      const jitterX = (Math.random() - 0.5) * 12 * glitchTimerRef.current;
      ctx.translate(jitterX, 0);
    }

    // 1. Draw paths (Sunken high-tech channels with glowing conduit laser traces)
    const drawNeonPath = (cells: { col: number; row: number }[], baseColor: string, accentColor: string) => {
      ctx.save();
      
      // Draw background channel trench
      ctx.lineWidth = 14;
      ctx.strokeStyle = '#0a0f0d';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      cells.forEach((p, idx) => {
        const x = (p.col + 0.5) * CELL_SIZE;
        const y = (p.row + 0.5) * CELL_SIZE;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      // Draw trench borders/walls
      ctx.lineWidth = 16;
      ctx.strokeStyle = '#18221e';
      ctx.beginPath();
      cells.forEach((p, idx) => {
        const x = (p.col + 0.5) * CELL_SIZE;
        const y = (p.row + 0.5) * CELL_SIZE;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      // Draw neon laser center channel
      ctx.shadowColor = accentColor;
      ctx.shadowBlur = 8;
      ctx.lineWidth = 3;
      ctx.strokeStyle = accentColor + '40';
      ctx.setLineDash([12, 18]);
      // Animate line dash sliding
      ctx.lineDashOffset = -Math.round(Date.now() / 35) % 30;
      ctx.beginPath();
      cells.forEach((p, idx) => {
        const x = (p.col + 0.5) * CELL_SIZE;
        const y = (p.row + 0.5) * CELL_SIZE;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      // Bright core trace line
      ctx.setLineDash([]);
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1;
      ctx.strokeStyle = accentColor + '90';
      ctx.beginPath();
      cells.forEach((p, idx) => {
        const x = (p.col + 0.5) * CELL_SIZE;
        const y = (p.row + 0.5) * CELL_SIZE;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      ctx.restore();
    };

    drawNeonPath(LANE_A_CELLS, 'rgba(255, 180, 84, 0.1)', '#ffb454');
    drawNeonPath(LANE_B_CELLS, 'rgba(255, 180, 84, 0.1)', '#ffb454');
    drawNeonPath(FLYING_PATH_CELLS, 'rgba(199, 125, 255, 0.08)', '#c77dff');

    // 2. Draw Beacon Ranges if selected or placed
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

    // 3. Draw active visual effects (behind bullets & enemies)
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
        
        // Draw crosshair lines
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
          const p1 = effect.points[i - 1];
          const p2 = effect.points[i];
          const midX = (p1.x + p2.x) / 2 + (Math.random() - 0.5) * 16;
          const midY = (p1.y + p2.y) / 2 + (Math.random() - 0.5) * 16;
          ctx.lineTo(midX, midY);
          ctx.lineTo(p2.x, p2.y);
        }
        ctx.strokeStyle = '#fff066';
        ctx.lineWidth = 3;
        ctx.shadowColor = '#fff066';
        ctx.shadowBlur = 12;
        ctx.stroke();
        ctx.restore();
      }
    });

    // 4. Draw upgraded 3D Tower Pedestals on the Canvas (painter's algorithm)
    const sortedTowers = [...towersRef.current].sort((a, b) => a.row - b.row);
    sortedTowers.forEach(tower => {
      const cx = (tower.col + 0.5) * CELL_SIZE;
      const cy = (tower.row + 0.5) * CELL_SIZE;
      const height = 15 + tower.level * 3.5; // taller for higher levels
      const color = tower.color;

      ctx.save();
      
      if (glitchTimerRef.current > 0 && Math.random() > 0.5) {
        ctx.shadowColor = '#ff2a2a';
        ctx.shadowBlur = 10;
        ctx.translate((Math.random() - 0.5) * 3, 0);
      } else {
        ctx.shadowColor = color;
        ctx.shadowBlur = 8;
      }

      // Draw drop shadow at the base
      ctx.beginPath();
      ctx.ellipse(cx + 3, cy + 3, 17, 11, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.fill();

      // Draw vertical sides of the hexagonal prism pedestal
      const basePoints = [];
      const topPoints = [];
      for (let i = 0; i < 6; i++) {
        const angle = (i * Math.PI) / 3;
        const rx = 15;
        const ry = 9;
        const bx = cx + Math.cos(angle) * rx;
        const by = cy + Math.sin(angle) * ry;
        basePoints.push({ x: bx, y: by });
        topPoints.push({ x: bx, y: by - height });
      }

      for (let i = 0; i < 6; i++) {
        const nextIdx = (i + 1) % 6;
        const p1 = basePoints[i];
        const p2 = basePoints[nextIdx];
        const t1 = topPoints[i];
        const t2 = topPoints[nextIdx];

        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(t2.x, t2.y);
        ctx.lineTo(t1.x, t1.y);
        ctx.closePath();

        let shade = 0.15;
        if (i === 1 || i === 2 || i === 3) {
          shade = 0.38; // front face highlights
        } else if (i === 0 || i === 4) {
          shade = 0.25; // side faces
        } else {
          shade = 0.12; // back faces
        }

        ctx.fillStyle = `rgba(${Math.min(255, parseInt(color.slice(1,3),16) * shade)}, ${Math.min(255, parseInt(color.slice(3,5),16) * shade)}, ${Math.min(255, parseInt(color.slice(5,7),16) * shade)}, 0.95)`;
        ctx.strokeStyle = color + '50';
        ctx.lineWidth = 1;
        ctx.fill();
        ctx.stroke();
      }

      // Draw Top Cap Face
      ctx.beginPath();
      ctx.moveTo(topPoints[0].x, topPoints[0].y);
      for (let i = 1; i < 6; i++) {
        ctx.lineTo(topPoints[i].x, topPoints[i].y);
      }
      ctx.closePath();
      ctx.fillStyle = '#060a08'; // carbon black top cap
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Draw inner circuit core glow
      ctx.beginPath();
      ctx.ellipse(cx, cy - height, 8, 5, 0, 0, Math.PI * 2);
      ctx.fillStyle = color + '40';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Floating holographic orbit ring
      const hoverY = cy - height - 8 - Math.sin(Date.now() / 240) * 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, hoverY, 11, 7, 0, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.restore();
    });

    // 5. Draw enemies (Kaleidoscopic Digital Anomalies)
    enemiesRef.current.forEach(enemy => {
      const x = enemy.x;
      const y = enemy.y;
      
      ctx.save();
      ctx.translate(x, y);

      // Frost aura around enemy
      if (enemy.slowFactor > 0) {
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(125, 232, 255, 0.15)';
        ctx.strokeStyle = 'rgba(125, 232, 255, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.fill();
        ctx.stroke();
      }

      // Poison gas glow
      if (enemy.poisonEffects.length > 0) {
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(139, 212, 80, 0.18)';
        ctx.fill();
      }

      // Boss enraged red fire aura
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

      // Unique rotation for dynamic symmetry
      const rotationSpeed = (enemy.speed / 40) * 0.8;
      const rAngle = (Date.now() / 1000) * rotationSpeed * (enemy.id.charCodeAt(3) % 2 === 0 ? 1 : -1);

      // Kaleidoscopic Anomaly Drawing Sub-function
      const drawKaleidoscope = (cShiftX: number, cShiftY: number, colorOverride?: string) => {
        ctx.save();
        ctx.translate(cShiftX, cShiftY);
        
        const strokeColor = colorOverride || enemy.color;
        ctx.strokeStyle = strokeColor;
        ctx.fillStyle = strokeColor + '12';
        ctx.lineWidth = 1.8;
        
        const size = enemy.type === 'boss' ? 24 : (enemy.type === 'tank' ? 14 : 9.5);
        const pulse = 1 + Math.sin(Date.now() / 110 + enemy.progress * 4.5) * 0.12;
        const s = size * pulse;
        
        ctx.rotate(rAngle);
        
        if (enemy.type === 'fast') {
          // Sharp double-pointed star / Chevron Cluster
          ctx.beginPath();
          for (let i = 0; i < 4; i++) {
            const angle = (i * Math.PI) / 2;
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(angle) * s * 1.5, Math.sin(angle) * s * 1.5);
          }
          ctx.stroke();
          
          ctx.rotate(-rAngle * 2);
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.lineTo(s * 0.65, s * 0.45);
          ctx.lineTo(-s * 0.65, s * 0.45);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          
        } else if (enemy.type === 'tank') {
          // Solid nested 3D crystal double hexagon
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const angle = (i * Math.PI) / 3;
            ctx.lineTo(Math.cos(angle) * s, Math.sin(angle) * s);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          
          // Outer revolving wireframe nodes
          ctx.beginPath();
          ctx.arc(0, 0, s * 1.35, 0, Math.PI * 2);
          ctx.setLineDash([4, 5]);
          ctx.stroke();
          ctx.setLineDash([]);
          
          // Inner core node
          ctx.rotate(-rAngle * 1.6);
          ctx.beginPath();
          ctx.rect(-s/3.5, -s/3.5, (s * 2)/3.5, (s * 2)/3.5);
          ctx.fillStyle = '#0a0f0d';
          ctx.fill();
          ctx.stroke();
          
        } else if (enemy.type === 'flying') {
          // Hyper-dimensional folding tesseract
          ctx.beginPath();
          for (let i = 0; i < 4; i++) {
            const angle = (i * Math.PI) / 2;
            ctx.lineTo(Math.cos(angle) * s * 1.3, Math.sin(angle) * s * 1.3);
          }
          ctx.closePath();
          ctx.stroke();
          
          ctx.beginPath();
          ctx.rect(-s * 0.55, -s * 0.55, s * 1.1, s * 1.1);
          ctx.stroke();
          
          for (let i = 0; i < 4; i++) {
            const angle = (i * Math.PI) / 2 + Math.PI / 4;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(angle) * s * 1.5, Math.sin(angle) * s * 1.5);
            ctx.stroke();
          }
          
        } else if (enemy.type === 'shielded') {
          // Double concentric vector cages
          ctx.beginPath();
          ctx.arc(0, 0, s * 1.25, 0, Math.PI * 2);
          ctx.stroke();
          
          ctx.rotate(-rAngle * 2.2);
          ctx.beginPath();
          ctx.rect(-s * 0.65, -s * 0.65, s * 1.3, s * 1.3);
          ctx.fill();
          ctx.stroke();
          
          ctx.beginPath();
          ctx.arc(0, 0, s * 0.45, 0, Math.PI * 2);
          ctx.fillStyle = strokeColor;
          ctx.fill();
          
        } else if (enemy.type === 'splitter' || enemy.type === 'splitling') {
          // Asymmetrical split-cell double core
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
          // Incredible Multi-layered 12-Spoke Radial Symmetry Core
          ctx.beginPath();
          ctx.arc(0, 0, s, 0, Math.PI * 2);
          ctx.stroke();
          
          // Outer satellites
          for (let j = 0; j < 12; j++) {
            const angle = (j * Math.PI) / 6;
            ctx.beginPath();
            ctx.moveTo(Math.cos(angle) * s * 0.3, Math.sin(angle) * s * 0.3);
            ctx.lineTo(Math.cos(angle) * s * 1.15, Math.sin(angle) * s * 1.15);
            ctx.stroke();
            
            ctx.beginPath();
            ctx.arc(Math.cos(angle) * s * 1.15, Math.sin(angle) * s * 1.15, 3.5, 0, Math.PI * 2);
            ctx.fillStyle = strokeColor;
            ctx.fill();
          }
          
          ctx.rotate(-rAngle * 1.5);
          ctx.beginPath();
          for (let j = 0; j < 8; j++) {
            const angle = (j * Math.PI) / 4;
            ctx.lineTo(Math.cos(angle) * s * 0.7, Math.sin(angle) * s * 0.7);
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
          // Standard / Basic packet (Double rotating diamonds)
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.lineTo(s, 0);
          ctx.lineTo(0, s);
          ctx.lineTo(-s, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          
          ctx.rotate(-rAngle * 2);
          ctx.beginPath();
          ctx.rect(-s * 0.42, -s * 0.42, s * 0.84, s * 0.84);
          ctx.stroke();
        }
        
        ctx.restore();
      };

      // Apply Localized Chromatic Aberration around neon elements during glitches
      if (glitchTimerRef.current > 0 && Math.random() > 0.4) {
        drawKaleidoscope(-2, 0, '#ff3366');
        drawKaleidoscope(2, 0, '#00f0ff');
      } else {
        ctx.shadowColor = enemy.color;
        ctx.shadowBlur = 8;
        drawKaleidoscope(0, 0);
        ctx.shadowBlur = 0;
      }

      ctx.restore();

      // HP/Shield Bars
      const barW = 20;
      const barH = 3;
      const bx = x - barW / 2;
      const by = y - 13;

      if (enemy.maxShield > 0) {
        const shieldY = by - 4;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
        ctx.fillRect(bx, shieldY, barW, barH - 1);
        ctx.fillStyle = '#38bdf8';
        const shieldWidth = (enemy.shield / enemy.maxShield) * barW;
        ctx.fillRect(bx, shieldY, shieldWidth, barH - 1);
      }

      ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
      ctx.fillRect(bx, by, barW, barH);
      ctx.fillStyle = enemy.enraged ? '#ff2a2a' : '#ff5f5a';
      const hpWidth = (enemy.hp / enemy.maxHp) * barW;
      ctx.fillRect(bx, by, hpWidth, barH);

      if (enemy.poisonEffects.length > 0) {
        ctx.fillStyle = '#8bd450';
        for (let i = 0; i < enemy.poisonEffects.length; i++) {
          ctx.beginPath();
          ctx.arc(bx + 3 + i * 4, by - 6, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });

    // 6. Draw Projectiles (High-Intensity Glowing Laser Capsules)
    projectilesRef.current.forEach(proj => {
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

    // 7. Draw foreground visual effects (Explosions / Blasts / Shatters)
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
        const opacity = 1 - (effect.age / effect.duration);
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

    ctx.restore(); // end screen shake & jitter translation

    // 8. Draw Atmosphere overlays (Subtle CRT scanlines & VHS video tape tracking tearing)
    ctx.save();
    
    // Low opacity horizontal CRT scanlines
    ctx.strokeStyle = 'rgba(10, 15, 13, 0.13)';
    ctx.lineWidth = 1.2;
    for (let y = 0; y < canvas.height; y += 3) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    // VHS Screen Tear glitch tracking bar
    if (glitchTimerRef.current > 0) {
      // Draw 2 flashing horizontal noise strips
      for (let k = 0; k < 2; k++) {
        const barY = Math.random() * canvas.height;
        const barH = 2 + Math.random() * 12;
        ctx.fillStyle = k === 0 ? 'rgba(255, 95, 168, 0.12)' : 'rgba(125, 232, 255, 0.12)';
        ctx.fillRect(0, barY, canvas.width, barH);
        
        // Horizontal scan line spark trace
        ctx.strokeStyle = k === 0 ? 'rgba(255, 95, 168, 0.35)' : 'rgba(125, 232, 255, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, barY);
        ctx.lineTo(canvas.width, barY);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  // Keyboard shortcut listener for Shop and Abilities
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'playing') return;

      // Airstrike shortcut is '1'
      if (e.key === '1') {
        handleAirstrikeBtn();
      }
      // Overclock shortcut is '2'
      if (e.key === '2') {
        handleOverclockBtn();
      }
      
      // Select shop towers using hotkeys Q, W, E, R, T, Y, U
      if (e.key.toLowerCase() === 'q') setSelectedShopTower('blaster');
      if (e.key.toLowerCase() === 'w') setSelectedShopTower('pulse');
      if (e.key.toLowerCase() === 'e') setSelectedShopTower('sniper');
      if (e.key.toLowerCase() === 'r') setSelectedShopTower('frost');
      if (e.key.toLowerCase() === 't') setSelectedShopTower('chain');
      if (e.key.toLowerCase() === 'y') setSelectedShopTower('poison');
      if (e.key.toLowerCase() === 'u') setSelectedShopTower('beacon');

      // Esc clears selection
      if (e.key === 'Escape') {
        setSelectedShopTower(null);
        setSelectedTower(null);
        setActiveAbility(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, airstrikeCooldown, overclockCooldown, activeAbility]);

  return (
    <div className="min-h-screen bg-[#0a0f0d] text-[#e6ece9] font-sans antialiased flex flex-col selection:bg-[#ffb454] selection:text-[#0a0f0d]">
      <div className="flex-1 max-w-[800px] w-full mx-auto px-4 py-8 flex flex-col justify-center gap-6">
        
        {/* TOP SITE HEADER */}
        <header className="border-b border-[#24302b] pb-4 flex items-center justify-between">
          <div>
            <h1 className="font-mono text-2xl font-bold tracking-widest text-[#ffb454] flex items-center gap-2">
              <Activity className="w-6 h-6 text-[#ffb454] animate-pulse" />
              SYSTEM INTEGRITY TD
            </h1>
            <p className="font-mono text-xs text-[#7f938c] mt-0.5 tracking-wider uppercase">
              GRID DEFENSE OPERATING MATRIX
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsMuted(!isMuted)}
              className="p-2 border border-[#24302b] hover:border-[#8a6f42] rounded-md transition bg-[#131a17] text-[#e6ece9] focus:outline-none"
              title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-gray-500" /> : <Volume2 className="w-4 h-4 text-[#ffb454]" />}
            </button>
            
            {gameState === 'playing' && (
              <button
                onClick={() => setGameState('select')}
                className="font-mono text-xs px-3 py-2 border border-[#ff5f5a]/30 hover:border-[#ff5f5a]/80 text-[#ff5f5a] rounded-md bg-[#131a17] transition"
              >
                ABORT
              </button>
            )}
          </div>
        </header>

        {/* --- MAIN SCREENS VIEW --- */}
        <AnimatePresence mode="wait">
          {gameState === 'select' && (
            <motion.div
              key="select-screen"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="bg-[#131a17] border border-[#24302b] rounded-xl p-8 flex flex-col gap-6"
            >
              <div>
                <h2 className="font-mono text-lg text-[#ffb454] mb-2 tracking-wide uppercase">
                  SIMULATION TERMINAL INITIALIZED
                </h2>
                <p className="text-[#7f938c] text-sm leading-relaxed max-w-[62ch]">
                  Unidentified malware packages are threating our central processing channels. Deploy local defense modules along Lane A and Lane B routes to prevent system leakage.
                </p>
              </div>

              {/* Difficulty Selection */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-2">
                {(Object.keys(DIFFICULTY) as DifficultyType[]).map((diffKey) => {
                  const cfg = DIFFICULTY[diffKey];
                  const best = diffKey === 'easy' ? easyHighScore : diffKey === 'normal' ? normalHighScore : hardHighScore;
                  
                  return (
                    <button
                      key={diffKey}
                      onClick={() => handleStartGame(diffKey)}
                      className="group border border-[#24302b] hover:border-[#ffb454] rounded-lg p-5 text-left bg-[#1a2320] hover:bg-[#202c28] transition flex flex-col justify-between gap-4 cursor-pointer focus:outline-none"
                    >
                      <div>
                        <div className="font-mono text-[#ffb454] text-base font-semibold uppercase group-hover:text-amber-300 flex items-center justify-between">
                          {cfg.label}
                          <ArrowRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                        <p className="text-xs text-[#7f938c] mt-2 leading-relaxed">
                          Core Gold: <span className="text-[#e6ece9]">{cfg.startGold}G</span><br />
                          Integrity: <span className="text-[#e6ece9]">{cfg.startLives} lives</span><br />
                          Malware HP: <span className="text-[#e6ece9]">+{Math.round(cfg.hpScaleRate * 100)}% / Wave</span>
                        </p>
                      </div>

                      <div className="border-t border-[#24302b] pt-3 mt-1 flex items-center gap-1.5 text-xs font-mono text-[#7f938c]">
                        <Trophy className="w-3.5 h-3.5 text-amber-500" />
                        <span>BEST SECURED: {best > 0 ? `WAVE ${best}` : 'NONE'}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Tips footer */}
              <div className="text-xs font-mono text-[#7f938c] bg-[#0a0f0d]/50 p-4 rounded-lg border border-[#24302b] flex flex-col gap-1">
                <span className="text-amber-400/90 font-semibold mb-1">TACTICAL INTEL REPORT:</span>
                <span>• Ground routes are Lane A (top path) and Lane B (bottom path). Enemies spawn symmetrically.</span>
                <span>• Flying units ignore ground lanes and fly down the center path. Build Sniper or Chain units.</span>
                <span>• Beacon modules provide a 20% range & damage amplifier to surrounding weapons.</span>
                <span>• Standard hotkeys: [Q,W,E,R,T,Y,U] selects weapons, [1] airstrike, [2] overclock system.</span>
              </div>
            </motion.div>
          )}

          {gameState === 'playing' && (
            <motion.div
              key="play-screen"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col gap-4"
            >
              {/* --- TOP STATISTICS HUD --- */}
              <div className="grid grid-cols-4 gap-3">
                <div className="bg-[#131a17] border border-[#24302b] p-3 rounded-lg flex flex-col justify-center relative overflow-hidden">
                  <div className="text-[10px] text-[#7f938c] uppercase font-mono tracking-wider">Wave Channel</div>
                  <div className="font-mono text-xl font-bold text-[#ffb454] mt-0.5">
                    {wave} <span className="text-xs text-gray-500">/ {MAX_WAVES}</span>
                  </div>
                  <div className="absolute top-0 right-0 w-2 h-2 bg-amber-500/20 rounded-bl-sm"></div>
                </div>

                <div className="bg-[#131a17] border border-[#24302b] p-3 rounded-lg flex flex-col justify-center relative overflow-hidden">
                  <div className="text-[10px] text-[#7f938c] uppercase font-mono tracking-wider">Buffer Gold</div>
                  <div className="font-mono text-xl font-bold text-[#ffb454] mt-0.5 flex items-center gap-1">
                    {gold}<span className="text-xs text-amber-500/60">G</span>
                  </div>
                  <div className="absolute top-0 right-0 w-2 h-2 bg-yellow-500/20 rounded-bl-sm"></div>
                </div>

                <div className="bg-[#131a17] border border-[#24302b] p-3 rounded-lg flex flex-col justify-center relative overflow-hidden">
                  <div className="text-[10px] text-[#7f938c] uppercase font-mono tracking-wider">Lives Remaining</div>
                  <div className={`font-mono text-xl font-bold mt-0.5 transition ${lives <= 5 ? 'text-[#ff5f5a] animate-pulse' : 'text-[#e6ece9]'}`}>
                    {lives}
                  </div>
                  <div className="absolute top-0 right-0 w-2 h-2 bg-[#ff5f5a]/20 rounded-bl-sm"></div>
                </div>

                <div className="bg-[#131a17] border border-[#24302b] p-3 rounded-lg flex flex-col justify-center relative overflow-hidden">
                  <div className="text-[10px] text-[#7f938c] uppercase font-mono tracking-wider">Active Targets</div>
                  <div className="font-mono text-xl font-bold text-[#e6ece9] mt-0.5">
                    {enemyCount}
                  </div>
                  <div className="absolute top-0 right-0 w-2 h-2 bg-[#5fe3a6]/20 rounded-bl-sm"></div>
                </div>
              </div>

              {/* Overclock active neon bar indicator */}
              {overclockTimer > 0 && (
                <div className="bg-[#1a2320] border border-[#ff5fa8]/50 text-[#ff5fa8] text-xs py-1.5 px-4 rounded-lg font-mono flex items-center justify-between tracking-wide animate-pulse">
                  <span>SYSTEM OVERCLOCK IN PROGRESS (SPEED +40%)</span>
                  <span>{overclockTimer.toFixed(1)}s SECURE</span>
                </div>
              )}

              {/* --- CENTRAL GRID AND CANVAS BOARD --- */}
              <div
                id="boardWrap"
                className="relative bg-[#0a0f0d] border border-[#24302b] rounded-xl overflow-visible shadow-2xl mx-auto cursor-crosshair select-none transition-all duration-300"
                style={{
                  width: `${COLS * CELL_SIZE}px`,
                  height: `${ROWS * CELL_SIZE}px`,
                  transform: 'perspective(1200px) rotateX(24deg) rotateZ(-12deg)',
                  transformStyle: 'preserve-3d',
                  boxShadow: '0 40px 80px rgba(0, 0, 0, 0.8), inset 0 0 30px rgba(255, 180, 84, 0.05)',
                }}
              >
                {/* Embedded Grid background overlay lines */}
                <div
                  className="absolute inset-0 grid pointer-events-none opacity-20"
                  style={{
                    gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${ROWS}, minmax(0, 1fr))`,
                    backgroundImage: 'radial-gradient(#24302b 1.5px, transparent 1px)',
                    backgroundSize: `${CELL_SIZE}px ${CELL_SIZE}px`
                  }}
                />

                {/* Tactical grid of clickable cell components */}
                <div
                  className="absolute inset-0 grid"
                  style={{
                    gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${ROWS}, minmax(0, 1fr))`,
                    transformStyle: 'preserve-3d'
                  }}
                >
                  {Array.from({ length: ROWS }).map((_, r) =>
                    Array.from({ length: COLS }).map((_, c) => {
                      const key = `${c},${r}`;
                      const isPath = PATH_TILES_SET.has(key);
                      const isLobby = c === 0 && (r === 1 || r === 7 || r === 4);
                      const isOutlet = c === 13 && (r === 0 || r === 8 || r === 4);
                      
                      const towerOnCell = reactTowers.find(t => t.col === c && t.row === r);
                      const isSelected = selectedCell?.col === c && selectedCell?.row === r;
                      const isHovered = hoveredCell?.col === c && hoveredCell?.row === r;

                      // Decide hover style
                      let cellStyle = 'transition-colors ';
                      if (isPath) {
                        cellStyle += 'bg-amber-500/[0.025] ';
                      } else {
                        cellStyle += 'hover:bg-emerald-500/[0.04] ';
                      }

                      if (isSelected) {
                        cellStyle += 'border border-[#ffb454]/50 bg-[#1a2320]/60 ';
                      } else if (isHovered && selectedShopTower && !isPath) {
                        cellStyle += 'bg-[#5fe3a6]/20 border border-[#5fe3a6]/40 ';
                      } else if (isHovered && selectedShopTower && isPath) {
                        cellStyle += 'bg-[#ff5f5a]/10 border border-[#ff5f5a]/30 ';
                      }

                      return (
                        <div
                          key={key}
                          id={`cell-${c}-${r}`}
                          className={`relative border-[0.5px] border-[#24302b]/30 ${cellStyle}`}
                          style={{ transformStyle: 'preserve-3d' }}
                          onClick={() => handleCellClick(c, r)}
                          onMouseEnter={() => setHoveredCell({ col: c, row: r })}
                          onMouseLeave={() => setHoveredCell(null)}
                        >
                          {/* Symmetrics pathways graphics indicators */}
                          {isPath && !towerOnCell && (
                            <div className="absolute inset-0 flex items-center justify-center opacity-40">
                              <div className="w-1.5 h-1.5 rounded-full bg-amber-500/40" />
                            </div>
                          )}

                          {/* Entrance markers */}
                          {isLobby && (
                            <div className="absolute inset-y-0 left-0 w-1 bg-amber-500/60 animate-pulse" />
                          )}

                          {/* Outlets exit markers */}
                          {isOutlet && (
                            <div className="absolute inset-y-0 right-0 w-1 bg-[#ff5f5a]/60 animate-pulse" />
                          )}

                          {/* Tower Icon Visuals overlaying cells */}
                          {towerOnCell && (
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                              <div
                                className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-150 relative bg-[#0a0f0d]/90 border ${
                                  isSelected ? 'border-[#ffb454]' : 'border-transparent'
                                }`}
                                style={{
                                  transform: `translateZ(${15 + towerOnCell.level * 3.5}px) rotateX(-24deg) rotateZ(12deg) scale(0.92)`,
                                  transformStyle: 'preserve-3d',
                                  color: towerOnCell.color,
                                  boxShadow: isSelected ? `0 0 15px ${towerOnCell.color}` : `0 0 8px ${towerOnCell.color}40`,
                                }}
                              >
                                {/* Level details indicator */}
                                <span className="absolute top-0.5 right-1.5 text-[8px] font-mono font-extrabold text-[#7f938c]">
                                  L{towerOnCell.level}
                                </span>

                                {/* Icon depending on module type */}
                                {towerOnCell.type === 'blaster' && <Target className="w-4 h-4" style={{ color: towerOnCell.color }} />}
                                {towerOnCell.type === 'pulse' && <Sun className="w-4 h-4" style={{ color: towerOnCell.color }} />}
                                {towerOnCell.type === 'sniper' && <Crosshair className="w-4 h-4" style={{ color: towerOnCell.color }} />}
                                {towerOnCell.type === 'frost' && <Snowflake className="w-4 h-4" style={{ color: towerOnCell.color }} />}
                                {towerOnCell.type === 'chain' && <Zap className="w-4 h-4" style={{ color: towerOnCell.color }} />}
                                {towerOnCell.type === 'poison' && <FlaskConical className="w-4 h-4" style={{ color: towerOnCell.color }} />}
                                {towerOnCell.type === 'beacon' && <Radio className="w-4 h-4 animate-pulse" style={{ color: towerOnCell.color }} />}
                                
                                {/* Aura indicators */}
                                {towerOnCell.buffDamageMult > 1.0 && (
                                  <div className="absolute bottom-0.5 left-1.5 w-1.5 h-1.5 rounded-full bg-[#ff5fa8]/80 animate-ping" />
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Physics, animations, bullets overlay Canvas layer */}
                <canvas
                  ref={canvasRef}
                  width={COLS * CELL_SIZE}
                  height={ROWS * CELL_SIZE}
                  className="absolute inset-0 pointer-events-none"
                  style={{ transformStyle: 'preserve-3d' }}
                />

                {/* Tower Ranges Indicator layer */}
                {selectedTower && (
                  <div
                    className="absolute border border-dashed rounded-full pointer-events-none transition-all duration-150"
                    style={{
                      borderColor: selectedTower.color,
                      backgroundColor: `${selectedTower.color}05`,
                      width: `${selectedTower.range * CELL_SIZE * 2}px`,
                      height: `${selectedTower.range * CELL_SIZE * 2}px`,
                      left: `${(selectedTower.col + 0.5) * CELL_SIZE - selectedTower.range * CELL_SIZE}px`,
                      top: `${(selectedTower.row + 0.5) * CELL_SIZE - selectedTower.range * CELL_SIZE}px`,
                    }}
                  />
                )}

                {/* Shop Selected Tower Range Preview */}
                {!selectedTower && selectedShopTower && hoveredCell && !PATH_TILES_SET.has(`${hoveredCell.col},${hoveredCell.row}`) && (
                  <div
                    className="absolute border border-dashed rounded-full pointer-events-none transition-all duration-75 bg-[#5fe3a6]/05 border-[#5fe3a6]/50"
                    style={{
                      width: `${TOWER_DEFS[selectedShopTower].range * CELL_SIZE * 2}px`,
                      height: `${TOWER_DEFS[selectedShopTower].range * CELL_SIZE * 2}px`,
                      left: `${(hoveredCell.col + 0.5) * CELL_SIZE - TOWER_DEFS[selectedShopTower].range * CELL_SIZE}px`,
                      top: `${(hoveredCell.row + 0.5) * CELL_SIZE - TOWER_DEFS[selectedShopTower].range * CELL_SIZE}px`,
                    }}
                  />
                )}
              </div>

              {/* --- SPECIAL ABILITIES PANEL --- */}
              <div className="flex gap-4 justify-center items-center">
                {/* Airstrike */}
                <button
                  onClick={handleAirstrikeBtn}
                  disabled={airstrikeCooldown > 0}
                  className={`relative px-5 py-2.5 rounded-lg border font-mono text-xs flex items-center gap-2 cursor-pointer transition ${
                    activeAbility === 'airstrike'
                      ? 'border-[#ff5f5a] bg-[#ff5f5a]/20 text-[#ff5f5a]'
                      : airstrikeCooldown > 0
                      ? 'border-[#24302b] text-gray-500 bg-[#0a0f0d]/40'
                      : 'border-[#24302b] hover:border-[#ff5f5a]/60 bg-[#131a17] text-[#e6ece9]'
                  }`}
                >
                  <Bomb className={`w-4 h-4 ${activeAbility === 'airstrike' ? 'animate-bounce' : ''}`} />
                  <div>
                    <div className="font-bold flex items-center gap-1">
                      AIRSTRIKE
                      {airstrikeCooldown > 0 && <span className="text-[10px] text-gray-500">({Math.ceil(airstrikeCooldown)}s)</span>}
                    </div>
                    <div className="text-[8px] text-[#7f938c] text-left">BLAST BURST [1]</div>
                  </div>
                  {airstrikeCooldown > 0 && (
                    <div
                      className="absolute inset-x-0 bottom-0 h-1 bg-[#ff5f5a]/30 transition-all duration-300"
                      style={{ width: `${(airstrikeCooldown / 25) * 100}%` }}
                    />
                  )}
                </button>

                {/* Overclock */}
                <button
                  onClick={handleOverclockBtn}
                  disabled={overclockCooldown > 0}
                  className={`relative px-5 py-2.5 rounded-lg border font-mono text-xs flex items-center gap-2 cursor-pointer transition ${
                    overclockTimer > 0
                      ? 'border-[#ff5fa8] bg-[#ff5fa8]/20 text-[#ff5fa8]'
                      : overclockCooldown > 0
                      ? 'border-[#24302b] text-gray-500 bg-[#0a0f0d]/40'
                      : 'border-[#24302b] hover:border-[#ff5fa8]/60 bg-[#131a17] text-[#e6ece9]'
                  }`}
                >
                  <Rocket className="w-4 h-4" />
                  <div>
                    <div className="font-bold flex items-center gap-1">
                      OVERCLOCK
                      {overclockCooldown > 0 && <span className="text-[10px] text-gray-500">({Math.ceil(overclockCooldown)}s)</span>}
                    </div>
                    <div className="text-[8px] text-[#7f938c] text-left">SPEED MATRIX [2]</div>
                  </div>
                  {overclockCooldown > 0 && (
                    <div
                      className="absolute inset-x-0 bottom-0 h-1 bg-[#ff5fa8]/30 transition-all duration-300"
                      style={{ width: `${(overclockCooldown / 40) * 100}%` }}
                    />
                  )}
                </button>
              </div>

              {/* --- LOWER CONTROL AND ARMORY SHOP PANELS --- */}
              <AnimatePresence mode="wait">
                {!selectedTower ? (
                  <motion.div
                    key="armory-panel"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="bg-[#131a17] border border-[#24302b] rounded-xl p-5"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-[#24302b] pb-3 mb-4 gap-3">
                      <div>
                        <h3 className="font-mono text-xs text-[#ffb454] uppercase tracking-wider">
                          TACTICAL ARMORY MODULES
                        </h3>
                        <p className="text-[11px] text-[#7f938c] mt-0.5">
                          Select a tactical program below to construct it on the empty grid spaces.
                        </p>
                      </div>

                      <button
                        onClick={startNextWave}
                        disabled={waveActive}
                        className="px-5 py-2 border-2 border-[#5fe3a6] text-[#5fe3a6] font-mono text-sm font-bold rounded-lg hover:bg-[#5fe3a6]/10 disabled:opacity-40 transition flex items-center justify-center gap-2 cursor-pointer focus:outline-none"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        {waveActive ? 'WAVE CHANNEL ACTIVE' : `DEPLOY WAVE ${wave + 1}`}
                      </button>
                    </div>

                    {/* Shop listing cards */}
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2">
                      {(Object.keys(TOWER_DEFS) as TowerType[]).map((towerKey) => {
                        const def = TOWER_DEFS[towerKey];
                        const isAffordable = gold >= def.cost;
                        const isSelected = selectedShopTower === towerKey;
                        
                        return (
                          <div
                            key={towerKey}
                            onClick={() => {
                              playSound.ensure();
                              if (isAffordable) {
                                setSelectedShopTower(isSelected ? null : towerKey);
                              } else {
                                playSound.insufficientFunds();
                              }
                            }}
                            className={`group border rounded-lg p-2 flex flex-col justify-between items-center text-center cursor-pointer transition ${
                              isSelected
                                ? 'bg-[#ffb454]/10 border-[#ffb454]'
                                : isAffordable
                                ? 'border-[#24302b] hover:border-[#7f938c] bg-[#1a2320]'
                                : 'border-[#24302b] opacity-40 bg-[#0a0f0d]/60'
                            }`}
                          >
                            <div className="w-8 h-8 rounded-full bg-[#131a17] flex items-center justify-center mb-1 group-hover:scale-105 transition-transform">
                              {towerKey === 'blaster' && <Target className="w-4 h-4 text-[#4fc3f7]" />}
                              {towerKey === 'pulse' && <Sun className="w-4 h-4 text-[#ff8a4f]" />}
                              {towerKey === 'sniper' && <Crosshair className="w-4 h-4 text-[#c77dff]" />}
                              {towerKey === 'frost' && <Snowflake className="w-4 h-4 text-[#7de8ff]" />}
                              {towerKey === 'chain' && <Zap className="w-4 h-4 text-[#fff066]" />}
                              {towerKey === 'poison' && <FlaskConical className="w-4 h-4 text-[#8bd450]" />}
                              {towerKey === 'beacon' && <Radio className="w-4 h-4 text-[#ff5fa8]" />}
                            </div>

                            <div className="font-mono text-[10px] font-bold text-[#e6ece9] uppercase truncate w-full">
                              {def.name}
                            </div>
                            <div className="font-mono text-[10px] font-semibold text-amber-400 mt-0.5">
                              {def.cost}G
                            </div>
                            
                            {/* Hover info popover */}
                            <div className="hidden group-hover:block absolute bottom-[110%] left-1/2 transform -translate-x-1/2 bg-[#0a0f0d] border border-[#ffb454]/40 rounded p-2.5 text-[10px] w-52 z-50 shadow-xl font-sans text-[#7f938c] text-left">
                              <span className="font-mono font-bold text-[#ffb454] block mb-0.5 uppercase">{def.name} Program</span>
                              {def.desc}
                              <div className="mt-1 border-t border-[#24302b] pt-1 font-mono text-[9px] flex justify-between">
                                <span>DMG: {def.damage}</span>
                                <span>RNG: {def.range}</span>
                                <span>SPD: {(1 / def.cooldown).toFixed(1)}/s</span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="upgrade-panel"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="bg-[#131a17] border border-[#ffb454]/40 rounded-xl p-5"
                  >
                    <div className="flex items-center justify-between border-b border-[#24302b] pb-2 mb-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-[#1a2320] border border-[#24302b] flex items-center justify-center">
                          {selectedTower.type === 'blaster' && <Target className="w-4 h-4" style={{ color: selectedTower.color }} />}
                          {selectedTower.type === 'pulse' && <Sun className="w-4 h-4" style={{ color: selectedTower.color }} />}
                          {selectedTower.type === 'sniper' && <Crosshair className="w-4 h-4" style={{ color: selectedTower.color }} />}
                          {selectedTower.type === 'frost' && <Snowflake className="w-4 h-4" style={{ color: selectedTower.color }} />}
                          {selectedTower.type === 'chain' && <Zap className="w-4 h-4" style={{ color: selectedTower.color }} />}
                          {selectedTower.type === 'poison' && <FlaskConical className="w-4 h-4" style={{ color: selectedTower.color }} />}
                          {selectedTower.type === 'beacon' && <Radio className="w-4 h-4" style={{ color: selectedTower.color }} />}
                        </div>
                        <div>
                          <h3 className="font-mono text-sm text-[#e6ece9] uppercase flex items-center gap-1.5 font-bold">
                            {TOWER_DEFS[selectedTower.type].name} Module
                            <span className="text-[10px] text-[#ffb454] px-1.5 py-0.5 rounded bg-[#1a2320]">
                              LEVEL {selectedTower.level}
                            </span>
                          </h3>
                          <p className="text-[10px] text-[#7f938c]">{TOWER_DEFS[selectedTower.type].desc}</p>
                        </div>
                      </div>

                      <button
                        onClick={() => setSelectedTower(null)}
                        className="font-mono text-xs px-2.5 py-1 text-gray-400 hover:text-[#e6ece9] border border-[#24302b] rounded bg-[#1a2320]"
                      >
                        CLOSE [ESC]
                      </button>
                    </div>

                    {/* Module stats values & Action controls */}
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs font-mono text-[#7f938c]">
                        <div>
                          <span>Base Damage:</span>
                          <span className="text-[#e6ece9] block font-bold">
                            {selectedTower.damage} 
                            {selectedTower.buffDamageMult > 1.0 && (
                              <span className="text-[#ff5fa8]"> (+{Math.round((selectedTower.buffDamageMult - 1.0) * 100)}%)</span>
                            )}
                          </span>
                        </div>
                        <div>
                          <span>Scan Range:</span>
                          <span className="text-[#e6ece9] block font-bold">{selectedTower.range.toFixed(1)} cells</span>
                        </div>
                        <div>
                          <span>Reload Velocity:</span>
                          <span className="text-[#e6ece9] block font-bold">
                            {(1 / (selectedTower.cooldown * selectedTower.buffCooldownMult)).toFixed(1)} rounds/s
                          </span>
                        </div>
                        <div>
                          <span>Aura Amplifiers:</span>
                          <span className="text-pink-400 block font-bold">
                            {selectedTower.buffDamageMult > 1.0 ? 'ACTIVE BEACON' : 'NONE'}
                          </span>
                        </div>
                      </div>

                      <div className="flex gap-2 w-full md:w-auto">
                        <button
                          onClick={() => handleUpgradeTower(selectedTower)}
                          className="flex-1 md:flex-none font-mono text-xs font-bold px-4 py-2.5 border border-[#5fe3a6] text-[#5fe3a6] rounded-md bg-[#5fe3a6]/05 hover:bg-[#5fe3a6]/10 transition flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          UPGRADE ({Math.round(TOWER_DEFS[selectedTower.type].cost * 0.8 * selectedTower.level)}G)
                        </button>
                        <button
                          onClick={() => handleSellTower(selectedTower)}
                          className="flex-1 md:flex-none font-mono text-xs font-bold px-4 py-2.5 border border-[#ff5f5a] text-[#ff5f5a] rounded-md bg-[#ff5f5a]/05 hover:bg-[#ff5f5a]/10 transition flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                          RECYCLE ({Math.round(selectedTower.totalInvested * 0.6)}G)
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}

          {/* Victory & defeat screens */}
          {(gameState === 'game_over' || gameState === 'victory') && (
            <motion.div
              key="end-screen"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="bg-[#131a17] border border-[#24302b] rounded-xl p-8 text-center flex flex-col items-center justify-center gap-6"
            >
              <div className="w-16 h-16 rounded-full flex items-center justify-center bg-[#1a2320] border-2 mb-2">
                {gameState === 'victory' ? (
                  <Award className="w-8 h-8 text-[#5fe3a6] animate-bounce" />
                ) : (
                  <ZapOff className="w-8 h-8 text-[#ff5f5a] animate-pulse" />
                )}
              </div>

              <div>
                <h2
                  className={`font-mono text-xl font-bold tracking-widest uppercase ${
                    gameState === 'victory' ? 'text-[#5fe3a6]' : 'text-[#ff5f5a]'
                  }`}
                >
                  {gameState === 'victory' ? 'GRID INTEGRITY SECURED' : 'GRID TAMPER DETECTION: OFFLINE'}
                </h2>
                <p className="text-xs text-[#7f938c] max-w-[42ch] mx-auto mt-2 leading-relaxed">
                  {gameState === 'victory'
                    ? `Excellent strategy! All ${MAX_WAVES} wave sectors have been quarantined. System is fully operational.`
                    : `Core integrity compromised at Wave ${wave}. Malware breached tactical defense parameters.`}
                </p>
              </div>

              <div className="bg-[#0a0f0d] p-4 rounded-lg border border-[#24302b] min-w-[240px] font-mono text-xs flex flex-col gap-2 text-left">
                <div className="text-gray-400 font-bold border-b border-[#24302b] pb-1.5 mb-1 text-center">TACTICAL LOG DATA</div>
                <div className="flex justify-between">
                  <span>Sim Sector:</span>
                  <span className="text-[#ffb454] font-bold uppercase">{difficulty} channel</span>
                </div>
                <div className="flex justify-between">
                  <span>Wave Restored:</span>
                  <span className="text-[#ffb454] font-bold">{wave} / {MAX_WAVES}</span>
                </div>
                <div className="flex justify-between">
                  <span>Best Wave Secured:</span>
                  <span className="text-[#e6ece9]">
                    {difficulty === 'easy' ? easyHighScore : difficulty === 'normal' ? normalHighScore : hardHighScore}
                  </span>
                </div>
              </div>

              <div className="flex gap-4">
                <button
                  onClick={() => handleStartGame(difficulty)}
                  className="px-6 py-2.5 font-mono font-bold text-xs border border-[#ffb454] text-[#ffb454] bg-[#ffb454]/10 rounded-lg hover:bg-[#ffb454]/20 transition flex items-center gap-2 cursor-pointer focus:outline-none"
                >
                  <RotateCcw className="w-4 h-4" />
                  RESTART SIMULATION
                </button>
                <button
                  onClick={() => setGameState('select')}
                  className="px-6 py-2.5 font-mono font-bold text-xs border border-[#24302b] text-gray-300 hover:text-white rounded-lg bg-[#1a2320] transition cursor-pointer focus:outline-none"
                >
                  RETURN TO CHANNELS
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* --- SITE FOOTER --- */}
        <footer className="text-center font-mono text-[10px] text-[#7f938c] border-t border-[#24302b] pt-4 flex flex-col md:flex-row md:items-center justify-between gap-2 mt-4 select-none">
          <span>CORESYNC MATRIX ENCRYPTED v1.4.2</span>
          <span>PRESS KEY ESCAPE TO CLEAR SELECTION • END OF LINE.</span>
        </footer>

      </div>
    </div>
  );
}
