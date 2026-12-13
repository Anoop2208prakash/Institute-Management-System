"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// server/src/routes/markRoutes.ts
const express_1 = require("express");
const markController_1 = require("../controllers/markController");
const auth_1 = require("../middlewares/auth"); // UPDATED: Changed from authenticate to protect
const router = (0, express_1.Router)();
/**
 * @route   GET /api/marks/exams
 * @desc    Get all exams assigned to the logged-in teacher for grading
 */
router.get('/exams', auth_1.authenticate, markController_1.getTeacherExams);
/**
 * @route   GET /api/marks/sheet/:examId
 * @desc    Fetch the grading sheet (student list) for a specific exam
 */
router.get('/sheet/:examId', auth_1.authenticate, markController_1.getMarksSheet);
/**
 * @route   POST /api/marks
 * @desc    Submit or update marks for students in a specific exam
 */
router.post('/', auth_1.authenticate, markController_1.saveMarks);
exports.default = router;
