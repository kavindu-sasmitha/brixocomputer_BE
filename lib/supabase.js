const { createClient } = require('@supabase/supabase-js');

let cachedClient = null;

/**
 * Returns the configured Supabase URL and key from environment variables.
 */
function getSupabaseConfig() {
  const rawUrl = process.env.SUPABASE_URL;
  const url = rawUrl
    ? rawUrl.trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '')
    : rawUrl;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.SUPABASE_ANON_KEY;

  return { url, key };
}

/**
 * Checks whether Supabase credentials are present in the environment.
 */
function isSupabaseConfigured() {
  const { url, key } = getSupabaseConfig();
  return Boolean(url && key);
}

/**
 * Returns a memoized Supabase client instance, or null if not configured.
 */
function getSupabaseClient() {
  if (!isSupabaseConfigured()) {
    return null;
  }

  if (!cachedClient) {
    const { url, key } = getSupabaseConfig();
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });
  }

  return cachedClient;
}

/**
 * Converts a snake_case PostgreSQL row into the camelCase Product shape expected by the frontend.
 */
function mapRowToProduct(row) {
  if (!row) return null;

  const product = {
    id: row.id,
    name: row.name,
    brand: row.brand,
    category: row.category,
    subCategory: row.sub_category,
    regularPrice: Number(row.regular_price),
    cashPrice: Number(row.cash_price),
    badge: row.badge ?? '',
    badgeType: row.badge_type ?? 'sale',
    inStock: Boolean(row.in_stock),
    stockCount: Number(row.stock_count),
    condition: row.condition ?? 'Brand New',
    warranty: row.warranty ?? '2 Years Official Warranty',
    rating: Number(row.rating ?? 5.0),
    reviewCount: Number(row.review_count ?? 1),
    specs: row.specs || {},
    images: Array.isArray(row.images) ? row.images : [],
    colors: Array.isArray(row.colors) ? row.colors : [],
    shortDesc: row.short_desc ?? '',
    isFeatured: Boolean(row.is_featured),
    isNew: Boolean(row.is_new),
    isDeal: Boolean(row.is_deal)
  };

  if (row.options) {
    product.options = row.options;
  }

  return product;
}

/**
 * Converts a camelCase Product object into a snake_case PostgreSQL row for inserts/updates.
 */
function mapProductToRow(product) {
  const row = {
    id: product.id,
    name: product.name,
    brand: product.brand,
    category: product.category,
    sub_category: product.subCategory,
    regular_price: Number(product.regularPrice),
    cash_price: Number(product.cashPrice),
    badge: product.badge ?? '',
    badge_type: product.badgeType ?? 'sale',
    in_stock: Boolean(product.inStock),
    stock_count: Number(product.stockCount),
    condition: product.condition ?? 'Brand New',
    warranty: product.warranty ?? '2 Years Official Warranty',
    rating: Number(product.rating ?? 5.0),
    review_count: Number(product.reviewCount ?? 1),
    specs: product.specs || {},
    images: Array.isArray(product.images) ? product.images : [],
    colors: Array.isArray(product.colors) ? product.colors : [],
    short_desc: product.shortDesc ?? '',
    is_featured: Boolean(product.isFeatured),
    is_new: Boolean(product.isNew),
    is_deal: Boolean(product.isDeal)
  };

  if (product.options !== undefined) {
    row.options = product.options;
  }

  return row;
}

module.exports = {
  getSupabaseClient,
  isSupabaseConfigured,
  mapRowToProduct,
  mapProductToRow
};
