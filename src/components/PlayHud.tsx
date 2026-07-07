import { MAX_WAVES } from '../constants';

interface PlayHudProps {
  wave: number;
  gold: number;
  lives: number;
  enemyCount: number;
  overclockTimer: number;
}

export default function PlayHud({
  wave,
  gold,
  lives,
  enemyCount,
  overclockTimer
}: PlayHudProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-4 gap-3">
        {/* Wave Sector */}
        <div className="bg-[#131a17] border border-[#24302b] p-3 rounded-lg flex flex-col justify-center relative overflow-hidden">
          <div className="text-[10px] text-[#7f938c] uppercase font-mono tracking-wider">
            Wave Channel
          </div>
          <div className="font-mono text-xl font-bold text-[#ffb454] mt-0.5">
            {wave} <span className="text-xs text-gray-500">/ {MAX_WAVES}</span>
          </div>
          <div className="absolute top-0 right-0 w-2 h-2 bg-amber-500/20 rounded-bl-sm" />
        </div>

        {/* Buffer Gold */}
        <div className="bg-[#131a17] border border-[#24302b] p-3 rounded-lg flex flex-col justify-center relative overflow-hidden">
          <div className="text-[10px] text-[#7f938c] uppercase font-mono tracking-wider">
            Buffer Gold
          </div>
          <div className="font-mono text-xl font-bold text-[#ffb454] mt-0.5 flex items-center gap-1">
            {gold}
            <span className="text-xs text-amber-500/60">G</span>
          </div>
          <div className="absolute top-0 right-0 w-2 h-2 bg-yellow-500/20 rounded-bl-sm" />
        </div>

        {/* Lives Remaining */}
        <div className="bg-[#131a17] border border-[#24302b] p-3 rounded-lg flex flex-col justify-center relative overflow-hidden">
          <div className="text-[10px] text-[#7f938c] uppercase font-mono tracking-wider">
            Lives Remaining
          </div>
          <div className={`font-mono text-xl font-bold mt-0.5 transition ${lives <= 5 ? 'text-[#ff5f5a] animate-pulse' : 'text-[#e6ece9]'}`}>
            {lives}
          </div>
          <div className="absolute top-0 right-0 w-2 h-2 bg-[#ff5f5a]/20 rounded-bl-sm" />
        </div>

        {/* Active Targets */}
        <div className="bg-[#131a17] border border-[#24302b] p-3 rounded-lg flex flex-col justify-center relative overflow-hidden">
          <div className="text-[10px] text-[#7f938c] uppercase font-mono tracking-wider">
            Active Targets
          </div>
          <div className="font-mono text-xl font-bold text-[#e6ece9] mt-0.5">
            {enemyCount}
          </div>
          <div className="absolute top-0 right-0 w-2 h-2 bg-[#5fe3a6]/20 rounded-bl-sm" />
        </div>
      </div>

      {/* System Overclock warning indicator */}
      {overclockTimer > 0 && (
        <div className="bg-[#1a2320] border border-[#ff5fa8]/50 text-[#ff5fa8] text-xs py-1.5 px-4 rounded-lg font-mono flex items-center justify-between tracking-wide animate-pulse">
          <span>SYSTEM OVERCLOCK IN PROGRESS (SPEED +40%)</span>
          <span>{overclockTimer.toFixed(1)}s SECURE</span>
        </div>
      )}
    </div>
  );
}
