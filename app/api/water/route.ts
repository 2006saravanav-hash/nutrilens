import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const date = searchParams.get('date') || new Date().toISOString().split('T')[0];

    const supabase = createServerSupabaseClient();
    const { data: entries } = await supabase
      .from('water_entries')
      .select('*')
      .eq('entry_date', date)
      .order('created_at', { ascending: true });

    const totalMl = (entries || []).reduce((acc, curr) => acc + (curr.amount_ml || 0), 0);
    return NextResponse.json({ entries: entries || [], total_ml: totalMl });
  } catch (err: any) {
    return NextResponse.json({ total_ml: 0, entries: [] });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const amountMl = Number(body.amount_ml || 250);
    const date = body.date || new Date().toISOString().split('T')[0];

    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
      .from('water_entries')
      .insert({
        user_id: body.user_id || '00000000-0000-0000-0000-000000000000',
        entry_date: date,
        amount_ml: amountMl,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ entry: { id: `local-${Date.now()}`, amount_ml: amountMl, entry_date: date } });
    }

    return NextResponse.json({ entry: data }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    const supabase = createServerSupabaseClient();
    if (id) {
      await supabase.from('water_entries').delete().eq('id', id);
    } else {
      // Undo the latest entry
      const { data: latest } = await supabase
        .from('water_entries')
        .select('id')
        .order('created_at', { ascending: false })
        .limit(1);

      if (latest && latest.length > 0) {
        await supabase.from('water_entries').delete().eq('id', latest[0].id);
      }
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
