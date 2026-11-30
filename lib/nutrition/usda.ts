import { NutritionItem, searchLocalDatabase } from './local-db';

export interface USDASearchResult {
  items: NutritionItem[];
  source: 'usda_api' | 'local_fallback';
  message?: string;
}

const USDA_API_BASE = 'https://api.nal.usda.gov/fdc/v1';

// Nutrient IDs in USDA FoodData Central
const NUTRIENT_IDS = {
  CALORIES: [1008, 2047, 2048], // Energy (kcal)
  PROTEIN: [1003], // Protein (g)
  FAT: [1004], // Total lipid / fat (g)
  CARBS: [1005], // Carbohydrate, by difference (g)
  FIBER: [1079], // Fiber, total dietary (g)
};

function getNutrientValue(foodNutrients: any[], ids: number[]): number {
  if (!Array.isArray(foodNutrients)) return 0;
  const match = foodNutrients.find(
    (n) => ids.includes(n.nutrientId) || ids.includes(n.nutrientNumber)
  );
  return match && typeof match.value === 'number' ? Math.round(match.value * 10) / 10 : 0;
}

export async function searchUSDA(query: string, apiKey?: string): Promise<USDASearchResult> {
  const key = apiKey || process.env.USDA_API_KEY;

  if (!key || key === 'DEMO_KEY' || key.trim() === '') {
    // Graceful offline / local fallback
    const localMatches = searchLocalDatabase(query, 12);
    return {
      items: localMatches,
      source: 'local_fallback',
      message: 'Using verified offline nutrition database (USDA API key not set).',
    };
  }

  try {
    const url = `${USDA_API_BASE}/foods/search?api_key=${encodeURIComponent(
      key
    )}&query=${encodeURIComponent(query)}&pageSize=15&dataType=Foundation,SR%20Legacy,Branded`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (!response.ok) {
      console.warn(`USDA API error (${response.status}), falling back to local database.`);
      return {
        items: searchLocalDatabase(query, 12),
        source: 'local_fallback',
        message: `USDA API returned status ${response.status}; using local verified database.`,
      };
    }

    const data = await response.json();
    if (!data.foods || !Array.isArray(data.foods) || data.foods.length === 0) {
      return {
        items: searchLocalDatabase(query, 12),
        source: 'local_fallback',
        message: 'No USDA online match found; showing closest local verified foods.',
      };
    }

    const items: NutritionItem[] = data.foods.map((food: any) => {
      const nutrients = food.foodNutrients || [];
      const servingGrams = food.servingSize || 100;
      const servingUnit = food.servingSizeUnit || 'g';

      return {
        id: `usda-${food.fdcId}`,
        name: food.description || 'Unknown Food Item',
        serving_quantity: 1,
        serving_unit: `${servingGrams}${servingUnit}`,
        serving_grams: servingGrams,
        calories: getNutrientValue(nutrients, NUTRIENT_IDS.CALORIES),
        protein_g: getNutrientValue(nutrients, NUTRIENT_IDS.PROTEIN),
        carbs_g: getNutrientValue(nutrients, NUTRIENT_IDS.CARBS),
        fat_g: getNutrientValue(nutrients, NUTRIENT_IDS.FAT),
        fiber_g: getNutrientValue(nutrients, NUTRIENT_IDS.FIBER),
        category: 'prepared',
        source_type: 'usda',
        source_id: String(food.fdcId),
      };
    });

    return {
      items,
      source: 'usda_api',
    };
  } catch (err: any) {
    console.warn('USDA fetch error:', err.message);
    return {
      items: searchLocalDatabase(query, 12),
      source: 'local_fallback',
      message: 'Network error contacting USDA; using local verified database.',
    };
  }
}
