'use client';

import React from 'react';
import { MealType } from '@/lib/validations/food-schema';

export interface EntryItem {
  id: string;
  food_name: string;
  meal_type: MealType;
  quantity: number;
  unit: string;
  grams?: number | null;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g?: number | null;
  source_type: string;
  is_ai_estimate: boolean;
}

interface MealSectionProps {
  mealType: MealType;
  title: string;
  icon: string;
  entries: EntryItem[];
  onOpenAddModal: (mealType: MealType) => void;
  onDeleteEntry: (id: string) => void;
  onDuplicateEntry: (item: EntryItem) => void;
}

export const MealSection: React.FC<MealSectionProps> = ({
  mealType,
  title,
  icon,
  entries,
  onOpenAddModal,
  onDeleteEntry,
  onDuplicateEntry,
}) => {
  const mealTotalCalories = entries.reduce((sum, e) => sum + Number(e.calories || 0), 0);
  const mealProtein = Math.round(entries.reduce((sum, e) => sum + Number(e.protein_g || 0), 0));
  const mealCarbs = Math.round(entries.reduce((sum, e) => sum + Number(e.carbs_g || 0), 0));
  const mealFat = Math.round(entries.reduce((sum, e) => sum + Number(e.fat_g || 0), 0));

  return (
    <div className="bg-white rounded-3xl border border-stone-200/80 shadow-sm overflow-hidden transition-all duration-200 hover:border-stone-300">
      {/* Meal Header */}
      <div className="p-4 sm:p-5 flex items-center justify-between bg-stone-50/50 border-b border-stone-100">
        <div className="flex items-center gap-3">
          <span className="text-2xl p-2 bg-white rounded-2xl border border-stone-200/60 shadow-xs">
            {icon}
          </span>
          <div>
            <h4 className="text-base font-bold text-stone-800 tracking-tight">{title}</h4>
            <div className="flex items-center gap-2 text-xs text-stone-600 mt-0.5">
              <span>{Math.round(mealTotalCalories)} kcal</span>
              {entries.length > 0 && (
                <>
                  <span>•</span>
                  <span>P: {mealProtein}g</span>
                  <span>C: {mealCarbs}g</span>
                  <span>F: {mealFat}g</span>
                </>
              )}
            </div>
          </div>
        </div>

        <button
          onClick={() => onOpenAddModal(mealType)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/60 rounded-xl transition active:scale-95"
        >
          <span>+</span>
          <span>Add Food</span>
        </button>
      </div>

      {/* Entries List or Empty State */}
      <div className="divide-y divide-stone-100">
        {entries.length === 0 ? (
          <div className="p-6 text-center">
            <p className="text-xs text-stone-600">No {title.toLowerCase()} logged yet.</p>
            <button
              onClick={() => onOpenAddModal(mealType)}
              className="mt-2 text-xs font-semibold text-emerald-700 hover:text-emerald-800 underline"
            >
              Log your {title.toLowerCase()}
            </button>
          </div>
        ) : (
          entries.map((item) => (
            <div
              key={item.id}
              className="p-4 flex items-center justify-between hover:bg-stone-50/60 transition group"
            >
              <div className="flex-1 pr-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-stone-800">{item.food_name}</span>
                  {item.is_ai_estimate ? (
                    <span className="text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200/60 px-1.5 py-0.5 rounded-md">
                      ✨ AI Estimate
                    </span>
                  ) : item.source_type === 'usda' ? (
                    <span className="text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/60 px-1.5 py-0.5 rounded-md">
                      ✓ USDA Verified
                    </span>
                  ) : null}
                </div>

                <div className="flex items-center gap-2 text-xs text-stone-600 mt-1">
                  <span>
                    {item.quantity} {item.unit} {item.grams ? `(${item.grams}g)` : ''}
                  </span>
                  <span>•</span>
                  <span>P: {item.protein_g}g</span>
                  <span>C: {item.carbs_g}g</span>
                  <span>F: {item.fat_g}g</span>
                </div>
              </div>

              {/* Calories & Action buttons */}
              <div className="flex items-center gap-3">
                <span className="text-sm font-bold text-stone-800 whitespace-nowrap">
                  {Math.round(item.calories)} kcal
                </span>

                <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 transition">
                  {/* Duplicate */}
                  <button
                    onClick={() => onDuplicateEntry(item)}
                    title="Duplicate entry"
                    className="p-1.5 text-stone-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition"
                  >
                    📋
                  </button>
                  {/* Delete */}
                  <button
                    onClick={() => onDeleteEntry(item.id)}
                    title="Delete entry"
                    className="p-1.5 text-stone-600 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
