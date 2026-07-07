import { motion } from 'motion/react';
import { Activity, ArrowRight, Trophy } from 'lucide-react';
import { DIFFICULTY } from '../constants';
import { DifficultyType } from '../types';

interface SelectScreenProps {
  easyHighScore: number;
  normalHighScore: number;
  hardHighScore: number;
  onStartGame: (diff: DifficultyType) => void;
}

export default function SelectScreen({
  easyHighScore,
  normalHighScore,
  hardHighScore,
  onStartGame
}: SelectScreenProps) {
  return (
    <motion.div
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
          Unidentified malware packages are threatening our central processing channels. Deploy local defense modules along Lane A and Lane B routes to prevent system leakage.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-2">
        {Object.entries(DIFFICULTY).map(([key, m]) => {
          const diffKey = key as DifficultyType;
          const bestScore = diffKey === 'easy' ? easyHighScore : diffKey === 'normal' ? normalHighScore : hardHighScore;
          
          return (
            <button
              key={key}
              onClick={() => onStartGame(diffKey)}
              className="group border border-[#24302b] hover:border-[#ffb454] rounded-lg p-5 text-left bg-[#1a2320] hover:bg-[#202c28] transition flex flex-col justify-between gap-4 cursor-pointer focus:outline-none"
            >
              <div>
                <div className="font-mono text-[#ffb454] text-base font-semibold uppercase group-hover:text-amber-300 flex items-center justify-between">
                  {m.label}
                  <ArrowRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
                <p className="text-xs text-[#7f938c] mt-2 leading-relaxed">
                  Core Gold: <span className="text-[#e6ece9]">{m.startGold}G</span>
                  <br />
                  Integrity: <span className="text-[#e6ece9]">{m.startLives} lives</span>
                  <br />
                  Malware HP: <span className="text-[#e6ece9]">+{Math.round(m.hpScaleRate * 100)}% / Wave</span>
                </p>
              </div>
              
              <div className="border-t border-[#24302b] pt-3 mt-1 flex items-center gap-1.5 text-xs font-mono text-[#7f938c]">
                <Trophy className="w-3.5 h-3.5 text-amber-500" />
                <span>BEST SECURED: {bestScore > 0 ? `WAVE ${bestScore}` : 'NONE'}</span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="text-xs font-mono text-[#7f938c] bg-[#0a0f0d]/50 p-4 rounded-lg border border-[#24302b] flex flex-col gap-1">
        <span className="text-amber-400/90 font-semibold mb-1">TACTICAL INTEL REPORT:</span>
        <span>• Ground routes are Lane A (top path) and Lane B (bottom path). Enemies spawn symmetrically.</span>
        <span>• Flying units ignore ground lanes and fly down the center path. Build Sniper or Chain units.</span>
        <span>• Beacon modules provide a 20% range & damage amplifier to surrounding weapons.</span>
        <span>• Standard hotkeys: [Q,W,E,R,T,Y,U] selects weapons, [1] airstrike, [2] overclock system.</span>
      </div>
    </motion.div>
  );
}
