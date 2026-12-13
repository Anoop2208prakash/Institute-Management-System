"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// server/src/routes/dashboardRoutes.ts
const express_1 = require("express");
const dashboardController_1 = require("../controllers/dashboardController");
const auth_1 = require("../middlewares/auth"); // UPDATED: Changed from authenticate to protect
const router = (0, express_1.Router)();
/**
 * @route   GET /api/dashboard
 * @desc    Fetch aggregated statistics for the administrative dashboard
 * @access  Private
 */
router.get('/', auth_1.authenticate, dashboardController_1.getDashboardStats);
exports.default = router;
