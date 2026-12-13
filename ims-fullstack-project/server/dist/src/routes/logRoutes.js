"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const logController_1 = require("../controllers/logController");
const auth_1 = require("../middlewares/auth");
const router = (0, express_1.Router)();
// --- System Activity Logs ---
/**
 * @route   GET /api/logs
 * @desc    Admin Only: Fetch a unified timeline of all system activities
 * (Library loans, Complaints, and General actions)
 */
router.get('/', auth_1.authenticate, logController_1.getSystemLogs);
exports.default = router;
