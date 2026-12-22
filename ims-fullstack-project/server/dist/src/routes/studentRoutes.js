"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// server/src/routes/studentRoutes.ts
const express_1 = require("express");
const studentController_1 = require("../controllers/studentController");
// FIXED: Changed 'protect' to 'authenticate'
const auth_1 = require("../middlewares/auth");
const upload_1 = require("../middlewares/upload");
const router = (0, express_1.Router)();
/**
 * --- ADMIN & SUPER ADMIN ROUTES ---
 * Access restricted to Administrative roles.
 * FIXED: Wrapped roles in a single array to resolve "Expected 1 argument, but got 6"
 */
// POST: Student Registration (Includes Cloudinary Upload)
router.post('/register', auth_1.authenticate, (0, auth_1.authorize)(['SUPER ADMIN', 'ADMIN', 'ADMINISTRATOR', 'SUPER_ADMIN']), upload_1.upload.single('profileImage'), studentController_1.registerStudent);
// GET: Fetch Student Directory
router.get('/', auth_1.authenticate, (0, auth_1.authorize)(['SUPER ADMIN', 'ADMIN', 'ADMINISTRATOR', 'SUPER_ADMIN']), studentController_1.getStudents);
// PUT: Update Student Record
router.put('/:id', auth_1.authenticate, (0, auth_1.authorize)(['SUPER ADMIN', 'ADMIN', 'ADMINISTRATOR', 'SUPER_ADMIN']), studentController_1.updateStudent);
// DELETE: Remove Student
router.delete('/:id', auth_1.authenticate, (0, auth_1.authorize)(['SUPER ADMIN', 'ADMIN', 'ADMINISTRATOR', 'SUPER_ADMIN']), studentController_1.deleteStudent);
/**
 * --- STUDENT PORTAL ROUTES ---
 * Access restricted to students for viewing their own data.
 */
router.get('/my-subjects', auth_1.authenticate, (0, auth_1.authorize)(['STUDENT']), studentController_1.getMySubjects);
router.get('/my-attendance', auth_1.authenticate, (0, auth_1.authorize)(['STUDENT']), studentController_1.getMyAttendance);
router.get('/my-results', auth_1.authenticate, (0, auth_1.authorize)(['STUDENT']), studentController_1.getMyResults);
router.get('/my-invoices', auth_1.authenticate, (0, auth_1.authorize)(['STUDENT']), studentController_1.getMyInvoices);
router.get('/admit-card', auth_1.authenticate, (0, auth_1.authorize)(['STUDENT']), studentController_1.getAdmitCard);
exports.default = router;
