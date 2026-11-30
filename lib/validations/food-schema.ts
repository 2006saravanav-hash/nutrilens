import { z } from 'zod';

export const mealTypeSchema = z.enum(['breakfast', 'lunch', 'dinner', 'snack']);
export type MealType = z.infer<typeof mealTypeSchema>;

export const activityLevelSchema = z.enum([
  'sedentary',
  'lightly_active',
  'moderately_active',
  'very_active',
  'extra_active',
]);
export type ActivityLevel = z.infer<typeof activityLevelSchema>;

export const goalSchema = z.enum(['lose_weight', 'maintain_weight', 'gain_weight']);
export type Goal = z.infer<typeof goalSchema>;

export const preferredUnitsSchema = z.enum(['metric', 'imperial']);
export type PreferredUnits = z.infer<typeof preferredUnitsSchema>;

// Individual food item returned by AI or searched from DB
export const foodItemSchema = z.object({
  id: z.string().optional(),
  food_name: z.string().min(1, 'Food name is required'),
  estimated_quantity: z.number().positive('Quantity must be greater than 0').default(1),
  estimated_unit: z.string().default('serving'),
  estimated_grams: z.number().nonnegative().nullable().optional(),
  estimated_calories: z.number().nonnegative('Calories cannot be negative'),
  estimated_protein_g: z.number().nonnegative('Protein cannot be negative').default(0),
  estimated_carbs_g: z.number().nonnegative('Carbs cannot be negative').default(0),
  estimated_fat_g: z.number().nonnegative('Fat cannot be negative').default(0),
  estimated_fiber_g: z.number().nonnegative().nullable().optional().default(0),
  confidence: z.number().min(0).max(1).optional().default(0.85),
  assumptions: z.string().optional(),
  source_type: z.enum(['usda', 'openfoodfacts', 'ai_text', 'ai_vision', 'manual', 'saved']).default('ai_text'),
  source_id: z.string().nullable().optional(),
  is_ai_estimate: z.boolean().default(true),
  meal_type: mealTypeSchema.default('breakfast'),
});

export type FoodItem = z.infer<typeof foodItemSchema>;

// AI Response Schema (structured JSON from Gemini)
export const aiFoodAnalysisResponseSchema = z.object({
  items: z.array(foodItemSchema).min(1, 'At least one food item must be detected'),
  meal_type_hint: mealTypeSchema.optional(),
  analysis_summary: z.string().optional(),
  is_estimate_disclaimer: z.string().default(
    'Portions and nutritional values are AI-generated estimates. Please review and adjust serving sizes before logging.'
  ),
});

export type AIFoodAnalysisResponse = z.infer<typeof aiFoodAnalysisResponseSchema>;

// Food entry log payload
export const foodEntryCreateSchema = z.object({
  food_name: z.string().min(1, 'Food name is required'),
  meal_type: mealTypeSchema,
  entry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  quantity: z.number().positive(),
  unit: z.string().min(1),
  grams: z.number().nonnegative().nullable().optional(),
  calories: z.number().nonnegative(),
  protein_g: z.number().nonnegative(),
  carbs_g: z.number().nonnegative(),
  fat_g: z.number().nonnegative(),
  fiber_g: z.number().nonnegative().nullable().optional(),
  source_type: z.enum(['usda', 'openfoodfacts', 'ai_text', 'ai_vision', 'manual', 'saved']).default('manual'),
  source_id: z.string().nullable().optional(),
  is_ai_estimate: z.boolean().default(false),
});

export type FoodEntryCreate = z.infer<typeof foodEntryCreateSchema>;

// Onboarding & Profile Schema
export const profileSchema = z.object({
  age: z.number().int().min(13, 'Must be at least 13 years old').max(120, 'Please enter a valid age'),
  gender: z.enum(['male', 'female', 'other']).default('female'),
  height: z.number().positive('Height must be positive'), // cm
  weight: z.number().positive('Weight must be positive'), // kg
  activity_level: activityLevelSchema,
  goal: goalSchema,
  daily_calorie_target: z.number().int().min(800).max(10000),
  protein_target: z.number().int().min(0),
  carbs_target: z.number().int().min(0),
  fat_target: z.number().int().min(0),
  water_target_ml: z.number().int().min(500).default(2500),
  preferred_units: preferredUnitsSchema.default('metric'),
});

export type ProfileData = z.infer<typeof profileSchema>;

// Water entry
export const waterEntrySchema = z.object({
  amount_ml: z.number().positive('Water amount must be positive'),
  entry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

// Weight entry
export const weightEntrySchema = z.object({
  weight_kg: z.number().positive('Weight must be positive').max(500),
  entry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
