'use client';

import React from 'react';

interface MacroBarsProps {
  protein: number;
  proteinTarget: number;
  carbs: number;
  carbsTarget: number;
  fat: number;
  fatTarget: number;
}

interface MacroItemProps {
  label: string;
  consumed: number;
  target: number;
  colorClass: string;
  barColorClass: string;
}

const MacroItem: React.FC<MacroItemProps> = ({
  label,
  consumed,
  target,
  colorClass,
  barColorClass,
}) => {
  const percentage = target > 0 ? Math.min(100, Math.round((consumed / target) * 100)) : 0;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between items-baseline text-xs">
        <span className="font-semibold text-stone-700">{label}</span>
        <span className="text-stone-500">
          <strong className={`font-semibold ${colorClass}`}>{Math.round(consumed)}g</strong> / {target}g
        </span>
      </div>
      <div className="w-full h-2.5 bg-stone-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColorClass}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
};

export const MacroBars: React.FC<MacroBarsProps> = ({
  protein,
  proteinTarget,
  carbs,
  carbsTarget,
  fat,
  fatTarget,
}) => {
  return (
    <div className="p-6 bg-white rounded-3xl border border-stone-200/80 shadow-sm flex flex-col justify-between gap-4">
      <div>
        <h3 className="text-sm font-semibold text-stone-800 tracking-tight mb-1">
          Macronutrient Breakdown
        </h3>
        <p className="text-xs text-stone-600">Daily intake progress against goal</p>
      </div>

      <div className="flex flex-col gap-3.5">
        <MacroItem
          label="Protein"
          consumed={protein}
          target={proteinTarget}
          colorClass="text-emerald-700"
          barColorClass="bg-emerald-500"
        />
        <MacroItem
          label="Carbohydrates"
          consumed={carbs}
          target={carbsTarget}
          colorClass="text-amber-700"
          barColorClass="bg-amber-500"
        />
        <MacroItem
          label="Fat"
          consumed={fat}
          target={fatTarget}
          colorClass="text-sky-700"
          barColorClass="bg-sky-500"
        />
      </div>
    </div>
  );
};
