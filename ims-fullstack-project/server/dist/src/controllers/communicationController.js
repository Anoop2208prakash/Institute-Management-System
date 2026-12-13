"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateComplaintStatus = exports.getComplaints = void 0;
const prisma_1 = require("../utils/prisma");
/**
 * --- 1. GET ALL COMPLAINTS (Admin View) ---
 * Fetches all grievances with student details and profile images.
 */
const getComplaints = async (req, res) => {
    try {
        const complaints = await prisma_1.prisma.complaint.findMany({
            include: {
                student: {
                    include: {
                        // FIXED: Include 'user' to get the avatar URL from MongoDB
                        user: {
                            select: { avatar: true }
                        }
                    }
                }
            },
            orderBy: { createdAt: 'desc' }
        });
        // Mapping to match the frontend "Complaint" interface
        const formatted = complaints.map((c) => ({
            id: c.id,
            studentName: c.student.fullName,
            admissionNo: c.student.admissionNo,
            // Delivering the full Cloudinary URL to the frontend
            studentAvatar: c.student.user.avatar,
            subject: c.subject,
            category: c.category,
            description: c.description || "No detailed description provided.",
            status: c.status,
            createdAt: c.createdAt
        }));
        return res.status(200).json(formatted);
    }
    catch (error) {
        console.error("Fetch Complaints Error:", error);
        return res.status(500).json({ message: "Failed to fetch grievances" });
    }
};
exports.getComplaints = getComplaints;
/**
 * --- 2. UPDATE COMPLAINT STATUS (Handles PATCH requests) ---
 * Updates status and returns the full object with avatar to sync frontend state.
 */
const updateComplaintStatus = async (req, res) => {
    try {
        const { id } = req.params; // MongoDB ObjectId string
        const { status } = req.body;
        const validStatuses = ['PENDING', 'IN_PROGRESS', 'RESOLVED'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ message: "Invalid status value" });
        }
        const existing = await prisma_1.prisma.complaint.findUnique({ where: { id } });
        if (!existing) {
            return res.status(404).json({ message: "Complaint record not found" });
        }
        const updated = await prisma_1.prisma.complaint.update({
            where: { id },
            data: { status },
            include: {
                student: {
                    include: {
                        user: { select: { avatar: true } }
                    }
                }
            }
        });
        return res.status(200).json({
            message: "Status updated successfully",
            complaint: {
                id: updated.id,
                studentName: updated.student.fullName,
                admissionNo: updated.student.admissionNo,
                studentAvatar: updated.student.user.avatar, // Updated avatar state
                subject: updated.subject,
                category: updated.category,
                description: updated.description || "No detailed description provided.",
                status: updated.status,
                createdAt: updated.createdAt
            }
        });
    }
    catch (error) {
        console.error("Update Status Error:", error);
        return res.status(500).json({ message: "Failed to update complaint status" });
    }
};
exports.updateComplaintStatus = updateComplaintStatus;
