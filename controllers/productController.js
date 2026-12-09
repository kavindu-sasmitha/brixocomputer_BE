const fs = require('fs');
const path = require('path');
const {
  getSupabaseClient,
  isSupabaseConfigured,
  mapRowToProduct,
  mapProductToRow
} = require('../lib/supabase');

const dataFilePath = path.join(__dirname, '../data/products.json');

// Local JSON helpers (used only in local dev when Supabase env vars are not set)
function readProductsFromFile() {
  try {
    const raw = fs.readFileSync(dataFilePath, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Error reading products.json:', err);
    return [];
  }
}

function writeProductsToFile(products) {
  try {
    fs.writeFileSync(dataFilePath, JSON.stringify(products, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('Error writing products.json:', err);
    return false;
  }
}

function getStorageMode(res) {
  if (isSupabaseConfigured()) {
    return { mode: 'supabase', supabase: getSupabaseClient() };
  }

  if (process.env.VERCEL) {
    res.status(500).json({
      success: false,
      message: 'Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel Environment Variables.'
    });
    return null;
  }

  return { mode: 'file', supabase: null };
}

function filterAndSortProducts(list, query) {
  let products = [...list];
  const { category, brand, stock, search, sort } = query;

  if (category && category !== 'all') {
    products = products.filter((p) => p.category.toLowerCase() === category.toLowerCase());
  }

  if (brand && brand !== 'all') {
    products = products.filter((p) => p.brand.toLowerCase().includes(brand.toLowerCase()));
  }

  if (stock === 'in') {
    products = products.filter((p) => p.inStock === true);
  } else if (stock === 'out') {
    products = products.filter((p) => p.inStock === false);
  }

  if (search) {
    const q = search.toLowerCase();
    products = products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        (p.id && p.id.toLowerCase().includes(q)) ||
        (p.shortDesc && p.shortDesc.toLowerCase().includes(q))
    );
  }

  if (sort === 'price-low') {
    products.sort((a, b) => a.cashPrice - b.cashPrice);
  } else if (sort === 'price-high') {
    products.sort((a, b) => b.cashPrice - a.cashPrice);
  } else if (sort === 'rating') {
    products.sort((a, b) => b.rating - a.rating);
  } else if (sort === 'newest') {
    products.sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0));
  }

  return products;
}

function computeStats(products) {
  const totalProducts = products.length;
  const inStockCount = products.filter((p) => p.inStock).length;
  const outOfStockCount = products.filter((p) => !p.inStock).length;

  const totalInventoryValue = products.reduce((sum, p) => {
    return sum + Number(p.cashPrice) * (Number(p.stockCount) || 1);
  }, 0);

  const categoryBreakdown = {};
  products.forEach((p) => {
    categoryBreakdown[p.category] = (categoryBreakdown[p.category] || 0) + 1;
  });

  return {
    totalProducts,
    inStockCount,
    outOfStockCount,
    totalInventoryValue,
    categoryBreakdown
  };
}

function buildNewProduct(body) {
  const prefix =
    body.category === 'laptops'
      ? 'BX-LPT'
      : body.category === 'desktops'
      ? 'BX-PC'
      : body.category === 'components'
      ? 'BX-CMP'
      : body.category === 'monitors'
      ? 'BX-MON'
      : body.category === 'pre-owned'
      ? 'BX-PRE'
      : 'BX-ITM';

  const newId = body.id || `${prefix}-${Math.floor(100 + Math.random() * 900)}`;

  return {
    id: newId,
    name: body.name,
    brand: body.brand || 'Brixo Computers',
    category: body.category,
    subCategory: body.subCategory || 'General',
    regularPrice: Number(body.regularPrice) || Number(body.cashPrice) + 15000,
    cashPrice: Number(body.cashPrice),
    badge: body.badge || '',
    badgeType: body.badgeType || 'sale',
    inStock: body.inStock !== undefined ? Boolean(body.inStock) : true,
    stockCount: body.stockCount !== undefined ? Number(body.stockCount) : 5,
    condition: body.condition || 'Brand New',
    warranty: body.warranty || '2 Years Official Warranty',
    rating: Number(body.rating) || 5.0,
    reviewCount: Number(body.reviewCount) || 1,
    specs: body.specs || {},
    images:
      body.images && body.images.length > 0
        ? body.images
        : ['https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=800&q=80'],
    colors: body.colors || ['Black'],
    ...(body.options !== undefined ? { options: body.options } : {}),
    shortDesc:
      body.shortDesc ||
      `${body.name} available at Brixo Computers Sri Lanka with official warranty.`,
    isFeatured: Boolean(body.isFeatured),
    isNew: Boolean(body.isNew),
    isDeal: Boolean(body.isDeal)
  };
}

