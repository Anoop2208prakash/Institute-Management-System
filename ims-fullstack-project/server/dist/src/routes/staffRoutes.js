"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// server/src/routes/staffRoutes.ts
const express_1 = require("express");
const staffController_1 = require("../controllers/staffController");
const upload_1 = require("../middlewares/upload"); // Use your Cloudinary upload middleware
const router = (0, express_1.Router)();
// FIXED: Use 'avatar' as the field name to match StaffRegister.tsx
router.post('/register', upload_1.upload.single('avatar'), staffController_1.registerStaff);
router.get('/', staffController_1.getAllStaff);
router.delete('/:id', staffController_1.deleteStaff);
exports.default = router;
