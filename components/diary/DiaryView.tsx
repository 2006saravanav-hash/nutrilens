'use client';

import React from 'react';
import { MealType } from '@/lib/validations/food-schema';
import { EntryItem, MealSection } from '../dashboard/MealSection';

interface DiaryViewProps {
  currentDate: string;
  entries: EntryItem[];
  totals: { calories: number; protein_g: number; carbs_g: number; fat_g: number };
  dailyTarget: number;
  onOpenAddModal: (mealType: MealType) => void;
  onDeleteEntry: (id: string) => void;
  onDuplicateEntry: (item: EntryItem) => void;
}

export const DiaryView: React.FC<DiaryViewProps> = ({
  currentDate,
  entries,
  totals,
  dailyTarget,
  onOpenAddModal,
  onDeleteEntry,
  onDuplicateEntry,
}) => {
  const getMealEntries = (type: MealType) => entries.filter((e) => e.meal_type === type);

  const formattedDate = new Date(currentDate + 'T00:00:00').toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="space-y-6">
      {/* Diary Header */}
      <div className="bg-white p-5 rounded-3xl border border-stone-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wider">
            Daily Food Log
          </span>
          <h2 className="text-xl font-extrabold text-stone-900 tracking-tight">{formattedDate}</h2>
        </div>

        {/* Daily Summary Pills */}
        <div className="flex items-center gap-3 bg-stone-50 p-2.5 rounded-2xl border border-stone-200/60">
          <div>
            <span className="text-[10px] text-stone-600 block uppercase font-medium">Calories</span>
            <span className="text-xs font-bold text-stone-800">
              {Math.round(totals.calories)} / {dailyTarget} kcal
            </span>
          </div>
          <div className="h-6 w-px bg-stone-200" />
          <div>
            <span className="text-[10px] text-emerald-800 block uppercase font-medium">Protein</span>
            <span className="text-xs font-bold text-emerald-800">{Math.round(totals.protein_g)}g</span>
          </div>
          <div className="h-6 w-px bg-stone-200" />
          <div>
            <span className="text-[10px] text-amber-800 block uppercase font-medium">Carbs</span>
            <span className="text-xs font-bold text-amber-800">{Math.round(totals.carbs_g)}g</span>
          </div>
          <div className="h-6 w-px bg-stone-200" />
          <div>
            <span className="text-[10px] text-sky-800 block uppercase font-medium">Fat</span>
            <span className="text-xs font-bold text-sky-800">{Math.round(totals.fat_g)}g</span>
          </div>
        </div>
      </div>

      {/* Meals Grouping */}
      <div className="space-y-4">
        <MealSection
          mealType="breakfast"
          title="Breakfast"
          icon="🌅"
          entries={getMealEntries('breakfast')}
          onOpenAddModal={onOpenAddModal}
          onDeleteEntry={onDeleteEntry}
          onDuplicateEntry={onDuplicateEntry}
        />
        <MealSection
          mealType="lunch"
          title="Lunch"
          icon="☀️"
          entries={getMealEntries('lunch')}
          onOpenAddModal={onOpenAddModal}
          onDeleteEntry={onDeleteEntry}
          onDuplicateEntry={onDuplicateEntry}
        />
        <MealSection
          mealType="dinner"
          title="Dinner"
          icon="🌙"
          entries={getMealEntries('dinner')}
          onOpenAddModal={onOpenAddModal}
          onDeleteEntry={onDeleteEntry}
          onDuplicateEntry={onDuplicateEntry}
        />
        <MealSection
          mealType="snack"
          title="Snacks"
          icon="🍎"
          entries={getMealEntries('snack')}
          onOpenAddModal={onOpenAddModal}
          onDeleteEntry={onDeleteEntry}
          onDuplicateEntry={onDuplicateEntry}
        />
      </div>
    </div>
  );
};
