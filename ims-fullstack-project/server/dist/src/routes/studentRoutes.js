"use strict";
Object.defineProperty(exports, "__esModule", { value: true });

// server/src/routes/studentRoutes.js
const express_1 = require("express");
const studentController_1 = require("../controllers/studentController");
const auth_1 = require("../middlewares/auth");
const upload_1 = require("../middlewares/upload");

const router = (0, express_1.Router)();

const ADMIN_ROLES = ["SUPER ADMIN", "ADMIN", "ADMINISTRATOR"];
const STUDENT_ROLES = ["STUDENT"];

// --- ADMIN & SUPER ADMIN ROUTES ---
router.post(
  "/register",
  auth_1.authenticate,
  (0, auth_1.authorize)(ADMIN_ROLES),
  upload_1.upload.single("profileImage"),
  studentController_1.registerStudent
);

router.get(
  "/",
  auth_1.authenticate,
  (0, auth_1.authorize)(ADMIN_ROLES),
  studentController_1.getStudents
);

router.put(
  "/:id",
  auth_1.authenticate,
  (0, auth_1.authorize)(ADMIN_ROLES),
  studentController_1.updateStudent
);

router.delete(
  "/:id",
  auth_1.authenticate,
  (0, auth_1.authorize)(ADMIN_ROLES),
  studentController_1.deleteStudent
);

// --- STUDENT PORTAL ROUTES ---
router.get(
  "/my-subjects",
  auth_1.authenticate,
  (0, auth_1.authorize)(STUDENT_ROLES),
  studentController_1.getMySubjects
);

router.get(
  "/my-attendance",
  auth_1.authenticate,
  (0, auth_1.authorize)(STUDENT_ROLES),
  studentController_1.getMyAttendance
);

router.get(
  "/my-results",
  auth_1.authenticate,
  (0, auth_1.authorize)(STUDENT_ROLES),
  studentController_1.getMyResults
);

router.get(
  "/my-invoices",
  auth_1.authenticate,
  (0, auth_1.authorize)(STUDENT_ROLES),
  studentController_1.getMyInvoices
);

router.get(
  "/admit-card",
  auth_1.authenticate,
  (0, auth_1.authorize)(STUDENT_ROLES),
  studentController_1.getAdmitCard
);

exports.default = router;