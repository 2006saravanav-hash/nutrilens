'use client';

import React from 'react';

interface WaterCardProps {
  currentMl: number;
  targetMl: number;
  onAddWater: (amountMl: number) => void;
  onUndoWater: () => void;
}

export const WaterCard: React.FC<WaterCardProps> = ({
  currentMl,
  targetMl,
  onAddWater,
  onUndoWater,
}) => {
  const percentage = targetMl > 0 ? Math.min(100, Math.round((currentMl / targetMl) * 100)) : 0;

  return (
    <div className="p-6 bg-white rounded-3xl border border-stone-200/80 shadow-sm flex flex-col justify-between relative overflow-hidden">
      {/* Decorative water wave accent */}
      <div className="absolute top-0 right-0 w-28 h-28 bg-sky-50 rounded-full blur-xl -mr-6 -mt-6 pointer-events-none" />

      <div>
        <div className="flex justify-between items-center mb-2">
          <div className="flex items-center gap-2">
            <span className="text-xl">💧</span>
            <h3 className="text-sm font-semibold text-stone-800">Water Hydration</h3>
          </div>
          {currentMl > 0 && (
            <button
              onClick={onUndoWater}
              className="text-xs text-stone-600 hover:text-red-700 font-medium underline transition"
            >
              Undo
            </button>
          )}
        </div>

        <div className="flex items-baseline gap-1 mt-1">
          <span className="text-2xl font-bold text-sky-700">{currentMl}</span>
          <span className="text-xs text-stone-600 font-medium">/ {targetMl} ml ({percentage}%)</span>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-2.5 bg-stone-100 rounded-full overflow-hidden mt-2.5">
          <div
            className="h-full bg-sky-500 rounded-full transition-all duration-500"
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>

      {/* Quick Add Buttons */}
      <div className="flex gap-2 mt-4">
        <button
          onClick={() => onAddWater(250)}
          className="flex-1 py-2 px-3 bg-sky-50 hover:bg-sky-100 active:scale-95 text-sky-800 text-xs font-semibold rounded-xl border border-sky-200/60 transition flex items-center justify-center gap-1.5"
        >
          <span>🥛</span> +250 ml
        </button>
        <button
          onClick={() => onAddWater(500)}
          className="flex-1 py-2 px-3 bg-sky-50 hover:bg-sky-100 active:scale-95 text-sky-800 text-xs font-semibold rounded-xl border border-sky-200/60 transition flex items-center justify-center gap-1.5"
        >
          <span>🍶</span> +500 ml
        </button>
      </div>
    </div>
  );
};
