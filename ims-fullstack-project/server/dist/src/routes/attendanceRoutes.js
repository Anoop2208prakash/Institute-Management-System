"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// server/src/routes/attendanceRoutes.ts
const express_1 = require("express");
const attendanceController_1 = require("../controllers/attendanceController");
const auth_1 = require("../middlewares/auth");
const router = (0, express_1.Router)();
/**
 * @route   GET /api/attendance/meta
 * @desc    Get dropdown data (classes/subjects) for the teacher
 */
router.get('/meta', auth_1.authenticate, attendanceController_1.getTeacherClasses);
/**
 * @route   GET /api/attendance/sheet
 * @desc    Get student grid for marking attendance
 */
router.get('/sheet', auth_1.authenticate, attendanceController_1.getAttendanceSheet);
/**
 * @route   POST /api/attendance
 * @desc    Save/Submit attendance records
 */
router.post('/', auth_1.authenticate, attendanceController_1.saveAttendance);
exports.default = router;
