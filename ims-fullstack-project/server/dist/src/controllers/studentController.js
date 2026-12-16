"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAdmitCard = exports.getMyInvoices = exports.getMyResults = exports.getMyAttendance = exports.getMySubjects = exports.deleteStudent = exports.updateStudent = exports.getStudents = exports.registerStudent = void 0;

const bcryptjs_1 = __importDefault(require("bcryptjs"));
const prisma_1 = require("../utils/prisma");

const ALLOWED_STUDENT_MANAGERS = ["SUPER ADMIN", "ADMIN", "ADMINISTRATOR"];

const normalizeRole = (role) => {
    if (!role || typeof role !== "string") return "";
    return role.toUpperCase().replace(/_/g, " ").trim();
};

// ------------------------------------------
// 1. REGISTER STUDENT (Admin/Super Admin only)
// ------------------------------------------
const registerStudent = async (req, res) => {
    try {
        const {
            fullName,
            email,
            password,
            phone,
            dob,
            gender,
            address,
            bloodGroup,
            admissionNo,
            classId,
            needsHostel,
        } = req.body;

        const userRole = normalizeRole(req.user?.role);
        if (!ALLOWED_STUDENT_MANAGERS.includes(userRole)) {
            res.status(403).json({
                message: `Access Denied: Only Admins or Super Admins can admit students (role: ${userRole || "NONE"})`,
            });
            return;
        }

        const profileImage = req.file ? (req.file.path || req.file.secure_url || req.file.url || null) : null;

        if (!email || !password || !fullName || !admissionNo) {
            res.status(400).json({ message: "Missing required fields: fullName, email, password, admissionNo" });
            return;
        }

        const normalizedEmail = String(email).trim().toLowerCase();
        const existingUser = await prisma_1.prisma.user.findUnique({ where: { email: normalizedEmail } });
        if (existingUser) {
            res.status(400).json({ message: "Email already exists" });
            return;
        }

        const existingAdmission = await prisma_1.prisma.student.findUnique({
            where: { admissionNo: String(admissionNo).trim() },
        });
        if (existingAdmission) {
            res.status(400).json({ message: "Admission number already exists" });
            return;
        }

        const hashedPassword = await bcryptjs_1.default.hash(String(password), 10);
        const studentRole = await prisma_1.prisma.role.findUnique({ where: { name: "student" } });
        if (!studentRole) {
            res.status(500).json({ message: "System Error: Student role not defined" });
            return;
        }

        const hostelRequired = needsHostel === "true" || needsHostel === true;

        const result = await prisma_1.prisma.$transaction(async (tx) => {
            const newUser = await tx.user.create({
                data: {
                    email: normalizedEmail,
                    password: hashedPassword,
                    roleId: studentRole.id,
                    avatar: profileImage,
                    isActive: true,
                },
            });

            let finalClassId = classId;
            if (!finalClassId) {
                let defaultClass = await tx.class.findFirst();
                if (!defaultClass) {
                    defaultClass = await tx.class.create({ data: { name: "Grade 1" } });
                }
                finalClassId = defaultClass.id;
            }

            const birthDate = dob ? new Date(dob) : new Date();
            const validBirthDate = isNaN(birthDate.getTime()) ? new Date() : birthDate;

            const newStudent = await tx.student.create({
                data: {
                    userId: newUser.id,
                    fullName: String(fullName).trim(),
                    admissionNo: String(admissionNo).trim(),
                    dob: validBirthDate,
                    gender: gender || "MALE",
                    address: address || "",
                    phone: phone || "",
                    bloodGroup: bloodGroup || null,
                    classId: finalClassId,
                    needsHostel: hostelRequired,
                },
            });

            await tx.activity.create({
                data: {
                    action: "CREATE",
                    message: `Admitted student: ${fullName} (${admissionNo})`,
                },
            });

            return newStudent;
        });

        res.status(201).json({
            message: "Student admitted successfully",
            studentId: result.userId,
        });
    } catch (error) {
        console.error("Admission Error:", error);
        if (error?.code === "P2002") {
            res.status(400).json({ message: "A record with this unique field already exists" });
            return;
        }
        if (error?.code === "P2003") {
            res.status(400).json({ message: "Invalid class or reference ID provided" });
            return;
        }
        res.status(500).json({ message: error?.message || "Internal Server Error" });
    }
};
exports.registerStudent = registerStudent;

// ------------------------------------------
// 2. GET ALL STUDENTS (Admin Directory)
// ------------------------------------------
const getStudents = async (req, res) => {
    try {
        const students = await prisma_1.prisma.student.findMany({
            include: {
                user: {
                    select: { email: true, avatar: true, isActive: true },
                },
                class: true,
            },
            orderBy: { admissionNo: "asc" },
        });

        const formatted = students.map((s) => ({
            id: s.userId,
            admissionNo: s.admissionNo,
            name: s.fullName,
            email: s.user?.email,
            class: s.class ? s.class.name : "Unassigned",
            classId: s.classId,
            phone: s.phone,
            avatar: s.user?.avatar || null,
            gender: s.gender,
            needsHostel: s.needsHostel,
        }));

        res.json(formatted);
    } catch (error) {
        console.error("Fetch Error:", error);
        res.status(500).json({ message: "Failed to fetch students" });
    }
};
exports.getStudents = getStudents;

