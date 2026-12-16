"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateMyProfile = exports.getProfile = exports.getMyProfile = void 0;

const bcryptjs_1 = __importDefault(require("bcryptjs"));
const prisma_1 = require("../utils/prisma");

const normalizeRole = (role) => {
    if (!role || typeof role !== "string") return "";
    return role.toUpperCase().replace(/_/g, " ").trim();
};

// ------------------------------------------
// 1. GET PROFILE (View)
// ------------------------------------------
const getMyProfile = async (req, res) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        const user = await prisma_1.prisma.user.findUnique({
            where: { id: userId },
            include: {
                role: true,
                teacherProfile: true,
                studentProfile: true,
                adminProfile: true,
            },
        });

        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        const profileData = {
            id: user.id,
            email: user.email,
            role: user.role?.name || "",
            roleDisplay: user.role?.displayName || user.role?.name || "",
            avatar: user.avatar || null,
            name: user.email.split("@")[0],
            sID: user.id.substring(user.id.length - 8).toUpperCase(),
            details: {
                phone: "",
                bloodGroup: "",
                joinDate: user.createdAt,
            },
        };

        if (user.teacherProfile) {
            profileData.name = user.teacherProfile.fullName;
            profileData.sID = user.teacherProfile.id
                .substring(user.teacherProfile.id.length - 8)
                .toUpperCase();
            profileData.details = {
                phone: user.teacherProfile.phone,
                bloodGroup: user.teacherProfile.bloodGroup,
                joinDate: user.teacherProfile.joiningDate,
            };
        } else if (user.studentProfile) {
            profileData.name = user.studentProfile.fullName;
            profileData.sID = user.studentProfile.admissionNo;
            profileData.details = {
                phone: user.studentProfile.phone,
                bloodGroup: user.studentProfile.bloodGroup,
                joinDate: user.createdAt,
            };
        } else if (user.adminProfile) {
            profileData.name = user.adminProfile.fullName;
            profileData.sID = "ADM-" + user.adminProfile.id.substring(user.adminProfile.id.length - 5);
            profileData.details = {
                phone: user.adminProfile.phone,
                bloodGroup: user.adminProfile.bloodGroup,
                joinDate: user.createdAt,
            };
        }

        return res.json(profileData);
    } catch (error) {
        console.error("Profile Fetch Error:", error);
        return res.status(500).json({ message: "Server Error" });
    }
};
exports.getMyProfile = getMyProfile;
exports.getProfile = exports.getMyProfile;

// ------------------------------------------
// 2. UPDATE PROFILE (Edit)
// ------------------------------------------
const updateMyProfile = async (req, res) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        const { fullName, phone, password, bloodGroup } = req.body || {};

        const avatarUrl = req.file
            ? req.file.path || req.file.secure_url || req.file.url || null
            : undefined;

        const userUpdates = {};
        if (avatarUrl) {
            userUpdates.avatar = avatarUrl;
        }
        if (password && String(password).trim() !== "") {
            userUpdates.password = await bcryptjs_1.default.hash(String(password), 10);
        }

        const profileUpdates = {};
        if (fullName !== undefined && String(fullName).trim() !== "") {
            profileUpdates.fullName = String(fullName).trim();
        }
        if (phone !== undefined) {
            profileUpdates.phone = String(phone).trim();
        }
        if (bloodGroup !== undefined) {
            profileUpdates.bloodGroup = String(bloodGroup).trim();
        }

        await prisma_1.prisma.$transaction(async (tx) => {
            if (Object.keys(userUpdates).length > 0) {
                await tx.user.update({
                    where: { id: userId },
                    data: userUpdates,
                });
            }

            if (Object.keys(profileUpdates).length === 0) {
                return;
            }

            const user = await tx.user.findUnique({
                where: { id: userId },
                include: { role: true },
            });

            if (!user) {
                const err = new Error("User not found during update");
                err.statusCode = 404;
                throw err;
            }

            const normalizedRole = normalizeRole(user.role?.name);

            if (normalizedRole === "TEACHER") {
                await tx.teacher.updateMany({
                    where: { userId },
                    data: profileUpdates,
                });
            } else if (normalizedRole === "STUDENT") {
                await tx.student.updateMany({
                    where: { userId },
                    data: profileUpdates,
                });
            } else {
                await tx.admin.updateMany({
                    where: { userId },
                    data: profileUpdates,
                });
            }
        });

        return res.json({ message: "Profile updated successfully" });
    } catch (error) {
        console.error("Update Error:", error);
        const status = error?.statusCode || 500;
        return res.status(status).json({
            message: error?.message || "Failed to update profile",
        });
    }
};
exports.updateMyProfile = updateMyProfile;