// GET all products with optional filters
exports.getProducts = async (req, res) => {
  const storage = getStorageMode(res);
  if (!storage) return;

  try {
    if (storage.mode === 'supabase') {
      let query = storage.supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });

      if (req.query.category && req.query.category !== 'all') {
        query = query.ilike('category', req.query.category);
      }
      if (req.query.stock === 'in') {
        query = query.eq('in_stock', true);
      } else if (req.query.stock === 'out') {
        query = query.eq('in_stock', false);
      }

      const { data, error } = await query;
      if (error) throw error;

      const products = filterAndSortProducts(data.map(mapRowToProduct), req.query);
      return res.json({
        success: true,
        count: products.length,
        data: products
      });
    }

    const products = filterAndSortProducts(readProductsFromFile(), req.query);
    return res.json({
      success: true,
      count: products.length,
      data: products
    });
  } catch (err) {
    console.error('Error in getProducts:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch products',
      error: err.message
    });
  }
};

// GET single product by ID
exports.getProductById = async (req, res) => {
  const storage = getStorageMode(res);
  if (!storage) return;

  try {
    if (storage.mode === 'supabase') {
      const { data, error } = await storage.supabase
        .from('products')
        .select('*')
        .eq('id', req.params.id)
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        return res.status(404).json({
          success: false,
          message: `Product with ID ${req.params.id} not found`
        });
      }

      return res.json({
        success: true,
        data: mapRowToProduct(data)
      });
    }

    const products = readProductsFromFile();
    const product = products.find((p) => p.id === req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: `Product with ID ${req.params.id} not found`
      });
    }

    return res.json({
      success: true,
      data: product
    });
  } catch (err) {
    console.error('Error in getProductById:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch product',
      error: err.message
    });
  }
};

// POST create new product
exports.createProduct = async (req, res) => {
  const storage = getStorageMode(res);
  if (!storage) return;

  const body = req.body;
  if (!body.name || !body.category || !body.cashPrice) {
    return res.status(400).json({
      success: false,
      message: 'Name, Category, and Cash Discount Price are required fields'
    });
  }

  try {
    const newProduct = buildNewProduct(body);

    if (storage.mode === 'supabase') {
      const { data, error } = await storage.supabase
        .from('products')
        .insert(mapProductToRow(newProduct))
        .select('*')
        .single();

      if (error) throw error;

      return res.status(201).json({
        success: true,
        message: 'Product added successfully',
        data: mapRowToProduct(data)
      });
    }

    const products = readProductsFromFile();
    products.unshift(newProduct);
    if (!writeProductsToFile(products)) {
      return res.status(500).json({
        success: false,
        message: 'Failed to persist new product to storage'
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Product added successfully',
      data: newProduct
    });
  } catch (err) {
    console.error('Error in createProduct:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to create product',
      error: err.message
    });
  }
};

// PUT update existing product
exports.updateProduct = async (req, res) => {
  const storage = getStorageMode(res);
  if (!storage) return;

  try {
    if (storage.mode === 'supabase') {
      const { data: existingRow, error: fetchError } = await storage.supabase
        .from('products')
        .select('*')
        .eq('id', req.params.id)
        .maybeSingle();

      if (fetchError) throw fetchError;
      if (!existingRow) {
        return res.status(404).json({
          success: false,
          message: `Product with ID ${req.params.id} not found`
        });
      }

      const existing = mapRowToProduct(existingRow);
      const updated = {
        ...existing,
        ...req.body,
        id: existing.id,
        regularPrice:
          req.body.regularPrice !== undefined
            ? Number(req.body.regularPrice)
            : existing.regularPrice,
        cashPrice:
          req.body.cashPrice !== undefined ? Number(req.body.cashPrice) : existing.cashPrice,
        stockCount:
          req.body.stockCount !== undefined ? Number(req.body.stockCount) : existing.stockCount,
        inStock:
          req.body.inStock !== undefined ? Boolean(req.body.inStock) : existing.inStock,
        specs: {
          ...existing.specs,
          ...(req.body.specs || {})
        }
      };

      const rowToUpdate = mapProductToRow(updated);
      delete rowToUpdate.id;

      const { data, error } = await storage.supabase
        .from('products')
        .update(rowToUpdate)
        .eq('id', req.params.id)
        .select('*')
        .single();

      if (error) throw error;

      return res.json({
        success: true,
        message: 'Product updated successfully',
        data: mapRowToProduct(data)
      });
    }

    const products = readProductsFromFile();
    const index = products.findIndex((p) => p.id === req.params.id);

    if (index === -1) {
      return res.status(404).json({
        success: false,
        message: `Product with ID ${req.params.id} not found`
      });
    }

    const existing = products[index];
    const updated = {
      ...existing,
      ...req.body,
      id: existing.id,
      regularPrice:
        req.body.regularPrice !== undefined ? Number(req.body.regularPrice) : existing.regularPrice,
      cashPrice:
        req.body.cashPrice !== undefined ? Number(req.body.cashPrice) : existing.cashPrice,
      stockCount:
        req.body.stockCount !== undefined ? Number(req.body.stockCount) : existing.stockCount,
      inStock: req.body.inStock !== undefined ? Boolean(req.body.inStock) : existing.inStock,
      specs: {
        ...existing.specs,
        ...(req.body.specs || {})
      }
    };

    products[index] = updated;
    if (!writeProductsToFile(products)) {
      return res.status(500).json({
        success: false,
        message: 'Failed to persist updated product to storage'
      });
    }

    return res.json({
      success: true,
      message: 'Product updated successfully',
      data: updated
    });
  } catch (err) {
    console.error('Error in updateProduct:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to update product',
      error: err.message
    });
  }
};

