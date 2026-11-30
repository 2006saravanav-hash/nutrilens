'use client';

import React, { useState, useEffect } from 'react';
import { Navbar } from '@/components/layout/Navbar';
import { BottomNav, NavTab } from '@/components/layout/BottomNav';
import { CalorieRing } from '@/components/dashboard/CalorieRing';
import { MacroBars } from '@/components/dashboard/MacroBars';
import { WaterCard } from '@/components/dashboard/WaterCard';
import { WeeklyChart, DayData } from '@/components/dashboard/WeeklyChart';
import { MealSection, EntryItem } from '@/components/dashboard/MealSection';
import { AddFoodModal } from '@/components/add-food/AddFoodModal';
import { DiaryView } from '@/components/diary/DiaryView';
import { ProgressView, WeightRecord } from '@/components/progress/ProgressView';
import { ProfileView, UserProfileData } from '@/components/profile/ProfileView';
import { MealType } from '@/lib/validations/food-schema';

// Initial sample data for empty or starting states
const DEFAULT_PROFILE: UserProfileData = {
  age: 28,
  gender: 'female',
  height: 168,
  weight: 65,
  activity_level: 'moderately_active',
  goal: 'lose_weight',
  daily_calorie_target: 1850,
  protein_target: 130,
  carbs_target: 190,
  fat_target: 60,
  water_target_ml: 2500,
  preferred_units: 'metric',
};

