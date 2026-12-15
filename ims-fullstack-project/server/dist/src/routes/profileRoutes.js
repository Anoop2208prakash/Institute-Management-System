// server/src/routes/profileRoutes.ts
import { Router } from 'express';
import { getProfile, updateMyProfile } from '../controllers/profileController';
import { authenticate } from '../middlewares/auth';
import { upload } from '../middlewares/upload';

const router = Router();

router.get('/', authenticate, getProfile);
router.get('/me', authenticate, getProfile);

router.put('/', authenticate, upload.single('avatar'), updateMyProfile);
router.put('/me', authenticate, upload.single('avatar'), updateMyProfile);

export default router;