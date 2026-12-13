"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// server/src/routes/authRoutes.ts
const express_1 = require("express");
const authController_1 = require("../controllers/authController"); // Added 'register'
const upload_1 = require("../middlewares/upload"); // Import the Cloudinary upload middleware
const router = (0, express_1.Router)();
/**
 * @route   POST /api/auth/register
 * @desc    Register a new user with a profile image
 * @access  Public (or protected if you want only Admins to create users)
 */
// The 'avatar' string here must match the field name in your Frontend FormData
router.post('/register', upload_1.upload.single('avatar'), authController_1.register);
/**
 * @route   POST /api/auth/login
 * @desc    Authenticate user & get token
 * @access  Public
 */
router.post('/login', authController_1.login);
exports.default = router;
