"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const profileController_1 = require("../controllers/profileController");
const auth_1 = require("../middlewares/auth");
const upload_1 = require("../middlewares/upload");
const router = (0, express_1.Router)();
// ------------------------------------------
// 1. GET PROFILE
// GET /api/profile
// ------------------------------------------
router.get('/', auth_1.authenticate, profileController_1.getProfile);
// ------------------------------------------
// 2. GET MY PROFILE
// GET /api/profile/me
// ------------------------------------------
router.get('/me', auth_1.authenticate, profileController_1.getProfile);
// ------------------------------------------
// 3. UPDATE PROFILE
// PUT /api/profile
// ------------------------------------------
router.put('/', auth_1.authenticate, upload_1.upload.single('avatar'), profileController_1.updateMyProfile);
// ------------------------------------------
// 4. UPDATE MY PROFILE
// PUT /api/profile/me
// ------------------------------------------
router.put('/me', auth_1.authenticate, upload_1.upload.single('avatar'), profileController_1.updateMyProfile);
exports.default = router;
