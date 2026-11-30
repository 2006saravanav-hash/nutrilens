import { NutritionItem } from './local-db';

export async function lookupBarcode(barcode: string): Promise<NutritionItem | null> {
  const cleanCode = barcode.trim().replace(/[^0-9]/g, '');
  if (!cleanCode) return null;

  try {
    const url = `https://world.openfoodfacts.org/api/v0/product/${cleanCode}.json`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'CalorieTrackerMVP - Web/1.0' },
    });
    clearTimeout(timeout);

    if (!res.ok) return null;
    const data = await res.json();
    if (data.status !== 1 || !data.product) return null;

    const p = data.product;
    const nutriments = p.nutriments || {};

    const calories =
      nutriments['energy-kcal_100g'] ??
      nutriments['energy-kcal'] ??
      (nutriments['energy_100g'] ? Math.round(nutriments['energy_100g'] / 4.184) : 0);

    return {
      id: `off-${cleanCode}`,
      name: p.product_name || p.generic_name || 'Packaged Food Item',
      serving_quantity: 1,
      serving_unit: p.serving_size || '100g serving',
      serving_grams: parseFloat(p.serving_quantity) || 100,
      calories: Math.round(calories),
      protein_g: Math.round((nutriments.proteins_100g || 0) * 10) / 10,
      carbs_g: Math.round((nutriments.carbohydrates_100g || 0) * 10) / 10,
      fat_g: Math.round((nutriments.fat_100g || 0) * 10) / 10,
      fiber_g: Math.round((nutriments.fiber_100g || 0) * 10) / 10,
      category: 'snacks',
      source_type: 'openfoodfacts',
      source_id: cleanCode,
    };
  } catch (err: any) {
    console.warn('Open Food Facts barcode lookup error:', err.message);
    return null;
  }
}
