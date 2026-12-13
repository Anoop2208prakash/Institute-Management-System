"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// server/src/routes/classRoutes.ts
const express_1 = require("express");
const classController_1 = require("../controllers/classController");
const auth_1 = require("../middlewares/auth");
const router = (0, express_1.Router)();
/**
 * @route   GET /api/classes
 * @desc    Public: Allow anyone (including Inquiry Form) to fetch the list of programs [cite: 14, 38]
 */
router.get('/', classController_1.getClasses);
/**
 * @route   ADMIN PROTECTED: Only Admins can modify programs [cite: 46, 47, 62]
 */
router.post('/', auth_1.authenticate, (0, auth_1.authorize)(['super_admin', 'admin']), classController_1.createClass);
router.put('/:id', auth_1.authenticate, (0, auth_1.authorize)(['super_admin', 'admin']), classController_1.updateClass);
router.delete('/:id', auth_1.authenticate, (0, auth_1.authorize)(['super_admin', 'admin']), classController_1.deleteClass);
exports.default = router;
