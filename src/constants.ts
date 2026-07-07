import { DifficultyType, DifficultyConfig, TowerType, TowerDef, EnemyType, EnemyDef, AbilityType } from './types';

export const COLS = 14;
export const ROWS = 9;
export const MAX_WAVES = 20;
export const BOSS_INTERVAL = 5;

export const TOWER_DEFS: Record<TowerType, TowerDef> = {
  blaster: {
    name: 'Blaster',
    icon: 'Target',
    cost: 40,
    range: 2.2,
    damage: 11,
    cooldown: 0.65,
    splash: 0,
    antiAir: false,
    color: '#4fc3f7',
    desc: 'Fast, reliable rounds. The backbone of any grid.'
  },
  pulse: {
    name: 'Pulse',
    icon: 'Sun',
    cost: 70,
    range: 1.9,
    damage: 16,
    cooldown: 1.3,
    splash: 1.2,
    antiAir: false,
    color: '#ff8a4f',
    desc: 'Explosive shells that hit everything nearby.'
  },
  sniper: {
    name: 'Sniper',
    icon: 'Crosshair',
    cost: 95,
    range: 4.6,
    damage: 50,
    cooldown: 2.8,
    splash: 0,
    antiAir: true,
    color: '#c77dff',
    desc: 'Devastating precision. High damage at long range. Hits air units.'
  },
  frost: {
    name: 'Frost',
    icon: 'Snowflake',
    cost: 60,
    range: 1.9,
    damage: 3,
    cooldown: 1.0,
    splash: 0.9,
    antiAir: false,
    slowFactor: 0.5,
    slowDuration: 1.6,
    color: '#7de8ff',
    desc: 'Barely hurts, but chills a whole area to a crawl.'
  },
  chain: {
    name: 'Chain',
    icon: 'Zap',
    cost: 85,
    range: 2.6,
    damage: 14,
    cooldown: 1.1,
    splash: 0,
    antiAir: true,
    chainCount: 2,
    chainFalloff: 0.7,
    chainRange: 2.2,
    color: '#fff066',
    desc: 'Arcs electric currents between targets. Effective anti-air.'
  },
  poison: {
    name: 'Poison',
    icon: 'Flask',
    cost: 75,
    range: 2.0,
    damage: 4,
    cooldown: 1.0,
    splash: 0,
    antiAir: false,
    poisonDamage: 6,
    poisonTicks: 4,
    poisonTickInterval: 0.6,
    maxStacks: 4,
    color: '#8bd450',
    desc: 'Weak hits that stack a toxic acid that bypasses shield and armor.'
  },
  beacon: {
    name: 'Beacon',
    icon: 'Radio',
    cost: 90,
    range: 2.4,
    damage: 0,
    cooldown: 0,
    splash: 0,
    antiAir: false,
    buffDamageBase: 1.2,
    buffCooldownBase: 0.88,
    color: '#ff5fa8',
    desc: 'Fires nothing. Boosts damage by +20% and reload speed of nearby towers.'
  }
};

export const ENEMY_DEFS: Record<EnemyType, EnemyDef> = {
  basic: { name: 'Basic', icon: 'Circle', hp: 40, speed: 55, reward: 6, leak: 1, color: '#ff6b6b' },
  fast: { name: 'Fast', icon: 'Triangle', hp: 22, speed: 105, reward: 5, leak: 1, color: '#ffd93d' },
  tank: { name: 'Tank', icon: 'Hexagon', hp: 190, speed: 30, reward: 22, leak: 3, color: '#9aa3ad' },
  flying: { name: 'Flying', icon: 'Compass', hp: 55, speed: 70, reward: 10, leak: 2, color: '#a78bfa', flies: true },
  shielded: { name: 'Shielded', icon: 'Shield', hp: 50, shield: 60, shieldRegenDelay: 3, shieldRegenRate: 20, speed: 45, reward: 14, leak: 2, color: '#38bdf8' },
  splitter: { name: 'Splitter', icon: 'Shuffle', hp: 70, speed: 50, reward: 12, leak: 2, color: '#4ade80', splitsInto: 'splitling', splitCount: 2 },
  splitling: { name: 'Splitling', icon: 'Eye', hp: 18, speed: 65, reward: 3, leak: 1, color: '#7be495' },
  boss: { name: 'Boss', icon: 'Skull', hp: 1400, speed: 26, reward: 120, leak: 5, color: '#f43f5e', enrageThreshold: 0.3, enrageSpeedMult: 1.7, isBoss: true }
};

export const DIFFICULTY: Record<DifficultyType, DifficultyConfig> = {
  easy: { label: 'Easy', startGold: 220, startLives: 28, hpScaleRate: 0.10, rewardScaleRate: 0.05, spawnIntervalMult: 1.15 },
  normal: { label: 'Normal', startGold: 160, startLives: 20, hpScaleRate: 0.13, rewardScaleRate: 0.06, spawnIntervalMult: 1.0 },
  hard: { label: 'Hard', startGold: 120, startLives: 14, hpScaleRate: 0.17, rewardScaleRate: 0.07, spawnIntervalMult: 0.85 }
};

export const LANES = {
  A: [
    { col: -1, row: 1 },
    { col: 2, row: 1 },
    { col: 2, row: 3 },
    { col: 5, row: 3 },
    { col: 5, row: 0 },
    { col: 8, row: 0 },
    { col: 8, row: 2 },
    { col: 11, row: 2 },
    { col: 11, row: 0 },
    { col: 14, row: 0 }
  ],
  B: [
    { col: -1, row: 7 },
    { col: 2, row: 7 },
    { col: 2, row: 5 },
    { col: 5, row: 5 },
    { col: 5, row: 8 },
    { col: 8, row: 8 },
    { col: 8, row: 6 },
    { col: 11, row: 6 },
    { col: 11, row: 8 },
    { col: 14, row: 8 }
  ]
};

export const FLYING_PATH = [
  { col: -1, row: 4 },
  { col: 14, row: 4 }
];

export const STORAGE_KEY = 'perimeter-command-highscores-v1';
