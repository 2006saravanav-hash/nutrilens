# NutriAI — AI-Powered Calorie & Macro Tracker MVP

A clean, fast, mobile-first calorie and macronutrient tracking web application powered by **Google Gemini AI** and the **USDA FoodData Central** nutrition database.

---

## 🌟 Key Features

### 1. User Authentication & Onboarding Questionnaire
- **Username & Password Authentication:** Native cryptographic PBKDF2 password hashing with unique salts per user. Supports both custom account registration and a instant One-Click Demo login (`demo` / `password123`).
- **Interactive Body Goals & Purpose Questionnaire:** An onboarding wizard that asks:
  1. *Primary Purpose:* Lose Fat & Get Lean, Build Muscle & Bulk, Maintain Weight & Health, or Athletic Performance.
  2. *Baseline Metrics:* Age, Gender, Height, Current Weight, and Target Goal Weight.
  3. *Activity Level:* Sedentary, Lightly Active, Moderately Active, Very Active.
  4. *Dietary Style & Pace:* Balanced, High Protein, Low Carb / Keto, Plant-Based with Relaxed, Standard, or Accelerated weekly pace.
- **Auto-Calculated Blueprint:** Automatically calculates clinical BMR, TDEE, exact calorie target, and custom protein/carb/fat targets.
- **In-App "How It Works" Tutorial:** A 4-step interactive walkthrough that explains food logging (snap or speak), portion scaling, calorie balance tracking, and progress visualization. Replayable anytime.

### 2. AI-Assisted Food Logging
- **Natural Language Parsing:** Type what you ate in plain conversational English (e.g. *"2 boiled eggs, 2 slices of whole wheat toast, and a banana"*). The AI parses individual items, serving quantities, and nutrition.
- **AI Meal Photo Analysis:** Upload or photograph your meal plate. The AI identifies visible food components and estimates plate proportions and macronutrients.
- **Editable Review Screen:** Strict safety requirement — **AI estimates are never saved automatically**. Users can edit food names, tweak portion sizes (auto-scaling nutrients proportionally), and review calories, protein, carbs, and fat before confirming.

### 2. Multi-Modal Nutrition Entry
- **USDA FoodData Central Search:** Instant, verified lookup with exact grams, calories, and macros per serving.
- **Packaged Food & Barcode Support:** Integrated Open Food Facts lookup.
- **Manual Logging:** Custom entry for recipes, home cooking, and restaurant meals.
- **Proportional Scaling:** Nutrient scaling when serving quantity or gram weight is changed.

### 3. Modern Wellness Dashboard & Diary
- **Circular Calorie Gauge:** Displays calories consumed, daily goal, and calories remaining (`daily_target - total_consumed`), gracefully handling negative remaining calories when exceeding target.
- **Macronutrient Progress Bars:** Visual progress tracking for Protein, Carbohydrates, and Fat.
- **One-Tap Water Hydration:** Set water goal, log +250ml / +500ml with one tap, with undo support.
- **Meal Grouping:** Entries organized into Breakfast, Lunch, Dinner, and Snacks with quick add, duplicate, and delete actions.
- **Daily Food Diary:** Seamless previous/next day navigation with instant total recalculation.

### 4. Progress & Analytics
- **7-Day Calorie Trend Chart:** Daily intake bar chart with goal benchmark line and 7-day average.
- **Weight History Tracker:** Log body weight in kilograms or pounds with historical trend logs.

### 5. Onboarding, Profile & Target Calculation
- **Mifflin-St Jeor Formula:** Standard clinical BMR calculation based on age, gender, height, and weight.
- **TDEE & Goal Multipliers:** Auto-calculates caloric targets for weight loss (-500 kcal deficit), maintenance, or weight gain (+400 kcal surplus).
- **Unit System:** One-click toggle between Metric (cm, kg, ml) and Imperial (feet/inches, lbs, oz).
- **Custom Targets:** Fully editable calorie, protein, carbohydrate, and fat targets.
- **Medical Disclaimer:** Explicitly notes that targets are estimates, not clinical medical advice.

---

## 🏗️ Project Architecture & File Structure

```
mini project calorie tracker/
├── app/                                # Next.js 14+ App Router
│   ├── layout.tsx                      # Root layout & font setup
│   ├── globals.css                     # Global styles & scrollbars
│   ├── page.tsx                        # Main Interactive Dashboard
│   ├── api/
│   │   ├── ai/
│   │   │   ├── analyze-text/route.ts   # Gemini NLP food analysis API
│   │   │   └── analyze-image/route.ts  # Gemini Vision photo analysis API
│   │   ├── nutrition/
│   │   │   ├── search/route.ts         # USDA search API
│   │   │   └── barcode/route.ts        # Open Food Facts barcode API
│   │   ├── entries/route.ts            # Food entries CRUD
│   │   ├── water/route.ts              # Water logging & undo API
│   │   ├── weight/route.ts             # Weight tracker API
│   │   └── profile/route.ts            # Profile & BMR/TDEE calculation
├── components/
│   ├── dashboard/
│   │   ├── CalorieRing.tsx             # SVG circular calorie gauge
│   │   ├── MacroBars.tsx               # Protein, Carbs, Fat progress bars
│   │   ├── MealSection.tsx             # Grouped meals with duplicate/delete
│   │   ├── WaterCard.tsx               # One-tap water tracker
│   │   └── WeeklyChart.tsx             # 7-day weekly calorie trend chart
│   ├── add-food/
│   │   ├── AddFoodModal.tsx            # 4-tab food logger (Search, Text, Photo, Manual)
│   │   └── FoodReviewModal.tsx         # Editable review modal with portion scaling
│   ├── diary/
│   │   └── DiaryView.tsx               # Food diary view by date
│   ├── progress/
│   │   └── ProgressView.tsx            # Trends & weight logger
│   ├── profile/
│   │   └── ProfileView.tsx             # Mifflin-St Jeor targets & units
│   └── layout/
│       ├── Navbar.tsx                  # Top navigation & date selector
│       └── BottomNav.tsx               # Mobile bottom navigation bar
├── lib/
│   ├── ai/
│   │   ├── gemini.ts                   # Gemini 1.5/2.0 service with Zod validation
│   │   └── prompt-templates.ts         # System prompts and JSON schemas
│   ├── nutrition/
│   │   ├── local-db.ts                 # 100+ verified USDA staple foods database
│   │   ├── usda.ts                     # USDA FoodData Central client
│   │   ├── open-food-facts.ts          # Open Food Facts client
│   │   └── calculation.ts              # BMR/TDEE math & portion scaling
│   ├── supabase/
│   │   ├── client.ts                   # Browser Supabase client
│   │   ├── server.ts                   # Server-side Supabase client
│   │   └── database.types.ts           # Generated TypeScript database types
│   └── validations/
│       └── food-schema.ts              # Zod validation schemas
├── supabase/
│   └── migrations/
│       └── 20240101000000_init_schema.sql # PostgreSQL schema with RLS policies
├── server.js                           # Self-contained zero-dependency live running app
├── test_server.js                      # Automated endpoint test suite
├── package.json
├── tsconfig.json
├── tailwind.config.ts
├── postcss.config.js
└── .env.example
```

