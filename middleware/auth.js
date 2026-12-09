// Authentication Middleware for Brixo Computers Admin
module.exports = function requireAdminAuth(req, res, next) {
  const adminToken = process.env.ADMIN_TOKEN || 'brixo-admin-token-daham-2026';
  const authHeader = req.headers['authorization'];

  if (!authHeader) {
    return res.status(401).json({
      success: false,
      message: 'Unauthorized: Admin authentication token required'
    });
  }

  const token = authHeader.replace(/^Bearer\s+/i, '').trim();

  if (token === adminToken) {
    return next();
  }

  return res.status(403).json({
    success: false,
    message: 'Forbidden: Invalid admin credentials'
  });
};
