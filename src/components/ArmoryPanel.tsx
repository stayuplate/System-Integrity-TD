import { Play, Target, Sun, Crosshair, Snowflake, Zap, FlaskConical, Radio } from 'lucide-react';
import { TOWER_DEFS } from '../constants';
import { TowerType } from '../types';
import { playSound } from '../audio';

interface ArmoryPanelProps {
  gold: number;
  selectedShopTower: TowerType | null;
  onSelectShopTower: (t: TowerType | null) => void;
  waveActive: boolean;
  wave: number;
  onDeployWave: () => void;
}

export default function ArmoryPanel({
  gold,
  selectedShopTower,
  onSelectShopTower,
  waveActive,
  wave,
  onDeployWave
}: ArmoryPanelProps) {
  return (
    <div className="bg-[#131a17] border border-[#24302b] rounded-xl p-5">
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
          onClick={onDeployWave}
          disabled={waveActive}
          className="px-5 py-2 border-2 border-[#5fe3a6] text-[#5fe3a6] font-mono text-sm font-bold rounded-lg hover:bg-[#5fe3a6]/10 disabled:opacity-40 transition flex items-center justify-center gap-2 cursor-pointer focus:outline-none"
        >
          <Play className="w-4 h-4 fill-current" />
          {waveActive ? 'WAVE CHANNEL ACTIVE' : `DEPLOY WAVE ${wave + 1}`}
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2">
        {Object.entries(TOWER_DEFS).map(([key, m]) => {
          const type = key as TowerType;
          const affordable = gold >= m.cost;
          const isSelected = selectedShopTower === type;

          return (
            <div
              key={key}
              onClick={() => {
                playSound.ensure();
                if (affordable) {
                  onSelectShopTower(isSelected ? null : type);
                } else {
                  playSound.insufficientFunds();
                }
              }}
              className={`group border rounded-lg p-2 flex flex-col justify-between items-center text-center cursor-pointer transition relative ${
                isSelected
                  ? 'bg-[#ffb454]/10 border-[#ffb454]'
                  : affordable
                  ? 'border-[#24302b] hover:border-[#7f938c] bg-[#1a2320]'
                  : 'border-[#24302b] opacity-40 bg-[#0a0f0d]/60'
              }`}
            >
              {/* Icon */}
              <div className="w-8 h-8 rounded-full bg-[#131a17] flex items-center justify-center mb-1 group-hover:scale-105 transition-transform">
                {type === 'blaster' && <Target className="w-4 h-4 text-[#4fc3f7]" />}
                {type === 'pulse' && <Sun className="w-4 h-4 text-[#ff8a4f]" />}
                {type === 'sniper' && <Crosshair className="w-4 h-4 text-[#c77dff]" />}
                {type === 'frost' && <Snowflake className="w-4 h-4 text-[#7de8ff]" />}
                {type === 'chain' && <Zap className="w-4 h-4 text-[#fff066]" />}
                {type === 'poison' && <FlaskConical className="w-4 h-4 text-[#8bd450]" />}
                {type === 'beacon' && <Radio className="w-4 h-4 text-[#ff5fa8]" />}
              </div>

              {/* Text details */}
              <div className="font-mono text-[10px] font-bold text-[#e6ece9] uppercase truncate w-full">
                {m.name}
              </div>
              <div className="font-mono text-[10px] font-semibold text-amber-400 mt-0.5">
                {m.cost}G
              </div>

              {/* Hover tooltip panel */}
              <div className="hidden group-hover:block absolute bottom-[110%] left-1/2 transform -translate-x-1/2 bg-[#0a0f0d] border border-[#ffb454]/40 rounded p-2.5 text-[10px] w-52 z-50 shadow-xl font-sans text-[#7f938c] text-left">
                <span className="font-mono font-bold text-[#ffb454] block mb-0.5 uppercase">
                  {m.name} Program
                </span>
                {m.desc}
                <div className="mt-1 border-t border-[#24302b] pt-1 font-mono text-[9px] flex justify-between">
                  <span>DMG: {m.damage}</span>
                  <span>RNG: {m.range}</span>
                  <span>SPD: {(1 / m.cooldown).toFixed(1)}/s</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
