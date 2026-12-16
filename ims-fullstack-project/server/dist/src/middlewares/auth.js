// server/src/middlewares/auth.js
const jwt = require('jsonwebtoken');

const normalizeRole = (role) => {
  if (!role || typeof role !== 'string') return '';
  return role.toUpperCase().replace(/_/g, ' ').trim();
};

const authenticate = (req, res, next) => {
  try {
    const authHeader = req.header('Authorization') || req.headers.authorization;
    if (!authHeader) {
      res.status(401).json({ message: 'Access Denied. No token provided.' });
      return;
    }

    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : authHeader.trim();

    if (!token) {
      res.status(401).json({ message: 'Access Denied. No token provided.' });
      return;
    }

    if (!process.env.JWT_SECRET) {
      console.error('JWT_SECRET is missing in environment variables.');
      res.status(500).json({ message: 'Server configuration error.' });
      return;
    }

    const verified = jwt.verify(token, process.env.JWT_SECRET);
    req.user = verified;
    next();
  } catch (err) {
    console.error('Token verification failed:', err);
    res.status(401).json({ message: 'Invalid or expired token.' });
  }
};

const authorize = (roles = []) => {
  return (req, res, next) => {
    try {
      if (!req.user || !req.user.role) {
        res.status(403).json({ message: 'Forbidden: No role assigned to user.' });
        return;
      }

      const userRole = normalizeRole(req.user.role);
      const allowedList = Array.isArray(roles) ? roles : [roles];
      const normalizedAllowedRoles = allowedList.map(normalizeRole).filter(Boolean);

      if (!normalizedAllowedRoles.includes(userRole)) {
        res.status(403).json({
          message: `Forbidden: Access restricted. Your role: ${userRole}`,
        });
        return;
      }

      next();
    } catch (err) {
      console.error('Authorization error:', err);
      res.status(500).json({ message: 'Authorization check failed.' });
    }
  };
};

const adminOnly = (req, res, next) => {
  try {
    if (!req.user || !req.user.role) {
      res.status(403).json({ message: 'Access denied. Authentication required.' });
      return;
    }

    const userRole = normalizeRole(req.user.role);
    const allowedAdmins = ['ADMIN', 'WARDEN', 'SUPER ADMIN', 'ADMINISTRATOR'];

    if (allowedAdmins.includes(userRole)) {
      next();
      return;
    }

    res.status(403).json({
      message: `Forbidden: ${userRole} lacks administrative privileges.`,
    });
  } catch (err) {
    console.error('Admin check error:', err);
    res.status(500).json({ message: 'Admin authorization check failed.' });
  }
};

exports.authenticate = authenticate;
exports.authorize = authorize;
exports.adminOnly = adminOnly;