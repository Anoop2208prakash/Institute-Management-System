"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// server/src/routes/profileRoutes.ts
const express_1 = require("express");
const profileController_1 = require("../controllers/profileController");
const auth_1 = require("../middlewares/auth");
const upload_1 = require("../middlewares/upload");
const router = (0, express_1.Router)();
/**
 * @route   GET /api/profile
 * @desc    Fetch personal profile data.
 * ALIGNED: Changed from '/me' to '/' to match frontend call
 * @access  Private
 */
router.get('/', auth_1.authenticate, profileController_1.getProfile);
/**
 * @route   GET /api/profile/me
 * @desc    Alias for /me if needed for other parts of the system
 */
router.get('/me', auth_1.authenticate, profileController_1.getProfile);
/**
 * @route   PUT /api/profile
 * @desc    Update personal profile and upload a new avatar
 * @access  Private
 */
router.put('/', auth_1.authenticate, upload_1.upload.single('avatar'), profileController_1.updateMyProfile);
exports.default = router;
