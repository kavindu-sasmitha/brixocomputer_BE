const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const requireAdminAuth = require('../middleware/auth');

// Stats route (accessible for admin dashboard)
router.get('/stats', productController.getStats);

// Public read routes for store customers
router.get('/', productController.getProducts);
router.get('/:id', productController.getProductById);

// Protected Admin mutations (Requires username: daham / password: daham123 token)
router.post('/', requireAdminAuth, productController.createProduct);
router.put('/:id', requireAdminAuth, productController.updateProduct);
router.patch('/:id/stock', requireAdminAuth, productController.toggleStock);
router.delete('/:id', requireAdminAuth, productController.deleteProduct);

module.exports = router;
