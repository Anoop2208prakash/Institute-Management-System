"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// server/src/routes/onlineExamRoutes.ts
const express_1 = require("express");
const onlineExamController_1 = require("../controllers/onlineExamController");
const auth_1 = require("../middlewares/auth"); // UPDATED: Changed from authenticate to protect
const router = (0, express_1.Router)();
/**
 * @route   GET /api/online-exams
 * @desc    Fetch all tests/exams created by the logged-in teacher
 */
router.get('/', auth_1.authenticate, onlineExamController_1.getTeacherTests);
/**
 * @route   POST /api/online-exams
 * @desc    Initialize a new online exam session
 */
router.post('/', auth_1.authenticate, onlineExamController_1.createTest);
/**
 * @route   POST /api/online-exams/question
 * @desc    Add a single question to an existing exam
 */
router.post('/question', auth_1.authenticate, onlineExamController_1.addQuestion);
/**
 * @route   POST /api/online-exams/questions/bulk
 * @desc    NEW: Add multiple questions at once via JSON/Array
 */
router.post('/questions/bulk', auth_1.authenticate, onlineExamController_1.addBulkQuestions);
/**
 * @route   DELETE /api/online-exams/:id
 * @desc    Permanently remove an exam and its associated questions
 */
router.delete('/:id', auth_1.authenticate, onlineExamController_1.deleteTest);
exports.default = router;