// ------------------------------------------
// 3. UPDATE STUDENT (Admin)
// ------------------------------------------
const updateStudent = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, phone, gender, classId, needsHostel } = req.body;

        await prisma_1.prisma.student.update({
            where: { userId: id },
            data: {
                fullName: name,
                phone: phone,
                gender: gender,
                classId: classId,
                needsHostel: needsHostel === "true" || needsHostel === true,
            },
        });

        res.json({ message: "Student record updated successfully" });
    } catch (error) {
        console.error("Update Error:", error);
        res.status(500).json({ message: "Failed to update student" });
    }
};
exports.updateStudent = updateStudent;

// ------------------------------------------
// 4. DELETE STUDENT (Admin)
// ------------------------------------------
const deleteStudent = async (req, res) => {
    try {
        const { id } = req.params;

        await prisma_1.prisma.$transaction(async (tx) => {
            const student = await tx.student.findUnique({ where: { userId: id } });
            await tx.user.delete({ where: { id } });
            await tx.activity.create({
                data: {
                    action: "DELETE",
                    message: `Removed student record for: ${student?.fullName || id}`,
                },
            });
        });

        res.json({ message: "Student record deleted successfully" });
    } catch (error) {
        console.error("Delete Error:", error);
        res.status(500).json({ message: "Failed to delete student" });
    }
};
exports.deleteStudent = deleteStudent;

// ==========================================
// STUDENT PORTAL API (Self-Service)
// ==========================================
const getMySubjects = async (req, res) => {
    try {
        const userId = req.user?.id;
        const student = await prisma_1.prisma.student.findUnique({ where: { userId } });
        if (!student) return res.status(404).json({ message: "Student profile not found" });

        const subjects = await prisma_1.prisma.subject.findMany({
            where: { classId: student.classId },
            include: { teacher: true, semester: true },
        });

        res.json(
            subjects.map((s) => ({
                id: s.id,
                name: s.name,
                code: s.code,
                teacher: s.teacher?.fullName || "TBA",
                semester: s.semester?.name || "General",
            }))
        );
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: "Failed to fetch subjects" });
    }
};
exports.getMySubjects = getMySubjects;

const getMyAttendance = async (req, res) => {
    try {
        const userId = req.user?.id;
        const { subjectId } = req.query;
        const student = await prisma_1.prisma.student.findUnique({ where: { userId } });
        if (!student) return res.status(404).json({ message: "Student profile not found" });

        const whereClause = { studentId: student.id };
        if (subjectId) whereClause.subjectId = String(subjectId);

        const attendance = await prisma_1.prisma.attendance.findMany({
            where: whereClause,
            orderBy: { date: "desc" },
            include: { subject: true },
        });

        const total = attendance.length;
        const present = attendance.filter((a) => a.status === "PRESENT").length;
        res.json({
            stats: { total, present, percentage: total > 0 ? ((present / total) * 100).toFixed(1) : 0 },
            history: attendance,
        });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: "Failed to fetch attendance" });
    }
};
exports.getMyAttendance = getMyAttendance;

const getMyResults = async (req, res) => {
    try {
        const userId = req.user?.id;
        const student = await prisma_1.prisma.student.findUnique({ where: { userId } });
        if (!student) return res.status(404).json({ message: "Student profile not found" });

        const results = await prisma_1.prisma.result.findMany({
            where: { studentId: student.id },
            include: { exam: { include: { subject: true, semester: true } } },
            orderBy: { exam: { date: "desc" } },
        });

        res.json(
            results.map((r) => ({
                id: r.id,
                examName: r.exam?.name || "Exam",
                subject: r.exam?.subject?.name || "N/A",
                semester: r.exam?.semester?.name || "N/A",
                date: r.exam?.date,
                marks: r.marksObtained,
                total: r.totalMarks,
                grade: (r.marksObtained / r.totalMarks) * 100 >= 40 ? "PASS" : "FAIL",
            }))
        );
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: "Failed to fetch results" });
    }
};
exports.getMyResults = getMyResults;

const getMyInvoices = async (req, res) => {
    try {
        const userId = req.user?.id;
        const student = await prisma_1.prisma.student.findUnique({ where: { userId } });
        if (!student) return res.status(404).json({ message: "Student profile not found" });

        const fees = await prisma_1.prisma.feeRecord.findMany({
            where: { studentId: student.id },
            orderBy: { dueDate: "desc" },
        });

        res.json(fees);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: "Failed to fetch fees" });
    }
};
exports.getMyInvoices = getMyInvoices;

const getAdmitCard = async (req, res) => {
    try {
        const userId = req.user?.id;
        const student = await prisma_1.prisma.student.findUnique({
            where: { userId },
            include: { class: true, user: true },
        });
        if (!student) return res.status(404).json({ message: "Student not found" });

        const exams = await prisma_1.prisma.exam.findMany({
            where: {
                classId: student.classId,
                date: { gte: new Date() },
            },
            include: { subject: true, semester: true },
            orderBy: { date: "asc" },
        });

        res.json({
            student: {
                name: student.fullName,
                admissionNo: student.admissionNo,
                class: student.class?.name || "Unassigned",
                section: student.class?.description || "N/A",
                avatar: student.user?.avatar || null,
            },
            exams: exams.map((e) => ({
                id: e.id,
                subject: e.subject?.name || "Unknown",
                code: e.subject?.code || "N/A",
                date: e.date,
                semester: e.semester?.name || "N/A",
                examName: e.name,
            })),
        });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: "Failed to fetch admit card data" });
    }
};
exports.getAdmitCard = getAdmitCard;