// PATCH toggle stock status (quick out-of-stock management)
exports.toggleStock = async (req, res) => {
  const storage = getStorageMode(res);
  if (!storage) return;

  try {
    if (storage.mode === 'supabase') {
      const { data: existing, error: fetchError } = await storage.supabase
        .from('products')
        .select('id, in_stock, stock_count')
        .eq('id', req.params.id)
        .maybeSingle();

      if (fetchError) throw fetchError;
      if (!existing) {
        return res.status(404).json({
          success: false,
          message: `Product with ID ${req.params.id} not found`
        });
      }

      const nextInStock =
        req.body.inStock !== undefined ? Boolean(req.body.inStock) : !existing.in_stock;

      let nextStockCount = existing.stock_count;
      if (req.body.stockCount !== undefined) {
        nextStockCount = Number(req.body.stockCount);
      } else if (!nextInStock) {
        nextStockCount = 0;
      } else if (nextInStock && existing.stock_count === 0) {
        nextStockCount = 5;
      }

      const { data, error } = await storage.supabase
        .from('products')
        .update({ in_stock: nextInStock, stock_count: nextStockCount })
        .eq('id', req.params.id)
        .select('id, in_stock, stock_count')
        .single();

      if (error) throw error;

      return res.json({
        success: true,
        message: `Product ${data.id} stock updated to ${data.in_stock ? 'IN STOCK' : 'OUT OF STOCK'}`,
        data: {
          id: data.id,
          inStock: data.in_stock,
          stockCount: data.stock_count
        }
      });
    }

    const products = readProductsFromFile();
    const product = products.find((p) => p.id === req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: `Product with ID ${req.params.id} not found`
      });
    }

    if (req.body.inStock !== undefined) {
      product.inStock = Boolean(req.body.inStock);
    } else {
      product.inStock = !product.inStock;
    }

    if (req.body.stockCount !== undefined) {
      product.stockCount = Number(req.body.stockCount);
    } else if (!product.inStock) {
      product.stockCount = 0;
    } else if (product.inStock && product.stockCount === 0) {
      product.stockCount = 5;
    }

    if (!writeProductsToFile(products)) {
      return res.status(500).json({
        success: false,
        message: 'Failed to persist stock update to storage'
      });
    }

    return res.json({
      success: true,
      message: `Product ${product.id} stock updated to ${product.inStock ? 'IN STOCK' : 'OUT OF STOCK'}`,
      data: {
        id: product.id,
        inStock: product.inStock,
        stockCount: product.stockCount
      }
    });
  } catch (err) {
    console.error('Error in toggleStock:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to toggle stock',
      error: err.message
    });
  }
};

// DELETE product
exports.deleteProduct = async (req, res) => {
  const storage = getStorageMode(res);
  if (!storage) return;

  try {
    if (storage.mode === 'supabase') {
      const { data, error } = await storage.supabase
        .from('products')
        .delete()
        .eq('id', req.params.id)
        .select('*')
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        return res.status(404).json({
          success: false,
          message: `Product with ID ${req.params.id} not found`
        });
      }

      return res.json({
        success: true,
        message: `Product ${req.params.id} deleted successfully`,
        data: mapRowToProduct(data)
      });
    }

    let products = readProductsFromFile();
    const product = products.find((p) => p.id === req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: `Product with ID ${req.params.id} not found`
      });
    }

    products = products.filter((p) => p.id !== req.params.id);
    if (!writeProductsToFile(products)) {
      return res.status(500).json({
        success: false,
        message: 'Failed to persist product deletion to storage'
      });
    }

    return res.json({
      success: true,
      message: `Product ${req.params.id} deleted successfully`,
      data: product
    });
  } catch (err) {
    console.error('Error in deleteProduct:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete product',
      error: err.message
    });
  }
};

// GET Dashboard Stats
exports.getStats = async (req, res) => {
  const storage = getStorageMode(res);
  if (!storage) return;

  try {
    if (storage.mode === 'supabase') {
      const { data, error } = await storage.supabase
        .from('products')
        .select('category, in_stock, cash_price, stock_count');

      if (error) throw error;

      const products = data.map((row) => ({
        category: row.category,
        inStock: Boolean(row.in_stock),
        cashPrice: Number(row.cash_price),
        stockCount: Number(row.stock_count)
      }));

      return res.json({
        success: true,
        data: computeStats(products)
      });
    }

    const products = readProductsFromFile();
    return res.json({
      success: true,
      data: computeStats(products)
    });
  } catch (err) {
    console.error('Error in getStats:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to compute stats',
      error: err.message
    });
  }
};
