// Nutrition calculations, BMR / TDEE estimation, macro splits, and portion scaling

export const MEDICAL_DISCLAIMER =
  'Calorie and nutrient targets are mathematical estimates based on the Mifflin-St Jeor equation and standard dietary guidelines. They are intended for wellness planning and educational tracking, not as medical or clinical nutrition advice. Consult a healthcare provider before starting any extreme calorie restriction or diet changes.';

export interface UserStats {
  age: number;
  gender?: 'male' | 'female' | 'other';
  heightCm: number;
  weightKg: number;
  activityLevel: 'sedentary' | 'lightly_active' | 'moderately_active' | 'very_active' | 'extra_active';
  goal: 'lose_weight' | 'maintain_weight' | 'gain_weight';
}

export interface CalculatedTargets {
  bmr: number;
  tdee: number;
  suggestedCalories: number;
  suggestedProteinG: number;
  suggestedCarbsG: number;
  suggestedFatG: number;
  suggestedWaterMl: number;
}

// Mifflin-St Jeor Equation
export function calculateBMR(stats: UserStats): number {
  const { weightKg, heightCm, age, gender = 'female' } = stats;
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;

  if (gender === 'male') {
    return Math.round(base + 5);
  } else if (gender === 'female') {
    return Math.round(base - 161);
  } else {
    // Average between male and female
    return Math.round(base - 78);
  }
}

// Activity Multipliers
export const ACTIVITY_MULTIPLIERS = {
  sedentary: 1.2, // Little or no exercise, desk job
  lightly_active: 1.375, // Light exercise 1-3 days/week
  moderately_active: 1.55, // Moderate exercise 3-5 days/week
  very_active: 1.725, // Hard exercise 6-7 days/week
  extra_active: 1.9, // Very intense exercise / physical labor job
};

// Calculate TDEE and calorie goal
export function calculateTargets(stats: UserStats): CalculatedTargets {
  const bmr = calculateBMR(stats);
  const multiplier = ACTIVITY_MULTIPLIERS[stats.activityLevel] || 1.375;
  const tdee = Math.round(bmr * multiplier);

  let targetCalories = tdee;
  if (stats.goal === 'lose_weight') {
    targetCalories = Math.max(1200, tdee - 500); // 500 kcal deficit for ~0.5kg/week loss, floor 1200
  } else if (stats.goal === 'gain_weight') {
    targetCalories = tdee + 400; // 400 kcal surplus for lean mass gain
  }

  // Recommended balanced macronutrient split:
  // Protein: ~1.8g - 2.0g per kg of bodyweight (4 kcal/g)
  // Fat: ~25% of total calories (9 kcal/g)
  // Carbs: Remaining calories (4 kcal/g)
  const proteinG = Math.round(Math.min(stats.weightKg * 2.0, (targetCalories * 0.30) / 4));
  const fatG = Math.round((targetCalories * 0.25) / 9);
  const remainingCaloriesForCarbs = Math.max(0, targetCalories - (proteinG * 4 + fatG * 9));
  const carbsG = Math.round(remainingCaloriesForCarbs / 4);

  // Suggested water intake: ~35ml per kg of bodyweight
  const suggestedWaterMl = Math.round(Math.max(2000, stats.weightKg * 35));

  return {
    bmr,
    tdee,
    suggestedCalories: targetCalories,
    suggestedProteinG: proteinG,
    suggestedCarbsG: carbsG,
    suggestedFatG: fatG,
    suggestedWaterMl,
  };
}

// Unit Conversion Helpers
export function lbsToKg(lbs: number): number {
  return Math.round(lbs * 0.45359237 * 10) / 10;
}

export function kgToLbs(kg: number): number {
  return Math.round(kg * 2.20462262 * 10) / 10;
}

export function feetInchesToCm(feet: number, inches: number): number {
  const totalInches = feet * 12 + inches;
  return Math.round(totalInches * 2.54);
}

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const totalInches = cm / 2.54;
  const feet = Math.floor(totalInches / 12);
  const inches = Math.round(totalInches % 12);
  return { feet, inches };
}

// Proportional Nutrition Scaling
export interface ScalableNutrients {
  quantity: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g?: number | null;
  grams?: number | null;
}

export function scaleNutrients<T extends ScalableNutrients>(
  baseItem: T,
  newQuantity: number
): T {
  if (!baseItem.quantity || baseItem.quantity <= 0) return baseItem;
  const factor = newQuantity / baseItem.quantity;

  return {
    ...baseItem,
    quantity: newQuantity,
    calories: Math.round(baseItem.calories * factor * 10) / 10,
    protein_g: Math.round(baseItem.protein_g * factor * 10) / 10,
    carbs_g: Math.round(baseItem.carbs_g * factor * 10) / 10,
    fat_g: Math.round(baseItem.fat_g * factor * 10) / 10,
    fiber_g: baseItem.fiber_g != null ? Math.round(baseItem.fiber_g * factor * 10) / 10 : null,
    grams: baseItem.grams != null ? Math.round(baseItem.grams * factor) : null,
  };
}

export function scaleByGrams<T extends ScalableNutrients>(
  baseItem: T,
  baseGrams: number,
  newGrams: number
): T {
  if (baseGrams <= 0) return baseItem;
  const factor = newGrams / baseGrams;

  return {
    ...baseItem,
    grams: newGrams,
    calories: Math.round(baseItem.calories * factor * 10) / 10,
    protein_g: Math.round(baseItem.protein_g * factor * 10) / 10,
    carbs_g: Math.round(baseItem.carbs_g * factor * 10) / 10,
    fat_g: Math.round(baseItem.fat_g * factor * 10) / 10,
    fiber_g: baseItem.fiber_g != null ? Math.round(baseItem.fiber_g * factor * 10) / 10 : null,
  };
}
