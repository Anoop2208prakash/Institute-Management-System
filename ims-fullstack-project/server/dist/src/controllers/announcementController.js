"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteAnnouncement = exports.createAnnouncement = exports.getAnnouncements = void 0;
const prisma_1 = require("../utils/prisma");
// 1. GET ALL (Include Author ID for frontend checks)
const getAnnouncements = async (req, res) => {
    try {
        const announcements = await prisma_1.prisma.announcement.findMany({
            include: {
                author: {
                    include: { adminProfile: true, teacherProfile: true, studentProfile: true }
                }
            },
            orderBy: { date: 'desc' }
        });
        const formatted = announcements.map(a => ({
            id: a.id,
            title: a.title,
            content: a.content,
            target: a.target,
            date: a.date,
            authorId: a.authorId, // MongoDB ObjectId string
            authorName: a.author.adminProfile?.fullName || a.author.teacherProfile?.fullName || a.author.studentProfile?.fullName || 'Unknown',
            // FIXED: authorAvatar now correctly returns the full Cloudinary URL stored in the DB
            authorAvatar: a.author.avatar
        }));
        res.json(formatted);
    }
    catch (error) {
        console.error("Fetch Announcements Error:", error);
        res.status(500).json({ error: 'Failed to fetch announcements' });
    }
};
exports.getAnnouncements = getAnnouncements;
// 2. CREATE Announcement
const createAnnouncement = async (req, res) => {
    try {
        const userId = req.user?.id; // MongoDB ObjectId
        const { title, content, target } = req.body;
        if (!userId)
            return res.status(401).json({ message: "Unauthorized" });
        const user = await prisma_1.prisma.user.findUnique({
            where: { id: userId },
            include: { role: true }
        });
        // Normalize role name check for MongoDB
        if (!user || user.role.name.toUpperCase().replace(/_/g, ' ') === 'STUDENT') {
            return res.status(403).json({ message: "Students cannot post announcements." });
        }
        const newAnnouncement = await prisma_1.prisma.announcement.create({
            data: {
                title,
                content,
                target,
                authorId: userId // Link using MongoDB ObjectId
            }
        });
        res.status(201).json(newAnnouncement);
    }
    catch (error) {
        console.error("Create Announcement Error:", error);
        res.status(500).json({ error: 'Failed to post announcement' });
    }
};
exports.createAnnouncement = createAnnouncement;
// 3. DELETE Announcement
const deleteAnnouncement = async (req, res) => {
    try {
        const userId = req.user?.id;
        const { id } = req.params; // MongoDB ObjectId for the announcement
        const user = await prisma_1.prisma.user.findUnique({
            where: { id: userId },
            include: { role: true }
        });
        if (!user)
            return res.status(401).json({ message: "Unauthorized" });
        const announcement = await prisma_1.prisma.announcement.findUnique({ where: { id } });
        if (!announcement)
            return res.status(404).json({ message: "Announcement not found" });
        const normalizedRole = user.role.name.toUpperCase().replace(/_/g, ' ');
        // PERMISSION CHECK:
        // 1. Super Admin can delete ANYTHING.
        // 2. Author can delete THEIR OWN post.
        if (normalizedRole === 'SUPER ADMIN' || announcement.authorId === userId) {
            await prisma_1.prisma.announcement.delete({ where: { id } });
            res.json({ message: 'Announcement deleted' });
        }
        else {
            return res.status(403).json({ message: "You can only delete your own announcements." });
        }
    }
    catch (error) {
        console.error("Delete Announcement Error:", error);
        res.status(500).json({ error: 'Failed to delete announcement' });
    }
};
exports.deleteAnnouncement = deleteAnnouncement;
