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
            dealDamageToEnemy(enemy, 150, false); 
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
            maxShield: finalShield