export type DifficultyType = 'easy' | 'normal' | 'hard';

export interface DifficultyConfig {
  label: string;
  startGold: number;
  startLives: number;
  hpScaleRate: number;
  rewardScaleRate: number;
  spawnIntervalMult: number;
}

export type TowerType = 'blaster' | 'pulse' | 'sniper' | 'frost' | 'chain' | 'poison' | 'beacon';

export interface TowerDef {
  name: string;
  icon: string;
  cost: number;
  range: number;
  damage: number;
  cooldown: number;
  splash: number;
  antiAir: boolean;
  color: string;
  desc: string;
  slowFactor?: number;
  slowDuration?: number;
  chainCount?: number;
  chainFalloff?: number;
  chainRange?: number;
  poisonDamage?: number;
  poisonTicks?: number;
  poisonTickInterval?: number;
  maxStacks?: number;
  buffDamageBase?: number;
  buffCooldownBase?: number;
}

export interface Tower {
  id: string;
  col: number;
  row: number;
  type: TowerType;
  level: number;
  cooldownTimer: number;
  totalInvested: number;
  antiAir: boolean;
  color: string;
  
  // Base & upgraded stats (before aura buffs)
  damage: number;
  range: number;
  cooldown: number;
  splash: number;
  
  // Specific upgrades
  slowFactor?: number;
  slowDuration?: number;
  chainCount?: number;
  chainFalloff?: number;
  chainRange?: number;
  poisonDamage?: number;
  poisonTicks?: number;
  poisonTickInterval?: number;
  maxStacks?: number;
  buffAuraDamageMult?: number;
  buffAuraCooldownMult?: number;

  // Active modifiers from local beacons
  buffDamageMult: number;
  buffCooldownMult: number;
}

export type EnemyType = 'basic' | 'fast' | 'tank' | 'flying' | 'shielded' | 'splitter' | 'splitling' | 'boss';

export interface EnemyDef {
  name: string;
  icon: string;
  hp: number;
  shield?: number;
  shieldRegenDelay?: number;
  shieldRegenRate?: number;
  speed: number;
  reward: number;
  leak: number;
  color: string;
  flies?: boolean;
  splitsInto?: EnemyType;
  splitCount?: number;
  enrageThreshold?: number;
  enrageSpeedMult?: number;
  isBoss?: boolean;
}

export interface PoisonEffect {
  damagePerTick: number;
  ticksRemaining: number;
  tickInterval: number;
  timer: number;
}

export interface Enemy {
  id: string;
  type: EnemyType;
  lane: 'A' | 'B';
  flies: boolean;
  
  // Current stats
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  speed: number;
  reward: number;
  leak: number;
  color: string;
  
  // Tracking
  progress: number; // 0 to cells.length - 1
  x: number;
  y: number;
  
  // Modifiers / Status Effects
  slowTimer: number;
  slowFactor: number;
  poisonEffects: PoisonEffect[];
  shieldRegenTimer: number;
  enraged: boolean;
  splitsInto?: EnemyType;
  splitCount?: number;
}

export interface Projectile {
  id: string;
  type: 'bullet' | 'missile' | 'laser_beam' | 'chain_lightning' | 'poison_dart';
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  speed: number;
  color: string;
  damage: number;
  splash: number;
  targetEnemyId?: string;
  
  // Optional specific logic
  slowFactor?: number;
  slowDuration?: number;
  poisonDamage?: number;
  poisonTicks?: number;
  poisonTickInterval?: number;
}

export interface EffectVisual {
  id: string;
  type: 'impact' | 'explosion' | 'lightning' | 'airstrike_marker' | 'airstrike_bomb' | 'shatter';
  x: number;
  y: number;
  color: string;
  size: number;
  maxSize: number;
  duration: number;
  age: number;
  // Specific for visual rendering
  points?: { x: number; y: number }[];
  shards?: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    angle: number;
    vAngle: number;
    points: { x: number; y: number }[];
  }[];
}

export type AbilityType = 'airstrike' | 'overclock';

export interface Ability {
  name: string;
  icon: string;
  cooldown: number;
  currentCooldown: number;
  desc: string;
}
