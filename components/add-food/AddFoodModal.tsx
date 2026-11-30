'use client';

import React, { useState, useRef } from 'react';
import { MealType, FoodItem } from '@/lib/validations/food-schema';
import { NutritionItem } from '@/lib/nutrition/local-db';
import { FoodReviewModal } from './FoodReviewModal';

interface AddFoodModalProps {
  isOpen: boolean;
  defaultMealType: MealType;
  dateStr: string;
  onClose: () => void;
  onLogEntries: (entries: any[]) => void;
}

type TabType = 'search' | 'ai_text' | 'ai_photo' | 'manual';

export const AddFoodModal: React.FC<AddFoodModalProps> = ({
  isOpen,
  defaultMealType,
  dateStr,
  onClose,
  onLogEntries,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('search');
  const [mealType, setMealType] = useState<MealType>(defaultMealType);

  // Tab 1: Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<NutritionItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Tab 2: Natural language text logging
  const [nlText, setNlText] = useState('');
  const [isAnalyzingText, setIsAnalyzingText] = useState(false);

  // Tab 3: Photo analysis state
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageNotes, setImageNotes] = useState('');
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Tab 4: Manual entry state
  const [manualName, setManualName] = useState('');
  const [manualQty, setManualQty] = useState(1);
  const [manualUnit, setManualUnit] = useState('serving');
  const [manualGrams, setManualGrams] = useState<number | ''>('');
  const [manualCalories, setManualCalories] = useState<number | ''>('');
  const [manualProtein, setManualProtein] = useState<number | ''>('');
  const [manualCarbs, setManualCarbs] = useState<number | ''>('');
  const [manualFat, setManualFat] = useState<number | ''>('');

  // Review Modal state
  const [reviewItems, setReviewItems] = useState<FoodItem[]>([]);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  React.useEffect(() => {
    setMealType(defaultMealType);
  }, [defaultMealType]);

  // Initial popular search items
  React.useEffect(() => {
    if (isOpen && activeTab === 'search' && searchResults.length === 0) {
      handleSearch('egg');
    }
  }, [isOpen, activeTab]);

  if (!isOpen) return null;

  // 1. Search DB handler
  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    if (!query.trim()) return;
    setIsSearching(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/nutrition/search?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      if (data.items) {
        setSearchResults(data.items);
      }
    } catch (err: any) {
      setErrorMsg('Failed to search nutrition database');
    } finally {
      setIsSearching(false);
    }
  };

  // Select item from search -> open review modal
  const handleSelectSearchedFood = (item: NutritionItem) => {
    const foodItem: FoodItem = {
      food_name: item.name,
      estimated_quantity: item.serving_quantity,
      estimated_unit: item.serving_unit,
      estimated_grams: item.serving_grams,
      estimated_calories: item.calories,
      estimated_protein_g: item.protein_g,
      estimated_carbs_g: item.carbs_g,
      estimated_fat_g: item.fat_g,
      estimated_fiber_g: item.fiber_g,
      confidence: 1.0,
      assumptions: 'Verified USDA FoodData Central item.',
      source_type: item.source_type || 'usda',
      source_id: item.source_id,
      is_ai_estimate: false,
      meal_type: mealType,
    };

    setReviewItems([foodItem]);
    setIsReviewOpen(true);
  };

  // 2. AI Text Analysis handler
  const handleAnalyzeText = async () => {
    if (!nlText.trim()) return;
    setIsAnalyzingText(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/analyze-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: nlText, mealType }),
      });
      const data = await res.json();
      if (data.items && data.items.length > 0) {
        setReviewItems(data.items);
        setIsReviewOpen(true);
      } else {
        setErrorMsg(data.error || 'Could not parse meal description');
      }
    } catch (err: any) {
      setErrorMsg('Network error while analyzing description');
    } finally {
      setIsAnalyzingText(false);
    }
  };

  // 3. AI Photo Analysis handler
  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyzePhoto = async () => {
    if (!imagePreview) return;
    setIsAnalyzingImage(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/analyze-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image: imagePreview,
          notes: imageNotes,
          mealType,
        }),
      });
      const data = await res.json();
      if (data.items && data.items.length > 0) {
        setReviewItems(data.items);
        setIsReviewOpen(true);
      } else {
        setErrorMsg(data.error || 'Could not recognize meal in photo');
      }
    } catch (err: any) {
      setErrorMsg('Network error while analyzing meal photograph');
    } finally {
      setIsAnalyzingImage(false);
    }
  };

  // 4. Manual Entry handler
  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim() || manualCalories === '') {
      setErrorMsg('Food name and calories are required');
      return;
    }

    const item: FoodItem = {
      food_name: manualName.trim(),
      estimated_quantity: Number(manualQty) || 1,
      estimated_unit: manualUnit.trim() || 'serving',
      estimated_grams: manualGrams !== '' ? Number(manualGrams) : null,
      estimated_calories: Number(manualCalories),
      estimated_protein_g: manualProtein !== '' ? Number(manualProtein) : 0,
      estimated_carbs_g: manualCarbs !== '' ? Number(manualCarbs) : 0,
      estimated_fat_g: manualFat !== '' ? Number(manualFat) : 0,
      confidence: 1.0,
      assumptions: 'Manually entered values.',
      source_type: 'manual',
      is_ai_estimate: false,
      meal_type: mealType,
    };

    setReviewItems([item]);
    setIsReviewOpen(true);
  };

  // Save to diary from Review Modal
  const handleSaveConfirmed = async (items: FoodItem[], finalMealType: MealType) => {
    const newEntries = items.map((item) => ({
      food_name: item.food_name,
      meal_type: finalMealType,
      entry_date: dateStr,
      quantity: item.estimated_quantity,
      unit: item.estimated_unit,
      grams: item.estimated_grams || null,
      calories: item.estimated_calories,
      protein_g: item.estimated_protein_g,
      carbs_g: item.estimated_carbs_g,
      fat_g: item.estimated_fat_g,
      fiber_g: item.estimated_fiber_g || null,
      source_type: item.source_type,
      source_id: item.source_id || null,
      is_ai_estimate: item.is_ai_estimate,
    }));

    await onLogEntries(newEntries);
    onClose();
  };

  return (
    <>
      <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4 bg-stone-900/60 backdrop-blur-sm animate-fade-in">
        <div className="bg-white w-full max-w-xl rounded-3xl border border-stone-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
          {/* Header */}
          <div className="p-5 border-b border-stone-100 flex items-center justify-between bg-stone-50/70">
            <div>
              <h3 className="text-lg font-bold text-stone-800">Add Food to Diary</h3>
              <p className="text-xs text-stone-600 mt-0.5">
                Log meals via USDA database, Natural Language, AI Vision, or Manual Entry
              </p>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-full text-stone-600 hover:text-stone-700 hover:bg-stone-200/60 transition"
            >
              ✕
            </button>
          </div>

          {/* Meal Category & Navigation Tabs */}
          <div className="px-5 pt-3 border-b border-stone-100 bg-white">
            <div className="flex items-center justify-between pb-3">
              <span className="text-xs font-semibold text-stone-700">Target Meal:</span>
              <div className="flex gap-1">
                {(['breakfast', 'lunch', 'dinner', 'snack'] as MealType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setMealType(type)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-lg capitalize transition ${
                      mealType === type
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            {/* 4 Tabs */}
            <div className="flex border-b border-stone-200">
              <button
                onClick={() => setActiveTab('search')}
                className={`flex-1 pb-2.5 text-xs font-semibold transition border-b-2 ${
                  activeTab === 'search'
                    ? 'border-emerald-600 text-emerald-700'
                    : 'border-transparent text-stone-500 hover:text-stone-800'
                }`}
              >
                🔍 Search DB
              </button>
              <button
                onClick={() => setActiveTab('ai_text')}
                className={`flex-1 pb-2.5 text-xs font-semibold transition border-b-2 ${
                  activeTab === 'ai_text'
                    ? 'border-emerald-600 text-emerald-700'
                    : 'border-transparent text-stone-500 hover:text-stone-800'
                }`}
              >
                ✨ AI Text Log
              </button>
              <button
                onClick={() => setActiveTab('ai_photo')}
                className={`flex-1 pb-2.5 text-xs font-semibold transition border-b-2 ${
                  activeTab === 'ai_photo'
                    ? 'border-emerald-600 text-emerald-700'
                    : 'border-transparent text-stone-500 hover:text-stone-800'
                }`}
              >
                📸 AI Photo
              </button>
              <button
                onClick={() => setActiveTab('manual')}
                className={`flex-1 pb-2.5 text-xs font-semibold transition border-b-2 ${
                  activeTab === 'manual'
                    ? 'border-emerald-600 text-emerald-700'
                    : 'border-transparent text-stone-500 hover:text-stone-800'
                }`}
              >
                ✍️ Manual
              </button>
            </div>
          </div>

          {/* Error Message */}
          {errorMsg && (
            <div className="bg-rose-50 text-rose-700 text-xs px-5 py-2 border-b border-rose-100 flex items-center justify-between">
              <span>{errorMsg}</span>
              <button onClick={() => setErrorMsg(null)} className="text-rose-500 hover:text-rose-700">✕</button>
            </div>
          )}

          {/* Tab Contents */}
          <div className="flex-1 overflow-y-auto p-5">
            {/* TAB 1: Search */}
            {activeTab === 'search' && (
              <div className="space-y-4">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search foods (e.g. egg, chicken breast, oats, salmon)..."
                    value={searchQuery}
                    onChange={(e) => handleSearch(e.target.value)}
                    className="w-full px-4 py-2.5 pl-10 bg-stone-50 border border-stone-200 rounded-2xl text-sm focus:outline-hidden focus:border-emerald-500 focus:bg-white transition"
                  />
                  <span className="absolute left-3.5 top-3 text-stone-400">🔍</span>
                </div>

                <div className="divide-y divide-stone-100 border border-stone-100 rounded-2xl overflow-hidden max-h-72 overflow-y-auto">
                  {isSearching ? (
                    <div className="p-6 text-center text-xs text-stone-500">Searching nutrition database...</div>
                  ) : searchResults.length === 0 ? (
                    <div className="p-6 text-center text-xs text-stone-500">
                      No foods found matching "{searchQuery}". Try a different keyword or use AI Text Log.
                    </div>
                  ) : (
                    searchResults.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => handleSelectSearchedFood(item)}
                        className="p-3.5 hover:bg-stone-50 cursor-pointer flex items-center justify-between transition group"
                      >
                        <div>
                          <p className="text-sm font-semibold text-stone-800 group-hover:text-emerald-700 transition">
                            {item.name}
                          </p>
                          <p className="text-xs text-stone-500 mt-0.5">
                            {item.serving_quantity} {item.serving_unit} • P: {item.protein_g}g • C: {item.carbs_g}g • F: {item.fat_g}g
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-bold text-stone-800">{item.calories} kcal</span>
                          <span className="block text-[10px] text-emerald-600 font-semibold group-hover:underline">
                            Select +
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: AI Text Log */}
            {activeTab === 'ai_text' && (
              <div className="space-y-4">
                <div className="p-3.5 bg-emerald-50/70 rounded-2xl border border-emerald-100 text-xs text-emerald-900 leading-relaxed">
                  <strong>Natural Language Food Logging:</strong> Type in anything you ate naturally, such as:
                  <div className="mt-1 font-mono text-[11px] bg-white/70 p-2 rounded-lg text-stone-700">
                    "2 boiled eggs, 2 slices of whole wheat toast, and a medium banana"
                  </div>
                </div>

                <textarea
                  rows={4}
                  value={nlText}
                  onChange={(e) => setNlText(e.target.value)}
                  placeholder="Describe your meal here in plain English..."
                  className="w-full p-3.5 bg-stone-50 border border-stone-200 rounded-2xl text-sm focus:outline-hidden focus:border-emerald-500 focus:bg-white transition"
                />

                <button
                  type="button"
                  disabled={!nlText.trim() || isAnalyzingText}
                  onClick={handleAnalyzeText}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm rounded-2xl shadow-sm transition flex items-center justify-center gap-2"
                >
                  {isAnalyzingText ? (
                    <>
                      <span className="animate-spin">⏳</span> Analyzing with Gemini AI...
                    </>
                  ) : (
                    <>✨ Analyze & Review Nutrition</>
                  )}
                </button>
              </div>
            )}

            {/* TAB 3: AI Photo */}
            {activeTab === 'ai_photo' && (
              <div className="space-y-4">
                <input
                  type="file"
                  accept="image/*"
                  ref={fileInputRef}
                  onChange={handleImageFileChange}
                  className="hidden"
                />

                {imagePreview ? (
                  <div className="relative rounded-2xl overflow-hidden border border-stone-200 max-h-56 flex items-center justify-center bg-stone-900">
                    <img src={imagePreview} alt="Meal preview" className="max-h-56 object-contain" />
                    <button
                      onClick={() => setImagePreview(null)}
                      className="absolute top-2 right-2 bg-stone-900/80 text-white p-1 rounded-full text-xs hover:bg-rose-600"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="p-8 border-2 border-dashed border-stone-200 hover:border-emerald-500 rounded-3xl text-center cursor-pointer bg-stone-50/50 hover:bg-emerald-50/20 transition flex flex-col items-center justify-center gap-2"
                  >
                    <span className="text-3xl">📷</span>
                    <p className="text-sm font-semibold text-stone-700">Click to upload or snap meal photo</p>
                    <p className="text-xs text-stone-600">Supports JPG, PNG, WEBP</p>
                  </div>
                )}

                <div>
                  <label className="text-xs font-semibold text-stone-700 block mb-1">
                    Meal Notes / Ingredients (Optional):
                  </label>
                  <input
                    type="text"
                    value={imageNotes}
                    onChange={(e) => setImageNotes(e.target.value)}
                    placeholder="e.g. olive oil dressing, grilled, brown rice..."
                    className="w-full px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500"
                  />
                </div>

                <button
                  type="button"
                  disabled={!imagePreview || isAnalyzingImage}
                  onClick={handleAnalyzePhoto}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm rounded-2xl shadow-sm transition flex items-center justify-center gap-2"
                >
                  {isAnalyzingImage ? (
                    <>
                      <span className="animate-spin">⏳</span> Scanning plate with Gemini Vision...
                    </>
                  ) : (
                    <>📸 Estimate Nutrition from Photo</>
                  )}
                </button>
              </div>
            )}

            {/* TAB 4: Manual Entry */}
            {activeTab === 'manual' && (
              <form onSubmit={handleManualSubmit} className="space-y-3.5">
                <div>
                  <label className="text-xs font-semibold text-stone-700 block mb-1">Food Name *</label>
                  <input
                    type="text"
                    required
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder="e.g. Homemade Protein Smoothie"
                    className="w-full px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">Quantity</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.1"
                      value={manualQty}
                      onChange={(e) => setManualQty(parseFloat(e.target.value) || 1)}
                      className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">Unit</label>
                    <input
                      type="text"
                      value={manualUnit}
                      onChange={(e) => setManualUnit(e.target.value)}
                      placeholder="cup, slice, bowl"
                      className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">Grams (opt)</label>
                    <input
                      type="number"
                      value={manualGrams}
                      onChange={(e) => setManualGrams(e.target.value === '' ? '' : parseFloat(e.target.value))}
                      placeholder="150"
                      className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">Calories *</label>
                    <input
                      type="number"
                      required
                      value={manualCalories}
                      onChange={(e) => setManualCalories(e.target.value === '' ? '' : parseFloat(e.target.value))}
                      placeholder="250"
                      className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">Protein (g)</label>
                    <input
                      type="number"
                      value={manualProtein}
                      onChange={(e) => setManualProtein(e.target.value === '' ? '' : parseFloat(e.target.value))}
                      placeholder="20"
                      className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">Carbs (g)</label>
                    <input
                      type="number"
                      value={manualCarbs}
                      onChange={(e) => setManualCarbs(e.target.value === '' ? '' : parseFloat(e.target.value))}
                      placeholder="30"
                      className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">Fat (g)</label>
                    <input
                      type="number"
                      value={manualFat}
                      onChange={(e) => setManualFat(e.target.value === '' ? '' : parseFloat(e.target.value))}
                      placeholder="8"
                      className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition mt-2"
                >
                  Review & Add Entry
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Review & Portion Scaling Modal (Strict User Confirmation before logging) */}
      <FoodReviewModal
        isOpen={isReviewOpen}
        initialItems={reviewItems}
        defaultMealType={mealType}
        dateStr={dateStr}
        onClose={() => setIsReviewOpen(false)}
        onSaveToDiary={handleSaveConfirmed}
      />
    </>
  );
};
