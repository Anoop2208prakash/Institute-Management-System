"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteSubject = exports.createSubject = exports.getSubjects = void 0;
const prisma_1 = require("../utils/prisma");
// GET All Subjects
const getSubjects = async (req, res) => {
    try {
        const subjects = await prisma_1.prisma.subject.findMany({
            include: {
                class: true,
                // FIXED: Include 'user' to fetch the 'avatar' URL from MongoDB
                teacher: {
                    include: {
                        user: {
                            select: { avatar: true }
                        }
                    }
                },
                semester: true
            },
            orderBy: { name: 'asc' }
        });
        const formatted = subjects.map(s => ({
            id: s.id, // MongoDB ObjectId string
            name: s.name,
            code: s.code,
            classId: s.classId,
            semesterId: s.semesterId,
            className: s.class ? s.class.name : 'Unassigned',
            teacherName: s.teacher?.fullName || 'Unassigned',
            // FIXED: Delivering full Cloudinary URL directly to the frontend
            teacherAvatar: s.teacher?.user?.avatar || null,
            semesterName: s.semester?.name || 'General / All Semesters'
        }));
        res.json(formatted);
    }
    catch (error) {
        console.error("Get Subjects Error:", error);
        res.status(500).json({ error: 'Failed to fetch subjects' });
    }
};
exports.getSubjects = getSubjects;
// CREATE Subject
const createSubject = async (req, res) => {
    try {
        const { name, code, classId, teacherId, semesterId } = req.body;
        console.log("📝 Creating Subject:", { name, code, classId, teacherId, semesterId });
        if (!name || !code || !classId) {
            res.status(400).json({ message: "Name, Code, and Class are required." });
            return;
        }
        let finalTeacherId = null;
        if (teacherId) {
            // Resolve using the User's ObjectId string
            const teacherProfile = await prisma_1.prisma.teacher.findUnique({
                where: { userId: teacherId }
            });
            if (teacherProfile) {
                finalTeacherId = teacherProfile.id;
            }
            else {
                console.warn("Invalid Teacher User ID provided, subject will be unassigned.");
            }
        }
        const newSubject = await prisma_1.prisma.subject.create({
            data: {
                name,
                code,
                classId, // MongoDB ObjectId
                teacherId: finalTeacherId,
                semesterId: semesterId || null
            }
        });
        res.status(201).json(newSubject);
    }
    catch (error) {
        console.error("❌ Create Subject Error:", error);
        res.status(500).json({ error: 'Failed to create subject' });
    }
};
exports.createSubject = createSubject;
// DELETE Subject
const deleteSubject = async (req, res) => {
    try {
        // req.params.id is treated as a string matching a MongoDB ObjectId
        await prisma_1.prisma.subject.delete({ where: { id: req.params.id } });
        res.json({ message: 'Subject deleted' });
    }
    catch (error) {
        console.error("Delete Subject Error:", error);
        res.status(500).json({ error: 'Failed to delete subject' });
    }
};
exports.deleteSubject = deleteSubject;
