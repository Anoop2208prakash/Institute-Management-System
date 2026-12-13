"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.saveMarks = exports.getMarksSheet = exports.getTeacherExams = void 0;
const prisma_1 = require("../utils/prisma");
// 1. Get Exams assignable by this Teacher
const getTeacherExams = async (req, res) => {
    try {
        const userId = req.user?.id; // MongoDB ObjectId string
        const teacher = await prisma_1.prisma.teacher.findUnique({ where: { userId } });
        if (!teacher)
            return res.status(404).json({ message: "Teacher not found" });
        const exams = await prisma_1.prisma.exam.findMany({
            where: {
                OR: [
                    { subject: { teacherId: teacher.id } },
                    { class: { teacherId: teacher.id } }
                ]
            },
            include: {
                class: true,
                subject: true,
                semester: true
            },
            orderBy: { date: 'desc' }
        });
        const formatted = exams.map(e => ({
            id: e.id,
            name: e.name,
            className: e.class.name,
            subjectName: e.subject.name,
            date: e.date
        }));
        res.json(formatted);
    }
    catch (e) {
        console.error("Fetch Exams Error:", e);
        res.status(500).json({ error: "Failed to fetch exams" });
    }
};
exports.getTeacherExams = getTeacherExams;
// 2. Get Students & Marks for an Exam (UPDATED for Avatars)
const getMarksSheet = async (req, res) => {
    try {
        const { examId } = req.params; // MongoDB ObjectId
        const exam = await prisma_1.prisma.exam.findUnique({
            where: { id: examId },
            include: { class: true }
        });
        if (!exam)
            return res.status(404).json({ message: "Exam not found" });
        // FIXED: Include 'user' to get the avatar URL from MongoDB
        const students = await prisma_1.prisma.student.findMany({
            where: { classId: exam.classId },
            include: { user: { select: { avatar: true } } },
            orderBy: { admissionNo: 'asc' }
        });
        const results = await prisma_1.prisma.result.findMany({
            where: { examId }
        });
        const sheet = students.map(s => {
            const result = results.find(r => r.studentId === s.id);
            return {
                studentId: s.id,
                name: s.fullName,
                admissionNo: s.admissionNo,
                // Delivering full Cloudinary URL directly
                avatar: s.user.avatar,
                marksObtained: result ? result.marksObtained : '',
                totalMarks: result ? result.totalMarks : 100
            };
        });
        res.json({
            examTitle: `${exam.name} - ${exam.class.name}`,
            students: sheet
        });
    }
    catch (e) {
        console.error("Fetch Sheet Error:", e);
        res.status(500).json({ error: "Failed to load marks sheet" });
    }
};
exports.getMarksSheet = getMarksSheet;
const saveMarks = async (req, res) => {
    try {
        const { examId, marks } = req.body;
        await prisma_1.prisma.$transaction(marks.map((m) => prisma_1.prisma.result.upsert({
            where: {
                // Composite unique key compatible with MongoDB
                examId_studentId: {
                    examId,
                    studentId: m.studentId
                }
            },
            update: {
                marksObtained: Number(m.marksObtained),
                totalMarks: Number(m.totalMarks)
            },
            create: {
                examId,
                studentId: m.studentId,
                marksObtained: Number(m.marksObtained),
                totalMarks: Number(m.totalMarks)
            }
        })));
        res.json({ message: "Marks updated successfully" });
    }
    catch (e) {
        console.error("Save Marks Error:", e);
        res.status(500).json({ error: "Failed to save marks" });
    }
};
exports.saveMarks = saveMarks;
