'use client';

import React, { useState } from 'react';
import {
  calculateTargets,
  lbsToKg,
  kgToLbs,
  feetInchesToCm,
  cmToFeetInches,
  MEDICAL_DISCLAIMER,
  ACTIVITY_MULTIPLIERS,
} from '@/lib/nutrition/calculation';

export interface UserProfileData {
  id?: string;
  age: number;
  gender: 'male' | 'female' | 'other';
  height: number; // cm
  weight: number; // kg
  activity_level: 'sedentary' | 'lightly_active' | 'moderately_active' | 'very_active' | 'extra_active';
  goal: 'lose_weight' | 'maintain_weight' | 'gain_weight';
  daily_calorie_target: number;
  protein_target: number;
  carbs_target: number;
  fat_target: number;
  water_target_ml: number;
  preferred_units: 'metric' | 'imperial';
}

interface ProfileViewProps {
  initialProfile: UserProfileData;
  onSaveProfile: (profile: UserProfileData) => Promise<void>;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  initialProfile,
  onSaveProfile,
}) => {
  const [profile, setProfile] = useState<UserProfileData>(initialProfile);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Imperial unit display helpers
  const initialImperialHeight = cmToFeetInches(initialProfile.height || 170);
  const [feet, setFeet] = useState(initialImperialHeight.feet);
  const [inches, setInches] = useState(initialImperialHeight.inches);
  const [weightLbs, setWeightLbs] = useState(Math.round(kgToLbs(initialProfile.weight || 70)));

  // Recalculate BMR / TDEE targets based on current stats
  const handleRecalculate = () => {
    let heightCm = profile.height;
    let weightKg = profile.weight;

    if (profile.preferred_units === 'imperial') {
      heightCm = feetInchesToCm(feet, inches);
      weightKg = lbsToKg(weightLbs);
    }

    const calculated = calculateTargets({
      age: Number(profile.age),
      gender: profile.gender,
      heightCm,
      weightKg,
      activityLevel: profile.activity_level,
      goal: profile.goal,
    });

    setProfile({
      ...profile,
      height: heightCm,
      weight: weightKg,
      daily_calorie_target: calculated.suggestedCalories,
      protein_target: calculated.suggestedProteinG,
      carbs_target: calculated.suggestedCarbsG,
      fat_target: calculated.suggestedFatG,
      water_target_ml: calculated.suggestedWaterMl,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveSuccess(false);

    let heightCm = profile.height;
    let weightKg = profile.weight;
    if (profile.preferred_units === 'imperial') {
      heightCm = feetInchesToCm(feet, inches);
      weightKg = lbsToKg(weightLbs);
    }

    try {
      await onSaveProfile({
        ...profile,
        height: heightCm,
        weight: weightKg,
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-extrabold text-stone-900 tracking-tight">Profile & Calorie Targets</h2>
        <p className="text-xs text-stone-600 mt-0.5">
          Configure your body metrics, fitness goal, and nutritional targets (Mifflin-St Jeor formula)
        </p>
      </div>

      {/* Medical Disclaimer Banner */}
      <div className="bg-emerald-50/70 border border-emerald-200/80 p-4 rounded-3xl flex items-start gap-3">
        <span className="text-lg">ℹ️</span>
        <div>
          <h4 className="text-xs font-bold text-emerald-950 uppercase tracking-wide">
            Health & Nutrition Notice
          </h4>
          <p className="text-xs text-emerald-900 mt-0.5 leading-relaxed">
            {MEDICAL_DISCLAIMER}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Card 1: Body Metrics */}
        <div className="bg-white p-6 rounded-3xl border border-stone-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-stone-800">1. Body Metrics & Units</h3>
            {/* Unit Toggle */}
            <div className="flex bg-stone-100 p-1 rounded-xl text-xs font-semibold">
              <button
                type="button"
                onClick={() => setProfile({ ...profile, preferred_units: 'metric' })}
                className={`px-3 py-1 rounded-lg transition ${
                  profile.preferred_units === 'metric'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                Metric (cm/kg)
              </button>
              <button
                type="button"
                onClick={() => setProfile({ ...profile, preferred_units: 'imperial' })}
                className={`px-3 py-1 rounded-lg transition ${
                  profile.preferred_units === 'imperial'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                Imperial (ft/lbs)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Age</label>
              <input
                type="number"
                min="14"
                max="110"
                value={profile.age}
                onChange={(e) => setProfile({ ...profile, age: parseInt(e.target.value) || 25 })}
                className="w-full px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Gender (for BMR)</label>
              <select
                value={profile.gender}
                onChange={(e) => setProfile({ ...profile, gender: e.target.value as any })}
                className="w-full px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-semibold text-stone-800"
              >
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other / Neutral</option>
              </select>
            </div>

            {profile.preferred_units === 'metric' ? (
              <>
                <div>
                  <label className="text-xs font-semibold text-stone-700 block mb-1">Height (cm)</label>
                  <input
                    type="number"
                    value={profile.height}
                    onChange={(e) => setProfile({ ...profile, height: parseFloat(e.target.value) || 165 })}
                    className="w-full px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-stone-700 block mb-1">Weight (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={profile.weight}
                    onChange={(e) => setProfile({ ...profile, weight: parseFloat(e.target.value) || 65 })}
                    className="w-full px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="text-xs font-semibold text-stone-700 block mb-1">Height (ft & in)</label>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      value={feet}
                      onChange={(e) => setFeet(parseInt(e.target.value) || 5)}
                      className="w-1/2 px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold"
                      placeholder="Feet"
                    />
                    <input
                      type="number"
                      value={inches}
                      onChange={(e) => setInches(parseInt(e.target.value) || 6)}
                      className="w-1/2 px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold"
                      placeholder="Inches"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-stone-700 block mb-1">Weight (lbs)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={weightLbs}
                    onChange={(e) => setWeightLbs(parseFloat(e.target.value) || 140)}
                    className="w-full px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold"
                  />
                </div>
              </>
            )}
          </div>
        </div>

        {/* Card 2: Goal & Activity Level */}
        <div className="bg-white p-6 rounded-3xl border border-stone-200/80 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-stone-800">2. Activity Level & Fitness Goal</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Activity Level</label>
              <select
                value={profile.activity_level}
                onChange={(e) => setProfile({ ...profile, activity_level: e.target.value as any })}
                className="w-full px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-semibold text-stone-800"
              >
                <option value="sedentary">Sedentary (desk job, little exercise)</option>
                <option value="lightly_active">Lightly Active (exercise 1-3 days/wk)</option>
                <option value="moderately_active">Moderately Active (exercise 3-5 days/wk)</option>
                <option value="very_active">Very Active (hard exercise 6-7 days/wk)</option>
                <option value="extra_active">Extra Active (intense training/labor job)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Primary Goal</label>
              <select
                value={profile.goal}
                onChange={(e) => setProfile({ ...profile, goal: e.target.value as any })}
                className="w-full px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-semibold text-stone-800"
              >
                <option value="lose_weight">Lose Weight (-500 kcal/day deficit)</option>
                <option value="maintain_weight">Maintain Weight (TDEE balance)</option>
                <option value="gain_weight">Gain Weight (+400 kcal/day surplus)</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRecalculate}
            className="px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/80 text-xs font-bold rounded-xl transition"
          >
            ⚡ Auto-Calculate Recommended Targets
          </button>
        </div>

        {/* Card 3: Target Nutrition & Macro Customization */}
        <div className="bg-white p-6 rounded-3xl border border-stone-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-stone-800">3. Daily Targets (Editable)</h3>
              <p className="text-xs text-stone-600">You can customize your daily caloric and macronutrient targets</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200/60">
              <label className="text-[10px] font-bold text-stone-600 block uppercase">Calories (kcal)</label>
              <input
                type="number"
                value={profile.daily_calorie_target}
                onChange={(e) =>
                  setProfile({ ...profile, daily_calorie_target: parseInt(e.target.value) || 2000 })
                }
                className="w-full bg-transparent font-bold text-stone-900 text-base focus:outline-hidden mt-1"
              />
            </div>

            <div className="p-3 bg-emerald-50/60 rounded-2xl border border-emerald-100">
              <label className="text-[10px] font-bold text-emerald-800 block uppercase">Protein (g)</label>
              <input
                type="number"
                value={profile.protein_target}
                onChange={(e) =>
                  setProfile({ ...profile, protein_target: parseInt(e.target.value) || 130 })
                }
                className="w-full bg-transparent font-bold text-emerald-900 text-base focus:outline-hidden mt-1"
              />
            </div>

            <div className="p-3 bg-amber-50/60 rounded-2xl border border-amber-100">
              <label className="text-[10px] font-bold text-amber-800 block uppercase">Carbs (g)</label>
              <input
                type="number"
                value={profile.carbs_target}
                onChange={(e) =>
                  setProfile({ ...profile, carbs_target: parseInt(e.target.value) || 220 })
                }
                className="w-full bg-transparent font-bold text-amber-900 text-base focus:outline-hidden mt-1"
              />
            </div>

            <div className="p-3 bg-sky-50/60 rounded-2xl border border-sky-100">
              <label className="text-[10px] font-bold text-sky-800 block uppercase">Fat (g)</label>
              <input
                type="number"
                value={profile.fat_target}
                onChange={(e) =>
                  setProfile({ ...profile, fat_target: parseInt(e.target.value) || 65 })
                }
                className="w-full bg-transparent font-bold text-sky-900 text-base focus:outline-hidden mt-1"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-stone-700 block mb-1">Daily Water Goal (ml)</label>
            <input
              type="number"
              step="100"
              value={profile.water_target_ml}
              onChange={(e) =>
                setProfile({ ...profile, water_target_ml: parseInt(e.target.value) || 2500 })
              }
              className="w-full max-w-xs px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-sky-800"
            />
          </div>
        </div>

        {/* Submit */}
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={isSaving}
            className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm rounded-2xl shadow-sm transition active:scale-95"
          >
            {isSaving ? 'Saving Changes...' : 'Save Profile & Targets'}
          </button>
          {saveSuccess && (
            <span className="text-xs font-bold text-emerald-800 animate-fade-in">
              ✓ Targets saved successfully!
            </span>
          )}
        </div>
      </form>
    </div>
  );
};
