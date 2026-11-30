import { NextRequest, NextResponse } from 'next/server';
import { analyzeFoodImage } from '@/lib/ai/gemini';
import { mealTypeSchema } from '@/lib/validations/food-schema';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { image, mimeType = 'image/jpeg', notes, mealType } = body;

    if (!image || typeof image !== 'string') {
      return NextResponse.json({ error: 'Image base64 data is required' }, { status: 400 });
    }

    const validatedMealType = mealTypeSchema.safeParse(mealType).success ? mealType : 'lunch';
    const result = await analyzeFoodImage(image, mimeType, notes, validatedMealType);

    return NextResponse.json(result);
  } catch (err: any) {
    console.error('Error in analyze-image route:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to analyze meal image' },
      { status: 500 }
    );
  }
}
