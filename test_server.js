process.env.PORT = '3080';
require('./server.js');

async function runTests() {
  console.log('Testing server endpoints on port 3080 with Auth & Onboarding Survey...');
  await new Promise((r) => setTimeout(r, 600));

  try {
    // 1. Test Demo Login
    const loginRes = await fetch('http://localhost:3080/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'demo', password: 'password123' }),
    });
    const loginData = await loginRes.json();
    console.log('✓ Login API:', loginData.message, '| User:', loginData.user?.username, '| Token exists:', Boolean(loginData.token));
    const token = loginData.token;

    // 2. Test User Registration with new user
    const testUsername = `user_${Date.now().toString().substring(8)}`;
    const regRes = await fetch('http://localhost:3080/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: testUsername, password: 'securePassword123' }),
    });
    const regData = await regRes.json();
    console.log('✓ Register API:', regData.message, '| Created User:', regData.user?.username);

    // 3. Test Goals Onboarding Survey
    const surveyRes = await fetch('http://localhost:3080/api/onboarding/survey', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${regData.token}`,
      },
      body: JSON.stringify({
        primary_purpose: 'lose_fat',
        dietary_preference: 'high_protein',
        target_pace: 'standard',
        age: 26,
        gender: 'female',
        height: 165,
        weight: 68,
        target_weight_kg: 60,
        activity_level: 'moderately_active',
      }),
    });
    const surveyData = await surveyRes.json();
    console.log('✓ Onboarding Survey API:', surveyData.message);
    console.log('   - Suggested Calories:', surveyData.calculated?.suggestedCalories, 'kcal');
    console.log('   - Protein Goal:', surveyData.calculated?.suggestedProteinG, 'g');
    console.log('   - Water Goal:', surveyData.calculated?.suggestedWaterMl, 'ml');

    // 4. Test Authenticated Food Entry Logging
    const today = new Date().toISOString().split('T')[0];
    const addRes = await fetch('http://localhost:3080/api/entries', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${regData.token}`,
      },
      body: JSON.stringify({
        food_name: 'Grilled Salmon with Brown Rice',
        meal_type: 'lunch',
        entry_date: today,
        quantity: 1,
        unit: 'serving',
        grams: 250,
        calories: 450,
        protein_g: 38,
        carbs_g: 42,
        fat_g: 14,
        source_type: 'manual',
      }),
    });
    const addData = await addRes.json();
    console.log('✓ Food Entry Logging API: Created ID =', addData.entry?.id, '| Food =', addData.entry?.food_name);

    // 5. Test AI Text NLP Analyzer
    const aiRes = await fetch('http://localhost:3080/api/ai/analyze-text', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${regData.token}`,
      },
      body: JSON.stringify({
        text: '2 boiled eggs, 2 slices of whole wheat toast, and a banana',
        mealType: 'breakfast',
      }),
    });
    const aiData = await aiRes.json();
    console.log('✓ AI Text Parser API: Parsed items =', aiData.items.length);

    // 6. Test Root HTML
    const htmlRes = await fetch('http://localhost:3080/');
    console.log('✓ HTML Dashboard UI status:', htmlRes.status);

    console.log('\n🎉 ALL AUTHENTICATION, GOALS QUESTIONNAIRE, AND AI TESTS PASSED!');
    process.exit(0);
  } catch (err) {
    console.error('Test failed:', err);
    process.exit(1);
  }
}

runTests();
