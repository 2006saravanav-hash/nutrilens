'use client';

import React from 'react';

export interface DayData {
  dayName: string;
  dateStr: string;
  calories: number;
  isToday?: boolean;
}

interface WeeklyChartProps {
  days: DayData[];
  target: number;
}

export const WeeklyChart: React.FC<WeeklyChartProps> = ({ days, target }) => {
  const maxCalories = Math.max(target * 1.25, ...days.map((d) => d.calories), 2400);
  const chartHeight = 140;

  const totalCalories = days.reduce((sum, d) => sum + d.calories, 0);
  const avgCalories = days.length > 0 ? Math.round(totalCalories / days.length) : 0;

  return (
    <div className="p-6 bg-white rounded-3xl border border-stone-200/80 shadow-sm flex flex-col justify-between">
      <div className="flex justify-between items-baseline mb-4">
        <div>
          <h3 className="text-sm font-semibold text-stone-800">Weekly Calorie Trend</h3>
          <p className="text-xs text-stone-600">Past 7 days daily intake</p>
        </div>
        <div className="text-right">
          <span className="text-xs text-stone-600 font-medium">Daily Avg: </span>
          <span className="text-sm font-bold text-stone-800">{avgCalories} kcal</span>
        </div>
      </div>

      {/* SVG Bar Chart */}
      <div className="w-full flex items-end justify-between gap-2 pt-6 pb-1 px-1 h-44 relative">
        {/* Target Benchmark Line */}
        <div
          className="absolute left-0 right-0 border-b border-dashed border-emerald-400 z-10 flex justify-end"
          style={{
            bottom: `${Math.min(100, (target / maxCalories) * 100)}%`,
          }}
        >
          <span className="text-[10px] bg-emerald-50 text-emerald-800 font-semibold px-1 rounded -translate-y-2.5">
            Goal: {target}
          </span>
        </div>

        {days.map((d, index) => {
          const heightPercent = Math.min(100, Math.max(4, Math.round((d.calories / maxCalories) * 100)));
          const isOver = d.calories > target;

          return (
            <div key={index} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end z-20 group">
              {/* Tooltip on hover */}
              <div className="opacity-0 group-hover:opacity-100 transition text-[10px] font-bold text-stone-700 bg-stone-100 rounded px-1 -mb-1">
                {d.calories}
              </div>

              {/* Bar */}
              <div
                className={`w-full max-w-[28px] rounded-t-lg transition-all duration-500 ${
                  d.isToday
                    ? isOver
                      ? 'bg-rose-500'
                      : 'bg-emerald-600'
                    : isOver
                    ? 'bg-rose-300'
                    : 'bg-stone-200 group-hover:bg-emerald-300'
                }`}
                style={{ height: `${heightPercent}%` }}
              />

              {/* Day Label */}
              <span
                className={`text-[11px] font-medium tracking-tight ${
                  d.isToday ? 'font-bold text-emerald-700' : 'text-stone-600'
                }`}
              >
                {d.dayName}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
