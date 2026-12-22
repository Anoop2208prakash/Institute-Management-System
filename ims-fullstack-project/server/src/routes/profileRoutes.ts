import { Router } from 'express';
import {
    getProfile,
    updateMyProfile
} from '../controllers/profileController';
import { authenticate } from '../middlewares/auth';
import { upload } from '../middlewares/upload';

const router = Router();

// ------------------------------------------
// 1. GET PROFILE
// GET /api/profile
// ------------------------------------------
router.get(
    '/',
    authenticate,
    getProfile
);

// ------------------------------------------
// 2. GET MY PROFILE
// GET /api/profile/me
// ------------------------------------------
router.get(
    '/me',
    authenticate,
    getProfile
);

// ------------------------------------------
// 3. UPDATE PROFILE
// PUT /api/profile
// ------------------------------------------
router.put(
    '/',
    authenticate,
    upload.single('avatar'),
    updateMyProfile
);

// ------------------------------------------
// 4. UPDATE MY PROFILE
// PUT /api/profile/me
// ------------------------------------------
router.put(
    '/me',
    authenticate,
    upload.single('avatar'),
    updateMyProfile
);

export default router;