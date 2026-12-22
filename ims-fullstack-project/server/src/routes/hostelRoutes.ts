import { Router } from 'express';
import {
    getHostelStats,
    getPendingAllocations,
    allocateRoom,
    createRoom,
    updateRoom,
    createHostel,
    getAvailableRooms,
    getHostelResidents,
    deleteRoom,
    deleteHostel,
    getAllResidents,
    checkoutStudent,
    getGatePassData,
    getMyAllocation,
    getMyComplaints,
    submitComplaint,
    transferResident,
    applyGatePass,
    getMyGatePasses,
    getAllGatePasses,
    updateGatePassStatus
} from '../controllers/hostelController';

import { authenticate, authorize } from '../middlewares/auth';

const router = Router();

// --- Data Fetching ---
router.get('/stats', authenticate, getHostelStats);

router.get('/pending', authenticate, getPendingAllocations);

router.get('/rooms/available', authenticate, getAvailableRooms);

// --- Student Specific Portal ---
router.get('/my-allocation', authenticate, getMyAllocation);

// --- Action Endpoints ---
router.get('/all-residents', authenticate, getAllResidents);

router.get('/:hostelId/residents', authenticate, getHostelResidents);

router.get('/gate-pass/:id', authenticate, getGatePassData);

// --- Management Endpoints (Admin/Super Admin/Warden) ---

// Allocate Room
router.post(
    '/allocate',
    authenticate,
    authorize(['super_admin', 'admin', 'warden']),
    allocateRoom
);

// Create Room
router.post(
    '/rooms',
    authenticate,
    authorize(['super_admin', 'admin', 'warden']),
    createRoom
);

// Update Room
router.put(
    '/room/:roomId',
    authenticate,
    authorize(['super_admin', 'admin', 'warden']),
    updateRoom
);

// Create Hostel Block
router.post(
    '/create-hostel',
    authenticate,
    authorize(['super_admin', 'admin', 'warden']),
    createHostel
);

// Checkout Student
router.patch(
    '/checkout/:id',
    authenticate,
    authorize(['super_admin', 'admin', 'warden']),
    checkoutStudent
);

// Delete Room
router.delete(
    '/room/:roomId',
    authenticate,
    authorize(['super_admin', 'admin', 'warden']),
    deleteRoom
);

// --- NEW: DELETE HOSTEL BLOCK ---
// Hostel block can only be deleted when all rooms are removed.
router.delete(
    '/block/:hostelId',
    authenticate,
    authorize(['super_admin', 'admin', 'warden']),
    deleteHostel
);

// Transfer Resident
router.post(
    '/transfer',
    authenticate,
    authorize(['super_admin', 'admin', 'warden']),
    transferResident
);

// --- Complaint Endpoints ---
router.get(
    '/my-complaints',
    authenticate,
    getMyComplaints
);

router.post(
    '/submit-complaint',
    authenticate,
    submitComplaint
);

// --- Student Gate Pass Endpoints ---
router.post(
    '/gatepass/apply',
    authenticate,
    applyGatePass
);

router.get(
    '/gatepass/my-requests',
    authenticate,
    getMyGatePasses
);

// --- Admin/Warden Gate Pass Endpoints ---
router.get(
    '/gatepass/all',
    authenticate,
    authorize(['super_admin', 'admin', 'warden']),
    getAllGatePasses
);

// Update Gate Pass Status
router.patch(
    '/gatepass/:id/status',
    authenticate,
    authorize(['super_admin', 'admin', 'warden']),
    updateGatePassStatus
);

export default router;