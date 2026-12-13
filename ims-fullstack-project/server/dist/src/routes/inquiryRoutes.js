"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// server/src/routes/inquiryRoutes.ts
const express_1 = require("express");
const inquiryController_1 = require("../controllers/inquiryController");
const auth_1 = require("../middlewares/auth"); // UPDATED: Changed from authenticate to protect
const router = (0, express_1.Router)();
/**
 * @route   POST /api/inquiries
 * @desc    Public: Submit a new inquiry from the landing page
 */
router.post('/', inquiryController_1.createInquiry);
/**
 * @route   GET /api/inquiries
 * @desc    Admin Only: Fetch all inquiries for lead management
 */
router.get('/', auth_1.authenticate, inquiryController_1.getInquiries);
/**
 * @route   PUT /api/inquiries/:id/status
 * @desc    Admin Only: Update the follow-up status of an inquiry
 */
router.put('/:id/status', auth_1.authenticate, inquiryController_1.updateInquiryStatus);
/**
 * @route   DELETE /api/inquiries/:id
 * @desc    Admin Only: Remove an inquiry record
 */
router.delete('/:id', auth_1.authenticate, inquiryController_1.deleteInquiry);
exports.default = router;
