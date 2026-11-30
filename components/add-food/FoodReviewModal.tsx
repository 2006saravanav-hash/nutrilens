'use client';

import React, { useState } from 'react';
import { FoodItem, MealType } from '@/lib/validations/food-schema';
import { scaleNutrients } from '@/lib/nutrition/calculation';

interface FoodReviewModalProps {
  isOpen: boolean;
  initialItems: FoodItem[];
  defaultMealType: MealType;
  dateStr: string;
  onClose: () => void;
  onSaveToDiary: (items: FoodItem[], mealType: MealType) => void;
}

export const FoodReviewModal: React.FC<FoodReviewModalProps> = ({
  isOpen,
  initialItems,
  defaultMealType,
  dateStr,
  onClose,
  onSaveToDiary,
}) => {
  const [items, setItems] = useState<FoodItem[]>(initialItems);
  const [selectedMealType, setSelectedMealType] = useState<MealType>(defaultMealType);
  const [isSaving, setIsSaving] = useState(false);

  // Sync state when initial items change
  React.useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  React.useEffect(() => {
    setSelectedMealType(defaultMealType);
  }, [defaultMealType]);

  if (!isOpen) return null;

  // Handle quantity change with proportional nutrition scaling
  const handleQuantityChange = (index: number, newQty: number) => {
    if (newQty <= 0 || isNaN(newQty)) return;
    const current = items[index];
    const scaled = scaleNutrients(
      {
        quantity: current.estimated_quantity,
        calories: current.estimated_calories,
        protein_g: current.estimated_protein_g,
        carbs_g: current.estimated_carbs_g,
        fat_g: current.estimated_fat_g,
        fiber_g: current.estimated_fiber_g,
        grams: current.estimated_grams,
      },
      newQty
    );

    const updated = [...items];
    updated[index] = {
      ...current,
      estimated_quantity: scaled.quantity,
      estimated_calories: scaled.calories,
      estimated_protein_g: scaled.protein_g,
      estimated_carbs_g: scaled.carbs_g,
      estimated_fat_g: scaled.fat_g,
      estimated_fiber_g: scaled.fiber_g,
      estimated_grams: scaled.grams,
    };
    setItems(updated);
  };

  // Handle direct field edits
  const handleFieldChange = (index: number, field: keyof FoodItem, value: any) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };
    setItems(updated);
  };

  const handleRemoveItem = (index: number) => {
    const updated = items.filter((_, i) => i !== index);
    setItems(updated);
  };

  const handleConfirmSave = async () => {
    if (items.length === 0) return;
    setIsSaving(true);
    try {
      await onSaveToDiary(items, selectedMealType);
    } finally {
      setIsSaving(false);
      onClose();
    }
  };

  const totalCalories = Math.round(items.reduce((sum, item) => sum + (item.estimated_calories || 0), 0));
  const totalProtein = Math.round(items.reduce((sum, item) => sum + (item.estimated_protein_g || 0), 0));
  const totalCarbs = Math.round(items.reduce((sum, item) => sum + (item.estimated_carbs_g || 0), 0));
  const totalFat = Math.round(items.reduce((sum, item) => sum + (item.estimated_fat_g || 0), 0));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white w-full max-w-xl rounded-3xl border border-stone-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-5 border-b border-stone-100 flex items-center justify-between bg-stone-50/70">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl">✨</span>
              <h3 className="text-lg font-bold text-stone-800">Review & Confirm Food</h3>
            </div>
            <p className="text-xs text-stone-600 mt-0.5">
              Review portion sizes and estimated nutrition before logging to diary
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full text-stone-600 hover:text-stone-700 hover:bg-stone-200/60 transition"
          >
            ✕
          </button>
        </div>

        {/* AI Disclaimer Notice */}
        <div className="bg-amber-50/80 border-b border-amber-200/60 px-5 py-2.5 flex items-start gap-2.5">
          <span className="text-amber-700 text-sm">💡</span>
          <p className="text-xs text-amber-900 leading-relaxed font-medium">
            AI estimates and portion sizing are mathematical approximations. Adjust any quantity or macro value below to ensure accurate diary tracking.
          </p>
        </div>

        {/* Meal Category Selector */}
        <div className="px-5 py-3 border-b border-stone-100 bg-white flex items-center justify-between">
          <label className="text-xs font-semibold text-stone-700">Assign to Meal:</label>
          <div className="flex gap-1">
            {(['breakfast', 'lunch', 'dinner', 'snack'] as MealType[]).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setSelectedMealType(type)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg capitalize transition ${
                  selectedMealType === type
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        {/* Items Scrollable List */}
        <div className="flex-1 overflow-y-auto p-5 divide-y divide-stone-100">
          {items.map((item, idx) => (
            <div key={idx} className="py-4 first:pt-0 last:pb-0 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1">
                  <input
                    type="text"
                    value={item.food_name}
                    onChange={(e) => handleFieldChange(idx, 'food_name', e.target.value)}
                    className="w-full font-bold text-stone-800 text-sm border-b border-transparent hover:border-stone-300 focus:border-emerald-600 focus:outline-hidden py-0.5"
                  />
                  {item.assumptions && (
                    <p className="text-[11px] text-stone-600 italic mt-0.5">{item.assumptions}</p>
                  )}
                </div>
                <button
                  onClick={() => handleRemoveItem(idx)}
                  className="text-stone-600 hover:text-rose-600 p-1 text-xs"
                  title="Remove item"
                >
                  ✕
                </button>
              </div>

              {/* Portion Scaling Input */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                <div className="bg-stone-50 rounded-xl p-2 border border-stone-200/60">
                  <span className="text-[10px] font-semibold text-stone-600 block uppercase">Quantity</span>
                  <input
                    type="number"
                    step="0.5"
                    min="0.1"
                    value={item.estimated_quantity}
                    onChange={(e) => handleQuantityChange(idx, parseFloat(e.target.value))}
                    className="w-full bg-transparent font-bold text-stone-800 text-sm focus:outline-hidden mt-0.5"
                  />
                </div>

                <div className="bg-stone-50 rounded-xl p-2 border border-stone-200/60">
                  <span className="text-[10px] font-semibold text-stone-600 block uppercase">Unit</span>
                  <input
                    type="text"
                    value={item.estimated_unit}
                    onChange={(e) => handleFieldChange(idx, 'estimated_unit', e.target.value)}
                    className="w-full bg-transparent font-medium text-stone-800 text-sm focus:outline-hidden mt-0.5"
                  />
                </div>

                <div className="bg-stone-50 rounded-xl p-2 border border-stone-200/60">
                  <span className="text-[10px] font-semibold text-stone-600 block uppercase">Calories</span>
                  <input
                    type="number"
                    value={item.estimated_calories}
                    onChange={(e) => handleFieldChange(idx, 'estimated_calories', parseFloat(e.target.value) || 0)}
                    className="w-full bg-transparent font-bold text-emerald-700 text-sm focus:outline-hidden mt-0.5"
                  />
                </div>

                <div className="bg-stone-50 rounded-xl p-2 border border-stone-200/60">
                  <span className="text-[10px] font-semibold text-stone-600 block uppercase">P / C / F (g)</span>
                  <div className="flex gap-1 text-xs font-semibold mt-0.5">
                    <span className="text-emerald-700">{item.estimated_protein_g}</span>
                    <span className="text-stone-300">/</span>
                    <span className="text-amber-700">{item.estimated_carbs_g}</span>
                    <span className="text-stone-300">/</span>
                    <span className="text-sky-700">{item.estimated_fat_g}</span>
                  </div>
                </div>
              </div>
            </div>
          ))}

          {items.length === 0 && (
            <div className="py-8 text-center text-stone-600 text-sm">
              All items removed. Close and try adding food again.
            </div>
          )}
        </div>

        {/* Footer Summary & Save */}
        <div className="p-4 bg-stone-50 border-t border-stone-200/80 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-stone-600">
            Total: <strong className="text-stone-900 font-bold">{totalCalories} kcal</strong>
            <span className="mx-1">•</span>
            P: <strong className="text-emerald-700">{totalProtein}g</strong>
            <span className="mx-1">•</span>
            C: <strong className="text-amber-700">{totalCarbs}g</strong>
            <span className="mx-1">•</span>
            F: <strong className="text-sky-700">{totalFat}g</strong>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-initial px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-200 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={items.length === 0 || isSaving}
              onClick={handleConfirmSave}
              className="flex-1 sm:flex-initial px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-md transition active:scale-95"
            >
              {isSaving ? 'Saving...' : `Save ${items.length} Item(s) to Diary`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
