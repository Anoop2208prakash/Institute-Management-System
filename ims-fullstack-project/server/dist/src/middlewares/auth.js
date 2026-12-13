"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminOnly = exports.authorize = exports.authenticate = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
/**
 * NAMED EXPORT: authenticate
 * FIXED: Renamed from 'protect' to 'authenticate' to resolve route import errors
 */
const authenticate = (req, res, next) => {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    if (!token) {
        res.status(401).json({ message: 'Access Denied. No token provided.' });
        return;
    }
    try {
        // Verifies the token using the secret from your .env file
        const verified = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET);
        // Attach user payload (id and role) to the request
        req.user = verified;
        next();
    }
    catch (err) {
        console.error("Token verification failed:", err);
        res.status(401).json({ message: 'Invalid or expired token.' });
    }
};
exports.authenticate = authenticate;
/**
 * NAMED EXPORT: authorize
 * FIXED: Changed parameter to a single array 'roles: string[]' to resolve
 * "Expected 1 argument, but got 6" IDE errors
 */
const authorize = (roles) => {
    return (req, res, next) => {
        if (!req.user || !req.user.role) {
            res.status(403).json({ message: 'Forbidden: No role assigned to user.' });
            return;
        }
        // Normalize user role (e.g., "super_admin" -> "SUPER ADMIN")
        const userRole = req.user.role.toUpperCase().replace(/_/g, ' ').trim();
        // Normalize input roles from the route definition
        const normalizedAllowedRoles = roles.map(r => r.toUpperCase().replace(/_/g, ' ').trim());
        if (!normalizedAllowedRoles.includes(userRole)) {
            res.status(403).json({
                message: `Forbidden: Access restricted. Your role: ${userRole}`
            });
            return;
        }
        next();
    };
};
exports.authorize = authorize;
/**
 * NAMED EXPORT: adminOnly
 * Quick middleware for general administrative access.
 */
const adminOnly = (req, res, next) => {
    if (!req.user || !req.user.role) {
        res.status(403).json({ message: "Access denied. Authentication required." });
        return;
    }
    const userRole = req.user.role.toUpperCase().replace(/_/g, ' ').trim();
    const allowedAdmins = ['ADMIN', 'WARDEN', 'SUPER ADMIN', 'ADMINISTRATOR'];
    if (allowedAdmins.includes(userRole)) {
        next();
    }
    else {
        res.status(403).json({ message: `Forbidden: ${userRole} lacks administrative privileges.` });
    }
};
exports.adminOnly = adminOnly;
