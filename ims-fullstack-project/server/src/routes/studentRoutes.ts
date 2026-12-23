// server/src/routes/studentRoutes.ts

import { Router } from 'express';

import {
    registerStudent,
    getStudents,
    updateStudent,
    deleteStudent,
    getMyAcademicDetails,
    getMySubjects,
    getMyAttendance,
    getMyResults,
    getMyInvoices,
    getAdmitCard
} from '../controllers/studentController';

import {
    authenticate,
    authorize
} from '../middlewares/auth';

import { upload } from '../middlewares/upload';

const router = Router();

/**
 * ==========================================
 * ADMIN & SUPER ADMIN ROUTES
 * ==========================================
 *
 * Access restricted to administrative roles.
 */

// ------------------------------------------
// 1. REGISTER STUDENT
// ------------------------------------------

// POST /api/students/register
//
// Includes Cloudinary profile image upload.
//
// Academic fields:
// classId
// batchId (optional)
// admissionYear (optional)
// admissionDate (optional)
//
// The controller automatically creates or
// resolves the student's academic batch.

router.post(
    '/register',
    authenticate,
    authorize([
        'SUPER ADMIN',
        'ADMIN',
        'ADMINISTRATOR',
        'SUPER_ADMIN'
    ]),
    upload.single('profileImage'),
    registerStudent
);

// ------------------------------------------
// 2. GET STUDENT DIRECTORY
// ------------------------------------------

// GET /api/students
//
// Supported optional filters:
//
// ?classId=PROGRAM_ID
// ?batchId=BATCH_ID
// ?admissionYear=2027
// ?semesterNumber=1
// ?academicStatus=ACTIVE
// ?search=studentName

router.get(
    '/',
    authenticate,
    authorize([
        'SUPER ADMIN',
        'ADMIN',
        'ADMINISTRATOR',
        'SUPER_ADMIN'
    ]),
    getStudents
);

// ------------------------------------------
// 3. UPDATE STUDENT RECORD
// ------------------------------------------

// PUT /api/students/:id
//
// Supports assigning legacy students
// to their correct academic batch.
//
// Existing academic history is protected
// by the student controller.

router.put(
    '/:id',
    authenticate,
    authorize([
        'SUPER ADMIN',
        'ADMIN',
        'ADMINISTRATOR',
        'SUPER_ADMIN'
    ]),
    updateStudent
);

// ------------------------------------------
// 4. DELETE STUDENT
// ------------------------------------------

// DELETE /api/students/:id
//
// Deleting a student does not delete
// their academic batch or semester schedule.

router.delete(
    '/:id',
    authenticate,
    authorize([
        'SUPER ADMIN',
        'ADMIN',
        'ADMINISTRATOR',
        'SUPER_ADMIN'
    ]),
    deleteStudent
);

/**
 * ==========================================
 * STUDENT PORTAL ROUTES
 * ==========================================
 *
 * Students can only access their own data.
 * Student identity is resolved from the
 * authenticated user's token.
 */

// ------------------------------------------
// 5. GET MY ACADEMIC DETAILS
// ------------------------------------------

// GET /api/students/my-academic-details
//
// Returns:
// - Program details
// - Academic batch
// - Admission year
// - Completion year
// - Course duration
// - Current semester
// - Academic status
// - Complete semester schedule

router.get(
    '/my-academic-details',
    authenticate,
    authorize(['STUDENT']),
    getMyAcademicDetails
);

// ------------------------------------------
// 6. GET MY SUBJECTS
// ------------------------------------------

// GET /api/students/my-subjects
//
// Returns current batch semester subjects
// and general program subjects.

router.get(
    '/my-subjects',
    authenticate,
    authorize(['STUDENT']),
    getMySubjects
);

// ------------------------------------------
// 7. GET MY ATTENDANCE
// ------------------------------------------

// GET /api/students/my-attendance
//
// Optional filters:
// ?subjectId=SUBJECT_ID
// ?semesterId=SEMESTER_ID

router.get(
    '/my-attendance',
    authenticate,
    authorize(['STUDENT']),
    getMyAttendance
);

// ------------------------------------------
// 8. GET MY RESULTS
// ------------------------------------------

// GET /api/students/my-results
//
// Optional filter:
// ?semesterId=SEMESTER_ID

router.get(
    '/my-results',
    authenticate,
    authorize(['STUDENT']),
    getMyResults
);

// ------------------------------------------
// 9. GET MY INVOICES
// ------------------------------------------

// GET /api/students/my-invoices

router.get(
    '/my-invoices',
    authenticate,
    authorize(['STUDENT']),
    getMyInvoices
);

// ------------------------------------------
// 10. GET ADMIT CARD
// ------------------------------------------

// GET /api/students/admit-card
//
// Returns upcoming examinations for
// the student's current academic semester.

router.get(
    '/admit-card',
    authenticate,
    authorize(['STUDENT']),
    getAdmitCard
);

// ------------------------------------------
// EXPORT ROUTER
// ------------------------------------------

export default router;