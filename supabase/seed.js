const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const { getSupabaseClient, mapProductToRow } = require('../lib/supabase');

dotenv.config({ path: path.join(__dirname, '../.env') });

async function seed() {
  const supabase = getSupabaseClient();
  if (!supabase) {
    console.error('Error: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in backend/.env');
    process.exit(1);
  }

  const dataPath = path.join(__dirname, '../data/products.json');
  const raw = fs.readFileSync(dataPath, 'utf-8');
  const products = JSON.parse(raw);

  if (!Array.isArray(products) || products.length === 0) {
    console.log('No products found in backend/data/products.json');
    return;
  }

  // Give seeded items sequential created_at timestamps so initial order matches products.json
  const now = Date.now();
  const rows = products.map((product, index) => ({
    ...mapProductToRow(product),
    created_at: new Date(now - index * 1000).toISOString()
  }));

  const { data, error } = await supabase
    .from('products')
    .upsert(rows, { onConflict: 'id' })
    .select('id, name');

  if (error) {
    console.error('Failed to seed products into Supabase:', error.message);
    process.exit(1);
  }

  console.log(`Seeded ${data.length} products into Supabase successfully.`);
}

seed().catch((err) => {
  console.error('Unexpected seed error:', err);
  process.exit(1);
});
