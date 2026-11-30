'use client';

import React from 'react';
import Link from 'next/navigation';

interface NavbarProps {
  currentDate: string;
  onDateChange: (newDate: string) => void;
  onOpenAddModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentDate,
  onDateChange,
  onOpenAddModal,
}) => {
  // Helpers for previous / next day navigation
  const shiftDate = (days: number) => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() + days);
    onDateChange(d.toISOString().split('T')[0]);
  };

  const formattedDate = new Date(currentDate + 'T00:00:00').toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const isToday = currentDate === new Date().toISOString().split('T')[0];

  return (
    <header className="w-full flex items-center justify-between py-3 mb-4 border-b border-stone-200/80">
      {/* Brand Logo */}
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-black text-lg shadow-sm">
          🥑
        </div>
        <div>
          <h1 className="text-base font-extrabold text-stone-900 tracking-tight flex items-center gap-1.5">
            NutriAI
            <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded-full">
              MVP
            </span>
          </h1>
          <p className="text-[11px] text-stone-500 font-medium">Smart Calorie & Nutrition Diary</p>
        </div>
      </div>

      {/* Date Navigation */}
      <div className="flex items-center gap-1.5 bg-white border border-stone-200/80 rounded-2xl px-2 py-1 shadow-xs">
        <button
          onClick={() => shiftDate(-1)}
          className="p-1 text-stone-500 hover:text-stone-800 hover:bg-stone-100 rounded-lg transition"
          title="Previous day"
        >
          ‹
        </button>

        <span className="text-xs font-bold text-stone-800 px-2 min-w-[105px] text-center">
          {isToday ? `Today (${formattedDate})` : formattedDate}
        </span>

        <button
          onClick={() => shiftDate(1)}
          className="p-1 text-stone-500 hover:text-stone-800 hover:bg-stone-100 rounded-lg transition"
          title="Next day"
        >
          ›
        </button>
      </div>

      {/* Primary Add Food Action */}
      <div className="hidden sm:flex items-center gap-2">
        <button
          onClick={onOpenAddModal}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-bold rounded-2xl shadow-sm transition flex items-center gap-1.5"
        >
          <span>+</span>
          <span>Add Food</span>
        </button>
      </div>
    </header>
  );
};
