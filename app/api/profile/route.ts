import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { calculateTargets, MEDICAL_DISCLAIMER } from '@/lib/nutrition/calculation';

const DEFAULT_PROFILE = {
  id: 'demo-user',
  email: 'user@example.com',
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
  onboarding_completed: true,
  medical_disclaimer: MEDICAL_DISCLAIMER,
};

export async function GET(req: NextRequest) {
  try {
    const supabase = createServerSupabaseClient();
    const { data: profile } = await supabase.from('profiles').select('*').limit(1).single();

    if (profile) {
      return NextResponse.json({ ...profile, medical_disclaimer: MEDICAL_DISCLAIMER });
    }

    return NextResponse.json(DEFAULT_PROFILE);
  } catch (err: any) {
    return NextResponse.json(DEFAULT_PROFILE);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Auto-calculate suggested targets if user provided stats
    let calculated = null;
    if (body.age && body.height && body.weight && body.activity_level && body.goal) {
      calculated = calculateTargets({
        age: Number(body.age),
        gender: body.gender || 'female',
        heightCm: Number(body.height),
        weightKg: Number(body.weight),
        activityLevel: body.activity_level,
        goal: body.goal,
      });
    }

    const payload = {
      ...body,
      daily_calorie_target: body.daily_calorie_target || calculated?.suggestedCalories || 2000,
      protein_target: body.protein_target || calculated?.suggestedProteinG || 130,
      carbs_target: body.carbs_target || calculated?.suggestedCarbsG || 220,
      fat_target: body.fat_target || calculated?.suggestedFatG || 65,
      water_target_ml: body.water_target_ml || calculated?.suggestedWaterMl || 2500,
      onboarding_completed: true,
    };

    const supabase = createServerSupabaseClient();
    const { data: updated } = await supabase
      .from('profiles')
      .upsert({ id: body.id || '00000000-0000-0000-0000-000000000000', ...payload })
      .select()
      .single();

    return NextResponse.json({
      profile: updated || payload,
      calculated,
      medical_disclaimer: MEDICAL_DISCLAIMER,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
