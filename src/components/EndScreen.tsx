import { motion } from 'motion/react';
import { Award, ZapOff, RotateCcw, ArrowRight } from 'lucide-react';
import { MAX_WAVES } from '../constants';
import { DifficultyType } from '../types';

interface EndScreenProps {
  gameState: 'victory' | 'game_over';
  difficulty: DifficultyType;
  wave: number;
  easyHighScore: number;
  normalHighScore: number;
  hardHighScore: number;
  onRestart: () => void;
  onBackToMenu: () => void;
}

export default function EndScreen({
  gameState,
  difficulty,
  wave,
  easyHighScore,
  normalHighScore,
  hardHighScore,
  onRestart,
  onBackToMenu
}: EndScreenProps) {
  const bestScore = difficulty === 'easy' ? easyHighScore : difficulty === 'normal' ? normalHighScore : hardHighScore;
  const isVictory = gameState === 'victory';

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      className="bg-[#131a17] border border-[#24302b] rounded-xl p-8 text-center flex flex-col items-center justify-center gap-6"
    >
      <div className="w-16 h-16 rounded-full flex items-center justify-center bg-[#1a2320] border-2 mb-2">
        {isVictory ? (
          <Award className="w-8 h-8 text-[#5fe3a6] animate-bounce" />
        ) : (
          <ZapOff className="w-8 h-8 text-[#ff5f5a] animate-pulse" />
        )}
      </div>

      <div>
        <h2 className={`font-mono text-xl font-bold tracking-widest uppercase ${isVictory ? 'text-[#5fe3a6]' : 'text-[#ff5f5a]'}`}>
          {isVictory ? 'GRID INTEGRITY SECURED' : 'GRID TAMPER DETECTION: OFFLINE'}
        </h2>
        <p className="text-xs text-[#7f938c] max-w-[42ch] mx-auto mt-2 leading-relaxed">
          {isVictory
            ? `Excellent strategy! All ${MAX_WAVES} wave sectors have been quarantined. System is fully operational.`
            : `Core integrity compromised at Wave ${wave}. Malware breached tactical defense parameters.`}
        </p>
      </div>

      <div className="bg-[#0a0f0d] p-4 rounded-lg border border-[#24302b] min-w-[240px] font-mono text-xs flex flex-col gap-2 text-left">
        <div className="text-gray-400 font-bold border-b border-[#24302b] pb-1.5 mb-1 text-center">
          TACTICAL LOG DATA
        </div>
        <div className="flex justify-between">
          <span>Sim Sector:</span>
          <span className="text-[#ffb454] font-bold uppercase">{difficulty} channel</span>
        </div>
        <div className="flex justify-between">
          <span>Wave Restored:</span>
          <span className="text-[#ffb454] font-bold">
            {wave} / {MAX_WAVES}
          </span>
        </div>
        <div className="flex justify-between">
          <span>Best Wave Secured:</span>
          <span className="text-[#e6ece9]">
            {bestScore}
          </span>
        </div>
      </div>

      <div className="flex gap-4">
        <button
          onClick={onRestart}
          className="px-6 py-2.5 font-mono font-bold text-xs border border-[#ffb454] text-[#ffb454] bg-[#ffb454]/10 rounded-lg hover:bg-[#ffb454]/20 transition flex items-center gap-2 cursor-pointer focus:outline-none"
        >
          <RotateCcw className="w-4 h-4" />
          RESTART SIMULATION
        </button>
        <button
          onClick={onBackToMenu}
          className="px-6 py-2.5 font-mono font-bold text-xs border border-[#24302b] text-gray-300 hover:text-white rounded-lg bg-[#1a2320] transition cursor-pointer focus:outline-none"
        >
          RETURN TO CHANNELS
        </button>
      </div>
    </motion.div>
  );
}
