const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const productRoutes = require('./routes/productRoutes');
const { isSupabaseConfigured } = require('./lib/supabase');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
  : null;

// Middleware
app.use(cors({
  origin: allowedOrigins && allowedOrigins.length > 0 ? allowedOrigins : '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Simple request logger
app.use((req, res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.originalUrl}`);
  next();
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Brixo Computers API',
    storage: isSupabaseConfigured() ? 'supabase' : 'local-json',
    endpoints: {
      health: '/api/health',
      products: '/api/products',
      stats: '/api/products/stats'
    }
  });
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Brixo Computers API',
    storage: isSupabaseConfigured() ? 'supabase' : 'local-json',
    timestamp: new Date().toISOString()
  });
});

// Admin Authentication endpoint
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  const expectedUsername = process.env.ADMIN_USERNAME || 'daham';
  const expectedPassword = process.env.ADMIN_PASSWORD || 'daham123';
  const adminToken = process.env.ADMIN_TOKEN || 'brixo-admin-token-daham-2026';

  if (username === expectedUsername && password === expectedPassword) {
    return res.json({
      success: true,
      message: 'Authentication successful',
      token: adminToken,
      user: {
        username: expectedUsername,
        role: 'admin',
        name: 'Daham'
      }
    });
  }

  return res.status(401).json({
    success: false,
    message: 'Invalid username or password'
  });
});

// API Routes
app.use('/api/products', productRoutes);

// 404 handler for API routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint ${req.method} ${req.url} not found`
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server Error:', err);
  res.status(500).json({
    success: false,
    message: 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

if (!process.env.VERCEL && require.main === module) {
  app.listen(PORT, () => {
    console.log(`=========================================`);
    console.log(`Brixo Computers Backend Server running!`);
    console.log(`URL: http://localhost:${PORT}`);
    console.log(`Storage: ${isSupabaseConfigured() ? 'Supabase' : 'Local JSON fallback'}`);
    console.log(`Products API: http://localhost:${PORT}/api/products`);
    console.log(`Stats API: http://localhost:${PORT}/api/products/stats`);
    console.log(`=========================================`);
  });
}

module.exports = app;