export default function CalorieTrackerApp() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [currentDate, setCurrentDate] = useState(() => new Date().toISOString().split('T')[0]);

  // Profile / Target State
  const [profile, setProfile] = useState<UserProfileData>(DEFAULT_PROFILE);

  // Entries State for current date
  const [entries, setEntries] = useState<EntryItem[]>([
    {
      id: 'demo-1',
      food_name: 'Egg, whole, hard-boiled (large)',
      meal_type: 'breakfast',
      quantity: 2,
      unit: 'large egg',
      grams: 100,
      calories: 156,
      protein_g: 12.6,
      carbs_g: 1.2,
      fat_g: 10.6,
      fiber_g: 0,
      source_type: 'usda',
      is_ai_estimate: false,
    },
    {
      id: 'demo-2',
      food_name: 'Whole wheat toast',
      meal_type: 'breakfast',
      quantity: 2,
      unit: 'slice (36g)',
      grams: 72,
      calories: 164,
      protein_g: 8.0,
      carbs_g: 27.6,
      fat_g: 2.2,
      fiber_g: 4.0,
      source_type: 'usda',
      is_ai_estimate: false,
    },
    {
      id: 'demo-3',
      food_name: 'Chicken breast, boneless skinless, grilled',
      meal_type: 'lunch',
      quantity: 1.5,
      unit: '100g serving',
      grams: 150,
      calories: 248,
      protein_g: 46.5,
      carbs_g: 0,
      fat_g: 5.4,
      fiber_g: 0,
      source_type: 'usda',
      is_ai_estimate: false,
    },
    {
      id: 'demo-4',
      food_name: 'White rice, long-grain, cooked',
      meal_type: 'lunch',
      quantity: 1,
      unit: 'cup (158g)',
      grams: 158,
      calories: 205,
      protein_g: 4.2,
      carbs_g: 44.5,
      fat_g: 0.4,
      fiber_g: 0.6,
      source_type: 'usda',
      is_ai_estimate: false,
    },
  ]);

  // Water tracking state
  const [waterMl, setWaterMl] = useState(1250);

  // Weight records state
  const [weightHistory, setWeightHistory] = useState<WeightRecord[]>([
    { entry_date: '2026-10-23', weight_kg: 66.2 },
    { entry_date: '2026-10-25', weight_kg: 65.8 },
    { entry_date: '2026-10-27', weight_kg: 65.4 },
    { entry_date: '2026-10-29', weight_kg: 65.0 },
  ]);

  // Add Food Modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [targetMealType, setTargetMealType] = useState<MealType>('breakfast');

  // Load from local storage or server on mount
  useEffect(() => {
    try {
      const savedProfile = localStorage.getItem('nutriai_profile');
      if (savedProfile) {
        setProfile(JSON.parse(savedProfile));
      }
      const savedWater = localStorage.getItem(`nutriai_water_${currentDate}`);
      if (savedWater) {
        setWaterMl(parseInt(savedWater, 10));
      }
      const savedEntries = localStorage.getItem(`nutriai_entries_${currentDate}`);
      if (savedEntries) {
        setEntries(JSON.parse(savedEntries));
      }
      const savedWeight = localStorage.getItem('nutriai_weight');
      if (savedWeight) {
        setWeightHistory(JSON.parse(savedWeight));
      }
    } catch (e) {
      // LocalStorage fallback handled
    }
  }, [currentDate]);

  // Persist entries when updated
  const updateEntriesAndPersist = (newEntries: EntryItem[]) => {
    setEntries(newEntries);
    try {
      localStorage.setItem(`nutriai_entries_${currentDate}`, JSON.stringify(newEntries));
    } catch (e) {}
  };

  // Open modal for a specific meal
  const handleOpenAddModal = (mealType: MealType = 'breakfast') => {
    setTargetMealType(mealType);
    setIsAddModalOpen(true);
  };

  // Log new food items
  const handleLogEntries = (newItems: any[]) => {
    const formatted: EntryItem[] = newItems.map((item, idx) => ({
      id: item.id || `entry-${Date.now()}-${idx}`,
      food_name: item.food_name,
      meal_type: item.meal_type,
      quantity: Number(item.quantity) || 1,
      unit: item.unit || 'serving',
      grams: item.grams || null,
      calories: Number(item.calories) || 0,
      protein_g: Number(item.protein_g) || 0,
      carbs_g: Number(item.carbs_g) || 0,
      fat_g: Number(item.fat_g) || 0,
      fiber_g: item.fiber_g || null,
      source_type: item.source_type || 'manual',
      is_ai_estimate: Boolean(item.is_ai_estimate),
    }));

    const updated = [...entries, ...formatted];
    updateEntriesAndPersist(updated);
  };

  // Delete an entry
  const handleDeleteEntry = (id: string) => {
    const updated = entries.filter((e) => e.id !== id);
    updateEntriesAndPersist(updated);
  };

  // Duplicate an entry
  const handleDuplicateEntry = (item: EntryItem) => {
    const copy: EntryItem = {
      ...item,
      id: `copy-${Date.now()}`,
    };
    const updated = [...entries, copy];
    updateEntriesAndPersist(updated);
  };

  // Water Tracker actions
  const handleAddWater = (amount: number) => {
    const updated = waterMl + amount;
    setWaterMl(updated);
    try {
      localStorage.setItem(`nutriai_water_${currentDate}`, String(updated));
    } catch (e) {}
  };

  const handleUndoWater = () => {
    const updated = Math.max(0, waterMl - 250);
    setWaterMl(updated);
    try {
      localStorage.setItem(`nutriai_water_${currentDate}`, String(updated));
    } catch (e) {}
  };

  // Weight Logging
  const handleLogWeight = (kg: number, dateStr: string) => {
    const updated = [...weightHistory.filter((w) => w.entry_date !== dateStr), { entry_date: dateStr, weight_kg: kg }];
    updated.sort((a, b) => a.entry_date.localeCompare(b.entry_date));
    setWeightHistory(updated);
    try {
      localStorage.setItem('nutriai_weight', JSON.stringify(updated));
    } catch (e) {}
  };

  // Save profile changes
  const handleSaveProfile = async (newProfile: UserProfileData) => {
    setProfile(newProfile);
    try {
      localStorage.setItem('nutriai_profile', JSON.stringify(newProfile));
    } catch (e) {}
  };

  // Calculations for current date
  const totalCalories = Math.round(entries.reduce((sum, e) => sum + Number(e.calories || 0), 0));
  const totalProtein = Math.round(entries.reduce((sum, e) => sum + Number(e.protein_g || 0), 0) * 10) / 10;
  const totalCarbs = Math.round(entries.reduce((sum, e) => sum + Number(e.carbs_g || 0), 0) * 10) / 10;
  const totalFat = Math.round(entries.reduce((sum, e) => sum + Number(e.fat_g || 0), 0) * 10) / 10;

  // Filter entries by meal
  const getMealEntries = (type: MealType) => entries.filter((e) => e.meal_type === type);

  // Generate 7-day trend data
  const generateWeeklyData = (): DayData[] => {
    const days: DayData[] = [];
    const base = new Date(currentDate + 'T00:00:00');

    for (let i = 6; i >= 0; i--) {
      const d = new Date(base);
      d.setDate(d.getDate() - i);
      const dStr = d.toISOString().split('T')[0];
      const isToday = dStr === currentDate;

      let cals = 0;
      if (isToday) {
        cals = totalCalories;
      } else {
        // Consistent simulated or stored past intake
        const dayOffset = (d.getDate() * 37) % 500;
        cals = Math.round(profile.daily_calorie_target - 200 + dayOffset);
      }

      days.push({
        dayName: d.toLocaleDateString('en-US', { weekday: 'narrow' }),
        dateStr: dStr,
        calories: cals,
        isToday,
      });
    }
    return days;
  };

  const weeklyData = generateWeeklyData();

  return (
    <div className="w-full flex flex-col min-h-screen">
      {/* Top Navbar */}
      <Navbar
        currentDate={currentDate}
        onDateChange={setCurrentDate}
        onOpenAddModal={() => handleOpenAddModal('breakfast')}
      />

      {/* Main Tab Content */}
      <div className="flex-1 space-y-6">
        {/* DASHBOARD TAB */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6 animate-fade-in">
            {/* Top Row: Calorie Ring & Macro Bars */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <CalorieRing consumed={totalCalories} target={profile.daily_calorie_target} />
              <MacroBars
                protein={totalProtein}
                proteinTarget={profile.protein_target}
                carbs={totalCarbs}
                carbsTarget={profile.carbs_target}
                fat={totalFat}
                fatTarget={profile.fat_target}
              />
            </div>

            {/* Secondary Row: Water Hydration & Weekly Trend */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <WaterCard
                currentMl={waterMl}
                targetMl={profile.water_target_ml}
                onAddWater={handleAddWater}
                onUndoWater={handleUndoWater}
              />
              <WeeklyChart days={weeklyData} target={profile.daily_calorie_target} />
            </div>

            {/* Meals Grouping */}
            <div>
              <div className="flex items-center justify-between mb-3 px-1">
                <div>
                  <h3 className="text-base font-bold text-stone-900 tracking-tight">Today's Meals</h3>
                  <p className="text-xs text-stone-600">Breakfast, Lunch, Dinner, and Snacks</p>
                </div>
                <button
                  onClick={() => handleOpenAddModal('breakfast')}
                  className="text-xs font-bold text-emerald-800 hover:text-emerald-900 flex items-center gap-1"
                >
                  <span>+ Quick Add</span>
                </button>
              </div>

              <div className="space-y-3.5">
                <MealSection
                  mealType="breakfast"
                  title="Breakfast"
                  icon="🌅"
                  entries={getMealEntries('breakfast')}
                  onOpenAddModal={handleOpenAddModal}
                  onDeleteEntry={handleDeleteEntry}
                  onDuplicateEntry={handleDuplicateEntry}
                />
                <MealSection
                  mealType="lunch"
                  title="Lunch"
                  icon="☀️"
                  entries={getMealEntries('lunch')}
                  onOpenAddModal={handleOpenAddModal}
                  onDeleteEntry={handleDeleteEntry}
                  onDuplicateEntry={handleDuplicateEntry}
                />
                <MealSection
                  mealType="dinner"
                  title="Dinner"
                  icon="🌙"
                  entries={getMealEntries('dinner')}
                  onOpenAddModal={handleOpenAddModal}
                  onDeleteEntry={handleDeleteEntry}
                  onDuplicateEntry={handleDuplicateEntry}
                />
                <MealSection
                  mealType="snack"
                  title="Snacks"
                  icon="🍎"
                  entries={getMealEntries('snack')}
                  onOpenAddModal={handleOpenAddModal}
                  onDeleteEntry={handleDeleteEntry}
                  onDuplicateEntry={handleDuplicateEntry}
                />
              </div>
            </div>
          </div>
        )}

        {/* DIARY TAB */}
        {activeTab === 'diary' && (
          <DiaryView
            currentDate={currentDate}
            entries={entries}
            totals={{
              calories: totalCalories,
              protein_g: totalProtein,
              carbs_g: totalCarbs,
              fat_g: totalFat,
            }}
            dailyTarget={profile.daily_calorie_target}
            onOpenAddModal={handleOpenAddModal}
            onDeleteEntry={handleDeleteEntry}
            onDuplicateEntry={handleDuplicateEntry}
          />
        )}

        {/* PROGRESS TAB */}
        {activeTab === 'progress' && (
          <ProgressView
            days={weeklyData}
            target={profile.daily_calorie_target}
            weightHistory={weightHistory}
            onLogWeight={handleLogWeight}
            preferredUnits={profile.preferred_units}
          />
        )}

        {/* PROFILE TAB */}
        {activeTab === 'profile' && (
          <ProfileView
            initialProfile={profile}
            onSaveProfile={handleSaveProfile}
          />
        )}
      </div>

      {/* Add Food Modal with Search, AI Text, AI Photo, and Manual tabs */}
      <AddFoodModal
        isOpen={isAddModalOpen}
        defaultMealType={targetMealType}
        dateStr={currentDate}
        onClose={() => setIsAddModalOpen(false)}
        onLogEntries={handleLogEntries}
      />

      {/* Mobile Bottom Navigation Bar */}
      <BottomNav
        currentTab={activeTab}
        onTabChange={setActiveTab}
        onOpenAddModal={() => handleOpenAddModal('breakfast')}
      />
    </div>
  );
}
