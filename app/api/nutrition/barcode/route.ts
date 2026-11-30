import { NextRequest, NextResponse } from 'next/server';
import { lookupBarcode } from '@/lib/nutrition/open-food-facts';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const code = searchParams.get('code') || '';

    if (!code) {
      return NextResponse.json({ error: 'Barcode parameter is required' }, { status: 400 });
    }

    const item = await lookupBarcode(code);
    if (!item) {
      return NextResponse.json({ error: 'Product not found in Open Food Facts' }, { status: 404 });
    }

    return NextResponse.json({ item });
  } catch (err: any) {
    console.error('Error in barcode lookup route:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to lookup barcode' },
      { status: 500 }
    );
  }
}
