"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteTest = exports.addBulkQuestions = exports.addQuestion = exports.createTest = exports.getTestSubmissions = exports.getTeacherTests = void 0;
const prisma_1 = require("../utils/prisma");
// 1. GET Teacher's Tests
const getTeacherTests = async (req, res) => {
    try {
        const userId = req.user?.id; // MongoDB ObjectId
        if (!userId)
            return res.status(401).json({ message: "Unauthorized" });
        const teacher = await prisma_1.prisma.teacher.findUnique({ where: { userId } });
        if (!teacher)
            return res.status(404).json({ message: "Teacher not found" });
        const tests = await prisma_1.prisma.onlineExam.findMany({
            where: { teacherId: teacher.id },
            include: {
                class: true,
                subject: true,
                _count: { select: { questions: true, submissions: true } }
            },
            orderBy: { date: 'desc' }
        });
        const formatted = tests.map(t => ({
            id: t.id,
            title: t.title,
            description: t.description,
            date: t.date,
            duration: t.duration,
            className: t.class.name,
            subjectName: t.subject.name,
            questionCount: t._count.questions,
            submissionCount: t._count.submissions
        }));
        res.json(formatted);
    }
    catch (e) {
        console.error("Get Tests Error:", e);
        res.status(500).json({ error: "Failed to fetch tests" });
    }
};
exports.getTeacherTests = getTeacherTests;
/**
 * NEW: GET Test Results (Submissions)
 * Updated to include Cloudinary avatars for students
 */
const getTestSubmissions = async (req, res) => {
    try {
        const { id } = req.params; // Exam ID (ObjectId)
        const submissions = await prisma_1.prisma.testSubmission.findMany({
            where: { examId: id },
            include: {
                student: {
                    include: {
                        // FIXED: Include 'user' to get the full Cloudinary avatar URL
                        user: { select: { avatar: true } }
                    }
                }
            },
            orderBy: { score: 'desc' }
        });
        const formatted = submissions.map(s => ({
            id: s.id,
            studentName: s.student.fullName,
            admissionNo: s.student.admissionNo,
            // Delivering the full Cloudinary URL directly
            avatar: s.student.user.avatar,
            score: s.score,
            submittedAt: s.submittedAt
        }));
        res.json(formatted);
    }
    catch (e) {
        console.error("Fetch Submissions Error:", e);
        res.status(500).json({ error: "Failed to load submissions" });
    }
};
exports.getTestSubmissions = getTestSubmissions;
// 2. CREATE Test
const createTest = async (req, res) => {
    try {
        const userId = req.user?.id;
        const { title, description, date, duration, classId, subjectId } = req.body;
        if (!userId)
            return res.status(401).json({ message: "Unauthorized" });
        const teacher = await prisma_1.prisma.teacher.findUnique({ where: { userId } });
        if (!teacher)
            return res.status(403).json({ message: "Teacher profile not found" });
        const newTest = await prisma_1.prisma.onlineExam.create({
            data: {
                title,
                description,
                date: new Date(date),
                duration: Number(duration),
                classId, // MongoDB ObjectId
                subjectId,
                teacherId: teacher.id
            }
        });
        res.status(201).json(newTest);
    }
    catch (e) {
        console.error("Create Test Error:", e);
        res.status(500).json({ error: "Failed to create test" });
    }
};
exports.createTest = createTest;
// 3. ADD Single Question
const addQuestion = async (req, res) => {
    try {
        const { examId, questionText, options, correctOption, marks } = req.body;
        const optionsString = typeof options === 'string' ? options : JSON.stringify(options);
        await prisma_1.prisma.question.create({
            data: {
                examId, // MongoDB ObjectId
                questionText,
                options: optionsString,
                correctOption: Number(correctOption),
                marks: Number(marks)
            }
        });
        res.json({ message: "Question added" });
    }
    catch (e) {
        console.error("Add Question Error:", e);
        res.status(500).json({ error: "Failed to add question" });
    }
};
exports.addQuestion = addQuestion;
// 4. ADD Bulk Questions
const addBulkQuestions = async (req, res) => {
    try {
        const { examId, questions } = req.body;
        if (!Array.isArray(questions) || questions.length === 0) {
            return res.status(400).json({ message: "No questions provided" });
        }
        const formattedData = questions.map((q) => ({
            examId,
            questionText: q.questionText,
            options: JSON.stringify(q.options),
            correctOption: Number(q.correctOption),
            marks: Number(q.marks)
        }));
        await prisma_1.prisma.question.createMany({
            data: formattedData
        });
        res.json({ message: `${questions.length} questions added successfully` });
    }
    catch (e) {
        console.error("Bulk Add Error:", e);
        res.status(500).json({ error: "Failed to add questions" });
    }
};
exports.addBulkQuestions = addBulkQuestions;
// 5. DELETE Test
const deleteTest = async (req, res) => {
    try {
        await prisma_1.prisma.onlineExam.delete({ where: { id: req.params.id } });
        res.json({ message: 'Test deleted' });
    }
    catch (e) {
        console.error("Delete Test Error:", e);
        res.status(500).json({ error: "Failed to delete test" });
    }
};
exports.deleteTest = deleteTest;
