import { LANES, FLYING_PATH, TOWER_DEFS, STORAGE_KEY } from './constants';
import { Tower, Enemy } from './types';

// Helper to compute Euclidean distance
export function getDistance(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x2 - x1, y2 - y1);
}

// Helper to get contiguous grid cells between waypoints
export function buildPathCells(waypoints: { col: number; row: number }[]): { col: number; row: number }[] {
  const cells: { col: number; row: number }[] = [];
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const dx = Math.sign(b.col - a.col);
    const dy = Math.sign(b.row - a.row);
    let c = a.col;
    let r = a.row;
    
    if (i === 0) {
      cells.push({ col: c, row: r });
    }
    
    let guard = 0;
    while ((c !== b.col || r !== b.row) && guard < 1000) {
      c += dx;
      r += dy;
      cells.push({ col: c, row: r });
      guard++;
    }
  }
  return cells;
}

// Compute standard concrete paths
export const LANE_A_CELLS = buildPathCells(LANES.A);
export const LANE_B_CELLS = buildPathCells(LANES.B);
export const FLYING_PATH_CELLS = buildPathCells(FLYING_PATH);

// Helper to check if a cell is on either ground lane path
export const PATH_TILES_SET = new Set<string>();
LANE_A_CELLS.filter(p => p.col >= 0 && p.col < 14 && p.row >= 0 && p.row < 9)
  .forEach(p => PATH_TILES_SET.add(`${p.col},${p.row}`));
LANE_B_CELLS.filter(p => p.col >= 0 && p.col < 14 && p.row >= 0 && p.row < 9)
  .forEach(p => PATH_TILES_SET.add(`${p.col},${p.row}`));

// Position on screen calculation from path progress
export function positionAlong(
  cells: { col: number; row: number }[],
  progress: number,
  cellSize: number
): { x: number; y: number } {
  const idx = Math.floor(progress);
  const frac = progress - idx;
  const a = cells[Math.min(Math.max(idx, 0), cells.length - 1)];
  const b = cells[Math.min(Math.max(idx + 1, 0), cells.length - 1)];
  
  if (!b) {
    return {
      x: (a.col + 0.5) * cellSize,
      y: (a.row + 0.5) * cellSize
    };
  }
  
  return {
    x: (a.col + (b.col - a.col) * frac + 0.5) * cellSize,
    y: (a.row + (b.row - a.row) * frac + 0.5) * cellSize
  };
}

// High score management
export const highscores = {
  getBest: (diff: string): number => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return parsed[diff] || 0;
      }
    } catch (e) {}
    return 0;
  },
  reportWave: (diff: string, wave: number): boolean => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const scores = raw ? JSON.parse(raw) : {};
      if (wave > (scores[diff] || 0)) {
        scores[diff] = wave;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(scores));
        return true;
      }
    } catch (e) {}
    return false;
  }
};

// Re-calculate all beacon buffs on towers
export function updateBeaconBuffs(towers: Tower[], cellSize: number) {
  const beacons = towers.filter(t => t.type === 'beacon');
  
  towers.forEach(t => {
    if (t.type === 'beacon') {
      t.buffDamageMult = 1.0;
      t.buffCooldownMult = 1.0;
      return;
    }
    
    let totalDmgBuff = 1.0;
    let totalCooldownBuff = 1.0;
    const tCenter = { x: (t.col + 0.5) * cellSize, y: (t.row + 0.5) * cellSize };
    
    beacons.forEach(b => {
      const bCenter = { x: (b.col + 0.5) * cellSize, y: (b.row + 0.5) * cellSize };
      const dist = getDistance(tCenter.x, tCenter.y, bCenter.x, bCenter.y);
      const bRangePx = b.range * cellSize;
      
      if (dist <= bRangePx) {
        // Beacon buff applies
        const dmgMult = b.buffAuraDamageMult ?? 1.2;
        const cooldownMult = b.buffAuraCooldownMult ?? 0.88;
        
        // Multiplicative stacking of buffs
        totalDmgBuff *= dmgMult;
        totalCooldownBuff *= cooldownMult;
      }
    });
    
    t.buffDamageMult = totalDmgBuff;
    t.buffCooldownMult = totalCooldownBuff;
  });
}
