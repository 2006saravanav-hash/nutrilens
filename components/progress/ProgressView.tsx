'use client';

import React, { useState } from 'react';
import { WeeklyChart, DayData } from '../dashboard/WeeklyChart';

export interface WeightRecord {
  id?: string;
  entry_date: string;
  weight_kg: number;
}

interface ProgressViewProps {
  days: DayData[];
  target: number;
  weightHistory: WeightRecord[];
  onLogWeight: (weightKg: number, dateStr: string) => void;
  preferredUnits?: 'metric' | 'imperial';
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  days,
  target,
  weightHistory,
  onLogWeight,
  preferredUnits = 'metric',
}) => {
  const [newWeight, setNewWeight] = useState('');
  const [weightDate, setWeightDate] = useState(new Date().toISOString().split('T')[0]);

  const handleWeightSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(newWeight);
    if (!val || val <= 0) return;

    // If imperial, convert lbs to kg for storage
    const kg = preferredUnits === 'imperial' ? val * 0.453592 : val;
    onLogWeight(Math.round(kg * 10) / 10, weightDate);
    setNewWeight('');
  };

  const latestWeight =
    weightHistory.length > 0 ? weightHistory[weightHistory.length - 1].weight_kg : null;

  const displayWeight = (kg: number) => {
    if (preferredUnits === 'imperial') {
      return `${Math.round(kg * 2.20462 * 10) / 10} lbs`;
    }
    return `${kg} kg`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-extrabold text-stone-900 tracking-tight">Nutrition & Body Progress</h2>
        <p className="text-xs text-stone-600 mt-0.5">
          Review your 7-day intake consistency and weight management trends
        </p>
      </div>

      {/* Weekly Calorie Chart */}
      <WeeklyChart days={days} target={target} />

      {/* Weight Tracking Card */}
      <div className="bg-white p-6 rounded-3xl border border-stone-200/80 shadow-sm space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-stone-800">Weight Tracking</h3>
            <p className="text-xs text-stone-600">Log body weight to monitor progress over time</p>
          </div>
          {latestWeight && (
            <div className="text-right">
              <span className="text-xs text-stone-600 font-medium">Current: </span>
              <span className="text-sm font-bold text-emerald-800">{displayWeight(latestWeight)}</span>
            </div>
          )}
        </div>

        {/* Log weight input form */}
        <form onSubmit={handleWeightSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="date"
            value={weightDate}
            onChange={(e) => setWeightDate(e.target.value)}
            className="px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium text-stone-700 focus:outline-hidden"
          />
          <input
            type="number"
            step="0.1"
            placeholder={`Weight (${preferredUnits === 'imperial' ? 'lbs' : 'kg'})`}
            value={newWeight}
            onChange={(e) => setNewWeight(e.target.value)}
            className="flex-1 px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-semibold text-stone-800 focus:outline-hidden focus:border-emerald-500"
          />
          <button
            type="submit"
            className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition"
          >
            Log Weight
          </button>
        </form>

        {/* Weight History Table */}
        <div className="divide-y divide-stone-100 border border-stone-100 rounded-2xl overflow-hidden max-h-60 overflow-y-auto">
          {weightHistory.length === 0 ? (
            <div className="p-6 text-center text-xs text-stone-600">
              No weight logs recorded yet. Enter your current weight above to begin tracking.
            </div>
          ) : (
            weightHistory
              .slice()
              .reverse()
              .map((rec, i) => (
                <div key={i} className="p-3 flex items-center justify-between hover:bg-stone-50/60 transition">
                  <span className="text-xs text-stone-700 font-medium">
                    {new Date(rec.entry_date + 'T00:00:00').toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </span>
                  <span className="text-xs font-bold text-stone-900">{displayWeight(rec.weight_kg)}</span>
                </div>
              ))
          )}
        </div>
      </div>
    </div>
  );
};
