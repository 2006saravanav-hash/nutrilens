'use client';

import React from 'react';

interface CalorieRingProps {
  consumed: number;
  target: number;
}

export const CalorieRing: React.FC<CalorieRingProps> = ({ consumed, target }) => {
  const remaining = target - consumed;
  const isOver = remaining < 0;
  const percentage = target > 0 ? Math.min(100, Math.round((consumed / target) * 100)) : 0;

  // SVG circle calculations
  const size = 180;
  const strokeWidth = 14;
  const center = size / 2;
  const radius = center - strokeWidth;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.min(100, percentage) / 100) * circumference;

  return (
    <div className="flex flex-col items-center justify-center p-6 bg-white rounded-3xl border border-stone-200/80 shadow-sm relative overflow-hidden">
      {/* Background radial gradient accent */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-50 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />

      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="transform -rotate-90">
          {/* Background circle */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            stroke="#E5E7EB"
            strokeWidth={strokeWidth}
            fill="transparent"
          />
          {/* Progress circle */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            stroke={isOver ? '#EF4444' : '#059669'}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="transparent"
            className="transition-all duration-700 ease-out"
          />
        </svg>

        {/* Center content */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-3xl font-bold tracking-tight text-stone-800">
            {Math.abs(remaining)}
          </span>
          <span className={`text-xs font-semibold uppercase tracking-wider ${isOver ? 'text-red-600' : 'text-emerald-700'}`}>
            {isOver ? 'kcal over' : 'kcal remaining'}
          </span>
        </div>
      </div>

      {/* Target & Consumed Summary footer */}
      <div className="grid grid-cols-2 w-full mt-5 pt-4 border-t border-stone-100 text-center">
        <div className="border-r border-stone-100">
          <p className="text-xs text-stone-600 font-medium">Consumed</p>
          <p className="text-base font-semibold text-stone-800">{consumed} kcal</p>
        </div>
        <div>
          <p className="text-xs text-stone-600 font-medium">Daily Target</p>
          <p className="text-base font-semibold text-stone-800">{target} kcal</p>
        </div>
      </div>
    </div>
  );
};
