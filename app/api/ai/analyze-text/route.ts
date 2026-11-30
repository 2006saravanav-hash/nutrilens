import { NextRequest, NextResponse } from 'next/server';
import { analyzeFoodText } from '@/lib/ai/gemini';
import { mealTypeSchema } from '@/lib/validations/food-schema';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { text, mealType } = body;

    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      return NextResponse.json({ error: 'Food description text is required' }, { status: 400 });
    }

    const validatedMealType = mealTypeSchema.safeParse(mealType).success ? mealType : 'breakfast';
    const result = await analyzeFoodText(text.trim(), validatedMealType);

    return NextResponse.json(result);
  } catch (err: any) {
    console.error('Error in analyze-text route:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to analyze meal description' },
      { status: 500 }
    );
  }
}
