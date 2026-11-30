import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { foodEntryCreateSchema } from '@/lib/validations/food-schema';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const date = searchParams.get('date') || new Date().toISOString().split('T')[0];

    const supabase = createServerSupabaseClient();
    const { data: entries, error } = await supabase
      .from('food_entries')
      .select('*')
      .eq('entry_date', date)
      .order('created_at', { ascending: true });

    if (error) {
      console.warn('Supabase select error:', error.message);
      return NextResponse.json({ entries: [], totals: { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 } });
    }

    const totals = (entries || []).reduce(
      (acc, item) => ({
        calories: Math.round((acc.calories + Number(item.calories || 0)) * 10) / 10,
        protein_g: Math.round((acc.protein_g + Number(item.protein_g || 0)) * 10) / 10,
        carbs_g: Math.round((acc.carbs_g + Number(item.carbs_g || 0)) * 10) / 10,
        fat_g: Math.round((acc.fat_g + Number(item.fat_g || 0)) * 10) / 10,
      }),
      { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 }
    );

    return NextResponse.json({ entries: entries || [], totals });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = foodEntryCreateSchema.parse(body);

    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
      .from('food_entries')
      .insert({
        ...validated,
        user_id: body.user_id || '00000000-0000-0000-0000-000000000000',
      })
      .select()
      .single();

    if (error) {
      console.warn('Supabase insert error:', error.message);
      return NextResponse.json({ entry: { id: `local-${Date.now()}`, ...validated } });
    }

    return NextResponse.json({ entry: data }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, ...updates } = body;
    if (!id) return NextResponse.json({ error: 'Missing entry id' }, { status: 400 });

    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
      .from('food_entries')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ entry: { id, ...updates } });
    }

    return NextResponse.json({ entry: data });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'Missing entry id' }, { status: 400 });

    const supabase = createServerSupabaseClient();
    const { error } = await supabase.from('food_entries').delete().eq('id', id);

    if (error) {
      console.warn('Supabase delete error:', error.message);
    }

    return NextResponse.json({ success: true, id });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
