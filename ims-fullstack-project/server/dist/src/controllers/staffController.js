"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteStaff = exports.getAllStaff = exports.registerStaff = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const prisma_1 = require("../utils/prisma");
const activityLogger_1 = require("../utils/activityLogger");
// ------------------------------------------
// 1. REGISTER STAFF
// ------------------------------------------
const registerStaff = async (req, res) => {
    try {
        const { fullName, name, email, password, phone, roleId, bloodGroup, joiningDate } = req.body;
        const staffName = (fullName || name)?.trim();
        // 1. Validate all required fields (including fullName & phone for Teacher/Admin tables)
        if (!staffName || !email || !password || !phone || !roleId) {
            res.status(400).json({
                message: "Missing required fields: fullName, email, password, phone, and roleId are required.",
            });
            return;
        }
        // 2. Validate MongoDB ObjectId format (24 hex characters) before querying Prisma
        const isValidObjectId = /^[0-9a-fA-F]{24}$/.test(roleId);
        if (!isValidObjectId) {
            res.status(400).json({
                message: `Invalid roleId format: "${roleId}". Expected a 24-character MongoDB ObjectId.`,
            });
            return;
        }
        // 3. Check duplicate email & verify role exists BEFORE starting transaction
        const [existingUser, role] = await Promise.all([
            prisma_1.prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } }),
            prisma_1.prisma.role.findUnique({ where: { id: roleId } }),
        ]);
        if (existingUser) {
            res.status(409).json({ message: "User with this email already exists." });
            return;
        }
        if (!role) {
            res.status(404).json({
                message: "Selected role does not exist in the database. Make sure roles are seeded.",
            });
            return;
        }
        // Cloudinary provides the full URL in req.file.path
        const avatarUrl = req.file ? req.file.path : null;
        const hashedPassword = await bcryptjs_1.default.hash(password, 10);
        // 4. Execute atomic transaction
        const result = await prisma_1.prisma.$transaction(async (tx) => {
            const newUser = await tx.user.create({
                data: {
                    email: email.trim().toLowerCase(),
                    password: hashedPassword,
                    roleId: role.id,
                    avatar: avatarUrl,
                    isActive: true,
                },
            });
            const normalizedRole = role.name.toUpperCase().replace(/_/g, ' ').trim();
            if (normalizedRole === 'TEACHER') {
                await tx.teacher.create({
                    data: {
                        userId: newUser.id,
                        fullName: staffName,
                        phone: phone.trim(),
                        bloodGroup: bloodGroup || null,
                        joiningDate: joiningDate ? new Date(joiningDate) : new Date(),
                    },
                });
            }
            else {
                // Super Admin, Admin, Librarian, Finance, Warden, Staff, etc.
                await tx.admin.create({
                    data: {
                        userId: newUser.id,
                        fullName: staffName,
                        phone: phone.trim(),
                        bloodGroup: bloodGroup || null,
                    },
                });
            }
            return { user: newUser, roleName: role.displayName || role.name };
        });
        await (0, activityLogger_1.logActivity)('New Staff', `Registered ${staffName} as ${result.roleName}.`);
        res.status(201).json({
            message: "Staff registered successfully",
            userId: result.user.id,
            roleName: result.roleName,
        });
    }
    catch (error) {
        console.error("Staff Registration Error:", error);
        res.status(500).json({
            message: error?.message || "Internal Server Error during staff registration",
            code: error?.code || "INTERNAL_ERROR",
        });
    }
};
exports.registerStaff = registerStaff;
// ------------------------------------------
// 2. GET ALL STAFF (For Directory)
// ------------------------------------------
const getAllStaff = async (req, res) => {
    try {
        const staff = await prisma_1.prisma.user.findMany({
            where: {
                role: {
                    name: { notIn: ['student', 'STUDENT'] },
                },
            },
            include: {
                role: true,
                teacherProfile: true,
                adminProfile: true,
            },
            orderBy: { createdAt: 'desc' },
        });
        const formattedStaff = staff.map((u) => ({
            id: u.id,
            email: u.email,
            role: u.role?.displayName || u.role?.name || 'Staff',
            avatar: u.avatar,
            name: u.teacherProfile?.fullName || u.adminProfile?.fullName || 'N/A',
            phone: u.teacherProfile?.phone || u.adminProfile?.phone || 'N/A',
            joinDate: u.createdAt,
        }));
        res.json(formattedStaff);
    }
    catch (error) {
        console.error("Fetch Staff Error:", error);
        res.status(500).json({
            message: error?.message || 'Failed to fetch staff list',
        });
    }
};
exports.getAllStaff = getAllStaff;
// ------------------------------------------
// 3. DELETE STAFF
// ------------------------------------------
const deleteStaff = async (req, res) => {
    try {
        const { id } = req.params;
        if (!/^[0-9a-fA-F]{24}$/.test(id)) {
            res.status(400).json({ message: 'Invalid staff ID format' });
            return;
        }
        const userToDelete = await prisma_1.prisma.user.findUnique({
            where: { id },
            include: { teacherProfile: true, adminProfile: true },
        });
        if (!userToDelete) {
            res.status(404).json({ message: 'Staff member not found' });
            return;
        }
        const name = userToDelete.teacherProfile?.fullName ||
            userToDelete.adminProfile?.fullName ||
            userToDelete.email;
        // Delete child profiles first to prevent MongoDB relation constraint errors
        await prisma_1.prisma.$transaction(async (tx) => {
            if (userToDelete.teacherProfile) {
                await tx.teacher.delete({ where: { userId: id } });
            }
            if (userToDelete.adminProfile) {
                await tx.admin.delete({ where: { userId: id } });
            }
            await tx.user.delete({ where: { id } });
        });
        await (0, activityLogger_1.logActivity)('Staff Removed', `Removed staff member: ${name}`);
        res.json({ message: 'Staff member removed successfully' });
    }
    catch (error) {
        console.error("Delete Staff Error:", error);
        res.status(500).json({
            message: error?.message || 'Failed to delete staff member',
        });
    }
};
exports.deleteStaff = deleteStaff;
