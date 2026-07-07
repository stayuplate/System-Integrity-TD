import { motion } from 'motion/react';
import { Target, Sun, Crosshair, Snowflake, Zap, FlaskConical, Radio, Plus, Trash2 } from 'lucide-react';
import { TOWER_DEFS } from '../constants';
import { Tower } from '../types';

interface UpgradePanelProps {
  selectedTower: Tower;
  gold: number;
  onUpgrade: (t: Tower) => void;
  onSell: (t: Tower) => void;
  onClose: () => void;
}

export default function UpgradePanel({
  selectedTower,
  gold,
  onUpgrade,
  onSell,
  onClose
}: UpgradePanelProps) {
  const def = TOWER_DEFS[selectedTower.type];
  const upgradeCost = Math.round(def.cost * 0.8 * selectedTower.level);
  const recycleRefund = Math.round(selectedTower.totalInvested * 0.6);

  return (
    <motion.div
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
            {selectedTower.type === 'beacon' && <Radio className="w-4 h-4 animate-pulse" style={{ color: selectedTower.color }} />}
          </div>
          <div>
            <h4 className="font-mono text-sm text-[#e6ece9] font-semibold">
              {def.name} Module <span className="text-[10px] text-[#ffb454] px-1.5 py-0.5 rounded bg-[#1a2320]">LEVEL {selectedTower.level}</span>
            </h4>
            <p className="text-[10px] text-[#7f938c]">{def.desc}</p>
          </div>
        </div>

        <button
          onClick={onClose}
          className="font-mono text-xs px-2.5 py-1 text-gray-400 hover:text-[#e6ece9] border border-[#24302b] rounded bg-[#1a2320] cursor-pointer"
        >
          CLOSE [ESC]
        </button>
      </div>

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs font-mono text-[#7f938c]">
          <div>
            <span>Base Damage:</span>
            <span className="text-[#e6ece9] block font-bold">
              {selectedTower.damage}
              {selectedTower.buffDamageMult > 1 && (
                <span className="text-[#ff5fa8]"> (+{Math.round((selectedTower.buffDamageMult - 1) * 100)}%)</span>
              )}
            </span>
          </div>
          <div>
            <span>Scan Range:</span>
            <span className="text-[#e6ece9] block font-bold">
              {selectedTower.range.toFixed(1)} cells
            </span>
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
              {selectedTower.buffDamageMult > 1 ? 'ACTIVE BEACON' : 'NONE'}
            </span>
          </div>
        </div>

        <div className="flex gap-2 w-full md:w-auto">
          <button
            onClick={() => onUpgrade(selectedTower)}
            disabled={gold < upgradeCost}
            className="flex-1 md:flex-none font-mono text-xs font-bold px-4 py-2.5 border border-[#5fe3a6] text-[#5fe3a6] rounded-md bg-[#5fe3a6]/05 hover:bg-[#5fe3a6]/10 disabled:opacity-40 transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            UPGRADE ({upgradeCost}G)
          </button>
          <button
            onClick={() => onSell(selectedTower)}
            className="flex-1 md:flex-none font-mono text-xs font-bold px-4 py-2.5 border border-[#ff5f5a] text-[#ff5f5a] rounded-md bg-[#ff5f5a]/05 hover:bg-[#ff5f5a]/10 transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            RECYCLE ({recycleRefund}G)
          </button>
        </div>
      </div>
    </motion.div>
  );
}
