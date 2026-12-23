"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const hostelController_1 = require("../controllers/hostelController");
const auth_1 = require("../middlewares/auth");
const router = (0, express_1.Router)();
// --- Data Fetching ---
router.get('/stats', auth_1.authenticate, hostelController_1.getHostelStats);
router.get('/pending', auth_1.authenticate, hostelController_1.getPendingAllocations);
router.get('/rooms/available', auth_1.authenticate, hostelController_1.getAvailableRooms);
// --- Student Specific Portal ---
router.get('/my-allocation', auth_1.authenticate, hostelController_1.getMyAllocation);
// --- Action Endpoints ---
router.get('/all-residents', auth_1.authenticate, hostelController_1.getAllResidents);
router.get('/:hostelId/residents', auth_1.authenticate, hostelController_1.getHostelResidents);
router.get('/gate-pass/:id', auth_1.authenticate, hostelController_1.getGatePassData);
// --- Management Endpoints (Admin/Super Admin/Warden) ---
// Allocate Room
router.post('/allocate', auth_1.authenticate, (0, auth_1.authorize)(['super_admin', 'admin', 'warden']), hostelController_1.allocateRoom);
// Create Room
router.post('/rooms', auth_1.authenticate, (0, auth_1.authorize)(['super_admin', 'admin', 'warden']), hostelController_1.createRoom);
// Update Room
router.put('/room/:roomId', auth_1.authenticate, (0, auth_1.authorize)(['super_admin', 'admin', 'warden']), hostelController_1.updateRoom);
// Create Hostel Block
router.post('/create-hostel', auth_1.authenticate, (0, auth_1.authorize)(['super_admin', 'admin', 'warden']), hostelController_1.createHostel);
// Checkout Student
router.patch('/checkout/:id', auth_1.authenticate, (0, auth_1.authorize)(['super_admin', 'admin', 'warden']), hostelController_1.checkoutStudent);
// Delete Room
router.delete('/room/:roomId', auth_1.authenticate, (0, auth_1.authorize)(['super_admin', 'admin', 'warden']), hostelController_1.deleteRoom);
// --- NEW: DELETE HOSTEL BLOCK ---
// Hostel block can only be deleted when all rooms are removed.
router.delete('/block/:hostelId', auth_1.authenticate, (0, auth_1.authorize)(['super_admin', 'admin', 'warden']), hostelController_1.deleteHostel);
// Transfer Resident
router.post('/transfer', auth_1.authenticate, (0, auth_1.authorize)(['super_admin', 'admin', 'warden']), hostelController_1.transferResident);
// --- Complaint Endpoints ---
router.get('/my-complaints', auth_1.authenticate, hostelController_1.getMyComplaints);
router.post('/submit-complaint', auth_1.authenticate, hostelController_1.submitComplaint);
// --- Student Gate Pass Endpoints ---
router.post('/gatepass/apply', auth_1.authenticate, hostelController_1.applyGatePass);
router.get('/gatepass/my-requests', auth_1.authenticate, hostelController_1.getMyGatePasses);
// --- Admin/Warden Gate Pass Endpoints ---
router.get('/gatepass/all', auth_1.authenticate, (0, auth_1.authorize)(['super_admin', 'admin', 'warden']), hostelController_1.getAllGatePasses);
// Update Gate Pass Status
router.patch('/gatepass/:id/status', auth_1.authenticate, (0, auth_1.authorize)(['super_admin', 'admin', 'warden']), hostelController_1.updateGatePassStatus);
exports.default = router;
