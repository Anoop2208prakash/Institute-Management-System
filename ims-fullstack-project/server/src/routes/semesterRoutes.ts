// server/src/routes/semesterRoutes.ts

import { Router } from 'express';

import {
  getSemesters,
  getSemesterById,
  createSemester,
  deleteSemester,
  getSemestersByBatch,
  getActiveSemesters
} from '../controllers/semesterController';

import {
  authenticate,
  authorize
} from '../middlewares/auth';

const router = Router();

// --------------------------------------
// 1. GET ALL SEMESTERS
// --------------------------------------

// GET /api/semesters
//
// Supported filters:
// ?classId=PROGRAM_ID
// ?batchId=BATCH_ID
// ?admissionYear=2027
// ?semesterNumber=1
// ?status=ACTIVE
// ?includeLegacy=false

router.get(
  '/',
  getSemesters
);

// --------------------------------------
// 2. GET ACTIVE SEMESTERS
// --------------------------------------

// GET /api/semesters/active
//
// Optional filters:
// ?classId=PROGRAM_ID
// ?batchId=BATCH_ID

router.get(
  '/active',
  getActiveSemesters
);

// --------------------------------------
// 3. GET SEMESTERS BY ACADEMIC BATCH
// --------------------------------------

// GET /api/semesters/batch/:batchId

router.get(
  '/batch/:batchId',
  getSemestersByBatch
);

// --------------------------------------
// 4. GET SINGLE SEMESTER
// --------------------------------------

// GET /api/semesters/:id
//
// Keep this route after static GET routes
// to prevent route parameter conflicts.

router.get(
  '/:id',
  getSemesterById
);

// --------------------------------------
// 5. CREATE OR INITIALIZE SEMESTERS
// --------------------------------------

// POST /api/semesters
//
// Automatically generates or repairs
// semesters for the selected academic batch.
//
// Request body:
//
// {
//   "classId": "PROGRAM_ID",
//   "admissionYear": 2027
// }
//
// OR:
//
// {
//   "batchId": "BATCH_ID",
//   "semesterNumber": 1
// }

router.post(
  '/',
  authenticate,
  authorize(['super_admin', 'admin']),
  createSemester
);

// --------------------------------------
// 6. DELETE LEGACY SEMESTER
// --------------------------------------

// DELETE /api/semesters/:id
//
// Only eligible legacy semesters can
// be deleted.
//
// Automatically generated batch semesters
// and linked academic records are protected
// by the semester controller.

router.delete(
  '/:id',
  authenticate,
  authorize(['super_admin', 'admin']),
  deleteSemester
);

// --------------------------------------
// EXPORT ROUTER
// --------------------------------------

export default router;