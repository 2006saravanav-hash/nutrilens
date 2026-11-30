import { NextRequest, NextResponse } from 'next/server';
import { searchUSDA } from '@/lib/nutrition/usda';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get('q') || '';

    const results = await searchUSDA(query);
    return NextResponse.json(results);
  } catch (err: any) {
    console.error('Error in nutrition search route:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to search nutrition database' },
      { status: 500 }
    );
  }
}
