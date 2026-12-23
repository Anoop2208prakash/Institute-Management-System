// server/src/routes/subjectRoutes.ts

import { Router } from 'express';

import {
  getSubjects,
  createSubject,
  deleteSubject
} from '../controllers/subjectController';

import {
  authenticate,
  authorize
} from '../middlewares/auth';

const router = Router();

// GET All Subjects
router.get('/', getSubjects);

// CREATE Subject
router.post(
  '/',
  authenticate,
  authorize(['super_admin', 'admin']),
  createSubject
);

// DELETE Subject
router.delete(
  '/:id',
  authenticate,
  authorize(['super_admin', 'admin']),
  deleteSubject
);

export default router;