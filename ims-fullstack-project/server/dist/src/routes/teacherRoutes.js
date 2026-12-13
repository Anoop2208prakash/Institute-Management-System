"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// server/src/routes/teacherRoutes.ts
const express_1 = require("express");
const teacherController_1 = require("../controllers/teacherController");
const auth_1 = require("../middlewares/auth"); // UPDATED: Changed from authenticate to protect
const router = (0, express_1.Router)();
/**
 * @route   GET /api/teacher/my-subjects
 * @desc    Fetch all subjects and classes assigned to the logged-in teacher
 * @access  Private (Teacher)
 */
router.get('/my-subjects', auth_1.authenticate, (0, auth_1.authorize)(['teacher']), teacherController_1.getMySubjects);
/**
 * @route   POST /api/teacher/attendance
 * @desc    Submit daily attendance for a specific class/subject
 * @access  Private (Teacher)
 */
router.post('/attendance', auth_1.authenticate, (0, auth_1.authorize)(['teacher']), teacherController_1.markAttendance);
/**
 * @route   POST /api/teacher/marks
 * @desc    Enter or update student marks for assigned subjects
 * @access  Private (Teacher)
 */
router.post('/marks', auth_1.authenticate, (0, auth_1.authorize)(['teacher']), teacherController_1.enterMarks);
exports.default = router;
