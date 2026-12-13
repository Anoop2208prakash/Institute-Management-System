"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.enterMarks = exports.markAttendance = exports.getMySubjects = void 0;
const prisma_1 = require("../utils/prisma");
// GET My Assigned Subjects (Teacher)
const getMySubjects = async (req, res) => {
    try {
        const userId = req.user?.id; // MongoDB ObjectId string
        // Find teacher and their subjects
        const teacher = await prisma_1.prisma.teacher.findUnique({
            where: { userId },
            include: {
                subjects: {
                    include: {
                        class: {
                            // FIXED: Including 'user' to fetch the student's 'avatar' field
                            include: { students: { include: { user: { select: { avatar: true } } } } }
                        }
                    }
                }
            }
        });
        if (!teacher)
            return res.status(404).json({ message: "Teacher not found" });
        // Map specific subjects
        const formatted = teacher.subjects.map(s => ({
            subjectId: s.id,
            subjectName: s.name,
            subjectCode: s.code,
            classId: s.class.id,
            className: s.class.name,
            classDescription: s.class.description,
            students: s.class.students.map((stu) => ({
                id: stu.id,
                name: stu.fullName,
                admissionNo: stu.admissionNo,
                // FIXED: Delivering the full Cloudinary URL directly to the teacher's view
                avatar: stu.user.avatar,
                phone: stu.phone
            }))
        }));
        res.json(formatted);
    }
    catch (e) {
        console.error("Get My Subjects Error:", e);
        res.status(500).json({ error: "Failed to fetch subjects" });
    }
};
exports.getMySubjects = getMySubjects;
// MARK ATTENDANCE (Stub)
const markAttendance = async (req, res) => {
    res.json({ message: "Attendance marked successfully" });
};
exports.markAttendance = markAttendance;
// ENTER MARKS (Stub)
const enterMarks = async (req, res) => {
    res.json({ message: "Marks updated successfully" });
};
exports.enterMarks = enterMarks;
