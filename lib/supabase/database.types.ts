export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          email: string | null
          age: number | null
          height: number | null
          weight: number | null
          activity_level: 'sedentary' | 'lightly_active' | 'moderately_active' | 'very_active' | 'extra_active' | null
          goal: 'lose_weight' | 'maintain_weight' | 'gain_weight' | null
          daily_calorie_target: number
          protein_target: number
          carbs_target: number
          fat_target: number
          water_target_ml: number
          preferred_units: 'metric' | 'imperial'
          onboarding_completed: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email?: string | null
          age?: number | null
          height?: number | null
          weight?: number | null
          activity_level?: 'sedentary' | 'lightly_active' | 'moderately_active' | 'very_active' | 'extra_active' | null
          goal?: 'lose_weight' | 'maintain_weight' | 'gain_weight' | null
          daily_calorie_target?: number
          protein_target?: number
          carbs_target?: number
          fat_target?: number
          water_target_ml?: number
          preferred_units?: 'metric' | 'imperial'
          onboarding_completed?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string | null
          age?: number | null
          height?: number | null
          weight?: number | null
          activity_level?: 'sedentary' | 'lightly_active' | 'moderately_active' | 'very_active' | 'extra_active' | null
          goal?: 'lose_weight' | 'maintain_weight' | 'gain_weight' | null
          daily_calorie_target?: number
          protein_target?: number
          carbs_target?: number
          fat_target?: number
          water_target_ml?: number
          preferred_units?: 'metric' | 'imperial'
          onboarding_completed?: boolean
          updated_at?: string
        }
      }
      food_entries: {
        Row: {
          id: string
          user_id: string
          food_name: string
          meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack'
          entry_date: string
          quantity: number
          unit: string
          grams: number | null
          calories: number
          protein_g: number
          carbs_g: number
          fat_g: number
          fiber_g: number | null
          source_type: 'usda' | 'openfoodfacts' | 'ai_text' | 'ai_vision' | 'manual' | 'saved'
          source_id: string | null
          is_ai_estimate: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          food_name: string
          meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack'
          entry_date?: string
          quantity?: number
          unit?: string
          grams?: number | null
          calories?: number
          protein_g?: number
          carbs_g?: number
          fat_g?: number
          fiber_g?: number | null
          source_type?: 'usda' | 'openfoodfacts' | 'ai_text' | 'ai_vision' | 'manual' | 'saved'
          source_id?: string | null
          is_ai_estimate?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          food_name?: string
          meal_type?: 'breakfast' | 'lunch' | 'dinner' | 'snack'
          entry_date?: string
          quantity?: number
          unit?: string
          grams?: number | null
          calories?: number
          protein_g?: number
          carbs_g?: number
          fat_g?: number
          fiber_g?: number | null
          source_type?: 'usda' | 'openfoodfacts' | 'ai_text' | 'ai_vision' | 'manual' | 'saved'
          source_id?: string | null
          is_ai_estimate?: boolean
          updated_at?: string
        }
      }
      saved_foods: {
        Row: {
          id: string
          user_id: string
          food_name: string
          default_quantity: number
          default_unit: string
          grams: number | null
          calories: number
          protein_g: number
          carbs_g: number
          fat_g: number
          fiber_g: number | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          food_name: string
          default_quantity?: number
          default_unit?: string
          grams?: number | null
          calories?: number
          protein_g?: number
          carbs_g?: number
          fat_g?: number
          fiber_g?: number | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          food_name?: string
          default_quantity?: number
          default_unit?: string
          grams?: number | null
          calories?: number
          protein_g?: number
          carbs_g?: number
          fat_g?: number
          fiber_g?: number | null
        }
      }
      water_entries: {
        Row: {
          id: string
          user_id: string
          entry_date: string
          amount_ml: number
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          entry_date?: string
          amount_ml: number
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          entry_date?: string
          amount_ml?: number
        }
      }
      weight_entries: {
        Row: {
          id: string
          user_id: string
          entry_date: string
          weight_kg: number
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          entry_date?: string
          weight_kg: number
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          entry_date?: string
          weight_kg?: number
        }
      }
    }
  }
}
