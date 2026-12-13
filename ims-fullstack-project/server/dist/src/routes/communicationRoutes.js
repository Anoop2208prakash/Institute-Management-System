"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const communicationController_1 = require("../controllers/communicationController");
// FIXED: Add adminOnly to the import statement
const auth_1 = require("../middlewares/auth");
const router = (0, express_1.Router)();
// Routes will now correctly find the 'adminOnly' function
router.get('/complaints', auth_1.authenticate, auth_1.adminOnly, communicationController_1.getComplaints);
router.patch('/complaints/:id/status', auth_1.authenticate, auth_1.adminOnly, communicationController_1.updateComplaintStatus);
exports.default = router;