---

## 🔒 Database Security & Row Level Security (RLS)

All tables in `supabase/migrations/20240101000000_init_schema.sql` enforce PostgreSQL Row Level Security:
- `profiles`: Users can only read and update their own record (`auth.uid() = id`).
- `food_entries`: Users can only read, insert, update, or delete their own entries (`auth.uid() = user_id`).
- `saved_foods`: Strict isolation per authenticated user (`auth.uid() = user_id`).
- `water_entries`: Strict isolation per authenticated user (`auth.uid() = user_id`).
- `weight_entries`: Strict isolation per authenticated user (`auth.uid() = user_id`).

---

## 🚀 How to Run Locally

### Option A: Zero-Dependency Instant Run (Recommended for Immediate Local Testing)
Because this system comes with Node.js 24 and native SQLite, you can launch and test the entire application right away without needing to download external packages:

```bash
# Start the live application server
node server.js
```

Open your browser to:
👉 **`http://localhost:3000`**

To verify all API endpoints and database integrity automatically:
```bash
node test_server.js
```

### Option B: Next.js Development Server
When working with an active internet connection to install node_modules:

```bash
# 1. Install dependencies
npm install

# 2. Copy and configure environment variables
cp .env.example .env.local

# 3. Start Next.js development server
npm run dev
```

---

## ⚙️ Environment Variables Configuration

Create a `.env.local` file with the following variables:

```env
# 1. Server Port
PORT=3000

# 2. Supabase Backend (Get from your Supabase Dashboard -> Settings -> API)
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-secret-key

# 3. Google Gemini AI (Get free key from https://aistudio.google.com/)
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-1.5-flash

# 4. USDA FoodData Central (Optional, get free key from https://fdc.nal.usda.gov/)
# If empty or set to DEMO_KEY, the built-in verified 100+ foods database is used
USDA_API_KEY=DEMO_KEY
```

> **Note on Graceful Degradation:** If `GEMINI_API_KEY` is not provided, the app will **never crash**. Instead, it uses an intelligent rule-based natural language parser cross-referenced against the verified USDA database.

---

## 🚢 Deployment Guide

### Option A: Zero-Dependency Node / Docker / Render / Railway (Recommended)
`server.js` runs directly on **Node.js >= 22.5 (Node 24)** with zero external npm dependencies and built-in SQLite (`node:sqlite`).

1. **Docker**
   ```bash
   docker build -t nutriai .
   docker run -d -p 3000:3000 -v nutriai_data:/data -e GEMINI_API_KEY=your-key nutriai
   ```
2. **Render**
   - Push this repository to GitHub (`.gitignore` excludes `.env`, `.env.local`, and `*.db`).
   - Create a **New Blueprint** or **Web Service** using `render.yaml` (`Start Command: node server.js`, `Health Check Path: /health`).
   - Add `GEMINI_API_KEY` in Environment Variables (optional; users can also configure it in-app via Settings -> Get API Key).
   - For persistent storage across restarts on paid plans, mount a disk at `/var/data` and set `DB_PATH=/var/data/calorie_tracker.db`.
3. **Railway / Fly.io / Heroku**
   - Uses `Procfile` (`web: node server.js`) and `package.json` (`"start": "node server.js"`, `"engines": { "node": ">=22.5.0" }`).
   - Set `PORT` (automatically provided by the platform), optional `GEMINI_API_KEY`, and optional `DB_PATH` on a mounted volume.

Health check endpoint: `GET /health` (or `GET /api/health`).

---

### Option B: Vercel + Supabase (Next.js App)

#### Step 1: Set up Supabase
1. Create a new project at [supabase.com](https://supabase.com).
2. Go to **SQL Editor** and paste the contents of `supabase/migrations/20240101000000_init_schema.sql`.
3. Click **Run**. All tables, indexes, and Row Level Security policies are created automatically.

### Step 2: Deploy to Vercel
1. Push your repository to GitHub or GitLab.
2. Go to [vercel.com](https://vercel.com) and click **Add New Project**.
3. Import your repository.
4. In the **Environment Variables** section, add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `GEMINI_API_KEY`
   - `USDA_API_KEY`
5. Click **Deploy**. Vercel will build the Next.js application and deploy it to a global edge network.
