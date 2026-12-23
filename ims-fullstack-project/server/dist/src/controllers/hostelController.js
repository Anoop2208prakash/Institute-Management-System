"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteHostel = exports.updateGatePassStatus = exports.getAllGatePasses = exports.getMyGatePasses = exports.applyGatePass = exports.transferResident = exports.deleteRoom = exports.allocateRoom = exports.getPendingAllocations = exports.createRoom = exports.createHostel = exports.getGatePassData = exports.checkoutStudent = exports.getMyComplaints = exports.submitComplaint = exports.getMyAllocation = exports.updateRoom = exports.getAllResidents = exports.getHostelResidents = exports.getAvailableRooms = exports.getHostelStats = void 0;
const prisma_1 = require("../utils/prisma");
// --- 1. GET ALL HOSTELS ---
const getHostelStats = async (req, res) => {
    try {
        const hostels = await prisma_1.prisma.hostel.findMany({
            include: {
                _count: {
                    select: { rooms: true }
                },
                rooms: {
                    orderBy: { roomNumber: 'asc' },
                    include: {
                        _count: {
                            select: {
                                allocations: {
                                    where: { status: 'OCCUPIED' }
                                }
                            }
                        }
                    }
                }
            },
            orderBy: { name: 'asc' }
        });
        const formatted = hostels.map(h => {
            const totalCapacity = h.rooms.reduce((acc, r) => acc + r.capacity, 0);
            const occupied = h.rooms.reduce((acc, r) => acc + r._count.allocations, 0);
            return {
                id: h.id,
                name: h.name,
                type: h.type,
                roomCount: h._count.rooms,
                totalCapacity,
                occupied,
                available: totalCapacity - occupied,
                canDeleteHostel: h._count.rooms === 0,
                rooms: h.rooms.map(r => ({
                    id: r.id,
                    roomNumber: r.roomNumber,
                    capacity: r.capacity,
                    floor: r.floor,
                    _count: r._count
                }))
            };
        });
        res.json(formatted);
    }
    catch (error) {
        console.error("Hostel Stats Error:", error);
        res.status(500).json({
            message: "Failed to fetch hostel statistics"
        });
    }
};
exports.getHostelStats = getHostelStats;
// --- 2. GET AVAILABLE ROOMS ---
const getAvailableRooms = async (req, res) => {
    try {
        const rooms = await prisma_1.prisma.room.findMany({
            include: {
                hostel: {
                    select: { name: true }
                },
                _count: {
                    select: {
                        allocations: {
                            where: { status: 'OCCUPIED' }
                        }
                    }
                }
            },
            orderBy: { roomNumber: 'asc' }
        });
        const availableRooms = rooms
            .filter(room => room._count.allocations < room.capacity)
            .map(room => ({
            id: room.id,
            roomNumber: room.roomNumber,
            floor: room.floor,
            capacity: room.capacity,
            occupiedCount: room._count.allocations,
            hostelName: room.hostel.name
        }));
        res.json(availableRooms);
    }
    catch (error) {
        res.status(500).json({
            message: "Failed to fetch available rooms"
        });
    }
};
exports.getAvailableRooms = getAvailableRooms;
// --- 3. GET HOSTEL RESIDENTS (BY BLOCK) ---
const getHostelResidents = async (req, res) => {
    try {
        const { hostelId } = req.params;
        const residents = await prisma_1.prisma.hostelAdmission.findMany({
            where: {
                room: { hostelId },
                status: 'OCCUPIED'
            },
            include: {
                student: {
                    include: {
                        class: {
                            select: { name: true }
                        },
                        user: {
                            select: {
                                avatar: true,
                                email: true
                            }
                        }
                    }
                },
                room: {
                    select: {
                        roomNumber: true,
                        floor: true
                    }
                }
            },
            orderBy: {
                room: { roomNumber: 'asc' }
            }
        });
        const formatted = residents.map(r => ({
            id: r.student.id,
            name: r.student.fullName,
            admissionNo: r.student.admissionNo,
            className: r.student.class?.name || 'N/A',
            roomNumber: r.room.roomNumber,
            floor: r.room.floor,
            gender: r.student.gender,
            avatar: r.student.user?.avatar,
            admissionDate: r.admissionDate
        }));
        res.json(formatted);
    }
    catch (error) {
        res.status(500).json({
            message: "Failed to fetch residents"
        });
    }
};
exports.getHostelResidents = getHostelResidents;
// --- 4. GET ALL HOSTEL RESIDENTS ---
const getAllResidents = async (req, res) => {
    try {
        const residents = await prisma_1.prisma.hostelAdmission.findMany({
            where: {
                status: 'OCCUPIED'
            },
            include: {
                student: {
                    include: {
                        class: true,
                        user: {
                            select: { avatar: true }
                        }
                    }
                },
                room: {
                    include: { hostel: true }
                }
            },
            orderBy: {
                student: { fullName: 'asc' }
            }
        });
        const formatted = residents.map(r => ({
            id: r.id,
            name: r.student.fullName,
            admissionNo: r.student.admissionNo,
            className: r.student.class?.name || 'N/A',
            hostelName: r.room.hostel.name,
            roomNumber: r.room.roomNumber,
            floor: r.room.floor,
            phone: r.student.phone,
            avatar: r.student.user?.avatar,
            admissionDate: r.admissionDate
        }));
        res.json(formatted);
    }
    catch (error) {
        res.status(500).json({
            message: "Internal Server Error"
        });
    }
};
exports.getAllResidents = getAllResidents;
// --- 5. UPDATE ROOM DETAILS ---
const updateRoom = async (req, res) => {
    try {
        const { roomId } = req.params;
        const { roomNumber, floor, capacity } = req.body;
        const currentOccupancy = await prisma_1.prisma.hostelAdmission.count({
            where: {
                roomId,
                status: 'OCCUPIED'
            }
        });
        if (parseInt(capacity) < currentOccupancy) {
            return res.status(400).json({
                message: `Cannot reduce capacity below current occupancy of ${currentOccupancy} residents.`
            });
        }
        const updatedRoom = await prisma_1.prisma.room.update({
            where: { id: roomId },
            data: {
                roomNumber,
                floor: floor ? parseInt(floor) : null,
                capacity: parseInt(capacity)
            }
        });
        res.json({
            message: "Room details updated",
            updatedRoom
        });
    }
    catch (error) {
        res.status(500).json({
            message: "Failed to update room"
        });
    }
};
exports.updateRoom = updateRoom;
// --- 6. STUDENT PORTAL: GET ALLOCATION ---
const getMyAllocation = async (req, res) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res.status(401).json({
                message: "Unauthorized"
            });
        }
        const student = await prisma_1.prisma.student.findUnique({
            where: { userId },
            include: {
                hostelRecord: {
                    include: {
                        room: {
                            include: {
                                hostel: true,
                                allocations: {
                                    where: {
                                        status: 'OCCUPIED'
                                    },
                                    include: {
                                        student: {
                                            select: {
                                                id: true,
                                                fullName: true,
                                                class: {
                                                    select: { name: true }
                                                },
                                                user: {
                                                    select: { avatar: true }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        });
        if (!student ||
            !student.hostelRecord ||
            student.hostelRecord.status !== 'OCCUPIED') {
            return res.status(404).json({
                message: "No active room assignment found."
            });
        }
        const room = student.hostelRecord.room;
        const roommates = room.allocations
            .filter(a => a.student.id !== student.id)
            .map(a => ({
            id: a.student.id,
            name: a.student.fullName,
            className: a.student.class?.name || 'N/A',
            avatar: a.student.user?.avatar
        }));
        res.json({
            hostelName: room.hostel.name,
            roomNumber: room.roomNumber,
            floor: room.floor,
            capacity: room.capacity,
            occupants: room.allocations.length,
            roommates
        });
    }
    catch (error) {
        res.status(500).json({
            message: "Failed to fetch allocation details"
        });
    }
};
exports.getMyAllocation = getMyAllocation;
// --- 7. SUBMIT COMPLAINT ---
const submitComplaint = async (req, res) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res.status(401).json({
                message: "Unauthorized"
            });
        }
        const student = await prisma_1.prisma.student.findUnique({
            where: { userId }
        });
        if (!student) {
            return res.status(404).json({
                message: "Student record not found"
            });
        }
        const { subject, category, description } = req.body;
        const complaint = await prisma_1.prisma.complaint.create({
            data: {
                subject,
                category,
                description,
                studentId: student.id,
                status: 'PENDING'
            }
        });
        res.status(201).json(complaint);
    }
    catch (error) {
        res.status(500).json({
            message: "Failed to submit grievance"
        });
    }
};
exports.submitComplaint = submitComplaint;
// --- 8. GET MY COMPLAINTS ---
const getMyComplaints = async (req, res) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res.status(401).json({
                message: "Unauthorized"
            });
        }
        const student = await prisma_1.prisma.student.findUnique({
            where: { userId }
        });
        if (!student) {
            return res.status(404).json({
                message: "Student record not found"
            });
        }
        const history = await prisma_1.prisma.complaint.findMany({
            where: {
                studentId: student.id
            },
            orderBy: {
                createdAt: 'desc'
            }
        });
        res.json(history);
    }
    catch (error) {
        res.status(500).json({
            message: "Failed to load complaint history"
        });
    }
};
exports.getMyComplaints = getMyComplaints;
// --- 9. CHECK-OUT STUDENT ---
const checkoutStudent = async (req, res) => {
    try {
        const { id } = req.params;
        await prisma_1.prisma.hostelAdmission.update({
            where: { id },
            data: {
                status: 'VACATED',
                checkoutDate: new Date()
            }
        });
        res.json({
            message: "Student checked out successfully."
        });
    }
    catch (error) {
        res.status(500).json({
            message: "Failed to process check-out"
        });
    }
};
exports.checkoutStudent = checkoutStudent;
// --- 10. GET GATE PASS DATA ---
const getGatePassData = async (req, res) => {
    try {
        const { id } = req.params;
        const record = await prisma_1.prisma.hostelAdmission.findUnique({
            where: { id },
            include: {
                student: {
                    include: {
                        class: {
                            select: { name: true }
                        },
                        user: {
                            select: { avatar: true }
                        }
                    }
                },
                room: {
                    include: { hostel: true }
                }
            }
        });
        if (!record || record.status !== 'OCCUPIED') {
            return res.status(404).json({
                message: "No active hostel record found"
            });
        }
        res.json({
            name: record.student.fullName,
            id: record.student.admissionNo,
            photo: record.student.user?.avatar,
            class: record.student.class?.name || 'N/A',
            hostel: record.room.hostel.name,
            room: record.room.roomNumber,
            issueDate: new Date().toLocaleDateString('en-GB')
        });
    }
    catch (error) {
        res.status(500).json({
            message: "Error generating gate pass data"
        });
    }
};
exports.getGatePassData = getGatePassData;
// --- 11. CREATE NEW HOSTEL BLOCK ---
const createHostel = async (req, res) => {
    try {
        const { name, type, capacity } = req.body;
        const newHostel = await prisma_1.prisma.hostel.create({
            data: {
                name,
                type,
                capacity: parseInt(capacity) || 0
            }
        });
        res.status(201).json(newHostel);
    }
    catch (error) {
        res.status(500).json({
            message: "Failed to create hostel block"
        });
    }
};
exports.createHostel = createHostel;
// --- 12. CREATE NEW ROOM ---
const createRoom = async (req, res) => {
    try {
        const { roomNumber, floor, capacity, hostelId } = req.body;
        const hostel = await prisma_1.prisma.hostel.findUnique({
            where: { id: hostelId }
        });
        if (!hostel) {
            return res.status(404).json({
                message: "Hostel block not found."
            });
        }
        const existingRoom = await prisma_1.prisma.room.findFirst({
            where: {
                roomNumber,
                hostelId
            }
        });
        if (existingRoom) {
            return res.status(400).json({
                message: "Room already exists"
            });
        }
        const newRoom = await prisma_1.prisma.room.create({
            data: {
                roomNumber,
                floor: floor ? parseInt(floor) : null,
                capacity: parseInt(capacity),
                hostelId
            }
        });
        res.status(201).json({
            message: "Room created",
            room: newRoom
        });
    }
    catch (error) {
        res.status(500).json({
            message: "Internal server error"
        });
    }
};
exports.createRoom = createRoom;
// --- 13. GET PENDING REQUESTS ---
const getPendingAllocations = async (req, res) => {
    try {
        const pending = await prisma_1.prisma.student.findMany({
            where: {
                needsHostel: true,
                hostelRecord: null
            },
            include: {
                class: true,
                user: {
                    select: {
                        email: true,
                        avatar: true
                    }
                }
            },
            orderBy: {
                fullName: 'asc'
            }
        });
        const formatted = pending.map(s => ({
            studentId: s.id,
            name: s.fullName,
            admissionNo: s.admissionNo,
            email: s.user.email,
            avatar: s.user.avatar,
            className: s.class?.name || 'N/A',
            gender: s.gender
        }));
        res.json(formatted);
    }
    catch (error) {
        res.status(500).json({
            message: "Failed to fetch pending requests"
        });
    }
};
exports.getPendingAllocations = getPendingAllocations;
// --- 14. ALLOCATE ROOM ---
const allocateRoom = async (req, res) => {
    const { studentId, roomId } = req.body;
    try {
        const [student, room] = await Promise.all([
            prisma_1.prisma.student.findUnique({
                where: { id: studentId }
            }),
            prisma_1.prisma.room.findUnique({
                where: { id: roomId },
                include: { hostel: true }
            })
        ]);
        if (!student || !room) {
            return res.status(404).json({
                message: "Student or Room not found"
            });
        }
        const isMaleInBoys = student.gender === 'MALE' &&
            room.hostel.type === 'BOYS';
        const isFemaleInGirls = student.gender === 'FEMALE' &&
            room.hostel.type === 'GIRLS';
        if (!isMaleInBoys && !isFemaleInGirls) {
            return res.status(400).json({
                message: `Security Block: Cannot allocate a ${student.gender} student to a ${room.hostel.type} hostel.`
            });
        }
        const occupiedCount = await prisma_1.prisma.hostelAdmission.count({
            where: {
                roomId: room.id,
                status: 'OCCUPIED'
            }
        });
        if (occupiedCount >= room.capacity) {
            return res.status(400).json({
                message: "Selected room is already at full capacity"
            });
        }
        const allocation = await prisma_1.prisma.$transaction(async (tx) => {
            const record = await tx.hostelAdmission.create({
                data: {
                    studentId,
                    roomId,
                    admissionDate: new Date(),
                    status: 'OCCUPIED'
                }
            });
            await tx.student.update({
                where: { id: studentId },
                data: {
                    needsHostel: false
                }
            });
            return record;
        });
        res.status(201).json({
            message: "Room allocated successfully",
            allocation
        });
    }
    catch (error) {
        console.error("Allocation Error:", error);
        res.status(500).json({
            message: "Internal server error during allocation"
        });
    }
};
exports.allocateRoom = allocateRoom;
// --- 15. DELETE ROOM ---
const deleteRoom = async (req, res) => {
    try {
        const { roomId } = req.params;
        if (!roomId || !/^[a-fA-F0-9]{24}$/.test(roomId)) {
            return res.status(400).json({
                message: "Invalid room ID."
            });
        }
        const room = await prisma_1.prisma.room.findUnique({
            where: { id: roomId }
        });
        if (!room) {
            return res.status(404).json({
                message: "Room not found."
            });
        }
        const activeAllocations = await prisma_1.prisma.hostelAdmission.count({
            where: {
                roomId,
                status: 'OCCUPIED'
            }
        });
        if (activeAllocations > 0) {
            return res.status(400).json({
                message: "Cannot delete room with active residents. Transfer or check out students first."
            });
        }
        const deleted = await prisma_1.prisma.room.deleteMany({
            where: {
                id: roomId,
                allocations: {
                    none: {}
                }
            }
        });
        if (deleted.count === 0) {
            return res.status(409).json({
                message: "Room no longer exists or has associated admission records."
            });
        }
        const remainingRooms = await prisma_1.prisma.room.count({
            where: {
                hostelId: room.hostelId
            }
        });
        return res.status(200).json({
            message: "Room removed successfully.",
            hostelId: room.hostelId,
            remainingRooms,
            canDeleteHostel: remainingRooms === 0
        });
    }
    catch (error) {
        console.error("Delete Room Error:", error);
        return res.status(500).json({
            message: "Failed to remove room."
        });
    }
};
exports.deleteRoom = deleteRoom;
// --- 16. TRANSFER STUDENT TO NEW ROOM ---
const transferResident = async (req, res) => {
    const { studentId, newRoomId } = req.body;
    try {
        const [student, currentAdmission, newRoom] = await Promise.all([
            prisma_1.prisma.student.findUnique({
                where: { id: studentId }
            }),
            prisma_1.prisma.hostelAdmission.findFirst({
                where: {
                    studentId,
                    status: 'OCCUPIED'
                }
            }),
            prisma_1.prisma.room.findUnique({
                where: { id: newRoomId },
                include: { hostel: true }
            })
        ]);
        if (!student || !newRoom || !currentAdmission) {
            return res.status(404).json({
                message: "Data missing for transfer."
            });
        }
        if (currentAdmission.roomId === newRoomId) {
            return res.status(400).json({
                message: "Student is already allocated to this room."
            });
        }
        const isMaleInBoys = student.gender === 'MALE' &&
            newRoom.hostel.type === 'BOYS';
        const isFemaleInGirls = student.gender === 'FEMALE' &&
            newRoom.hostel.type === 'GIRLS';
        if (!isMaleInBoys && !isFemaleInGirls) {
            return res.status(400).json({
                message: `Security Block: Cannot transfer a ${student.gender} student to a ${newRoom.hostel.type} hostel.`
            });
        }
        const occupiedCount = await prisma_1.prisma.hostelAdmission.count({
            where: {
                roomId: newRoomId,
                status: 'OCCUPIED'
            }
        });
        if (occupiedCount >= newRoom.capacity) {
            return res.status(400).json({
                message: "Target room is at full capacity."
            });
        }
        const result = await prisma_1.prisma.$transaction(async (tx) => {
            const updatedRecord = await tx.hostelAdmission.update({
                where: {
                    id: currentAdmission.id
                },
                data: {
                    roomId: newRoomId,
                    admissionDate: new Date(),
                    status: 'OCCUPIED'
                }
            });
            await tx.activity.create({
                data: {
                    action: "UPDATE",
                    message: `Transferred student ${student.fullName} to Room ${newRoom.roomNumber}`
                }
            });
            return updatedRecord;
        });
        res.status(200).json({
            message: "Transfer successful",
            result
        });
    }
    catch (error) {
        console.error("Transfer Error:", error);
        res.status(500).json({
            message: "Internal server error during transfer."
        });
    }
};
exports.transferResident = transferResident;
// --- 17. STUDENT: APPLY FOR GATE PASS ---
const applyGatePass = async (req, res) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res.status(401).json({
                message: "Unauthorized"
            });
        }
        const student = await prisma_1.prisma.student.findUnique({
            where: { userId }
        });
        if (!student) {
            return res.status(404).json({
                message: "Student record not found"
            });
        }
        const { reason, outTime, inTime, date } = req.body;
        const gatePass = await prisma_1.prisma.gatePass.create({
            data: {
                studentId: student.id,
                reason,
                outTime,
                inTime,
                date: new Date(date),
                status: 'PENDING'
            }
        });
        res.status(201).json(gatePass);
    }
    catch (error) {
        console.error("Gate Pass Application Error:", error);
        res.status(500).json({
            message: "Failed to apply for gate pass"
        });
    }
};
exports.applyGatePass = applyGatePass;
// --- 18. STUDENT: GET PERSONAL GATE PASS HISTORY ---
const getMyGatePasses = async (req, res) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res.status(401).json({
                message: "Unauthorized"
            });
        }
        const student = await prisma_1.prisma.student.findUnique({
            where: { userId }
        });
        if (!student) {
            return res.status(404).json({
                message: "Student record not found"
            });
        }
        const history = await prisma_1.prisma.gatePass.findMany({
            where: {
                studentId: student.id
            },
            include: {
                admin: {
                    select: { fullName: true }
                }
            },
            orderBy: {
                createdAt: 'desc'
            },
            take: 20
        });
        res.json(history);
    }
    catch (error) {
        console.error("Fetch GatePass History Error:", error);
        res.status(500).json({
            message: "Error fetching gate pass history"
        });
    }
};
exports.getMyGatePasses = getMyGatePasses;
// --- 19. ADMIN: GET ALL GATE PASSES ---
const getAllGatePasses = async (req, res) => {
    try {
        const requests = await prisma_1.prisma.gatePass.findMany({
            include: {
                student: {
                    include: {
                        class: {
                            select: { name: true }
                        },
                        user: {
                            select: { avatar: true }
                        }
                    }
                },
                admin: {
                    select: { fullName: true }
                }
            },
            orderBy: {
                createdAt: 'desc'
            }
        });
        const formatted = requests.map(r => ({
            ...r,
            studentAvatar: r.student.user?.avatar,
            studentName: r.student.fullName,
            admissionNo: r.student.admissionNo,
            className: r.student.class?.name || 'N/A'
        }));
        res.json(formatted);
    }
    catch (error) {
        res.status(500).json({
            message: "Failed to fetch gate pass requests"
        });
    }
};
exports.getAllGatePasses = getAllGatePasses;
// --- 20. ADMIN: APPROVE/REJECT GATE PASS ---
const updateGatePassStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        const wardenUserId = req.user?.id;
        if (!wardenUserId) {
            return res.status(401).json({
                message: "Unauthorized"
            });
        }
        const adminProfile = await prisma_1.prisma.admin.findUnique({
            where: {
                userId: wardenUserId
            }
        });
        const updated = await prisma_1.prisma.gatePass.update({
            where: { id },
            data: {
                status,
                adminId: status === 'APPROVED'
                    ? adminProfile?.id
                    : null
            },
            include: {
                admin: {
                    select: { fullName: true }
                }
            }
        });
        res.json({
            message: `Gate pass status updated to ${status}`,
            updated
        });
    }
    catch (error) {
        console.error("Update GatePass Status Error:", error);
        res.status(500).json({
            message: "Failed to update gate pass status"
        });
    }
};
exports.updateGatePassStatus = updateGatePassStatus;
// --- 21. DELETE HOSTEL BLOCK ---
const deleteHostel = async (req, res) => {
    try {
        const { hostelId } = req.params;
        // Validate MongoDB ObjectId
        if (!hostelId || !/^[a-fA-F0-9]{24}$/.test(hostelId)) {
            return res.status(400).json({
                message: "Invalid hostel ID."
            });
        }
        // Check hostel existence
        const hostel = await prisma_1.prisma.hostel.findUnique({
            where: {
                id: hostelId
            },
            include: {
                _count: {
                    select: {
                        rooms: true
                    }
                }
            }
        });
        if (!hostel) {
            return res.status(404).json({
                message: "Hostel block not found."
            });
        }
        // Prevent deletion when rooms exist
        if (hostel._count.rooms > 0) {
            return res.status(400).json({
                message: `Cannot delete ${hostel.name}. Please delete all ${hostel._count.rooms} rooms first.`,
                remainingRooms: hostel._count.rooms,
                canDeleteHostel: false
            });
        }
        // Delete only an empty hostel block
        const deleted = await prisma_1.prisma.hostel.deleteMany({
            where: {
                id: hostelId,
                rooms: {
                    none: {}
                }
            }
        });
        if (deleted.count === 0) {
            return res.status(409).json({
                message: "Hostel block no longer exists or contains rooms."
            });
        }
        return res.status(200).json({
            message: `${hostel.name} deleted successfully.`,
            hostelId,
            deletedHostelId: hostelId,
            deleted: true
        });
    }
    catch (error) {
        console.error("Delete Hostel Error:", error);
        return res.status(500).json({
            message: "Failed to delete hostel block."
        });
    }
};
exports.deleteHostel = deleteHostel;
