"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// server/src/routes/announcementRoutes.ts
const express_1 = require("express");
const announcementController_1 = require("../controllers/announcementController");
const auth_1 = require("../middlewares/auth");
const router = (0, express_1.Router)();
/**
 * @route   GET /api/announcements
 * @desc    Fetch all active announcements
 * @access  Public (Standard for internal dashboards)
 */
router.get('/', announcementController_1.getAnnouncements);
/**
 * @route   POST /api/announcements
 * @desc    Create a new announcement
 * @access  Private (Admin/Super Admin)
 */
router.post('/', auth_1.authenticate, announcementController_1.createAnnouncement);
/**
 * @route   DELETE /api/announcements/:id
 * @desc    Delete an announcement by ID
 * @access  Private (Admin/Super Admin)
 */
router.delete('/:id', auth_1.authenticate, announcementController_1.deleteAnnouncement);
exports.default = router;
