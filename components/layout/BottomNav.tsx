'use client';

import React from 'react';

export type NavTab = 'dashboard' | 'diary' | 'progress' | 'profile';

interface BottomNavProps {
  currentTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onOpenAddModal: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  currentTab,
  onTabChange,
  onOpenAddModal,
}) => {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-stone-200/80 px-4 py-2 shadow-lg">
      <div className="max-w-md mx-auto flex items-center justify-around relative">
        {/* Home / Dashboard */}
        <button
          onClick={() => onTabChange('dashboard')}
          className={`flex flex-col items-center gap-0.5 py-1 px-2.5 rounded-xl transition ${
            currentTab === 'dashboard' ? 'text-emerald-700 font-bold' : 'text-stone-600 hover:text-stone-700'
          }`}
        >
          <span className="text-lg">🏠</span>
          <span className="text-[10px]">Home</span>
        </button>

        {/* Diary */}
        <button
          onClick={() => onTabChange('diary')}
          className={`flex flex-col items-center gap-0.5 py-1 px-2.5 rounded-xl transition ${
            currentTab === 'diary' ? 'text-emerald-700 font-bold' : 'text-stone-600 hover:text-stone-700'
          }`}
        >
          <span className="text-lg">📖</span>
          <span className="text-[10px]">Diary</span>
        </button>

        {/* Floating Add Food Button */}
        <div className="-mt-6">
          <button
            onClick={onOpenAddModal}
            className="w-12 h-12 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full flex items-center justify-center text-2xl font-bold shadow-lg shadow-emerald-600/30 active:scale-95 transition"
            title="Add Food"
          >
            +
          </button>
        </div>

        {/* Progress */}
        <button
          onClick={() => onTabChange('progress')}
          className={`flex flex-col items-center gap-0.5 py-1 px-2.5 rounded-xl transition ${
            currentTab === 'progress' ? 'text-emerald-700 font-bold' : 'text-stone-600 hover:text-stone-700'
          }`}
        >
          <span className="text-lg">📊</span>
          <span className="text-[10px]">Progress</span>
        </button>

        {/* Profile */}
        <button
          onClick={() => onTabChange('profile')}
          className={`flex flex-col items-center gap-0.5 py-1 px-2.5 rounded-xl transition ${
            currentTab === 'profile' ? 'text-emerald-700 font-bold' : 'text-stone-600 hover:text-stone-700'
          }`}
        >
          <span className="text-lg">👤</span>
          <span className="text-[10px]">Profile</span>
        </button>
      </div>
    </nav>
  );
};
