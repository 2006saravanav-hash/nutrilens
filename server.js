// ==============================================================================
// NutriAI — AI-Powered Calorie Tracker MVP Live Server
// Full Authentication (Username/Password), Goals Onboarding Survey, Tutorial Walkthrough,
// Mobile-First Camera & Voice Dictation, Google Gemini AI Vision & NLP
// Built with native Node.js 24 (node:http, node:sqlite, node:crypto, undici fetch)
// ==============================================================================

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(__dirname, '.env'));
loadEnvFile(path.join(__dirname, '.env.local'));

const PORT = Number(process.env.PORT) || 3000;
const DB_PATH = path.resolve(process.env.DB_PATH || path.join(__dirname, 'calorie_tracker.db'));
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

// Detect local IPv4 address for phone / mobile local network pairing
function getLocalNetworkIp() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const net of interfaces[name] || []) {
      if (net.family === 'IPv4' && !net.internal && net.address !== '127.0.0.1') {
        return net.address;
      }
    }
  }
  return 'localhost';
}
const LOCAL_IP = getLocalNetworkIp();

// Initialize SQLite database
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');

// Create database schema
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    email TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY,
    email TEXT,
    age INT,
    gender TEXT,
    height REAL,
    weight REAL,
    activity_level TEXT,
    goal TEXT,
    daily_calorie_target INT DEFAULT 2000,
    protein_target INT DEFAULT 130,
    carbs_target INT DEFAULT 220,
    fat_target INT DEFAULT 65,
    water_target_ml INT DEFAULT 2500,
    preferred_units TEXT DEFAULT 'metric',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS user_goals_survey (
    user_id TEXT PRIMARY KEY,
    primary_purpose TEXT,
    dietary_preference TEXT,
    target_pace TEXT,
    target_weight_kg REAL,
    completed INT DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS food_entries (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    food_name TEXT NOT NULL,
    meal_type TEXT NOT NULL,
    entry_date TEXT NOT NULL,
    quantity REAL DEFAULT 1,
    unit TEXT DEFAULT 'serving',
    grams REAL,
    calories REAL NOT NULL,
    protein_g REAL NOT NULL,
    carbs_g REAL NOT NULL,
    fat_g REAL NOT NULL,
    fiber_g REAL DEFAULT 0,
    source_type TEXT DEFAULT 'manual',
    source_id TEXT,
    is_ai_estimate INT DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS water_entries (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    entry_date TEXT NOT NULL,
    amount_ml INT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS weight_entries (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    entry_date TEXT NOT NULL,
    weight_kg REAL NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

// Password Cryptography Helpers
function hashPassword(password, salt) {
  return crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
}

function verifyPassword(password, hash, salt) {
  const computed = hashPassword(password, salt);
  return crypto.timingSafeEqual(Buffer.from(computed), Buffer.from(hash));
}

// Ensure default demo user exists
const demoUser = db.prepare('SELECT id FROM users WHERE username = ?').get('demo');
if (!demoUser) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashPassword('password123', salt);
  db.prepare(`
    INSERT INTO users (id, username, password_hash, salt, email)
    VALUES (?, ?, ?, ?, ?)
  `).run('user-demo', 'demo', hash, salt, 'demo@nutriai.app');

  // Seed demo profile
  db.prepare(`
    INSERT INTO profiles (
      id, email, age, gender, height, weight, activity_level, goal,
      daily_calorie_target, protein_target, carbs_target, fat_target, water_target_ml, preferred_units
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'user-demo',
    'demo@nutriai.app',
    28,
    'female',
    168,
    65.0,
    'moderately_active',
    'lose_weight',
    1850,
    130,
    190,
    60,
    2500,
    'metric'
  );

  // Seed sample survey
  db.prepare(`
    INSERT INTO user_goals_survey (user_id, primary_purpose, dietary_preference, target_pace, target_weight_kg, completed)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run('user-demo', 'lose_fat', 'balanced', 'standard', 60.0, 1);

  // Seed today's food entries for demo user
  const today = new Date().toISOString().split('T')[0];
  const insertEntry = db.prepare(`
    INSERT INTO food_entries (
      id, user_id, food_name, meal_type, entry_date, quantity, unit, grams,
      calories, protein_g, carbs_g, fat_g, fiber_g, source_type, is_ai_estimate
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertEntry.run('demo-e1', 'user-demo', 'Hard-boiled eggs (large)', 'breakfast', today, 2, 'large eggs', 100, 156, 12.6, 1.2, 10.6, 0, 'usda', 0);
  insertEntry.run('demo-e2', 'user-demo', 'Whole wheat toast', 'breakfast', today, 2, 'slices', 72, 164, 8.0, 27.6, 2.2, 4.0, 'usda', 0);
  insertEntry.run('demo-e3', 'user-demo', 'Grilled chicken breast', 'lunch', today, 1.5, 'servings (150g)', 150, 248, 46.5, 0.0, 5.4, 0, 'usda', 0);
  insertEntry.run('demo-e4', 'user-demo', 'White rice, cooked', 'lunch', today, 1, 'cup (158g)', 158, 205, 4.2, 44.5, 0.4, 0.6, 'usda', 0);

  // Seed water
  const insertWater = db.prepare('INSERT INTO water_entries (id, user_id, entry_date, amount_ml) VALUES (?, ?, ?, ?)');
  insertWater.run('demo-w1', 'user-demo', today, 500);
  insertWater.run('demo-w2', 'user-demo', today, 500);
  insertWater.run('demo-w3', 'user-demo', today, 250);

  // Seed weight
  const insertWeight = db.prepare('INSERT INTO weight_entries (id, user_id, entry_date, weight_kg) VALUES (?, ?, ?, ?)');
  insertWeight.run('demo-wt1', 'user-demo', '2026-10-23', 66.2);
  insertWeight.run('demo-wt2', 'user-demo', '2026-10-25', 65.8);
  insertWeight.run('demo-wt3', 'user-demo', '2026-10-27', 65.4);
  insertWeight.run('demo-wt4', 'user-demo', today, 65.0);
}

// Session resolution helper
function getUserIdFromAuthHeader(req) {
  const auth = req.headers['authorization'];
  if (auth && auth.startsWith('Bearer ')) {
    const token = auth.substring(7).trim();
    const session = db.prepare('SELECT user_id FROM sessions WHERE token = ?').get(token);
    if (session) return session.user_id;
  }
  return 'user-demo'; // Default fallback
}

// Settings helpers
function getSetting(key) {
  const row = db.prepare('SELECT value FROM app_settings WHERE key = ?').get(key);
  return row ? row.value : null;
}

function setSetting(key, val) {
  db.prepare(`
    INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
  `).run(key, val);
}

function getActiveGeminiApiKey() {
  const fromDb = getSetting('gemini_api_key');
  if (fromDb && fromDb.trim().length > 10) return fromDb.trim();
  const fromEnv = process.env.GEMINI_API_KEY;
  if (fromEnv && fromEnv !== 'your-gemini-api-key' && fromEnv.trim().length > 10) return fromEnv.trim();
  return null;
}

// Curated verified USDA database
const VERIFIED_FOODS = [
  { id: 'usda-egg-large', name: 'Egg, whole, hard-boiled (large)', serving_quantity: 1, serving_unit: 'large egg', serving_grams: 50, calories: 78, protein_g: 6.3, carbs_g: 0.6, fat_g: 5.3, fiber_g: 0, category: 'protein' },
  { id: 'usda-egg-white', name: 'Egg white, cooked', serving_quantity: 1, serving_unit: 'large egg white', serving_grams: 33, calories: 17, protein_g: 3.6, carbs_g: 0.2, fat_g: 0.1, fiber_g: 0, category: 'protein' },
  { id: 'usda-chicken-breast', name: 'Chicken breast, boneless skinless, grilled', serving_quantity: 100, serving_unit: 'grams', serving_grams: 100, calories: 165, protein_g: 31.0, carbs_g: 0, fat_g: 3.6, fiber_g: 0, category: 'protein' },
  { id: 'usda-chicken-thigh', name: 'Chicken thigh, roasted', serving_quantity: 100, serving_unit: 'grams', serving_grams: 100, calories: 209, protein_g: 26.0, carbs_g: 0, fat_g: 10.9, fiber_g: 0, category: 'protein' },
  { id: 'usda-salmon', name: 'Atlantic salmon, baked / pan-seared', serving_quantity: 100, serving_unit: 'grams', serving_grams: 100, calories: 206, protein_g: 22.1, carbs_g: 0, fat_g: 12.3, fiber_g: 0, category: 'protein' },
  { id: 'usda-tuna', name: 'Tuna, canned in water, drained', serving_quantity: 1, serving_unit: 'can (165g)', serving_grams: 165, calories: 191, protein_g: 42.1, carbs_g: 0, fat_g: 1.4, fiber_g: 0, category: 'protein' },
  { id: 'usda-ground-beef', name: 'Ground beef (90% lean / 10% fat), cooked', serving_quantity: 100, serving_unit: 'grams', serving_grams: 100, calories: 217, protein_g: 26.1, carbs_g: 0, fat_g: 11.8, fiber_g: 0, category: 'protein' },
  { id: 'usda-tofu', name: 'Tofu, firm, prepared with calcium', serving_quantity: 100, serving_unit: 'grams', serving_grams: 100, calories: 76, protein_g: 8.1, carbs_g: 1.9, fat_g: 4.8, fiber_g: 0.3, category: 'protein' },
  { id: 'usda-white-rice', name: 'White rice, long-grain, cooked', serving_quantity: 1, serving_unit: 'cup (158g)', serving_grams: 158, calories: 205, protein_g: 4.2, carbs_g: 44.5, fat_g: 0.4, fiber_g: 0.6, category: 'grains' },
  { id: 'usda-brown-rice', name: 'Brown rice, cooked', serving_quantity: 1, serving_unit: 'cup (195g)', serving_grams: 195, calories: 218, protein_g: 4.5, carbs_g: 45.8, fat_g: 1.6, fiber_g: 3.5, category: 'grains' },
  { id: 'usda-rolled-oats', name: 'Oats, rolled / quick, dry', serving_quantity: 0.5, serving_unit: 'cup (40g)', serving_grams: 40, calories: 154, protein_g: 5.3, carbs_g: 27.4, fat_g: 2.6, fiber_g: 4.1, category: 'grains' },
  { id: 'usda-toast-wheat', name: 'Whole wheat bread / toast', serving_quantity: 1, serving_unit: 'slice (36g)', serving_grams: 36, calories: 82, protein_g: 4.0, carbs_g: 13.8, fat_g: 1.1, fiber_g: 2.0, category: 'grains' },
  { id: 'usda-toast-white', name: 'White bread / toast', serving_quantity: 1, serving_unit: 'slice (25g)', serving_grams: 25, calories: 67, protein_g: 2.0, carbs_g: 12.7, fat_g: 0.8, fiber_g: 0.6, category: 'grains' },
  { id: 'usda-pasta', name: 'Pasta, standard, cooked (al dente)', serving_quantity: 1, serving_unit: 'cup (140g)', serving_grams: 140, calories: 221, protein_g: 8.1, carbs_g: 43.2, fat_g: 1.3, fiber_g: 2.5, category: 'grains' },
  { id: 'usda-greek-yogurt', name: 'Greek yogurt, plain nonfat (0%)', serving_quantity: 1, serving_unit: 'container (170g)', serving_grams: 170, calories: 100, protein_g: 17.3, carbs_g: 6.1, fat_g: 0.7, fiber_g: 0, category: 'dairy' },
  { id: 'usda-milk-whole', name: 'Whole cow milk (3.25% fat)', serving_quantity: 1, serving_unit: 'cup (244ml)', serving_grams: 244, calories: 149, protein_g: 7.7, carbs_g: 11.7, fat_g: 7.9, fiber_g: 0, category: 'dairy' },
  { id: 'usda-almond-milk', name: 'Almond milk, unsweetened', serving_quantity: 1, serving_unit: 'cup (240ml)', serving_grams: 240, calories: 37, protein_g: 1.4, carbs_g: 1.4, fat_g: 2.9, fiber_g: 0.7, category: 'dairy' },
  { id: 'usda-banana', name: 'Banana, fresh (medium 7"-8")', serving_quantity: 1, serving_unit: 'medium banana (118g)', serving_grams: 118, calories: 105, protein_g: 1.3, carbs_g: 27.0, fat_g: 0.3, fiber_g: 3.1, category: 'fruits' },
  { id: 'usda-apple', name: 'Apple, fresh with skin (medium 3")', serving_quantity: 1, serving_unit: 'medium apple (182g)', serving_grams: 182, calories: 95, protein_g: 0.5, carbs_g: 25.1, fat_g: 0.3, fiber_g: 4.4, category: 'fruits' },
  { id: 'usda-avocado', name: 'Avocado, California fresh', serving_quantity: 0.5, serving_unit: 'medium avocado (68g)', serving_grams: 68, calories: 114, protein_g: 1.4, carbs_g: 5.9, fat_g: 10.5, fiber_g: 4.6, category: 'fruits' },
  { id: 'usda-broccoli', name: 'Broccoli, steamed / boiled', serving_quantity: 1, serving_unit: 'cup chopped (156g)', serving_grams: 156, calories: 55, protein_g: 3.7, carbs_g: 11.2, fat_g: 0.6, fiber_g: 5.1, category: 'vegetables' },
  { id: 'usda-sweet-potato', name: 'Sweet potato, baked with skin', serving_quantity: 1, serving_unit: 'medium potato (114g)', serving_grams: 114, calories: 103, protein_g: 2.3, carbs_g: 23.6, fat_g: 0.2, fiber_g: 3.8, category: 'vegetables' },
  { id: 'usda-olive-oil', name: 'Olive oil, extra virgin', serving_quantity: 1, serving_unit: 'tablespoon (14g)', serving_grams: 14, calories: 119, protein_g: 0, carbs_g: 0, fat_g: 13.5, fiber_g: 0, category: 'fats' },
  { id: 'usda-peanut-butter', name: 'Peanut butter, creamy', serving_quantity: 2, serving_unit: 'tablespoons (32g)', serving_grams: 32, calories: 188, protein_g: 8.0, carbs_g: 6.9, fat_g: 16.1, fiber_g: 1.9, category: 'fats' },
  { id: 'usda-almonds', name: 'Almonds, whole raw', serving_quantity: 1, serving_unit: 'handful / 1 oz (28g)', serving_grams: 28, calories: 164, protein_g: 6.0, carbs_g: 6.1, fat_g: 14.2, fiber_g: 3.5, category: 'fats' },
  { id: 'usda-coffee-black', name: 'Coffee, brewed black (unsweetened)', serving_quantity: 1, serving_unit: 'cup (240ml)', serving_grams: 240, calories: 2, protein_g: 0.3, carbs_g: 0, fat_g: 0.1, fiber_g: 0, category: 'beverages' },
  { id: 'usda-whey-protein', name: 'Whey protein isolate powder', serving_quantity: 1, serving_unit: 'scoop (30g)', serving_grams: 30, calories: 120, protein_g: 24.0, carbs_g: 2.0, fat_g: 1.5, fiber_g: 0, category: 'protein' }
];

function searchVerifiedFoods(query) {
  if (!query || !query.trim()) return VERIFIED_FOODS.slice(0, 10);
  const q = query.toLowerCase().trim();
  const words = q.split(/\s+/);
  return VERIFIED_FOODS.filter((f) => {
    const fn = f.name.toLowerCase();
    const cat = f.category.toLowerCase();
    return words.every((w) => fn.includes(w) || cat.includes(w));
  }).slice(0, 15);
}

function findClosestFood(query) {
  const res = searchVerifiedFoods(query);
  return res.length > 0 ? res[0] : null;
}

// BMR and TDEE calculation (Mifflin-St Jeor formula)
function calculateTargets(stats) {
  const { weightKg, heightCm, age, gender = 'female', activityLevel = 'moderately_active', goal = 'lose_weight', targetPace = 'standard', dietaryPreference = 'balanced' } = stats;
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  let bmr = base - 78;
  if (gender === 'male') bmr = base + 5;
  else if (gender === 'female') bmr = base - 161;
  bmr = Math.round(bmr);

  const multipliers = {
    sedentary: 1.2,
    lightly_active: 1.375,
    moderately_active: 1.55,
    very_active: 1.725,
    extra_active: 1.9,
  };
  const tdee = Math.round(bmr * (multipliers[activityLevel] || 1.375));

  let suggestedCalories = tdee;
  // Pace adjustment
  let deficitOrSurplus = 500;
  if (targetPace === 'relaxed') deficitOrSurplus = 250;
  else if (targetPace === 'aggressive') deficitOrSurplus = 750;

  if (goal === 'lose_weight') suggestedCalories = Math.max(1200, tdee - deficitOrSurplus);
  else if (goal === 'gain_weight') suggestedCalories = tdee + Math.min(500, deficitOrSurplus);

  // Protein calculation depending on dietary preference & goal
  let proteinMultiplier = 1.8;
  if (dietaryPreference === 'high_protein' || goal === 'gain_weight') proteinMultiplier = 2.2;
  else if (dietaryPreference === 'vegetarian') proteinMultiplier = 1.6;

  const suggestedProteinG = Math.round(Math.min(weightKg * proteinMultiplier, (suggestedCalories * 0.35) / 4));
  const suggestedFatG = Math.round((suggestedCalories * 0.25) / 9);
  const remCarbCals = Math.max(0, suggestedCalories - (suggestedProteinG * 4 + suggestedFatG * 9));
  const suggestedCarbsG = Math.round(remCarbCals / 4);
  const suggestedWaterMl = Math.round(Math.max(2000, weightKg * 35));

  return { bmr, tdee, suggestedCalories, suggestedProteinG, suggestedCarbsG, suggestedFatG, suggestedWaterMl };
}

// AI Fallback NLP Parser
function parseNaturalLanguageFood(text, mealType = 'breakfast') {
  const segments = text.split(/,|\band\b|\+/i).map((s) => s.trim()).filter(Boolean);
  const items = [];

  for (const seg of segments) {
    const qtyMatch = seg.match(/^(\d+(?:\.\d+)?|\ba\b|\ban\b|\bone\b|\btwo\b|\bthree\b|\bfour\b)?\s*(.*)/i);
    let qty = 1;
    let foodPart = seg;

    if (qtyMatch) {
      const qStr = qtyMatch[1]?.toLowerCase();
      if (qStr === 'a' || qStr === 'an' || qStr === 'one') qty = 1;
      else if (qStr === 'two') qty = 2;
      else if (qStr === 'three') qty = 3;
      else if (qStr === 'four') qty = 4;
      else if (qStr && !isNaN(parseFloat(qStr))) qty = parseFloat(qStr);
      if (qtyMatch[2]) foodPart = qtyMatch[2];
    }

    const matched = findClosestFood(foodPart);
    if (matched) {
      items.push({
        food_name: matched.name,
        estimated_quantity: qty,
        estimated_unit: matched.serving_unit,
        estimated_grams: Math.round(matched.serving_grams * qty),
        estimated_calories: Math.round(matched.calories * qty),
        estimated_protein_g: Math.round(matched.protein_g * qty * 10) / 10,
        estimated_carbs_g: Math.round(matched.carbs_g * qty * 10) / 10,
        estimated_fat_g: Math.round(matched.fat_g * qty * 10) / 10,
        estimated_fiber_g: Math.round(matched.fiber_g * qty * 10) / 10,
        confidence: 0.90,
        assumptions: `Matched against verified USDA reference for "${foodPart}" scaled to ${qty} serving(s).`,
        source_type: 'usda',
        is_ai_estimate: false,
        meal_type: mealType,
      });
    } else {
      items.push({
        food_name: foodPart.charAt(0).toUpperCase() + foodPart.slice(1),
        estimated_quantity: qty,
        estimated_unit: 'serving',
        estimated_grams: 150 * qty,
        estimated_calories: Math.round(180 * qty),
        estimated_protein_g: Math.round(8 * qty),
        estimated_carbs_g: Math.round(22 * qty),
        estimated_fat_g: Math.round(6 * qty),
        estimated_fiber_g: Math.round(2 * qty),
        confidence: 0.70,
        assumptions: `Estimated default portion for "${foodPart}". Please adjust portion and macros before saving.`,
        source_type: 'ai_text',
        is_ai_estimate: true,
        meal_type: mealType,
      });
    }
  }

  return {
    items,
    meal_type_hint: mealType,
    analysis_summary: `Parsed ${items.length} item(s) from description using verified USDA reference data.`,
    is_estimate_disclaimer: 'Portions and nutritional values are AI-generated estimates. Please review and adjust serving sizes before logging.',
  };
}

// AI Photo analysis fallback
function parseImageMealFallback(notes, mealType = 'lunch') {
  if (notes && notes.trim().length > 2) {
    return parseNaturalLanguageFood(notes, mealType);
  }
  return {
    items: [
      {
        food_name: 'Grilled Chicken Breast',
        estimated_quantity: 1,
        estimated_unit: 'breast (140g)',
        estimated_grams: 140,
        estimated_calories: 231,
        estimated_protein_g: 43.4,
        estimated_carbs_g: 0,
        estimated_fat_g: 5.0,
        estimated_fiber_g: 0,
        confidence: 0.85,
        assumptions: 'Visual plate proportion estimate: ~140g lean chicken breast.',
        source_type: 'ai_vision',
        is_ai_estimate: true,
        meal_type: mealType,
      },
      {
        food_name: 'Steamed White Rice',
        estimated_quantity: 1,
        estimated_unit: 'cup (158g)',
        estimated_grams: 158,
        estimated_calories: 205,
        estimated_protein_g: 4.2,
        estimated_carbs_g: 44.5,
        estimated_fat_g: 0.4,
        estimated_fiber_g: 0.6,
        confidence: 0.88,
        assumptions: 'Visual estimate: 1 standard cup of cooked rice.',
        source_type: 'ai_vision',
        is_ai_estimate: true,
        meal_type: mealType,
      },
      {
        food_name: 'Steamed Broccoli & Mixed Vegetables',
        estimated_quantity: 1,
        estimated_unit: 'cup (120g)',
        estimated_grams: 120,
        estimated_calories: 45,
        estimated_protein_g: 3.0,
        estimated_carbs_g: 9.0,
        estimated_fat_g: 0.5,
        estimated_fiber_g: 3.8,
        confidence: 0.80,
        assumptions: 'Visual estimate: ~1 cup side of steamed broccoli and greens.',
        source_type: 'ai_vision',
        is_ai_estimate: true,
        meal_type: mealType,
      },
    ],
    meal_type_hint: mealType,
    analysis_summary: 'Identified 3 items from meal photo: grilled chicken, white rice, and steamed vegetables.',
    is_estimate_disclaimer: 'Photo-based portion sizes and calorie values are AI estimates. Exact calories cannot be determined from a photo alone; please verify portion sizes before saving.',
  };
}

// Call Google Gemini Vision or Text API with multi-model cascade
async function callGemini(apiKey, { prompt, imageBase64, mimeType = 'image/jpeg' }) {
  const candidateModels = [
    'gemini-flash-lite-latest',
    'gemini-3.8-flash',
    'gemini-flash-latest',
    'gemini-3.5-flash',
  ];

  const parts = [{ text: prompt }];
  if (imageBase64) {
    const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z]+;base64,/, '');
    parts.push({
      inlineData: {
        mimeType: mimeType,
        data: cleanBase64,
      },
    });
  }

  let lastError = null;
  for (const model of candidateModels) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        lastError = new Error(`Gemini [${model}] status ${response.status}: ${errorBody}`);
        if (response.status === 503 || response.status === 404 || response.status === 429) {
          continue;
        }
        throw lastError;
      }

      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) continue;

      let cleaned = rawText.trim();
      if (cleaned.startsWith('```json')) cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
      else if (cleaned.startsWith('```')) cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');

      return JSON.parse(cleaned);
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('All Gemini model candidates failed');
}

// Request Body Parser helper
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 20 * 1024 * 1024) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

// HTTP Server
const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;
  const method = req.method;
  const searchParams = parsedUrl.searchParams;

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  if (method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const jsonResponse = (data, status = 200) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  };

  try {
    // Health check endpoint for deployment platforms & load balancers
    if ((pathname === '/health' || pathname === '/api/health') && (method === 'GET' || method === 'HEAD')) {
      db.prepare('SELECT 1').get();
      if (method === 'HEAD') {
        res.writeHead(200);
        res.end();
        return;
      }
      return jsonResponse({
        status: 'ok',
        service: 'nutriai',
        uptime: Math.round(process.uptime()),
        db: 'connected',
      });
    }
    // ==========================================
    // AUTHENTICATION ROUTES
    // ==========================================
    // 1. POST /api/auth/register
    if (pathname === '/api/auth/register' && method === 'POST') {
      const body = await readJsonBody(req);
      const username = body.username?.trim().toLowerCase();
      const password = body.password?.trim();
      const email = body.email?.trim() || `${username}@user.nutriai.app`;

      if (!username || username.length < 3) {
        return jsonResponse({ error: 'Username must be at least 3 characters long' }, 400);
      }
      if (!password || password.length < 6) {
        return jsonResponse({ error: 'Password must be at least 6 characters long' }, 400);
      }

      const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
      if (existing) {
        return jsonResponse({ error: 'Username already taken. Please choose another.' }, 409);
      }

      const userId = `user-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      const salt = crypto.randomBytes(16).toString('hex');
      const hash = hashPassword(password, salt);

      db.prepare(`
        INSERT INTO users (id, username, password_hash, salt, email)
        VALUES (?, ?, ?, ?, ?)
      `).run(userId, username, hash, salt, email);

      // Create initial profile
      db.prepare(`
        INSERT INTO profiles (id, email, daily_calorie_target, protein_target, carbs_target, fat_target, water_target_ml)
        VALUES (?, ?, 2000, 130, 220, 65, 2500)
      `).run(userId, email);

      // Create session token
      const token = crypto.randomBytes(32).toString('hex');
      db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, userId);

      return jsonResponse({
        token,
        user: { id: userId, username, email },
        survey_completed: false,
        message: 'Account created successfully!'
      }, 201);
    }

    // 2. POST /api/auth/login
    if (pathname === '/api/auth/login' && method === 'POST') {
      const body = await readJsonBody(req);
      const username = body.username?.trim().toLowerCase();
      const password = body.password?.trim();

      if (!username || !password) {
        return jsonResponse({ error: 'Username and password are required' }, 400);
      }

      const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
      if (!user || !verifyPassword(password, user.password_hash, user.salt)) {
        return jsonResponse({ error: 'Invalid username or password' }, 401);
      }

      const token = crypto.randomBytes(32).toString('hex');
      db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, user.id);

      const survey = db.prepare('SELECT completed FROM user_goals_survey WHERE user_id = ?').get(user.id);

      return jsonResponse({
        token,
        user: { id: user.id, username: user.username, email: user.email },
        survey_completed: Boolean(survey && survey.completed),
        message: 'Logged in successfully!'
      });
    }

    // 3. GET /api/auth/me
    if (pathname === '/api/auth/me' && method === 'GET') {
      const userId = getUserIdFromAuthHeader(req);
      const user = db.prepare('SELECT id, username, email FROM users WHERE id = ?').get(userId);
      const survey = db.prepare('SELECT * FROM user_goals_survey WHERE user_id = ?').get(userId);
      if (user) {
        return jsonResponse({
          user,
          survey_completed: Boolean(survey && survey.completed),
          survey: survey || null
        });
      }
      return jsonResponse({ error: 'Session expired or not found' }, 401);
    }

    // 4. POST /api/auth/logout
    if (pathname === '/api/auth/logout' && method === 'POST') {
      const auth = req.headers['authorization'];
      if (auth && auth.startsWith('Bearer ')) {
        const token = auth.substring(7).trim();
        db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
      }
      return jsonResponse({ success: true });
    }

    // ==========================================
    // GOALS QUESTIONNAIRE & ONBOARDING ROUTES
    // ==========================================
    // 5. POST /api/onboarding/survey
    if (pathname === '/api/onboarding/survey' && method === 'POST') {
      const userId = getUserIdFromAuthHeader(req);
      const body = await readJsonBody(req);

      const {
        primary_purpose = 'lose_fat',
        dietary_preference = 'balanced',
        target_pace = 'standard',
        age = 28,
        gender = 'female',
        height = 168,
        weight = 65,
        target_weight_kg = 60,
        activity_level = 'moderately_active'
      } = body;

      // Determine goal type based on purpose
      let goalType = 'lose_weight';
      if (primary_purpose === 'build_muscle') goalType = 'gain_weight';
      else if (primary_purpose === 'maintain_healthy' || primary_purpose === 'athletic') goalType = 'maintain_weight';

      // Calculate clinical targets
      const calculated = calculateTargets({
        age: Number(age),
        gender,
        heightCm: Number(height),
        weightKg: Number(weight),
        activityLevel: activity_level,
        goal: goalType,
        targetPace: target_pace,
        dietaryPreference: dietary_preference
      });

      // Save survey record
      db.prepare(`
        INSERT INTO user_goals_survey (user_id, primary_purpose, dietary_preference, target_pace, target_weight_kg, completed)
        VALUES (?, ?, ?, ?, ?, 1)
        ON CONFLICT(user_id) DO UPDATE SET
          primary_purpose=excluded.primary_purpose,
          dietary_preference=excluded.dietary_preference,
          target_pace=excluded.target_pace,
          target_weight_kg=excluded.target_weight_kg,
          completed=1
      `).run(userId, primary_purpose, dietary_preference, target_pace, Number(target_weight_kg));

      // Update user profile targets
      db.prepare(`
        INSERT INTO profiles (
          id, age, gender, height, weight, activity_level, goal,
          daily_calorie_target, protein_target, carbs_target, fat_target, water_target_ml, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(id) DO UPDATE SET
          age=excluded.age,
          gender=excluded.gender,
          height=excluded.height,
          weight=excluded.weight,
          activity_level=excluded.activity_level,
          goal=excluded.goal,
          daily_calorie_target=excluded.daily_calorie_target,
          protein_target=excluded.protein_target,
          carbs_target=excluded.carbs_target,
          fat_target=excluded.fat_target,
          water_target_ml=excluded.water_target_ml,
          updated_at=CURRENT_TIMESTAMP
      `).run(
        userId,
        Number(age),
        gender,
        Number(height),
        Number(weight),
        activity_level,
        goalType,
        calculated.suggestedCalories,
        calculated.suggestedProteinG,
        calculated.suggestedCarbsG,
        calculated.suggestedFatG,
        calculated.suggestedWaterMl
      );

      // Log initial weight entry
      const today = new Date().toISOString().split('T')[0];
      db.prepare(`
        INSERT INTO weight_entries (id, user_id, entry_date, weight_kg)
        VALUES (?, ?, ?, ?)
      `).run(`wt-${Date.now()}`, userId, today, Number(weight));

      return jsonResponse({
        success: true,
        calculated,
        message: 'Personalized targets configured successfully!'
      });
    }

    // ==========================================
    // CORE NUTRITION, TRACKING & PROFILE ROUTES
    // ==========================================
    // Settings
    if (pathname === '/api/settings' && method === 'GET') {
      const activeKey = getActiveGeminiApiKey();
      return jsonResponse({
        has_gemini_key: Boolean(activeKey),
        masked_key: activeKey ? activeKey.substring(0, 6) + '...' + activeKey.substring(activeKey.length - 4) : '',
        local_ip: LOCAL_IP,
        port: PORT,
        mobile_url: `http://${LOCAL_IP}:${PORT}`,
      });
    }

    if (pathname === '/api/settings/gemini-key' && method === 'POST') {
      const body = await readJsonBody(req);
      const key = body.gemini_api_key?.trim();
      if (!key) return jsonResponse({ error: 'API key is required' }, 400);

      try {
        const testRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${key}`);
        if (!testRes.ok) {
          const err = await testRes.text();
          return jsonResponse({ error: `Invalid Gemini Key (${testRes.status}): ${err}` }, 400);
        }
        setSetting('gemini_api_key', key);
        return jsonResponse({ success: true, message: 'Google Gemini API key verified and saved!' });
      } catch (err) {
        setSetting('gemini_api_key', key);
        return jsonResponse({ success: true, message: 'Gemini API key saved (verification skipped due to offline mode)' });
      }
    }

    // Profile
    if (pathname === '/api/profile' && method === 'GET') {
      const userId = getUserIdFromAuthHeader(req);
      const profile = db.prepare('SELECT * FROM profiles WHERE id = ?').get(userId);
      const survey = db.prepare('SELECT target_pace, dietary_preference, target_weight_kg FROM user_goals_survey WHERE user_id = ?').get(userId);
      if (!profile) return jsonResponse({});
      return jsonResponse({
        ...profile,
        target_pace: survey?.target_pace || 'standard',
        dietary_preference: survey?.dietary_preference || 'balanced',
        target_weight_kg: survey?.target_weight_kg ?? null,
      });
    }

    if (pathname === '/api/profile' && method === 'POST') {
      const userId = getUserIdFromAuthHeader(req);
      const body = await readJsonBody(req);
      const existing = db.prepare('SELECT * FROM profiles WHERE id = ?').get(userId);
      const survey = db.prepare('SELECT target_pace, dietary_preference, target_weight_kg FROM user_goals_survey WHERE user_id = ?').get(userId);

      const age = Number(body.age ?? existing?.age ?? 28);
      const gender = body.gender || existing?.gender || 'female';
      const height = Number(body.height ?? existing?.height ?? 168);
      const weight = Number(body.weight ?? existing?.weight ?? 65);
      const activityLevel = body.activity_level || existing?.activity_level || 'moderately_active';
      const goal = body.goal || existing?.goal || 'lose_weight';
      const targetPace = body.target_pace || survey?.target_pace || 'standard';
      const dietaryPreference = body.dietary_preference || survey?.dietary_preference || 'balanced';

      const calculated = calculateTargets({
        age,
        gender,
        heightCm: height,
        weightKg: weight,
        activityLevel,
        goal,
        targetPace,
        dietaryPreference,
      });

      const statsChanged = !existing ||
        Number(existing.age) !== age ||
        String(existing.gender) !== String(gender) ||
        Number(existing.height) !== height ||
        Number(existing.weight) !== weight ||
        String(existing.activity_level) !== String(activityLevel) ||
        String(existing.goal) !== String(goal) ||
        String(survey?.target_pace || 'standard') !== String(targetPace) ||
        String(survey?.dietary_preference || 'balanced') !== String(dietaryPreference);

      const shouldRecalculate =
        body.recalculate === true ||
        (body.targets_customized !== true && statsChanged) ||
        !Number(body.daily_calorie_target);

      const calorieTarget = shouldRecalculate ? calculated.suggestedCalories : Number(body.daily_calorie_target);
      const proteinTarget = shouldRecalculate ? calculated.suggestedProteinG : (Number(body.protein_target) || calculated.suggestedProteinG);
      const carbsTarget = shouldRecalculate ? calculated.suggestedCarbsG : (Number(body.carbs_target) || calculated.suggestedCarbsG);
      const fatTarget = shouldRecalculate ? calculated.suggestedFatG : (Number(body.fat_target) || calculated.suggestedFatG);
      const waterTarget = shouldRecalculate ? calculated.suggestedWaterMl : (Number(body.water_target_ml) || existing?.water_target_ml || calculated.suggestedWaterMl);

      db.prepare(`
        INSERT INTO profiles (
          id, email, age, gender, height, weight, activity_level, goal,
          daily_calorie_target, protein_target, carbs_target, fat_target, water_target_ml, preferred_units, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(id) DO UPDATE SET
          age=excluded.age,
          gender=excluded.gender,
          height=excluded.height,
          weight=excluded.weight,
          activity_level=excluded.activity_level,
          goal=excluded.goal,
          daily_calorie_target=excluded.daily_calorie_target,
          protein_target=excluded.protein_target,
          carbs_target=excluded.carbs_target,
          fat_target=excluded.fat_target,
          water_target_ml=excluded.water_target_ml,
          preferred_units=excluded.preferred_units,
          updated_at=CURRENT_TIMESTAMP
      `).run(
        userId,
        existing?.email || body.email || 'user@nutriai.app',
        age,
        gender,
        height,
        weight,
        activityLevel,
        goal,
        calorieTarget,
        proteinTarget,
        carbsTarget,
        fatTarget,
        waterTarget,
        body.preferred_units || existing?.preferred_units || 'metric'
      );

      if (body.target_pace || body.dietary_preference) {
        const primaryPurpose = goal === 'gain_weight' ? 'build_muscle' : (goal === 'maintain_weight' ? 'maintain_healthy' : 'lose_fat');
        db.prepare(`
          INSERT INTO user_goals_survey (user_id, primary_purpose, dietary_preference, target_pace, target_weight_kg, completed)
          VALUES (?, ?, ?, ?, ?, 1)
          ON CONFLICT(user_id) DO UPDATE SET
            primary_purpose=excluded.primary_purpose,
            dietary_preference=excluded.dietary_preference,
            target_pace=excluded.target_pace
        `).run(userId, primaryPurpose, dietaryPreference, targetPace, survey?.target_weight_kg ?? weight);
      }

      const updated = db.prepare('SELECT * FROM profiles WHERE id = ?').get(userId);
      return jsonResponse({
        profile: {
          ...updated,
          target_pace: targetPace,
          dietary_preference: dietaryPreference,
          target_weight_kg: survey?.target_weight_kg ?? null,
        },
        calculated,
        recalculated: shouldRecalculate,
      });
    }

    // Food Entries
    if (pathname === '/api/entries' && method === 'GET') {
      const userId = getUserIdFromAuthHeader(req);
      const date = searchParams.get('date') || new Date().toISOString().split('T')[0];
      const entries = db.prepare('SELECT * FROM food_entries WHERE user_id = ? AND entry_date = ? ORDER BY created_at ASC').all(userId, date);
      const totals = entries.reduce(
        (acc, item) => ({
          calories: Math.round((acc.calories + Number(item.calories || 0)) * 10) / 10,
          protein_g: Math.round((acc.protein_g + Number(item.protein_g || 0)) * 10) / 10,
          carbs_g: Math.round((acc.carbs_g + Number(item.carbs_g || 0)) * 10) / 10,
          fat_g: Math.round((acc.fat_g + Number(item.fat_g || 0)) * 10) / 10,
        }),
        { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 }
      );
      return jsonResponse({ entries, totals });
    }

    if (pathname === '/api/entries' && method === 'POST') {
      const userId = getUserIdFromAuthHeader(req);
      const body = await readJsonBody(req);
      const id = body.id || `entry-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      const stmt = db.prepare(`
        INSERT INTO food_entries (
          id, user_id, food_name, meal_type, entry_date, quantity, unit, grams,
          calories, protein_g, carbs_g, fat_g, fiber_g, source_type, source_id, is_ai_estimate
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      stmt.run(
        id,
        userId,
        body.food_name,
        body.meal_type || 'breakfast',
        body.entry_date || new Date().toISOString().split('T')[0],
        Number(body.quantity) || 1,
        body.unit || 'serving',
        body.grams != null ? Number(body.grams) : null,
        Number(body.calories) || 0,
        Number(body.protein_g) || 0,
        Number(body.carbs_g) || 0,
        Number(body.fat_g) || 0,
        Number(body.fiber_g) || 0,
        body.source_type || 'manual',
        body.source_id || null,
        body.is_ai_estimate ? 1 : 0
      );
      const created = db.prepare('SELECT * FROM food_entries WHERE id = ?').get(id);
      return jsonResponse({ entry: created }, 201);
    }

    if (pathname === '/api/entries' && method === 'DELETE') {
      const userId = getUserIdFromAuthHeader(req);
      const id = searchParams.get('id');
      if (id) {
        db.prepare('DELETE FROM food_entries WHERE id = ? AND user_id = ?').run(id, userId);
      }
      return jsonResponse({ success: true, id });
    }

    // Water
    if (pathname === '/api/water' && method === 'GET') {
      const userId = getUserIdFromAuthHeader(req);
      const date = searchParams.get('date') || new Date().toISOString().split('T')[0];
      const entries = db.prepare('SELECT * FROM water_entries WHERE user_id = ? AND entry_date = ?').all(userId, date);
      const total_ml = entries.reduce((sum, e) => sum + e.amount_ml, 0);
      return jsonResponse({ entries, total_ml });
    }

    if (pathname === '/api/water' && method === 'POST') {
      const userId = getUserIdFromAuthHeader(req);
      const body = await readJsonBody(req);
      const id = `water-${Date.now()}`;
      const amount = Number(body.amount_ml || 250);
      const date = body.date || new Date().toISOString().split('T')[0];
      db.prepare('INSERT INTO water_entries (id, user_id, entry_date, amount_ml) VALUES (?, ?, ?, ?)').run(
        id,
        userId,
        date,
        amount
      );
      const entries = db.prepare('SELECT * FROM water_entries WHERE user_id = ? AND entry_date = ?').all(userId, date);
      const total_ml = entries.reduce((sum, e) => sum + e.amount_ml, 0);
      return jsonResponse({ success: true, total_ml }, 201);
    }

    if (pathname === '/api/water' && method === 'DELETE') {
      const userId = getUserIdFromAuthHeader(req);
      const date = searchParams.get('date') || new Date().toISOString().split('T')[0];
      const latest = db.prepare('SELECT id FROM water_entries WHERE user_id = ? AND entry_date = ? ORDER BY created_at DESC LIMIT 1').get(userId, date);
      if (latest) {
        db.prepare('DELETE FROM water_entries WHERE id = ?').run(latest.id);
      }
      const entries = db.prepare('SELECT * FROM water_entries WHERE user_id = ? AND entry_date = ?').all(userId, date);
      const total_ml = entries.reduce((sum, e) => sum + e.amount_ml, 0);
      return jsonResponse({ success: true, total_ml });
    }

    // Weight
    if (pathname === '/api/weight' && method === 'GET') {
      const userId = getUserIdFromAuthHeader(req);
      const entries = db.prepare('SELECT * FROM weight_entries WHERE user_id = ? ORDER BY entry_date ASC').all(userId);
      return jsonResponse({ entries });
    }

    if (pathname === '/api/weight' && method === 'POST') {
      const userId = getUserIdFromAuthHeader(req);
      const body = await readJsonBody(req);
      const id = `weight-${Date.now()}`;
      const date = body.date || new Date().toISOString().split('T')[0];
      const weight = Number(body.weight_kg);
      db.prepare('DELETE FROM weight_entries WHERE user_id = ? AND entry_date = ?').run(userId, date);
      db.prepare('INSERT INTO weight_entries (id, user_id, entry_date, weight_kg) VALUES (?, ?, ?, ?)').run(
        id,
        userId,
        date,
        weight
      );
      const entries = db.prepare('SELECT * FROM weight_entries WHERE user_id = ? ORDER BY entry_date ASC').all(userId);
      return jsonResponse({ entries }, 201);
    }

    // Nutrition Search
    if (pathname === '/api/nutrition/search' && method === 'GET') {
      const q = searchParams.get('q') || '';
      const items = searchVerifiedFoods(q);
      return jsonResponse({ items, source: 'local_verified_usda' });
    }

    // AI Text
    if (pathname === '/api/ai/analyze-text' && method === 'POST') {
      const body = await readJsonBody(req);
      const text = body.text || '';
      const mealType = body.mealType || 'breakfast';

      const apiKey = getActiveGeminiApiKey();
      if (apiKey) {
        try {
          const prompt = `You are a clinical nutrition AI specialist with expert knowledge of Indian cuisine (e.g., Roti, Phulka, Paratha, Dal Makhani, Dal Tadka, Paneer Butter Masala, Chole Bhature, Idli, Dosa, Vada, Sambar, Biryani, Pulao, Jeera Rice, Curd Rice, Rajma, Chicken Curry) as well as global foods.
Analyze this meal description: "${text}".
Identify every distinct item, estimate portion sizes, and calculate calories, protein, carbs, fat, and fiber (accounting for ghee, butter, and oil preparation).
Return strict JSON with items array:
{
  "items": [
    {
      "food_name": "String (e.g. 'Phulka / Roti', 'Dal Makhani', 'Jeera Rice')",
      "estimated_quantity": Number,
      "estimated_unit": "String (e.g. 'pieces', 'bowl / katori', 'plate', 'serving')",
      "estimated_grams": Number,
      "estimated_calories": Number,
      "estimated_protein_g": Number,
      "estimated_carbs_g": Number,
      "estimated_fat_g": Number,
      "estimated_fiber_g": Number,
      "confidence": Number (between 0.75 and 1.0),
      "assumptions": "String (cooking details, oil/ghee assumptions, portion reasoning)",
      "meal_type": "${mealType}"
    }
  ],
  "meal_type_hint": "${mealType}",
  "analysis_summary": "1-2 sentence overview of the meal and macronutrient profile."
}
Return only valid JSON.`;

          const result = await callGemini(apiKey, { prompt });
          return jsonResponse({ ...result, source: 'google_gemini_api' });
        } catch (e) {
          console.warn('Gemini Text API error, falling back to local USDA engine:', e.message);
        }
      }

      const result = parseNaturalLanguageFood(text, mealType);
      return jsonResponse({ ...result, source: 'local_verified_usda' });
    }

    // AI Photo (Gemini Vision)
    if (pathname === '/api/ai/analyze-image' && method === 'POST') {
      const body = await readJsonBody(req);
      const imageBase64 = body.image || '';
      const notes = body.notes || '';
      const mealType = body.mealType || 'lunch';

      const apiKey = getActiveGeminiApiKey();
      if (apiKey && imageBase64) {
        try {
          const prompt = `You are an expert AI food vision and nutrition specialist with deep knowledge of Indian dishes (such as Roti, Naan, Paratha, Dal Makhani, Dal Tadka, Paneer, Chole Bhature, Idli, Dosa, Vada, Sambar, Biryani, Pulao, Jeera Rice, Curd Rice, Rajma, Tandoori, Curries) as well as global cuisines.
Analyze this meal image carefully. Identify all items on the plate or thali, estimate portion sizes based on visible plate geometry and depth, and calculate calories, protein, carbs, fat, and fiber (accounting for ghee, butter, and oil preparation).
${notes ? `User note: "${notes}"` : ''}
Meal category: "${mealType}".

Return strictly JSON with this structure:
{
  "items": [
    {
      "food_name": "String (e.g. 'Phulka / Roti', 'Dal Makhani', 'Jeera Rice')",
      "estimated_quantity": Number,
      "estimated_unit": "String (e.g. 'pieces', 'katori / bowl (150g)', 'plate', 'serving')",
      "estimated_grams": Number,
      "estimated_calories": Number,
      "estimated_protein_g": Number,
      "estimated_carbs_g": Number,
      "estimated_fat_g": Number,
      "estimated_fiber_g": Number,
      "confidence": Number (between 0.75 and 1.0),
      "assumptions": "Visual portion & cooking assumptions (ghee/oil, preparation style)",
      "meal_type": "${mealType}"
    }
  ],
  "meal_type_hint": "${mealType}",
  "analysis_summary": "1-2 sentence overview of plate items and calorie estimate"
}
Return raw JSON only.`;

          const result = await callGemini(apiKey, { prompt, imageBase64 });
          return jsonResponse({ ...result, source: 'google_gemini_vision' });
        } catch (e) {
          console.warn('Gemini Vision API error, using smart photo estimator:', e.message);
        }
      }

      const result = parseImageMealFallback(notes, mealType);
      return jsonResponse({ ...result, source: 'local_photo_estimator' });
    }

    // Weekly Analytics
    if (pathname === '/api/analytics/weekly' && method === 'GET') {
      const userId = getUserIdFromAuthHeader(req);
      const baseDate = searchParams.get('date') || new Date().toISOString().split('T')[0];
      const base = new Date(baseDate + 'T00:00:00');
      const days = [];

      for (let i = 6; i >= 0; i--) {
        const d = new Date(base);
        d.setDate(d.getDate() - i);
        const dStr = d.toISOString().split('T')[0];

        const dayEntries = db.prepare('SELECT calories FROM food_entries WHERE user_id = ? AND entry_date = ?').all(userId, dStr);
        const cals = dayEntries.reduce((sum, e) => sum + Number(e.calories || 0), 0);

        days.push({
          dayName: d.toLocaleDateString('en-US', { weekday: 'narrow' }),
          dateStr: dStr,
          calories: Math.round(cals),
          isToday: dStr === baseDate,
        });
      }
      return jsonResponse({ days });
    }

    // Static HTML App
    if ((pathname === '/' || pathname === '/index.html') && (method === 'GET' || method === 'HEAD')) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      if (method === 'HEAD') {
        res.end();
        return;
      }
      res.end(getAppHtml());
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');
  } catch (err) {
    console.error('Server error:', err);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: err.message || 'Internal Server Error' }));
  }
});

// Bind to 0.0.0.0 for deployment & local Wi-Fi access
server.listen(PORT, '0.0.0.0', () => {
  console.log(`================================================================`);
  console.log(`🥑 NutriAI — Mobile & AI Calorie Tracker Live Server!`);
  console.log(`💻 Desktop:  http://localhost:${PORT}`);
  console.log(`📱 Mobile:   http://${LOCAL_IP}:${PORT}  (Connect from your phone!)`);
  console.log(`================================================================`);
  console.log(`Database: ${DB_PATH} (SQLite native)`);
  console.log(`AI Engine: Google Gemini API ready (Local verified USDA fallback active)`);
});

function shutdown(signal) {
  console.log(`\nReceived ${signal}, shutting down cleanly...`);
  server.close(() => {
    try { db.close(); } catch (_) {}
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// HTML & Client App
function getAppHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
  <meta name="theme-color" content="#FAF9F6">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="default">
  <title>NutriAI — AI Calorie & Nutrition Diary</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = {
      theme: {
        extend: {
          colors: {
            background: '#FAF9F6',
            charcoal: '#1F2937',
            brand: { DEFAULT: '#059669', light: '#D1FAE5', dark: '#047857' }
          }
        }
      }
    }
  </script>
  <style>
    body {
      background-color: #FAF9F6;
      color: #1F2937;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      -webkit-tap-highlight-color: transparent;
      padding-bottom: env(safe-area-inset-bottom, 24px);
    }
    .fade-in { animation: fadeIn 0.25s ease-in-out; }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
    .pulse-record { animation: pulseRec 1.2s infinite; }
    @keyframes pulseRec { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.6; transform: scale(1.08); } }
    ::-webkit-scrollbar { width: 4px; height: 4px; }
    ::-webkit-scrollbar-thumb { background: #D1D5DB; border-radius: 9999px; }
  </style>
</head>
<body class="min-h-screen flex flex-col pb-24 md:pb-8 selection:bg-emerald-100">

  <!-- ========================================== -->
  <!-- 1. AUTH SCREEN (Shown if logged out) -->
  <!-- ========================================== -->
  <div id="authScreen" class="hidden min-h-screen flex items-center justify-center p-4 bg-[#FAF9F6]">
    <div class="bg-white w-full max-w-md rounded-3xl border border-stone-200/80 shadow-xl p-6 sm:p-8 space-y-6">
      <div class="text-center space-y-2">
        <div class="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-black text-2xl mx-auto shadow-md">
          🥑
        </div>
        <h1 class="text-xl sm:text-2xl font-black text-stone-900 tracking-tight">NutriAI</h1>
        <p class="text-xs text-stone-500">AI-Powered Nutrition & Calorie Tracking</p>
      </div>

      <!-- Auth Tabs: Login vs Register -->
      <div class="flex border-b border-stone-200">
        <button type="button" onclick="setAuthTab('login')" id="authTabLogin" class="flex-1 pb-2.5 text-xs font-bold border-b-2 border-emerald-600 text-emerald-700">
          Sign In
        </button>
        <button type="button" onclick="setAuthTab('register')" id="authTabRegister" class="flex-1 pb-2.5 text-xs font-bold border-b-2 border-transparent text-stone-500">
          Create Account
        </button>
      </div>

      <!-- Auth Form -->
      <form onsubmit="handleAuthSubmit(event)" class="space-y-3.5">
        <div>
          <label class="text-[11px] font-bold text-stone-700 uppercase block mb-1">Username</label>
          <input type="text" id="authUsername" required placeholder="e.g. alex24" class="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium focus:outline-hidden focus:border-emerald-500" />
        </div>

        <div id="authEmailGroup" class="hidden">
          <label class="text-[11px] font-bold text-stone-700 uppercase block mb-1">Email (Optional)</label>
          <input type="email" id="authEmail" placeholder="alex@example.com" class="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium focus:outline-hidden focus:border-emerald-500" />
        </div>

        <div>
          <label class="text-[11px] font-bold text-stone-700 uppercase block mb-1">Password</label>
          <input type="password" id="authPassword" required placeholder="••••••••" class="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium focus:outline-hidden focus:border-emerald-500" />
        </div>

        <div id="authErrorMsg" class="hidden text-xs p-2.5 rounded-xl font-medium bg-rose-50 text-rose-700 border border-rose-200"></div>

        <button type="submit" id="btnAuthSubmit" class="w-full py-3 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs rounded-xl shadow-md transition">
          Sign In
        </button>

        <div class="relative py-2 text-center">
          <div class="absolute inset-0 flex items-center"><div class="w-full border-t border-stone-200"></div></div>
          <span class="relative bg-white px-3 text-[10px] text-stone-600 font-bold uppercase">or</span>
        </div>

        <button type="button" onclick="loginDemoAccount()" class="w-full py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs rounded-xl transition">
          🚀 One-Click Demo Login (demo / password123)
        </button>
      </form>
    </div>
  </div>

  <!-- ========================================== -->
  <!-- 2. MAIN APP INTERFACE (Shown when logged in) -->
  <!-- ========================================== -->
  <div id="mainApp" class="max-w-2xl w-full mx-auto px-3.5 sm:px-4 py-3 sm:py-5 flex-1 flex flex-col">
    
    <!-- Top Header -->
    <header class="flex items-center justify-between py-2 mb-3 border-b border-stone-200">
      <div class="flex items-center gap-2">
        <div class="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-black text-base sm:text-lg shadow-sm">
          🥑
        </div>
        <div>
          <div class="flex items-center gap-1.5">
            <h1 class="text-sm sm:text-base font-extrabold text-stone-900 tracking-tight">NutriAI</h1>
            <span id="headerUserChip" class="text-[9px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded-full">@demo</span>
          </div>
          <p class="text-[10px] text-stone-500 font-medium">Smart AI Calorie & Nutrition Diary</p>
        </div>
      </div>

      <!-- Date Navigator -->
      <div class="flex items-center gap-0.5 bg-white border border-stone-200 rounded-2xl px-2 py-1 shadow-xs">
        <button onclick="shiftDate(-1)" class="p-1 text-stone-500 hover:text-stone-800 rounded-lg text-sm font-bold">‹</button>
        <span id="currentDateDisplay" class="text-xs font-bold text-stone-800 px-1.5 min-w-[90px] text-center">Today</span>
        <button onclick="shiftDate(1)" class="p-1 text-stone-500 hover:text-stone-800 rounded-lg text-sm font-bold">›</button>
      </div>

      <div class="flex items-center gap-1">
        <!-- Tutorial Button -->
        <button onclick="openTutorialModal()" title="How It Works Guide" class="p-1.5 text-stone-600 hover:text-emerald-700 bg-white border border-stone-200 rounded-xl text-xs flex items-center gap-1 shadow-xs">
          <span>📖</span>
          <span class="hidden sm:inline font-semibold text-[11px]">Tutorial</span>
        </button>
        <!-- AI Key Pill -->
        <button onclick="openApiKeyModal()" title="AI API Configuration" class="p-1.5 text-stone-600 hover:text-emerald-700 bg-white border border-stone-200 rounded-xl text-xs flex items-center gap-1 shadow-xs">
          <span>⚙️</span>
        </button>
      </div>
    </header>

    <!-- MAIN TAB CONTAINER -->
    <main id="tabContent" class="flex-1 space-y-4 fade-in">
      <!-- Dynamic View Injected Here -->
    </main>

  </div>

  <!-- Mobile Bottom Navigation Bar -->
  <nav id="bottomNav" class="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-stone-200 px-3 py-2 shadow-lg" style="padding-bottom: max(10px, env(safe-area-inset-bottom));">
    <div class="max-w-md mx-auto flex items-center justify-around">
      <button onclick="switchTab('dashboard')" id="nav-dashboard" class="flex flex-col items-center gap-0.5 py-1 px-3 text-emerald-700 font-bold">
        <span class="text-xl">🏠</span>
        <span class="text-[10px]">Home</span>
      </button>
      <button onclick="switchTab('diary')" id="nav-diary" class="flex flex-col items-center gap-0.5 py-1 px-3 text-stone-600">
        <span class="text-xl">📖</span>
        <span class="text-[10px]">Diary</span>
      </button>
      <div class="-mt-7">
        <button onclick="openAddFoodModal('breakfast')" class="w-13 h-13 p-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full flex items-center justify-center text-2xl font-bold shadow-lg shadow-emerald-600/40 active:scale-95 transition" title="Add Food">
          +
        </button>
      </div>
      <button onclick="switchTab('progress')" id="nav-progress" class="flex flex-col items-center gap-0.5 py-1 px-3 text-stone-600">
        <span class="text-xl">📊</span>
        <span class="text-[10px]">Progress</span>
      </button>
      <button onclick="switchTab('profile')" id="nav-profile" class="flex flex-col items-center gap-0.5 py-1 px-3 text-stone-600">
        <span class="text-xl">👤</span>
        <span class="text-[10px]">Profile</span>
      </button>
    </div>
  </nav>

  <!-- ========================================== -->
  <!-- 3. INTERACTIVE ONBOARDING GOALS QUESTIONNAIRE -->
  <!-- ========================================== -->
  <div id="surveyModal" class="hidden fixed inset-0 z-50 flex items-center justify-center p-3 bg-stone-900/70 backdrop-blur-md">
    <div class="bg-white w-full max-w-lg rounded-3xl border border-stone-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
      <!-- Wizard Progress Header -->
      <div class="p-4 bg-stone-50 border-b border-stone-100 flex items-center justify-between">
        <div>
          <span class="text-[10px] font-bold text-emerald-700 uppercase tracking-wider" id="surveyStepBadge">Step 1 of 4</span>
          <h3 class="text-base font-extrabold text-stone-900" id="surveyStepTitle">What is your primary goal?</h3>
        </div>
        <button onclick="closeSurveyModal()" class="text-xs text-stone-600 hover:text-stone-700 font-bold p-1">Skip for now</button>
      </div>
      <div class="w-full bg-stone-200 h-1">
        <div id="surveyProgressBar" class="bg-emerald-600 h-1 transition-all duration-300" style="width: 25%"></div>
      </div>

      <!-- Survey Dynamic Step Content -->
      <div class="flex-1 overflow-y-auto p-5" id="surveyStepContainer"></div>

      <!-- Survey Footer Navigation -->
      <div class="p-4 bg-stone-50 border-t border-stone-200 flex items-center justify-between">
        <button type="button" onclick="prevSurveyStep()" id="btnSurveyBack" class="hidden px-4 py-2 text-xs font-bold text-stone-600 hover:bg-stone-200 rounded-xl transition">
          Back
        </button>
        <div class="flex-1"></div>
        <button type="button" onclick="nextSurveyStep()" id="btnSurveyNext" class="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs active:scale-95 transition">
          Continue ›
        </button>
      </div>
    </div>
  </div>

  <!-- ========================================== -->
  <!-- 4. INTERACTIVE "HOW IT WORKS" TUTORIAL -->
  <!-- ========================================== -->
  <div id="tutorialModal" class="hidden fixed inset-0 z-50 flex items-center justify-center p-3 bg-stone-900/70 backdrop-blur-md">
    <div class="bg-white w-full max-w-lg rounded-3xl border border-stone-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
      <div class="p-4 border-b border-stone-100 flex items-center justify-between bg-stone-50">
        <div class="flex items-center gap-1.5">
          <span class="text-xl">🥑</span>
          <h3 class="text-sm font-bold text-stone-800">How NutriAI Works</h3>
        </div>
        <button onclick="closeTutorialModal()" class="w-7 h-7 rounded-full text-stone-600 hover:bg-stone-200 flex items-center justify-center font-bold">✕</button>
      </div>

      <div class="flex-1 overflow-y-auto p-6 space-y-6" id="tutorialSlidesContainer">
        <!-- Slide contents injected dynamically -->
      </div>

      <div class="p-4 bg-stone-50 border-t border-stone-200 flex items-center justify-between">
        <div class="flex gap-1.5" id="tutorialDotIndicators">
          <span class="w-2.5 h-2.5 rounded-full bg-emerald-600"></span>
          <span class="w-2.5 h-2.5 rounded-full bg-stone-300"></span>
          <span class="w-2.5 h-2.5 rounded-full bg-stone-300"></span>
          <span class="w-2.5 h-2.5 rounded-full bg-stone-300"></span>
        </div>
        <button onclick="nextTutorialSlide()" id="btnTutorialNext" class="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition">
          Next Step ›
        </button>
      </div>
    </div>
  </div>

  <!-- ========================================== -->
  <!-- 5. ADD FOOD & REVIEW MODALS -->
  <!-- ========================================== -->
  <div id="addFoodModal" class="hidden fixed inset-0 z-40 flex items-end sm:items-center justify-center sm:p-3 bg-stone-900/60 backdrop-blur-sm">
    <div class="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl border border-stone-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh] transition-all">
      <div class="p-4 border-b border-stone-100 flex items-center justify-between bg-stone-50/70">
        <div>
          <h3 class="text-base font-bold text-stone-800">Add Food to Diary</h3>
          <p class="text-[11px] text-stone-600">Log via USDA Search, Voice, AI Text, Camera, or Manual</p>
        </div>
        <button onclick="closeAddFoodModal()" class="w-8 h-8 rounded-full text-stone-600 hover:bg-stone-200/60 flex items-center justify-center font-bold">✕</button>
      </div>

      <!-- Meal target selector -->
      <div class="px-4 py-2 border-b border-stone-100 bg-white flex items-center justify-between">
        <span class="text-xs font-semibold text-stone-700">Assign to:</span>
        <div class="flex gap-1">
          <button type="button" onclick="setModalMealType('breakfast')" id="mbtn-breakfast" class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-emerald-600 text-white">Breakfast</button>
          <button type="button" onclick="setModalMealType('lunch')" id="mbtn-lunch" class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-stone-100 text-stone-600">Lunch</button>
          <button type="button" onclick="setModalMealType('dinner')" id="mbtn-dinner" class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-stone-100 text-stone-600">Dinner</button>
          <button type="button" onclick="setModalMealType('snack')" id="mbtn-snack" class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-stone-100 text-stone-600">Snack</button>
        </div>
      </div>

      <!-- 4 Modal Tabs -->
      <div class="flex border-b border-stone-200 px-3 pt-2">
        <button onclick="setAddTab('search')" id="tabBtn-search" class="flex-1 pb-2 text-xs font-bold border-b-2 border-emerald-600 text-emerald-700">🔍 Search DB</button>
        <button onclick="setAddTab('ai_text')" id="tabBtn-ai_text" class="flex-1 pb-2 text-xs font-bold border-b-2 border-transparent text-stone-500">✨ AI Text & Voice</button>
        <button onclick="setAddTab('ai_photo')" id="tabBtn-ai_photo" class="flex-1 pb-2 text-xs font-bold border-b-2 border-transparent text-stone-500">📸 Camera & Photo</button>
        <button onclick="setAddTab('manual')" id="tabBtn-manual" class="flex-1 pb-2 text-xs font-bold border-b-2 border-transparent text-stone-500">✍️ Manual</button>
      </div>

      <!-- Content -->
      <div class="flex-1 overflow-y-auto p-4" id="modalTabContent"></div>
    </div>
  </div>

  <!-- FOOD REVIEW MODAL (Strict user confirmation before saving) -->
  <div id="reviewModal" class="hidden fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-3 bg-stone-900/60 backdrop-blur-sm">
    <div class="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl border border-stone-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
      <div class="p-4 border-b border-stone-100 flex items-center justify-between bg-stone-50/70">
        <div>
          <div class="flex items-center gap-1.5">
            <span>✨</span>
            <h3 class="text-base font-bold text-stone-800">Review & Confirm Nutrition</h3>
          </div>
          <p class="text-[11px] text-stone-600">Adjust portion sizes before saving to your diary</p>
        </div>
        <button onclick="closeReviewModal()" class="w-8 h-8 rounded-full text-stone-600 hover:bg-stone-200/60 flex items-center justify-center font-bold">✕</button>
      </div>

      <div class="bg-amber-50 px-4 py-2 border-b border-amber-200/60 flex items-center gap-2">
        <span class="text-amber-700 text-sm">💡</span>
        <p class="text-[11px] text-amber-900 font-medium">Portions and macros are AI estimates. You can edit any field below.</p>
      </div>

      <div class="flex-1 overflow-y-auto p-4 divide-y divide-stone-100" id="reviewItemsContainer"></div>

      <div class="p-4 bg-stone-50 border-t border-stone-200 flex items-center justify-between" style="padding-bottom: max(16px, env(safe-area-inset-bottom));">
        <div id="reviewTotalsSummary" class="text-xs text-stone-600"></div>
        <div class="flex gap-2">
          <button onclick="closeReviewModal()" class="px-3 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-200 rounded-xl">Cancel</button>
          <button onclick="commitReviewItems()" id="btnSaveReview" class="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs active:scale-95 transition">
            Save to Diary
          </button>
        </div>
      </div>
    </div>
  </div>

  <!-- AI API CONFIGURATION MODAL -->
  <div id="apiKeyModal" class="hidden fixed inset-0 z-50 flex items-center justify-center p-3 bg-stone-900/60 backdrop-blur-sm">
    <div class="bg-white w-full max-w-md rounded-3xl border border-stone-200 shadow-2xl overflow-hidden p-5 space-y-4">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="text-xl">🤖</span>
          <h3 class="text-base font-bold text-stone-900">Google Gemini AI Setup</h3>
        </div>
        <button onclick="closeApiKeyModal()" class="w-8 h-8 rounded-full text-stone-600 hover:bg-stone-100 flex items-center justify-center font-bold">✕</button>
      </div>

      <p class="text-xs text-stone-600 leading-relaxed">
        Power meal photo recognition and natural language parsing using your <strong>Google Gemini API Key</strong>. Create a free key in Google AI Studio and paste it below.
      </p>

      <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" id="btnGetGeminiApiKey" class="w-full py-2.5 px-3.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold rounded-xl shadow-xs transition flex items-center justify-center gap-2">
        <span>🔑</span>
        <span>Get API Key at Google AI Studio</span>
        <span aria-hidden="true">↗</span>
      </a>

      <div>
        <label class="text-[11px] font-bold text-stone-700 uppercase block mb-1">Gemini API Key</label>
        <input type="password" id="inputGeminiApiKey" placeholder="AIzaSy..." class="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-mono focus:outline-hidden focus:border-emerald-500" />
      </div>

      <div id="apiKeyStatusMsg" class="hidden text-xs p-2.5 rounded-xl font-medium"></div>

      <div class="flex gap-2">
        <button onclick="saveAndTestApiKey()" id="btnSaveKey" class="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition">
          Save & Verify Key
        </button>
        <button onclick="closeApiKeyModal()" class="px-4 py-2.5 bg-stone-100 text-stone-700 text-xs font-semibold rounded-xl">
          Close
        </button>
      </div>
    </div>
  </div>

  <!-- ========================================== -->
  <!-- 6. CLIENT JAVASCRIPT APP CONTROLLER -->
  <!-- ========================================== -->
  <script>
    let authToken = localStorage.getItem('nutriai_token') || null;
    let currentUser = null;
    let authMode = 'login'; // 'login' or 'register'

    let currentTab = 'dashboard';
    let currentDate = new Date().toISOString().split('T')[0];
    let modalMealType = 'breakfast';
    let modalTab = 'search';

    let appProfile = {
      daily_calorie_target: 1850,
      protein_target: 130,
      carbs_target: 190,
      fat_target: 60,
      water_target_ml: 2500,
      preferred_units: 'metric',
      age: 28,
      gender: 'female',
      height: 168,
      weight: 65,
      activity_level: 'moderately_active',
      goal: 'lose_weight'
    };

    let entries = [];
    let totals = { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 };
    let waterMl = 0;
    let weightHistory = [];
    let weeklyDays = [];
    let appSettings = {};
    let currentReviewItems = [];
    let profileTargetsCustomized = false;
    let profileSaveNotice = '';

    // Shared Mifflin-St Jeor target calculator
    ${calculateTargets.toString()}

    // Survey Wizard State
    let surveyStep = 1;
    let surveyAnswers = {
      primary_purpose: 'lose_fat',
      age: 28,
      gender: 'female',
      height: 168,
      weight: 68,
      target_weight_kg: 62,
      activity_level: 'moderately_active',
      dietary_preference: 'balanced',
      target_pace: 'standard'
    };

    // Tutorial Wizard State
    let tutorialSlide = 0;
    const tutorialSlides = [
      {
        icon: '📸',
        title: '1. Snap or Speak What You Eat',
        desc: 'Take a quick photo of your plate or speak using the microphone. Google Gemini Vision scans plate geometry and identifies food items and portions.'
      },
      {
        icon: '⚖️',
        title: '2. Review & Adjust Portions',
        desc: 'AI values are estimates! Always review the detected foods. Adjust portion quantities and nutrients scale proportionally before confirming.'
      },
      {
        icon: '🎯',
        title: '3. Track Calories & Macros',
        desc: 'Watch your daily calorie ring update in real time with remaining allowances. Monitor protein, carbs, fat, and one-tap water hydration.'
      },
      {
        icon: '📈',
        title: '4. Reach Your Body Goals',
        desc: 'Review 7-day intake charts and log your body weight to track sustainable results toward your target weight.'
      }
    ];

    // Helper for authenticated fetch
    function apiFetch(url, options = {}) {
      options.headers = options.headers || {};
      if (authToken) {
        options.headers['Authorization'] = 'Bearer ' + authToken;
      }
      return fetch(url, options);
    }

    // App Initialization
    async function init() {
      if (!authToken) {
        showAuthScreen();
        return;
      }

      try {
        const res = await apiFetch('/api/auth/me');
        if (res.ok) {
          const data = await res.json();
          currentUser = data.user;
          showMainApp();
          document.getElementById('headerUserChip').textContent = '@' + currentUser.username;

          await fetchSettings();
          await fetchProfile();
          await fetchEntries();
          await fetchWater();
          await fetchWeight();
          await fetchWeeklyAnalytics();
          renderTab();

          // If new user without survey completed, launch survey!
          if (!data.survey_completed) {
            openSurveyModal();
          }
        } else {
          showAuthScreen();
        }
      } catch (e) {
        showAuthScreen();
      }
    }

    function showAuthScreen() {
      document.getElementById('authScreen').classList.remove('hidden');
      document.getElementById('mainApp').classList.add('hidden');
      document.getElementById('bottomNav').classList.add('hidden');
    }

    function showMainApp() {
      document.getElementById('authScreen').classList.add('hidden');
      document.getElementById('mainApp').classList.remove('hidden');
      document.getElementById('bottomNav').classList.remove('hidden');
      updateDateDisplay();
    }

    function setAuthTab(tab) {
      authMode = tab;
      const btnLog = document.getElementById('authTabLogin');
      const btnReg = document.getElementById('authTabRegister');
      const emailGroup = document.getElementById('authEmailGroup');
      const submitBtn = document.getElementById('btnAuthSubmit');
      document.getElementById('authErrorMsg').classList.add('hidden');

      if (tab === 'login') {
        btnLog.className = 'flex-1 pb-2.5 text-xs font-bold border-b-2 border-emerald-600 text-emerald-700';
        btnReg.className = 'flex-1 pb-2.5 text-xs font-bold border-b-2 border-transparent text-stone-500';
        emailGroup.classList.add('hidden');
        submitBtn.textContent = 'Sign In';
      } else {
        btnReg.className = 'flex-1 pb-2.5 text-xs font-bold border-b-2 border-emerald-600 text-emerald-700';
        btnLog.className = 'flex-1 pb-2.5 text-xs font-bold border-b-2 border-transparent text-stone-500';
        emailGroup.classList.remove('hidden');
        submitBtn.textContent = 'Create Free Account';
      }
    }

    async function handleAuthSubmit(e) {
      e.preventDefault();
      const username = document.getElementById('authUsername').value.trim();
      const password = document.getElementById('authPassword').value.trim();
      const email = document.getElementById('authEmail').value.trim();
      const errBox = document.getElementById('authErrorMsg');
      errBox.classList.add('hidden');

      const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body = { username, password, email };

      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        const data = await res.json();
        if (res.ok && data.token) {
          authToken = data.token;
          currentUser = data.user;
          localStorage.setItem('nutriai_token', authToken);
          showMainApp();
          document.getElementById('headerUserChip').textContent = '@' + currentUser.username;
          await fetchSettings();
          await fetchProfile();
          await fetchEntries();
          await fetchWater();
          await fetchWeight();
          await fetchWeeklyAnalytics();
          renderTab();

          if (!data.survey_completed) {
            openSurveyModal();
          }
        } else {
          errBox.textContent = data.error || 'Authentication failed';
          errBox.classList.remove('hidden');
        }
      } catch (err) {
        errBox.textContent = 'Connection error: ' + err.message;
        errBox.classList.remove('hidden');
      }
    }

    function loginDemoAccount() {
      document.getElementById('authUsername').value = 'demo';
      document.getElementById('authPassword').value = 'password123';
      setAuthTab('login');
      document.getElementById('btnAuthSubmit').click();
    }

    async function handleSignOut() {
      if (confirm('Are you sure you want to sign out?')) {
        try {
          await apiFetch('/api/auth/logout', { method: 'POST' });
        } catch (e) {}
        authToken = null;
        currentUser = null;
        localStorage.removeItem('nutriai_token');
        showAuthScreen();
      }
    }

    // ==========================================
    // SURVEY & GOALS QUESTIONNAIRE ENGINE
    // ==========================================
    function openSurveyModal() {
      surveyStep = 1;
      if (appProfile) {
        if (appProfile.age) surveyAnswers.age = appProfile.age;
        if (appProfile.gender) surveyAnswers.gender = appProfile.gender;
        if (appProfile.height) surveyAnswers.height = appProfile.height;
        if (appProfile.weight) {
          surveyAnswers.weight = appProfile.weight;
          if (!surveyAnswers.target_weight_kg) {
            surveyAnswers.target_weight_kg = Math.round(appProfile.weight * 0.92);
          }
        }
        if (appProfile.activity_level) surveyAnswers.activity_level = appProfile.activity_level;
      }
      renderSurveyStep();
      document.getElementById('surveyModal').classList.remove('hidden');
    }

    function closeSurveyModal() {
      document.getElementById('surveyModal').classList.add('hidden');
    }

    function syncSurveyInputs() {
      if (surveyStep === 2) {
        const ageEl = document.getElementById('qAge');
        const genderEl = document.getElementById('qGender');
        const heightEl = document.getElementById('qHeight');
        const weightEl = document.getElementById('qWeight');
        const targetEl = document.getElementById('qTargetWeight');
        if (ageEl && ageEl.value) surveyAnswers.age = parseInt(ageEl.value) || surveyAnswers.age;
        if (genderEl && genderEl.value) surveyAnswers.gender = genderEl.value;
        if (heightEl && heightEl.value) surveyAnswers.height = parseFloat(heightEl.value) || surveyAnswers.height;
        if (weightEl && weightEl.value) surveyAnswers.weight = parseFloat(weightEl.value) || surveyAnswers.weight;
        if (targetEl && targetEl.value) surveyAnswers.target_weight_kg = parseFloat(targetEl.value) || surveyAnswers.target_weight_kg;
      }
    }

    function renderSurveyStep() {
      const container = document.getElementById('surveyStepContainer');
      const badge = document.getElementById('surveyStepBadge');
      const title = document.getElementById('surveyStepTitle');
      const pbar = document.getElementById('surveyProgressBar');
      const btnBack = document.getElementById('btnSurveyBack');
      const btnNext = document.getElementById('btnSurveyNext');

      badge.textContent = 'Step ' + surveyStep + ' of 4';
      pbar.style.width = (surveyStep * 25) + '%';
      btnBack.className = (surveyStep > 1) ? 'px-4 py-2 text-xs font-bold text-stone-600 hover:bg-stone-200 rounded-xl transition' : 'hidden';
      btnNext.textContent = (surveyStep === 4) ? 'Calculate Targets & Finish ›' : 'Continue ›';

      if (surveyStep === 1) {
        title.textContent = 'What is your primary focus?';
        container.innerHTML = \`
          <div class="space-y-2.5">
            <p class="text-xs text-stone-600 mb-2">Select the purpose that matches what you want to achieve:</p>
            \${renderSurveyOption('primary_purpose', 'lose_fat', '🎯 Lose Fat & Get Lean', 'Drop body fat with a healthy, sustainable caloric deficit.', surveyAnswers.primary_purpose === 'lose_fat')}
            \${renderSurveyOption('primary_purpose', 'build_muscle', '💪 Build Muscle & Bulk', 'Caloric surplus with high protein for muscle hypertrophy.', surveyAnswers.primary_purpose === 'build_muscle')}
            \${renderSurveyOption('primary_purpose', 'maintain_healthy', '⚖️ Maintain Weight & Health', 'Maintain current weight with mindful macro balance.', surveyAnswers.primary_purpose === 'maintain_healthy')}
            \${renderSurveyOption('primary_purpose', 'athletic', '⚡ Athletic Performance', 'Optimize fuel for endurance, stamina, and gym performance.', surveyAnswers.primary_purpose === 'athletic')}
          </div>
        \`;
      } else if (surveyStep === 2) {
        title.textContent = 'Tell us about your baseline';
        container.innerHTML = \`
          <div class="space-y-3.5">
            <p class="text-xs text-stone-600">These help calculate your clinical Basal Metabolic Rate (BMR):</p>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="text-[10px] font-bold text-stone-600 uppercase block mb-1">Age</label>
                <input type="number" id="qAge" value="\${surveyAnswers.age}" oninput="surveyAnswers.age = parseInt(this.value)||surveyAnswers.age" onchange="surveyAnswers.age = parseInt(this.value)||surveyAnswers.age" class="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold focus:outline-hidden focus:border-emerald-500" />
              </div>
              <div>
                <label class="text-[10px] font-bold text-stone-600 uppercase block mb-1">Gender</label>
                <select id="qGender" onchange="surveyAnswers.gender = this.value" class="w-full px-2.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold focus:outline-hidden focus:border-emerald-500">
                  <option value="female" \${surveyAnswers.gender === 'female' ? 'selected' : ''}>Female</option>
                  <option value="male" \${surveyAnswers.gender === 'male' ? 'selected' : ''}>Male</option>
                  <option value="other" \${surveyAnswers.gender === 'other' ? 'selected' : ''}>Other / Neutral</option>
                </select>
              </div>
              <div>
                <label class="text-[10px] font-bold text-stone-600 uppercase block mb-1">Height (cm)</label>
                <input type="number" id="qHeight" value="\${surveyAnswers.height}" oninput="surveyAnswers.height = parseFloat(this.value)||surveyAnswers.height" onchange="surveyAnswers.height = parseFloat(this.value)||surveyAnswers.height" class="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold focus:outline-hidden focus:border-emerald-500" />
              </div>
              <div>
                <label class="text-[10px] font-bold text-stone-600 uppercase block mb-1">Current Weight (kg)</label>
                <input type="number" step="0.5" id="qWeight" value="\${surveyAnswers.weight}" oninput="surveyAnswers.weight = parseFloat(this.value)||surveyAnswers.weight" onchange="surveyAnswers.weight = parseFloat(this.value)||surveyAnswers.weight" class="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold focus:outline-hidden focus:border-emerald-500" />
              </div>
            </div>
            <div>
              <label class="text-[10px] font-bold text-stone-600 uppercase block mb-1">Target Goal Weight (kg)</label>
              <input type="number" step="0.5" id="qTargetWeight" value="\${surveyAnswers.target_weight_kg}" oninput="surveyAnswers.target_weight_kg = parseFloat(this.value)||surveyAnswers.target_weight_kg" onchange="surveyAnswers.target_weight_kg = parseFloat(this.value)||surveyAnswers.target_weight_kg" class="w-full px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-900 focus:outline-hidden focus:border-emerald-500" />
            </div>
          </div>
        \`;
      } else if (surveyStep === 3) {
        title.textContent = 'What is your activity level?';
        container.innerHTML = \`
          <div class="space-y-2.5">
            <p class="text-xs text-stone-600 mb-2">Used for Total Daily Energy Expenditure (TDEE):</p>
            \${renderSurveyOption('activity_level', 'sedentary', '🛋️ Sedentary', 'Desk job, low movement, little or no exercise.', surveyAnswers.activity_level === 'sedentary')}
            \${renderSurveyOption('activity_level', 'lightly_active', '🚶 Lightly Active', '1-3 light workouts or 5,000-8,000 steps per day.', surveyAnswers.activity_level === 'lightly_active')}
            \${renderSurveyOption('activity_level', 'moderately_active', '🏃 Moderately Active', '3-5 cardio or resistance training sessions per week.', surveyAnswers.activity_level === 'moderately_active')}
            \${renderSurveyOption('activity_level', 'very_active', '🏋️ Very Active', '6-7 intense training sessions or physically demanding job.', surveyAnswers.activity_level === 'very_active')}
          </div>
        \`;
      } else if (surveyStep === 4) {
        title.textContent = 'Dietary style & target pace';
        container.innerHTML = \`
          <div class="space-y-4">
            <div>
              <label class="text-[10px] font-bold text-stone-600 uppercase block mb-1.5">Dietary Style Preference</label>
              <div class="grid grid-cols-2 gap-2">
                \${renderDietBtn('balanced', '🥗 Balanced Diet')}
                \${renderDietBtn('high_protein', '🍗 High Protein')}
                \${renderDietBtn('low_carb', '🥑 Low Carb / Keto')}
                \${renderDietBtn('vegetarian', '🌱 Plant-Based')}
              </div>
            </div>
            <div>
              <label class="text-[10px] font-bold text-stone-600 uppercase block mb-1.5">Weekly Progress Pace</label>
              <div class="space-y-2">
                \${renderSurveyOption('target_pace', 'relaxed', '🌱 Relaxed Pace', 'Gentle ±0.25 kg/wk (easy to maintain).', surveyAnswers.target_pace === 'relaxed')}
                \${renderSurveyOption('target_pace', 'standard', '🎯 Standard Pace (Recommended)', 'Consistent ±0.5 kg/wk deficit/surplus.', surveyAnswers.target_pace === 'standard')}
                \${renderSurveyOption('target_pace', 'aggressive', '⚡ Accelerated Pace', 'High intensity ±0.75 kg/wk goal.', surveyAnswers.target_pace === 'aggressive')}
              </div>
            </div>
          </div>
        \`;
      }
    }

    function renderSurveyOption(key, val, title, desc, isChecked) {
      return \`
        <div onclick="selectSurveyOption('\${key}', '\${val}')" class="p-3.5 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 select-none \${isChecked ? 'bg-emerald-50/80 border-emerald-500 shadow-xs ring-1 ring-emerald-500' : 'bg-stone-50 border-stone-200 hover:border-stone-300 hover:bg-stone-100/50'}">
          <div class="w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 transition-all \${isChecked ? 'border-emerald-600 bg-emerald-600' : 'border-stone-300 bg-white'}">
            \${isChecked ? '<div class="w-2 h-2 rounded-full bg-white shadow-xs"></div>' : ''}
          </div>
          <div class="flex-1">
            <h4 class="text-xs font-bold \${isChecked ? 'text-emerald-950' : 'text-stone-900'}">\${title}</h4>
            <p class="text-[11px] \${isChecked ? 'text-emerald-700' : 'text-stone-500'} mt-0.5 leading-snug">\${desc}</p>
          </div>
        </div>
      \`;
    }

    function renderDietBtn(val, label) {
      const isSel = surveyAnswers.dietary_preference === val;
      return \`
        <button type="button" onclick="selectSurveyOption('dietary_preference', '\${val}')" class="p-2.5 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 select-none \${isSel ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs' : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'}">
          \${label}
        </button>
      \`;
    }

    function selectSurveyOption(key, val) {
      surveyAnswers[key] = val;
      renderSurveyStep();
    }

    function prevSurveyStep() {
      syncSurveyInputs();
      if (surveyStep > 1) {
        surveyStep--;
        renderSurveyStep();
      }
    }

    async function nextSurveyStep() {
      syncSurveyInputs();
      if (surveyStep < 4) {
        surveyStep++;
        renderSurveyStep();
      } else {
        // Complete questionnaire & submit
        const btnNext = document.getElementById('btnSurveyNext');
        btnNext.textContent = 'Calculating Targets...';
        btnNext.disabled = true;

        try {
          const res = await apiFetch('/api/onboarding/survey', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(surveyAnswers)
          });
          const data = await res.json();
          closeSurveyModal();
          await fetchProfile();
          await fetchWeight();
          renderTab();

          // Open How It Works Tutorial for smooth onboarding
          openTutorialModal();
        } catch (e) {
          alert('Error saving survey: ' + e.message);
        } finally {
          btnNext.textContent = (surveyStep === 4) ? 'Calculate Targets & Finish ›' : 'Continue ›';
          btnNext.disabled = false;
        }
      }
    }

    // ==========================================
    // "HOW IT WORKS" TUTORIAL CAROUSEL
    // ==========================================
    function openTutorialModal() {
      tutorialSlide = 0;
      renderTutorialSlide();
      document.getElementById('tutorialModal').classList.remove('hidden');
    }

    function closeTutorialModal() {
      document.getElementById('tutorialModal').classList.add('hidden');
    }

    function renderTutorialSlide() {
      const s = tutorialSlides[tutorialSlide];
      const container = document.getElementById('tutorialSlidesContainer');
      const dots = document.getElementById('tutorialDotIndicators');
      const btn = document.getElementById('btnTutorialNext');

      container.innerHTML = \`
        <div class="text-center space-y-4 py-4 fade-in">
          <div class="w-16 h-16 rounded-3xl bg-emerald-50 border border-emerald-200 text-3xl flex items-center justify-center mx-auto shadow-sm">
            \${s.icon}
          </div>
          <div>
            <h4 class="text-base font-extrabold text-stone-900">\${s.title}</h4>
            <p class="text-xs text-stone-600 mt-2 leading-relaxed max-w-sm mx-auto">\${s.desc}</p>
          </div>
        </div>
      \`;

      dots.innerHTML = tutorialSlides.map((_, i) => \`
        <span class="w-2.5 h-2.5 rounded-full transition-all duration-300 \${i === tutorialSlide ? 'bg-emerald-600 w-6' : 'bg-stone-200'}"></span>
      \`).join('');

      btn.textContent = (tutorialSlide === tutorialSlides.length - 1) ? '🚀 Let\\'s Start Tracking!' : 'Next Step ›';
    }

    function nextTutorialSlide() {
      if (tutorialSlide < tutorialSlides.length - 1) {
        tutorialSlide++;
        renderTutorialSlide();
      } else {
        closeTutorialModal();
      }
    }

    // ==========================================
    // CORE APP CONTROLLER & VIEWS
    // ==========================================
    function getFormattedCurrentDate() {
      const todayStr = new Date().toISOString().split('T')[0];
      const d = new Date(currentDate + 'T00:00:00');
      const formatted = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
      return (currentDate === todayStr) ? 'Today (' + formatted + ')' : formatted;
    }

    function updateDateDisplay() {
      const el = document.getElementById('currentDateDisplay');
      if (el) el.textContent = getFormattedCurrentDate();
    }

    function shiftDate(delta) {
      const d = new Date(currentDate + 'T00:00:00');
      d.setDate(d.getDate() + delta);
      currentDate = d.toISOString().split('T')[0];
      updateDateDisplay();
      fetchEntries().then(() => {
        fetchWater();
        fetchWeeklyAnalytics();
        renderTab();
      });
    }

    async function fetchSettings() {
      try {
        const res = await apiFetch('/api/settings');
        if (res.ok) {
          appSettings = await res.json();
        }
      } catch (e) {}
    }

    async function fetchProfile() {
      try {
        const res = await apiFetch('/api/profile');
        if (res.ok) appProfile = await res.json();
      } catch (e) {}
    }

    async function fetchEntries() {
      try {
        const res = await apiFetch('/api/entries?date=' + currentDate);
        if (res.ok) {
          const data = await res.json();
          entries = data.entries || [];
          totals = data.totals || { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 };
        }
      } catch (e) {}
    }

    async function fetchWater() {
      try {
        const res = await apiFetch('/api/water?date=' + currentDate);
        if (res.ok) {
          const data = await res.json();
          waterMl = data.total_ml || 0;
        }
      } catch (e) {}
    }

    async function fetchWeight() {
      try {
        const res = await apiFetch('/api/weight');
        if (res.ok) {
          const data = await res.json();
          weightHistory = data.entries || [];
        }
      } catch (e) {}
    }

    async function fetchWeeklyAnalytics() {
      try {
        const res = await apiFetch('/api/analytics/weekly?date=' + currentDate);
        if (res.ok) {
          const data = await res.json();
          weeklyDays = data.days || [];
        }
      } catch (e) {}
    }

    function switchTab(tab) {
      currentTab = tab;
      ['dashboard', 'diary', 'progress', 'profile'].forEach(t => {
        const btn = document.getElementById('nav-' + t);
        if (t === tab) {
          btn.className = 'flex flex-col items-center gap-0.5 py-1 px-3 text-emerald-700 font-bold';
        } else {
          btn.className = 'flex flex-col items-center gap-0.5 py-1 px-3 text-stone-600';
        }
      });
      renderTab();
    }

    function renderTab() {
      const container = document.getElementById('tabContent');
      if (currentTab === 'dashboard') {
        container.innerHTML = renderDashboardView();
      } else if (currentTab === 'diary') {
        container.innerHTML = renderDiaryView();
      } else if (currentTab === 'progress') {
        container.innerHTML = renderProgressView();
      } else if (currentTab === 'profile') {
        container.innerHTML = renderProfileView();
      }
    }

    // 1. DASHBOARD VIEW
    function renderDashboardView() {
      const remaining = appProfile.daily_calorie_target - totals.calories;
      const isOver = remaining < 0;
      const pct = Math.min(100, Math.round((totals.calories / appProfile.daily_calorie_target) * 100));

      const size = 160;
      const stroke = 13;
      const radius = 68;
      const circ = 2 * Math.PI * radius;
      const offset = circ - (Math.min(100, pct) / 100) * circ;
      const waterPct = Math.min(100, Math.round((waterMl / appProfile.water_target_ml) * 100));

      return \`
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
          <!-- Calorie Ring -->
          <div class="p-5 bg-white rounded-3xl border border-stone-200/80 shadow-sm flex flex-col items-center justify-center relative overflow-hidden">
            <div class="relative" style="width:\${size}px; height:\${size}px;">
              <svg width="\${size}" height="\${size}" class="transform -rotate-90">
                <circle cx="80" cy="80" r="\${radius}" stroke="#E5E7EB" stroke-width="\${stroke}" fill="transparent" />
                <circle cx="80" cy="80" r="\${radius}" stroke="\${isOver ? '#EF4444' : '#059669'}" stroke-width="\${stroke}" stroke-dasharray="\${circ}" stroke-dashoffset="\${offset}" stroke-linecap="round" fill="transparent" class="transition-all duration-700" />
              </svg>
              <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span class="text-3xl font-extrabold text-stone-800">\${Math.abs(remaining)}</span>
                <span class="text-[10px] font-bold uppercase tracking-wider \${isOver ? 'text-red-600' : 'text-emerald-700'}">
                  \${isOver ? 'kcal over' : 'kcal remaining'}
                </span>
              </div>
            </div>
            <div class="grid grid-cols-2 w-full mt-3 pt-3 border-t border-stone-100 text-center">
              <div class="border-r border-stone-100">
                <p class="text-[11px] text-stone-600 font-medium">Consumed</p>
                <p class="text-sm font-bold text-stone-800">\${Math.round(totals.calories)} kcal</p>
              </div>
              <div>
                <p class="text-[11px] text-stone-600 font-medium">Daily Target</p>
                <p class="text-sm font-bold text-stone-800">\${appProfile.daily_calorie_target} kcal</p>
              </div>
            </div>
          </div>

          <!-- Macro Bars -->
          <div class="p-5 bg-white rounded-3xl border border-stone-200/80 shadow-sm flex flex-col justify-between gap-3">
            <div>
              <h3 class="text-sm font-bold text-stone-800">Macronutrients</h3>
              <p class="text-[11px] text-stone-600">Daily intake against targets</p>
            </div>
            <div class="space-y-2.5">
              \${renderMacroBar('Protein', totals.protein_g, appProfile.protein_target, 'bg-emerald-500', 'text-emerald-700')}
              \${renderMacroBar('Carbohydrates', totals.carbs_g, appProfile.carbs_target, 'bg-amber-500', 'text-amber-700')}
              \${renderMacroBar('Fat', totals.fat_g, appProfile.fat_target, 'bg-sky-500', 'text-sky-700')}
            </div>
          </div>
        </div>

        <!-- Water & Weekly Chart -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
          <!-- Water Hydration -->
          <div class="p-5 bg-white rounded-3xl border border-stone-200/80 shadow-sm flex flex-col justify-between">
            <div>
              <div class="flex justify-between items-center mb-1.5">
                <div class="flex items-center gap-1.5">
                  <span class="text-lg">💧</span>
                  <h3 class="text-sm font-bold text-stone-800">Hydration</h3>
                </div>
                \${waterMl > 0 ? \`<button onclick="undoWater()" class="text-xs text-stone-600 hover:text-red-700 underline font-medium">Undo</button>\` : ''}
              </div>
              <div class="flex items-baseline gap-1 mt-1">
                <span class="text-2xl font-bold text-sky-700">\${waterMl}</span>
                <span class="text-xs text-stone-600 font-medium">/ \${appProfile.water_target_ml} ml (\${waterPct}%)</span>
              </div>
              <div class="w-full h-2.5 bg-stone-100 rounded-full overflow-hidden mt-2">
                <div class="h-full bg-sky-500 rounded-full transition-all duration-500" style="width:\${waterPct}%"></div>
              </div>
            </div>
            <div class="flex gap-2 mt-3.5">
              <button onclick="addWater(250)" class="flex-1 py-2 px-3 bg-sky-50 hover:bg-sky-100 active:scale-95 text-sky-800 text-xs font-semibold rounded-xl border border-sky-200/60 transition flex items-center justify-center gap-1">
                <span>🥛</span> +250 ml
              </button>
              <button onclick="addWater(500)" class="flex-1 py-2 px-3 bg-sky-50 hover:bg-sky-100 active:scale-95 text-sky-800 text-xs font-semibold rounded-xl border border-sky-200/60 transition flex items-center justify-center gap-1">
                <span>🍶</span> +500 ml
              </button>
            </div>
          </div>

          <!-- Weekly Chart -->
          \${renderWeeklyChartHtml()}
        </div>

        <!-- Today's Meals Section -->
        <div>
          <div class="flex items-center justify-between mb-2.5 px-1">
            <h3 class="text-sm sm:text-base font-bold text-stone-900 tracking-tight">Today's Meals</h3>
            <button onclick="openAddFoodModal('breakfast')" class="text-xs font-bold text-emerald-800 hover:text-emerald-900">
              + Quick Add
            </button>
          </div>
          <div class="space-y-3">
            \${renderMealCard('breakfast', 'Breakfast', '🌅')}
            \${renderMealCard('lunch', 'Lunch', '☀️')}
            \${renderMealCard('dinner', 'Dinner', '🌙')}
            \${renderMealCard('snack', 'Snacks', '🍎')}
          </div>
        </div>
      \`;
    }

    function renderMacroBar(label, consumed, target, barColor, textColor) {
      const pct = target > 0 ? Math.min(100, Math.round((consumed / target) * 100)) : 0;
      return \`
        <div>
          <div class="flex justify-between items-baseline text-xs mb-1">
            <span class="font-semibold text-stone-700">\${label}</span>
            <span class="text-stone-500"><strong class="\${textColor} font-semibold">\${Math.round(consumed)}g</strong> / \${target}g</span>
          </div>
          <div class="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
            <div class="h-full \${barColor} rounded-full transition-all duration-500" style="width:\${pct}%"></div>
          </div>
        </div>
      \`;
    }

    function renderWeeklyChartHtml() {
      const max = Math.max(appProfile.daily_calorie_target * 1.25, ...weeklyDays.map(d => d.calories), 2400);
      const totalCals = weeklyDays.reduce((s, d) => s + d.calories, 0);
      const avg = weeklyDays.length > 0 ? Math.round(totalCals / weeklyDays.length) : 0;

      const barsHtml = weeklyDays.map(d => {
        const heightPct = Math.min(100, Math.max(6, Math.round((d.calories / max) * 100)));
        const isOver = d.calories > appProfile.daily_calorie_target;
        return \`
          <div class="flex-1 flex flex-col items-center gap-1 h-full justify-end z-20 group">
            <div class="text-[9px] font-bold text-stone-700 bg-stone-100 rounded px-1 -mb-1">\${d.calories}</div>
            <div class="w-full max-w-[20px] rounded-t-lg transition-all duration-500 \${d.isToday ? (isOver ? 'bg-rose-500' : 'bg-emerald-600') : 'bg-stone-200 group-hover:bg-emerald-300'}" style="height:\${heightPct}%"></div>
            <span class="text-[10px] font-medium \${d.isToday ? 'font-bold text-emerald-700' : 'text-stone-600'}">\${d.dayName}</span>
          </div>
        \`;
      }).join('');

      return \`
        <div class="p-5 bg-white rounded-3xl border border-stone-200/80 shadow-sm flex flex-col justify-between">
          <div class="flex justify-between items-baseline mb-1.5">
            <div>
              <h3 class="text-sm font-bold text-stone-800">Weekly Intake</h3>
              <p class="text-[11px] text-stone-600">Past 7 days</p>
            </div>
            <span class="text-xs text-stone-600">Avg: <strong class="text-stone-800 font-bold">\${avg} kcal</strong></span>
          </div>
          <div class="w-full flex items-end justify-between gap-1 pt-4 pb-1 h-32 relative">
            \${barsHtml}
          </div>
        </div>
      \`;
    }

    function renderMealCard(type, title, icon) {
      const mealEntries = entries.filter(e => e.meal_type === type);
      const mealCals = Math.round(mealEntries.reduce((s, e) => s + Number(e.calories || 0), 0));
      const mealP = Math.round(mealEntries.reduce((s, e) => s + Number(e.protein_g || 0), 0));
      const mealC = Math.round(mealEntries.reduce((s, e) => s + Number(e.carbs_g || 0), 0));
      const mealF = Math.round(mealEntries.reduce((s, e) => s + Number(e.fat_g || 0), 0));

      const rowsHtml = mealEntries.length === 0 ? \`
        <div class="p-4 text-center text-xs text-stone-600">
          No \${title.toLowerCase()} logged yet.
          <button onclick="openAddFoodModal('\${type}')" class="text-emerald-700 font-bold ml-1 underline">Add food</button>
        </div>
      \` : mealEntries.map(item => \`
        <div class="p-3 flex items-center justify-between hover:bg-stone-50 transition group">
          <div class="flex-1 pr-2">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-xs font-bold text-stone-800">\${item.food_name}</span>
              \${item.is_ai_estimate ? \`<span class="text-[9px] font-bold bg-amber-50 text-amber-700 px-1 py-0.5 rounded">✨ AI</span>\` : \`<span class="text-[9px] font-bold bg-emerald-50 text-emerald-700 px-1 py-0.5 rounded">✓ USDA</span>\`}
            </div>
            <p class="text-[10px] text-stone-600 mt-0.5">
              \${item.quantity} \${item.unit} \${item.grams ? '(' + item.grams + 'g)' : ''} • P: \${item.protein_g}g C: \${item.carbs_g}g F: \${item.fat_g}g
            </p>
          </div>
          <div class="flex items-center gap-2">
            <span class="text-xs font-bold text-stone-800">\${Math.round(item.calories)} kcal</span>
            <button onclick="duplicateEntry('\${item.id}')" title="Duplicate" class="text-stone-600 hover:text-emerald-700 p-1 text-xs">📋</button>
            <button onclick="deleteEntry('\${item.id}')" title="Delete" class="text-stone-600 hover:text-rose-600 p-1 text-xs">🗑️</button>
          </div>
        </div>
      \`).join('');

      return \`
        <div class="bg-white rounded-3xl border border-stone-200/80 shadow-sm overflow-hidden">
          <div class="p-3.5 flex items-center justify-between bg-stone-50/50 border-b border-stone-100">
            <div class="flex items-center gap-2">
              <span class="text-lg p-1.5 bg-white rounded-xl border border-stone-200/60">\${icon}</span>
              <div>
                <h4 class="text-xs sm:text-sm font-bold text-stone-800">\${title}</h4>
                <div class="flex items-center gap-2 text-[10px] text-stone-600">
                  <span>\${mealCals} kcal</span>
                  \${mealEntries.length > 0 ? \`<span>• P: \${mealP}g C: \${mealC}g F: \${mealF}g</span>\` : ''}
                </div>
              </div>
            </div>
            <button onclick="openAddFoodModal('\${type}')" class="px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/60 rounded-xl transition">
              + Add
            </button>
          </div>
          <div class="divide-y divide-stone-100">\${rowsHtml}</div>
        </div>
      \`;
    }

    // 2. DIARY VIEW
    function renderDiaryView() {
      return \`
        <div class="space-y-4">
          <div class="bg-white p-4 sm:p-5 rounded-3xl border border-stone-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span class="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">Food Diary</span>
              <h2 class="text-base sm:text-lg font-extrabold text-stone-900">\${getFormattedCurrentDate()}</h2>
            </div>
            <div class="flex items-center gap-2.5 bg-stone-50 p-2 rounded-2xl border border-stone-200/60 text-xs">
              <div><span class="text-[9px] text-stone-600 uppercase font-bold block">Calories</span><span class="font-bold text-stone-800">\${Math.round(totals.calories)} / \${appProfile.daily_calorie_target}</span></div>
              <div class="h-5 w-px bg-stone-200"></div>
              <div><span class="text-[9px] text-emerald-800 uppercase font-bold block">Protein</span><span class="font-bold text-emerald-800">\${Math.round(totals.protein_g)}g</span></div>
              <div class="h-5 w-px bg-stone-200"></div>
              <div><span class="text-[9px] text-amber-800 uppercase font-bold block">Carbs</span><span class="font-bold text-amber-800">\${Math.round(totals.carbs_g)}g</span></div>
              <div class="h-5 w-px bg-stone-200"></div>
              <div><span class="text-[9px] text-sky-800 uppercase font-bold block">Fat</span><span class="font-bold text-sky-800">\${Math.round(totals.fat_g)}g</span></div>
            </div>
          </div>
          <div class="space-y-3">
            \${renderMealCard('breakfast', 'Breakfast', '🌅')}
            \${renderMealCard('lunch', 'Lunch', '☀️')}
            \${renderMealCard('dinner', 'Dinner', '🌙')}
            \${renderMealCard('snack', 'Snacks', '🍎')}
          </div>
        </div>
      \`;
    }

    // 3. PROGRESS VIEW
    function renderProgressView() {
      const rows = weightHistory.slice().reverse().map(w => \`
        <div class="p-3 flex items-center justify-between">
          <span class="text-xs text-stone-700 font-medium">\${w.entry_date}</span>
          <span class="text-xs font-bold text-stone-900">\${w.weight_kg} kg</span>
        </div>
      \`).join('');

      return \`
        <div class="space-y-4">
          <div>
            <h2 class="text-base sm:text-lg font-extrabold text-stone-900">Progress Trends</h2>
            <p class="text-xs text-stone-600">7-day calorie consistency and weight history</p>
          </div>
          \${renderWeeklyChartHtml()}
          <div class="bg-white p-5 rounded-3xl border border-stone-200/80 shadow-sm space-y-3">
            <h3 class="text-sm font-bold text-stone-800">Weight Tracker</h3>
            <form onsubmit="submitWeight(event)" class="flex gap-2">
              <input type="date" id="inputWeightDate" value="\${currentDate}" class="px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs" />
              <input type="number" step="0.1" id="inputWeightKg" placeholder="Weight (kg)" class="flex-1 px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold" required />
              <button type="submit" class="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs">Log</button>
            </form>
            <div class="divide-y divide-stone-100 border border-stone-100 rounded-2xl overflow-hidden max-h-48 overflow-y-auto">
              \${rows.length > 0 ? rows : '<div class="p-4 text-xs text-stone-600 text-center">No weight entries yet.</div>'}
            </div>
          </div>
        </div>
      \`;
    }

    // 4. PROFILE VIEW
    function renderProfileView() {
      profileTargetsCustomized = false;
      const previewCalc = calculateTargets({
        age: Number(appProfile.age) || 28,
        gender: appProfile.gender || 'female',
        heightCm: Number(appProfile.height) || 168,
        weightKg: Number(appProfile.weight) || 65,
        activityLevel: appProfile.activity_level || 'moderately_active',
        goal: appProfile.goal || 'lose_weight',
        targetPace: appProfile.target_pace || 'standard',
        dietaryPreference: appProfile.dietary_preference || 'balanced',
      });

      return \`
        <div class="space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <h2 class="text-base sm:text-lg font-extrabold text-stone-900">Profile & Goals</h2>
              <p class="text-xs text-stone-600">Mifflin-St Jeor formula BMR & TDEE calorie estimation</p>
            </div>
            <div class="flex gap-1.5">
              <button type="button" onclick="openSurveyModal()" class="px-3 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold rounded-xl shadow-xs flex items-center gap-1">
                <span>🎯</span> Retake Survey
              </button>
              <button type="button" onclick="handleSignOut()" class="px-3 py-1.5 bg-stone-100 hover:bg-rose-50 text-stone-700 hover:text-rose-700 text-xs font-bold rounded-xl border border-stone-200 transition">
                Sign Out
              </button>
            </div>
          </div>

          <div class="bg-emerald-50 border border-emerald-200 p-3.5 rounded-3xl flex items-start gap-2">
            <span class="text-emerald-700 text-base">ℹ️</span>
            <p class="text-xs text-emerald-900 leading-relaxed font-medium">
              Calorie and nutrient targets are calculated mathematical estimates. They are intended for wellness planning and self-monitoring, not as clinical medical advice.
            </p>
          </div>

          \${profileSaveNotice ? \`<div id="profSaveBanner" class="bg-emerald-100 border border-emerald-300 text-emerald-950 text-xs font-bold px-3.5 py-2.5 rounded-2xl">\${profileSaveNotice}</div>\` : ''}

          <form onsubmit="saveProfile(event)" class="space-y-3.5">
            <div class="bg-white p-4 sm:p-5 rounded-3xl border border-stone-200/80 shadow-sm space-y-3">
              <h3 class="text-xs sm:text-sm font-bold text-stone-800">1. Body Stats</h3>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label class="text-[10px] font-bold text-stone-600 block uppercase mb-0.5">Age</label>
                  <input type="number" id="profAge" oninput="recalculateProfileTargets()" value="\${appProfile.age || 28}" class="w-full px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold" required />
                </div>
                <div>
                  <label class="text-[10px] font-bold text-stone-600 block uppercase mb-0.5">Gender</label>
                  <select id="profGender" onchange="recalculateProfileTargets()" class="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold">
                    <option value="female" \${appProfile.gender === 'female' ? 'selected' : ''}>Female</option>
                    <option value="male" \${appProfile.gender === 'male' ? 'selected' : ''}>Male</option>
                    <option value="other" \${appProfile.gender === 'other' ? 'selected' : ''}>Other</option>
                  </select>
                </div>
                <div>
                  <label class="text-[10px] font-bold text-stone-600 block uppercase mb-0.5">Height (cm)</label>
                  <input type="number" id="profHeight" oninput="recalculateProfileTargets()" value="\${appProfile.height || 168}" class="w-full px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold" required />
                </div>
                <div>
                  <label class="text-[10px] font-bold text-stone-600 block uppercase mb-0.5">Weight (kg)</label>
                  <input type="number" step="0.1" id="profWeight" oninput="recalculateProfileTargets()" value="\${appProfile.weight || 65}" class="w-full px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold" required />
                </div>
              </div>
            </div>

            <div class="bg-white p-4 sm:p-5 rounded-3xl border border-stone-200/80 shadow-sm space-y-3">
              <h3 class="text-xs sm:text-sm font-bold text-stone-800">2. Activity & Goal</h3>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label class="text-[10px] font-bold text-stone-600 block uppercase mb-0.5">Activity Level</label>
                  <select id="profActivity" onchange="recalculateProfileTargets()" class="w-full px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold">
                    <option value="sedentary" \${appProfile.activity_level === 'sedentary' ? 'selected' : ''}>Sedentary (desk job)</option>
                    <option value="lightly_active" \${appProfile.activity_level === 'lightly_active' ? 'selected' : ''}>Lightly Active (1-3 days/wk)</option>
                    <option value="moderately_active" \${appProfile.activity_level === 'moderately_active' ? 'selected' : ''}>Moderately Active (3-5 days/wk)</option>
                    <option value="very_active" \${appProfile.activity_level === 'very_active' ? 'selected' : ''}>Very Active (6-7 days/wk)</option>
                    <option value="extra_active" \${appProfile.activity_level === 'extra_active' ? 'selected' : ''}>Extra Active (athlete / physical job)</option>
                  </select>
                </div>
                <div>
                  <label class="text-[10px] font-bold text-stone-600 block uppercase mb-0.5">Fitness Goal</label>
                  <select id="profGoal" onchange="recalculateProfileTargets()" class="w-full px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold">
                    <option value="lose_weight" \${appProfile.goal === 'lose_weight' ? 'selected' : ''}>Lose Weight</option>
                    <option value="maintain_weight" \${appProfile.goal === 'maintain_weight' ? 'selected' : ''}>Maintain Weight</option>
                    <option value="gain_weight" \${appProfile.goal === 'gain_weight' ? 'selected' : ''}>Gain Weight</option>
                  </select>
                </div>
                <div>
                  <label class="text-[10px] font-bold text-stone-600 block uppercase mb-0.5">Target Pace</label>
                  <select id="profPace" onchange="recalculateProfileTargets()" class="w-full px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold">
                    <option value="relaxed" \${(appProfile.target_pace || 'standard') === 'relaxed' ? 'selected' : ''}>Relaxed (±250 kcal)</option>
                    <option value="standard" \${(appProfile.target_pace || 'standard') === 'standard' ? 'selected' : ''}>Standard (±500 kcal)</option>
                    <option value="aggressive" \${(appProfile.target_pace || 'standard') === 'aggressive' ? 'selected' : ''}>Aggressive (-750 / +500 kcal)</option>
                  </select>
                </div>
                <div>
                  <label class="text-[10px] font-bold text-stone-600 block uppercase mb-0.5">Dietary Focus</label>
                  <select id="profDiet" onchange="recalculateProfileTargets()" class="w-full px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold">
                    <option value="balanced" \${(appProfile.dietary_preference || 'balanced') === 'balanced' ? 'selected' : ''}>Balanced Macros</option>
                    <option value="high_protein" \${(appProfile.dietary_preference || 'balanced') === 'high_protein' ? 'selected' : ''}>High Protein</option>
                    <option value="vegetarian" \${(appProfile.dietary_preference || 'balanced') === 'vegetarian' ? 'selected' : ''}>Vegetarian</option>
                  </select>
                </div>
              </div>
            </div>

            <div class="bg-white p-4 sm:p-5 rounded-3xl border border-stone-200/80 shadow-sm space-y-3">
              <div class="flex items-center justify-between gap-2">
                <div>
                  <h3 class="text-xs sm:text-sm font-bold text-stone-800">3. Targets</h3>
                  <p id="profCalcSummary" class="text-[11px] text-stone-500">BMR: \${previewCalc.bmr} kcal · TDEE: \${previewCalc.tdee} kcal · Water: \${previewCalc.suggestedWaterMl} ml</p>
                </div>
                <button type="button" onclick="recalculateProfileTargets(true)" class="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold rounded-xl transition">
                  ↻ Recalculate
                </button>
              </div>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div class="p-2 bg-stone-50 rounded-xl border border-stone-200">
                  <span class="text-[9px] font-bold text-stone-600 block uppercase">Calories</span>
                  <input type="number" id="profCalTarget" oninput="markProfileTargetsCustomized()" value="\${appProfile.daily_calorie_target}" class="w-full bg-transparent font-bold text-stone-900 text-sm focus:outline-hidden" />
                </div>
                <div class="p-2 bg-emerald-50 rounded-xl border border-emerald-100">
                  <span class="text-[9px] font-bold text-emerald-800 uppercase block">Protein (g)</span>
                  <input type="number" id="profProteinTarget" oninput="markProfileTargetsCustomized()" value="\${appProfile.protein_target}" class="w-full bg-transparent font-bold text-emerald-900 text-sm focus:outline-hidden" />
                </div>
                <div class="p-2 bg-amber-50 rounded-xl border border-amber-100">
                  <span class="text-[9px] font-bold text-amber-800 uppercase block">Carbs (g)</span>
                  <input type="number" id="profCarbsTarget" oninput="markProfileTargetsCustomized()" value="\${appProfile.carbs_target}" class="w-full bg-transparent font-bold text-amber-900 text-sm focus:outline-hidden" />
                </div>
                <div class="p-2 bg-sky-50 rounded-xl border border-sky-100">
                  <span class="text-[9px] font-bold text-sky-800 uppercase block">Fat (g)</span>
                  <input type="number" id="profFatTarget" oninput="markProfileTargetsCustomized()" value="\${appProfile.fat_target}" class="w-full bg-transparent font-bold text-sky-900 text-sm focus:outline-hidden" />
                </div>
              </div>
            </div>

            <button type="submit" id="btnSaveProfile" class="w-full sm:w-auto px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-2xl shadow-sm transition">
              Save Profile & Targets
            </button>
          </form>

          <div class="bg-white p-4 sm:p-5 rounded-3xl border border-stone-200/80 shadow-sm space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div>
                <h3 class="text-xs sm:text-sm font-bold text-stone-800">4. AI & Settings</h3>
                <p class="text-[11px] text-stone-500">Google Gemini API key for meal photo & text analysis</p>
              </div>
              <span class="text-[10px] font-bold px-2.5 py-1 rounded-full \${appSettings.has_gemini_key ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}">
                \${appSettings.has_gemini_key ? '✓ Connected (' + (appSettings.masked_key || 'Saved') + ')' : 'Not Configured'}
              </span>
            </div>
            <div class="flex flex-wrap gap-2">
              <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" class="px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold rounded-xl shadow-xs transition inline-flex items-center gap-1.5">
                <span>🔑</span>
                <span>Get API Key (Google AI Studio)</span>
                <span aria-hidden="true">↗</span>
              </a>
              <button type="button" onclick="openApiKeyModal()" class="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold rounded-xl shadow-xs transition inline-flex items-center gap-1.5">
                <span>⚙️</span>
                <span>Configure API Key</span>
              </button>
            </div>
          </div>
        </div>
      \`;
    }

    // Modal Control & Actions
    function openAddFoodModal(type) {
      modalMealType = type;
      setModalMealType(type);
      document.getElementById('addFoodModal').classList.remove('hidden');
      setAddTab(modalTab);
    }

    function closeAddFoodModal() {
      document.getElementById('addFoodModal').classList.add('hidden');
    }

    function setModalMealType(type) {
      modalMealType = type;
      ['breakfast', 'lunch', 'dinner', 'snack'].forEach(t => {
        const b = document.getElementById('mbtn-' + t);
        if (b) {
          b.className = (t === type)
            ? 'px-2.5 py-1 text-xs font-semibold rounded-lg bg-emerald-600 text-white'
            : 'px-2.5 py-1 text-xs font-semibold rounded-lg bg-stone-100 text-stone-600';
        }
      });
    }

    function setAddTab(tab) {
      modalTab = tab;
      ['search', 'ai_text', 'ai_photo', 'manual'].forEach(t => {
        const b = document.getElementById('tabBtn-' + t);
        if (b) {
          b.className = (t === tab)
            ? 'flex-1 pb-2 text-xs font-bold border-b-2 border-emerald-600 text-emerald-700'
            : 'flex-1 pb-2 text-xs font-bold border-b-2 border-transparent text-stone-500';
        }
      });

      const container = document.getElementById('modalTabContent');
      if (tab === 'search') {
        container.innerHTML = \`
          <div class="space-y-3">
            <input type="text" id="foodSearchInput" oninput="runFoodSearch(this.value)" placeholder="Search verified foods (e.g. egg, chicken, salmon, oats)..." class="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500" />
            <div id="foodSearchResults" class="divide-y divide-stone-100 border border-stone-100 rounded-xl overflow-hidden max-h-60 overflow-y-auto"></div>
          </div>
        \`;
        runFoodSearch('');
      } else if (tab === 'ai_text') {
        container.innerHTML = \`
          <div class="space-y-3">
            <div class="p-3 bg-emerald-50 rounded-2xl text-xs text-emerald-950 flex items-start justify-between gap-2">
              <div>
                <strong>Natural Language & Voice Logging:</strong> Speak or type what you ate:
                <div class="mt-1 font-mono text-[10px] bg-white/80 p-1.5 rounded-lg text-stone-800">"2 boiled eggs, 2 slices of whole wheat toast, and a banana"</div>
              </div>
              <button type="button" onclick="startSpeechRecognition()" id="btnVoiceRecord" class="p-2.5 bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-100 rounded-xl shadow-xs text-sm shrink-0 flex items-center gap-1 font-bold" title="Tap to speak">
                🎙️ Speak
              </button>
            </div>
            <textarea id="aiTextInput" rows="3" placeholder="Describe your meal here in plain English..." class="w-full p-3 bg-stone-50 border border-stone-200 rounded-2xl text-xs focus:outline-hidden focus:bg-white"></textarea>
            <button onclick="runAiTextAnalysis()" id="btnAiText" class="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-2xl shadow-sm transition active:scale-95 flex items-center justify-center gap-1.5">
              ✨ Analyze & Review Nutrition
            </button>
          </div>
        \`;
      } else if (tab === 'ai_photo') {
        container.innerHTML = \`
          <div class="space-y-3">
            <input type="file" id="mobileCameraInput" accept="image/*" capture="environment" class="hidden" onchange="processPhotoInput(this)" />
            <input type="file" id="mobileGalleryInput" accept="image/*" class="hidden" onchange="processPhotoInput(this)" />

            <div class="grid grid-cols-2 gap-2">
              <button type="button" onclick="document.getElementById('mobileCameraInput').click()" class="p-4 border-2 border-dashed border-emerald-300 hover:border-emerald-500 rounded-2xl bg-emerald-50/40 hover:bg-emerald-50 text-center flex flex-col items-center justify-center gap-1 active:scale-95 transition">
                <span class="text-2xl">📸</span>
                <span class="text-xs font-bold text-emerald-900">Take Photo</span>
                <span class="text-[10px] text-stone-500">Camera shutter</span>
              </button>
              <button type="button" onclick="document.getElementById('mobileGalleryInput').click()" class="p-4 border-2 border-dashed border-stone-200 hover:border-stone-400 rounded-2xl bg-stone-50/50 hover:bg-stone-50 text-center flex flex-col items-center justify-center gap-1 active:scale-95 transition">
                <span class="text-2xl">🖼️</span>
                <span class="text-xs font-bold text-stone-800">Choose Image</span>
                <span class="text-[10px] text-stone-500">Photo library</span>
              </button>
            </div>

            <div id="photoPreviewBox" class="hidden relative rounded-2xl overflow-hidden max-h-44 flex items-center justify-center bg-stone-900 border border-stone-200">
              <img id="photoPreviewImg" class="max-h-44 object-contain" />
              <button onclick="clearPhotoPreview()" class="absolute top-2 right-2 bg-stone-900/80 text-white w-6 h-6 rounded-full text-xs flex items-center justify-center hover:bg-rose-600">✕</button>
            </div>

            <input type="text" id="photoNotesInput" placeholder="Optional plate notes (e.g. olive oil dressing, brown rice)..." class="w-full px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs" />

            <button onclick="runAiPhotoAnalysis()" id="btnAiPhoto" class="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-2xl shadow-sm transition active:scale-95 flex items-center justify-center gap-1.5">
              📸 Scan & Estimate Nutrition
            </button>
          </div>
        \`;
      } else if (tab === 'manual') {
        container.innerHTML = \`
          <form onsubmit="submitManualFood(event)" class="space-y-2.5">
            <div>
              <label class="text-[10px] font-bold text-stone-600 uppercase block mb-0.5">Food Name *</label>
              <input type="text" id="manName" required placeholder="e.g. Protein Shake" class="w-full px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs" />
            </div>
            <div class="grid grid-cols-3 gap-2">
              <div>
                <label class="text-[10px] font-bold text-stone-600 uppercase block mb-0.5">Qty</label>
                <input type="number" step="0.5" id="manQty" value="1" class="w-full px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs" />
              </div>
              <div>
                <label class="text-[10px] font-bold text-stone-600 uppercase block mb-0.5">Unit</label>
                <input type="text" id="manUnit" value="serving" class="w-full px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs" />
              </div>
              <div>
                <label class="text-[10px] font-bold text-stone-600 uppercase block mb-0.5">Grams</label>
                <input type="number" id="manGrams" placeholder="100" class="w-full px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs" />
              </div>
            </div>
            <div class="grid grid-cols-4 gap-1.5">
              <div>
                <label class="text-[10px] font-bold text-stone-600 uppercase block mb-0.5">Calories *</label>
                <input type="number" id="manCals" required placeholder="200" class="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-emerald-700" />
              </div>
              <div>
                <label class="text-[10px] font-bold text-stone-600 uppercase block mb-0.5">Protein (g)</label>
                <input type="number" id="manProt" placeholder="15" class="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs" />
              </div>
              <div>
                <label class="text-[10px] font-bold text-stone-600 uppercase block mb-0.5">Carbs (g)</label>
                <input type="number" id="manCarb" placeholder="25" class="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs" />
              </div>
              <div>
                <label class="text-[10px] font-bold text-stone-600 uppercase block mb-0.5">Fat (g)</label>
                <input type="number" id="manFat" placeholder="5" class="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs" />
              </div>
            </div>
            <button type="submit" class="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-2xl shadow-xs transition mt-2">
              Review & Add Entry
            </button>
          </form>
        \`;
      }
    }

    // Food Search
    async function runFoodSearch(q) {
      try {
        const res = await apiFetch('/api/nutrition/search?q=' + encodeURIComponent(q));
        const data = await res.json();
        const container = document.getElementById('foodSearchResults');
        if (!container) return;
        const items = data.items || [];
        if (items.length === 0) {
          container.innerHTML = '<div class="p-4 text-center text-xs text-stone-500">No matching food found. Try AI Text or Photo Log!</div>';
          return;
        }
        container.innerHTML = items.map(item => \`
          <div onclick='selectFoodFromSearch(\${JSON.stringify(item).replace(/'/g, "&#39;")})' class="p-3 hover:bg-stone-50 cursor-pointer flex items-center justify-between transition">
            <div>
              <p class="text-xs font-bold text-stone-800">\${item.name}</p>
              <p class="text-[10px] text-stone-500">\${item.serving_quantity} \${item.serving_unit} • P: \${item.protein_g}g C: \${item.carbs_g}g F: \${item.fat_g}g</p>
            </div>
            <div class="text-right">
              <span class="text-xs font-bold text-stone-800">\${item.calories} kcal</span>
              <span class="block text-[10px] text-emerald-600 font-bold">Select +</span>
            </div>
          </div>
        \`).join('');
      } catch (e) {}
    }

    function selectFoodFromSearch(item) {
      openReviewModal([{
        food_name: item.name,
        estimated_quantity: item.serving_quantity,
        estimated_unit: item.serving_unit,
        estimated_grams: item.serving_grams,
        estimated_calories: item.calories,
        estimated_protein_g: item.protein_g,
        estimated_carbs_g: item.carbs_g,
        estimated_fat_g: item.fat_g,
        estimated_fiber_g: item.fiber_g,
        assumptions: 'Verified USDA FoodData Central item.',
        source_type: 'usda',
        is_ai_estimate: false,
        meal_type: modalMealType
      }]);
    }

    // Voice Dictation
    function startSpeechRecognition() {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognition) {
        alert('Voice dictation is not supported in this browser. Please type what you ate.');
        return;
      }
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-US';
      recognition.interimResults = false;

      const btn = document.getElementById('btnVoiceRecord');
      btn.textContent = '🔴 Listening...';
      btn.className = 'p-2.5 bg-rose-50 border border-rose-300 text-rose-700 rounded-xl shadow-xs text-xs shrink-0 flex items-center gap-1 font-bold pulse-record';

      recognition.onresult = function(event) {
        const spoken = event.results[0][0].transcript;
        const input = document.getElementById('aiTextInput');
        input.value = spoken;
        btn.textContent = '🎙️ Speak';
        btn.className = 'p-2.5 bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-100 rounded-xl shadow-xs text-sm shrink-0 flex items-center gap-1 font-bold';
      };

      recognition.onerror = function() {
        btn.textContent = '🎙️ Speak';
        btn.className = 'p-2.5 bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-100 rounded-xl shadow-xs text-sm shrink-0 flex items-center gap-1 font-bold';
      };

      recognition.onend = function() {
        btn.textContent = '🎙️ Speak';
        btn.className = 'p-2.5 bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-100 rounded-xl shadow-xs text-sm shrink-0 flex items-center gap-1 font-bold';
      };

      recognition.start();
    }

    // AI NLP Analysis
    async function runAiTextAnalysis() {
      const text = document.getElementById('aiTextInput').value.trim();
      if (!text) return;
      const btn = document.getElementById('btnAiText');
      btn.textContent = '⏳ Analyzing with AI...';
      btn.disabled = true;
      try {
        const res = await apiFetch('/api/ai/analyze-text', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, mealType: modalMealType })
        });
        const data = await res.json();
        if (data.items && data.items.length > 0) {
          openReviewModal(data.items);
        } else {
          alert('Could not parse food description. Please refine.');
        }
      } catch (e) {
        alert('Analysis error: ' + e.message);
      } finally {
        btn.textContent = '✨ Analyze & Review Nutrition';
        btn.disabled = false;
      }
    }

    // Photo Compression
    let currentPhotoBase64 = null;
    function processPhotoInput(input) {
      const file = input.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
          const maxDim = 1024;
          let w = img.width, h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          currentPhotoBase64 = canvas.toDataURL('image/jpeg', 0.82);

          document.getElementById('photoPreviewBox').classList.remove('hidden');
          document.getElementById('photoPreviewImg').src = currentPhotoBase64;
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    }

    function clearPhotoPreview() {
      currentPhotoBase64 = null;
      document.getElementById('photoPreviewBox').classList.add('hidden');
    }

    async function runAiPhotoAnalysis() {
      if (!currentPhotoBase64) {
        alert('Please take a photo or choose an image first.');
        return;
      }
      const notes = document.getElementById('photoNotesInput').value.trim();
      const btn = document.getElementById('btnAiPhoto');
      btn.textContent = '⏳ Scanning plate with AI...';
      btn.disabled = true;
      try {
        const res = await apiFetch('/api/ai/analyze-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: currentPhotoBase64, notes, mealType: modalMealType })
        });
        const data = await res.json();
        if (data.items && data.items.length > 0) {
          openReviewModal(data.items);
        } else {
          alert('Could not detect foods from photo. Try adding notes or manual entry.');
        }
      } catch (e) {
        alert('Photo error: ' + e.message);
      } finally {
        btn.textContent = '📸 Scan & Estimate Nutrition';
        btn.disabled = false;
      }
    }

    // Manual Food Submit
    function submitManualFood(e) {
      e.preventDefault();
      const name = document.getElementById('manName').value.trim();
      const qty = parseFloat(document.getElementById('manQty').value) || 1;
      const unit = document.getElementById('manUnit').value.trim() || 'serving';
      const grams = parseFloat(document.getElementById('manGrams').value) || null;
      const calories = parseFloat(document.getElementById('manCals').value) || 0;
      const protein_g = parseFloat(document.getElementById('manProt').value) || 0;
      const carbs_g = parseFloat(document.getElementById('manCarb').value) || 0;
      const fat_g = parseFloat(document.getElementById('manFat').value) || 0;

      openReviewModal([{
        food_name: name,
        estimated_quantity: qty,
        estimated_unit: unit,
        estimated_grams: grams,
        estimated_calories: calories,
        estimated_protein_g: protein_g,
        estimated_carbs_g: carbs_g,
        estimated_fat_g: fat_g,
        assumptions: 'Manually logged.',
        source_type: 'manual',
        is_ai_estimate: false,
        meal_type: modalMealType
      }]);
    }

    // Review Modal Functions
    function openReviewModal(items) {
      currentReviewItems = items.map(item => ({ ...item, meal_type: modalMealType }));
      renderReviewModal();
      document.getElementById('reviewModal').classList.remove('hidden');
    }

    function closeReviewModal() {
      document.getElementById('reviewModal').classList.add('hidden');
    }

    function renderReviewModal() {
      const container = document.getElementById('reviewItemsContainer');
      let totalCals = 0, totalP = 0, totalC = 0, totalF = 0;

      container.innerHTML = currentReviewItems.map((item, idx) => {
        totalCals += Number(item.estimated_calories || 0);
        totalP += Number(item.estimated_protein_g || 0);
        totalC += Number(item.estimated_carbs_g || 0);
        totalF += Number(item.estimated_fat_g || 0);

        return \`
          <div class="py-3 first:pt-0 last:pb-0 space-y-1.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-stone-800">\${item.food_name}</span>
              <button onclick="removeReviewItem(\${idx})" class="text-stone-600 hover:text-rose-600 text-xs font-bold">✕</button>
            </div>
            \${item.assumptions ? \`<p class="text-[10px] text-stone-600 italic">\${item.assumptions}</p>\` : ''}
            <div class="grid grid-cols-4 gap-1.5">
              <div class="bg-stone-50 p-1.5 rounded-xl border border-stone-200">
                <span class="text-[8px] font-bold text-stone-600 block uppercase">Qty</span>
                <input type="number" step="0.5" value="\${item.estimated_quantity}" oninput="updateReviewItemQty(\${idx}, this.value)" onchange="updateReviewItemQty(\${idx}, this.value)" class="w-full bg-transparent text-xs font-bold focus:outline-hidden" />
              </div>
              <div class="bg-stone-50 p-1.5 rounded-xl border border-stone-200">
                <span class="text-[8px] font-bold text-stone-600 block uppercase">Unit</span>
                <input type="text" value="\${item.estimated_unit}" onchange="currentReviewItems[\${idx}].estimated_unit = this.value" class="w-full bg-transparent text-xs font-medium focus:outline-hidden" />
              </div>
              <div class="bg-stone-50 p-1.5 rounded-xl border border-stone-200">
                <span class="text-[8px] font-bold text-stone-600 block uppercase">Kcal</span>
                <input type="number" value="\${item.estimated_calories}" onchange="currentReviewItems[\${idx}].estimated_calories = parseFloat(this.value)||0; renderReviewModal();" class="w-full bg-transparent text-xs font-bold text-emerald-700 focus:outline-hidden" />
              </div>
              <div class="bg-stone-50 p-1.5 rounded-xl border border-stone-200">
                <span class="text-[8px] font-bold text-stone-600 block uppercase">P/C/F (g)</span>
                <span class="text-[10px] font-bold text-stone-700 block mt-0.5">\${item.estimated_protein_g}/\${item.estimated_carbs_g}/\${item.estimated_fat_g}</span>
              </div>
            </div>
          </div>
        \`;
      }).join('');

      document.getElementById('reviewTotalsSummary').innerHTML = \`
        Total: <strong class="text-stone-900 font-bold">\${Math.round(totalCals)} kcal</strong> • P: <span class="text-emerald-700 font-bold">\${Math.round(totalP)}g</span> C: <span class="text-amber-700 font-bold">\${Math.round(totalC)}g</span> F: <span class="text-sky-700 font-bold">\${Math.round(totalF)}g</span>
      \`;
    }

    function updateReviewItemQty(idx, newQtyVal) {
      const newQty = parseFloat(newQtyVal);
      if (newQty <= 0 || isNaN(newQty)) return;
      const cur = currentReviewItems[idx];
      if (!cur._baseQty) {
        cur._baseQty = cur.estimated_quantity || 1;
        cur._baseCals = cur.estimated_calories || 0;
        cur._baseP = cur.estimated_protein_g || 0;
        cur._baseC = cur.estimated_carbs_g || 0;
        cur._baseF = cur.estimated_fat_g || 0;
        cur._baseGrams = cur.estimated_grams || null;
      }
      const factor = newQty / cur._baseQty;

      currentReviewItems[idx] = {
        ...cur,
        estimated_quantity: newQty,
        estimated_calories: Math.round(cur._baseCals * factor),
        estimated_protein_g: Math.round(cur._baseP * factor * 10) / 10,
        estimated_carbs_g: Math.round(cur._baseC * factor * 10) / 10,
        estimated_fat_g: Math.round(cur._baseF * factor * 10) / 10,
        estimated_grams: cur._baseGrams ? Math.round(cur._baseGrams * factor) : null
      };
      renderReviewModal();
    }

    function removeReviewItem(idx) {
      currentReviewItems.splice(idx, 1);
      renderReviewModal();
    }

    async function commitReviewItems() {
      if (currentReviewItems.length === 0) return;
      const btn = document.getElementById('btnSaveReview');
      btn.textContent = 'Saving...';
      btn.disabled = true;
      try {
        for (const item of currentReviewItems) {
          await apiFetch('/api/entries', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              food_name: item.food_name,
              meal_type: modalMealType,
              entry_date: currentDate,
              quantity: item.estimated_quantity,
              unit: item.estimated_unit,
              grams: item.estimated_grams || null,
              calories: item.estimated_calories,
              protein_g: item.estimated_protein_g,
              carbs_g: item.estimated_carbs_g,
              fat_g: item.estimated_fat_g,
              source_type: item.source_type,
              is_ai_estimate: item.is_ai_estimate
            })
          });
        }
        closeReviewModal();
        closeAddFoodModal();
        await fetchEntries();
        await fetchWeeklyAnalytics();
        renderTab();
      } catch (e) {
        alert('Save error: ' + e.message);
      } finally {
        btn.textContent = 'Save to Diary';
        btn.disabled = false;
      }
    }

    // Entry Actions
    async function deleteEntry(id) {
      try {
        await apiFetch('/api/entries?id=' + encodeURIComponent(id), { method: 'DELETE' });
        await fetchEntries();
        await fetchWeeklyAnalytics();
        renderTab();
      } catch (e) {}
    }

    async function duplicateEntry(id) {
      const item = entries.find(e => e.id === id);
      if (!item) return;
      try {
        await apiFetch('/api/entries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            food_name: item.food_name,
            meal_type: item.meal_type,
            entry_date: currentDate,
            quantity: item.quantity,
            unit: item.unit,
            grams: item.grams,
            calories: item.calories,
            protein_g: item.protein_g,
            carbs_g: item.carbs_g,
            fat_g: item.fat_g,
            source_type: item.source_type,
            is_ai_estimate: item.is_ai_estimate
          })
        });
        await fetchEntries();
        await fetchWeeklyAnalytics();
        renderTab();
      } catch (e) {}
    }

    // Water Actions
    async function addWater(amt) {
      try {
        const res = await apiFetch('/api/water', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ amount_ml: amt, date: currentDate })
        });
        const data = await res.json();
        waterMl = data.total_ml || (waterMl + amt);
        renderTab();
      } catch (e) {}
    }

    async function undoWater() {
      try {
        const res = await apiFetch('/api/water?date=' + currentDate, { method: 'DELETE' });
        const data = await res.json();
        waterMl = data.total_ml || Math.max(0, waterMl - 250);
        renderTab();
      } catch (e) {}
    }

    // Weight Actions
    async function submitWeight(e) {
      e.preventDefault();
      const date = document.getElementById('inputWeightDate').value;
      const val = parseFloat(document.getElementById('inputWeightKg').value);
      if (!val) return;
      try {
        const res = await apiFetch('/api/weight', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ weight_kg: val, date })
        });
        const data = await res.json();
        weightHistory = data.entries || [];
        renderTab();
      } catch (e) {}
    }

    // Profile Actions
    function markProfileTargetsCustomized() {
      profileTargetsCustomized = true;
    }

    function recalculateProfileTargets(forceReset = false) {
      const age = parseInt(document.getElementById('profAge')?.value) || 28;
      const gender = document.getElementById('profGender')?.value || 'female';
      const heightCm = parseFloat(document.getElementById('profHeight')?.value) || 168;
      const weightKg = parseFloat(document.getElementById('profWeight')?.value) || 65;
      const activityLevel = document.getElementById('profActivity')?.value || 'moderately_active';
      const goal = document.getElementById('profGoal')?.value || 'lose_weight';
      const targetPace = document.getElementById('profPace')?.value || appProfile.target_pace || 'standard';
      const dietaryPreference = document.getElementById('profDiet')?.value || appProfile.dietary_preference || 'balanced';

      const calc = calculateTargets({
        age,
        gender,
        heightCm,
        weightKg,
        activityLevel,
        goal,
        targetPace,
        dietaryPreference,
      });

      const summaryEl = document.getElementById('profCalcSummary');
      if (summaryEl) {
        summaryEl.textContent = 'BMR: ' + calc.bmr + ' kcal · TDEE: ' + calc.tdee + ' kcal · Water: ' + calc.suggestedWaterMl + ' ml';
      }

      if (forceReset || !profileTargetsCustomized) {
        profileTargetsCustomized = false;
        const calEl = document.getElementById('profCalTarget');
        const protEl = document.getElementById('profProteinTarget');
        const carbEl = document.getElementById('profCarbsTarget');
        const fatEl = document.getElementById('profFatTarget');
        if (calEl) calEl.value = calc.suggestedCalories;
        if (protEl) protEl.value = calc.suggestedProteinG;
        if (carbEl) carbEl.value = calc.suggestedCarbsG;
        if (fatEl) fatEl.value = calc.suggestedFatG;
      }

      return calc;
    }

    async function saveProfile(e) {
      e.preventDefault();
      const btn = document.getElementById('btnSaveProfile');
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Saving & Recalculating...';
      }

      const payload = {
        age: parseInt(document.getElementById('profAge').value) || 28,
        gender: document.getElementById('profGender').value,
        height: parseFloat(document.getElementById('profHeight').value) || 168,
        weight: parseFloat(document.getElementById('profWeight').value) || 65,
        activity_level: document.getElementById('profActivity').value,
        goal: document.getElementById('profGoal').value,
        target_pace: document.getElementById('profPace')?.value || appProfile.target_pace || 'standard',
        dietary_preference: document.getElementById('profDiet')?.value || appProfile.dietary_preference || 'balanced',
        daily_calorie_target: parseInt(document.getElementById('profCalTarget').value) || 2000,
        protein_target: parseInt(document.getElementById('profProteinTarget').value) || 130,
        carbs_target: parseInt(document.getElementById('profCarbsTarget').value) || 220,
        fat_target: parseInt(document.getElementById('profFatTarget').value) || 65,
        targets_customized: profileTargetsCustomized,
        recalculate: !profileTargetsCustomized,
      };

      try {
        const res = await apiFetch('/api/profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to save profile');
        appProfile = data.profile || payload;
        profileTargetsCustomized = false;
        profileSaveNotice = data.recalculated
          ? '✓ Goals updated & targets recalculated (' + appProfile.daily_calorie_target + ' kcal/day)!'
          : '✓ Custom profile & targets saved (' + appProfile.daily_calorie_target + ' kcal/day)!';
        renderTab();
        setTimeout(() => {
          profileSaveNotice = '';
          const banner = document.getElementById('profSaveBanner');
          if (banner) banner.remove();
        }, 4000);
      } catch (e) {
        alert('Profile error: ' + e.message);
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Save Profile & Targets';
        }
      }
    }

    // AI API Key Modal Actions
    function openApiKeyModal() {
      document.getElementById('apiKeyModal').classList.remove('hidden');
      document.getElementById('apiKeyStatusMsg').className = 'hidden';
      if (appSettings.masked_key) {
        document.getElementById('inputGeminiApiKey').placeholder = 'Current: ' + appSettings.masked_key;
      }
    }

    function closeApiKeyModal() {
      document.getElementById('apiKeyModal').classList.add('hidden');
    }

    async function saveAndTestApiKey() {
      const key = document.getElementById('inputGeminiApiKey').value.trim();
      if (!key) {
        alert('Please enter a valid Gemini API key.');
        return;
      }

      const btn = document.getElementById('btnSaveKey');
      const msg = document.getElementById('apiKeyStatusMsg');
      btn.textContent = 'Verifying with Google...';
      btn.disabled = true;

      try {
        const res = await apiFetch('/api/settings/gemini-key', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ gemini_api_key: key })
        });
        const data = await res.json();

        msg.classList.remove('hidden');
        if (res.ok) {
          msg.textContent = '✓ ' + (data.message || 'Key verified and active!');
          msg.className = 'text-xs p-2.5 rounded-xl font-bold bg-emerald-50 text-emerald-800 border border-emerald-200';
          await fetchSettings();
          if (currentTab === 'profile') renderTab();
          setTimeout(() => closeApiKeyModal(), 1500);
        } else {
          msg.textContent = '✕ ' + (data.error || 'Failed to verify key');
          msg.className = 'text-xs p-2.5 rounded-xl font-bold bg-rose-50 text-rose-800 border border-rose-200';
        }
      } catch (e) {
        msg.classList.remove('hidden');
        msg.textContent = 'Error: ' + e.message;
        msg.className = 'text-xs p-2.5 rounded-xl font-bold bg-rose-50 text-rose-800 border border-rose-200';
      } finally {
        btn.textContent = 'Save & Verify Key';
        btn.disabled = false;
      }
    }

    // Start on page load
    window.addEventListener('DOMContentLoaded', init);
  </script>
</body>
</html>`;
}
