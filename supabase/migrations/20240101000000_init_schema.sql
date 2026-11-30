-- ==============================================================================
-- AI-Powered Calorie Tracker Database Schema
-- Supabase / PostgreSQL Migration
-- Includes Profiles, Food Entries, Saved Foods, Water Entries, Weight Entries
-- Complete Row Level Security (RLS) policies and performance indexes.
-- ==============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. PROFILES TABLE
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT,
    age INT CHECK (age > 0 AND age < 130),
    height NUMERIC CHECK (height > 0), -- Stored in cm
    weight NUMERIC CHECK (weight > 0), -- Stored in kg
    activity_level TEXT CHECK (activity_level IN ('sedentary', 'lightly_active', 'moderately_active', 'very_active', 'extra_active')),
    goal TEXT CHECK (goal IN ('lose_weight', 'maintain_weight', 'gain_weight')),
    daily_calorie_target INT NOT NULL DEFAULT 2000 CHECK (daily_calorie_target >= 500 AND daily_calorie_target <= 10000),
    protein_target INT NOT NULL DEFAULT 130 CHECK (protein_target >= 0),
    carbs_target INT NOT NULL DEFAULT 220 CHECK (carbs_target >= 0),
    fat_target INT NOT NULL DEFAULT 65 CHECK (fat_target >= 0),
    water_target_ml INT NOT NULL DEFAULT 2500 CHECK (water_target_ml >= 500),
    preferred_units TEXT NOT NULL DEFAULT 'metric' CHECK (preferred_units IN ('metric', 'imperial')),
    onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. FOOD ENTRIES TABLE
CREATE TABLE IF NOT EXISTS public.food_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    food_name TEXT NOT NULL,
    meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
    entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
    quantity NUMERIC NOT NULL DEFAULT 1 CHECK (quantity > 0),
    unit TEXT NOT NULL DEFAULT 'serving',
    grams NUMERIC CHECK (grams IS NULL OR grams >= 0),
    calories NUMERIC NOT NULL DEFAULT 0 CHECK (calories >= 0),
    protein_g NUMERIC NOT NULL DEFAULT 0 CHECK (protein_g >= 0),
    carbs_g NUMERIC NOT NULL DEFAULT 0 CHECK (carbs_g >= 0),
    fat_g NUMERIC NOT NULL DEFAULT 0 CHECK (fat_g >= 0),
    fiber_g NUMERIC DEFAULT 0 CHECK (fiber_g IS NULL OR fiber_g >= 0),
    source_type TEXT NOT NULL DEFAULT 'manual' CHECK (source_type IN ('usda', 'openfoodfacts', 'ai_text', 'ai_vision', 'manual', 'saved')),
    source_id TEXT,
    is_ai_estimate BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. SAVED / FAVORITE FOODS TABLE
CREATE TABLE IF NOT EXISTS public.saved_foods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    food_name TEXT NOT NULL,
    default_quantity NUMERIC NOT NULL DEFAULT 1 CHECK (default_quantity > 0),
    default_unit TEXT NOT NULL DEFAULT 'serving',
    grams NUMERIC CHECK (grams IS NULL OR grams >= 0),
    calories NUMERIC NOT NULL DEFAULT 0 CHECK (calories >= 0),
    protein_g NUMERIC NOT NULL DEFAULT 0 CHECK (protein_g >= 0),
    carbs_g NUMERIC NOT NULL DEFAULT 0 CHECK (carbs_g >= 0),
    fat_g NUMERIC NOT NULL DEFAULT 0 CHECK (fat_g >= 0),
    fiber_g NUMERIC DEFAULT 0 CHECK (fiber_g IS NULL OR fiber_g >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. WATER ENTRIES TABLE
CREATE TABLE IF NOT EXISTS public.water_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
    amount_ml INT NOT NULL CHECK (amount_ml > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. WEIGHT ENTRIES TABLE
CREATE TABLE IF NOT EXISTS public.weight_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
    weight_kg NUMERIC NOT NULL CHECK (weight_kg > 0 AND weight_kg < 500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. USER GOALS SURVEY TABLE (Onboarding Questionnaire)
CREATE TABLE IF NOT EXISTS public.user_goals_survey (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    primary_purpose TEXT NOT NULL,
    dietary_preference TEXT NOT NULL DEFAULT 'balanced',
    target_pace TEXT NOT NULL DEFAULT 'standard',
    target_weight_kg NUMERIC,
    completed BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- INDEXES FOR FAST QUERYING
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_food_entries_user_date ON public.food_entries(user_id, entry_date);
CREATE INDEX IF NOT EXISTS idx_water_entries_user_date ON public.water_entries(user_id, entry_date);
CREATE INDEX IF NOT EXISTS idx_weight_entries_user_date ON public.weight_entries(user_id, entry_date);
CREATE INDEX IF NOT EXISTS idx_saved_foods_user ON public.saved_foods(user_id);

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- Strict Isolation: Authenticated users can only read & modify their own data.
-- ==============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_foods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.water_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weight_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_goals_survey ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
CREATE POLICY "Users can view own profile"
    ON public.profiles FOR SELECT
    TO authenticated
    USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
    ON public.profiles FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    TO authenticated
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- Food Entries Policies
CREATE POLICY "Users can view own food entries"
    ON public.food_entries FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own food entries"
    ON public.food_entries FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own food entries"
    ON public.food_entries FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own food entries"
    ON public.food_entries FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

-- Saved Foods Policies
CREATE POLICY "Users can view own saved foods"
    ON public.saved_foods FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own saved foods"
    ON public.saved_foods FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own saved foods"
    ON public.saved_foods FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

-- Water Entries Policies
CREATE POLICY "Users can view own water entries"
    ON public.water_entries FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own water entries"
    ON public.water_entries FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own water entries"
    ON public.water_entries FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

-- Weight Entries Policies
CREATE POLICY "Users can view own weight entries"
    ON public.weight_entries FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own weight entries"
    ON public.weight_entries FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own weight entries"
    ON public.weight_entries FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

-- User Goals Survey Policies
CREATE POLICY "Users can view own survey"
    ON public.user_goals_survey FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own survey"
    ON public.user_goals_survey FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own survey"
    ON public.user_goals_survey FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- ==============================================================================
-- AUTOMATIC PROFILE CREATION TRIGGER ON SIGNUP
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, email)
    VALUES (NEW.id, NEW.email);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Trigger for auto updating updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER on_profile_updated
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE OR REPLACE TRIGGER on_food_entry_updated
    BEFORE UPDATE ON public.food_entries
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
