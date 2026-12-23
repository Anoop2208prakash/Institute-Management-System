// server/src/routes/batchRoutes.ts

import { Router } from 'express';

import {
  getBatches,
  getBatchById,
  getBatchesByProgram,
  createBatch,
  getBatchSemesters,
  syncBatchSemesters,
  getBatchStudents,
  getBatchCurrentSemester,
  getStudentAcademicDetails,
  assignStudentBatch,
  getAcademicYear,
  getBatchStats,
  syncBatches
} from '../controllers/batchController';

import {
  authenticate,
  authorize
} from '../middlewares/auth';

const router = Router();

// --------------------------------------
// AUTHENTICATION & AUTHORIZATION
// --------------------------------------

// Academic batch management is restricted
// to administrators and super administrators.

router.use(
  authenticate,
  authorize(['super_admin', 'admin'])
);

// --------------------------------------
// 1. ACADEMIC STATISTICS
// --------------------------------------

// GET /api/batches/stats

router.get(
  '/stats',
  getBatchStats
);

// --------------------------------------
// 2. CURRENT ACADEMIC YEAR
// --------------------------------------

// GET /api/batches/academic-year

router.get(
  '/academic-year',
  getAcademicYear
);

// --------------------------------------
// 3. SYNCHRONIZE ALL ACADEMIC BATCHES
// --------------------------------------

// POST /api/batches/sync

router.post(
  '/sync',
  syncBatches
);

// --------------------------------------
// 4. GET BATCHES BY PROGRAM
// --------------------------------------

// GET /api/batches/program/:classId

router.get(
  '/program/:classId',
  getBatchesByProgram
);

// --------------------------------------
// 5. GET STUDENT CURRENT SEMESTER
// --------------------------------------

// GET /api/batches/student/:studentId/current-semester

router.get(
  '/student/:studentId/current-semester',
  getStudentAcademicDetails
);

// --------------------------------------
// 6. ASSIGN STUDENT TO ACADEMIC BATCH
// --------------------------------------

// POST /api/batches/student/:studentId/assign

router.post(
  '/student/:studentId/assign',
  assignStudentBatch
);

// --------------------------------------
// 7. GET ALL ACADEMIC BATCHES
// --------------------------------------

// GET /api/batches
//
// Optional filters:
// ?classId=PROGRAM_ID
// ?admissionYear=2026
// ?status=ACTIVE

router.get(
  '/',
  getBatches
);

// --------------------------------------
// 8. CREATE OR INITIALIZE ACADEMIC BATCH
// --------------------------------------

// POST /api/batches
//
// Used for advance admissions,
// historical batches and manual recovery.

router.post(
  '/',
  createBatch
);

// --------------------------------------
// 9. GET BATCH STUDENTS
// --------------------------------------

// GET /api/batches/:id/students
//
// Optional pagination:
// ?page=1&limit=20&search=studentName

router.get(
  '/:id/students',
  getBatchStudents
);

// --------------------------------------
// 10. GET BATCH SEMESTERS
// --------------------------------------

// GET /api/batches/:id/semesters

router.get(
  '/:id/semesters',
  getBatchSemesters
);

// --------------------------------------
// 11. GET CURRENT BATCH SEMESTER
// --------------------------------------

// GET /api/batches/:id/current-semester

router.get(
  '/:id/current-semester',
  getBatchCurrentSemester
);

// --------------------------------------
// 12. SYNCHRONIZE BATCH SEMESTERS
// --------------------------------------

// POST /api/batches/:id/semesters/sync
//
// Automatically repairs missing semesters
// without replacing existing records.

router.post(
  '/:id/semesters/sync',
  syncBatchSemesters
);

// --------------------------------------
// 13. GET SINGLE ACADEMIC BATCH
// --------------------------------------

// GET /api/batches/:id
//
// Keep this route after static routes
// to avoid route parameter conflicts.

router.get(
  '/:id',
  getBatchById
);

// --------------------------------------
// EXPORT ROUTER
// --------------------------------------

export default router;