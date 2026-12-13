"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteSemester = exports.createSemester = exports.getSemesters = void 0;
const prisma_1 = require("../utils/prisma");
// GET All Semesters
const getSemesters = async (req, res) => {
    try {
        // Fetches academic terms from MongoDB Atlas
        const semesters = await prisma_1.prisma.semester.findMany({
            include: { class: true },
            orderBy: { createdAt: 'desc' }
        });
        const formatted = semesters.map(s => ({
            id: s.id, // MongoDB ObjectId string
            name: s.name,
            startDate: s.startDate,
            endDate: s.endDate,
            status: s.status,
            classId: s.classId,
            programName: s.class?.name || "Unknown Program"
        }));
        res.json(formatted);
    }
    catch (error) {
        console.error("Get Semesters Error:", error);
        res.status(500).json({ error: 'Failed to fetch semesters' });
    }
};
exports.getSemesters = getSemesters;
// CREATE Semester
const createSemester = async (req, res) => {
    try {
        const { name, classId } = req.body; // classId must be a valid MongoDB ObjectId
        if (!classId || !name) {
            res.status(400).json({ message: "Semester Name and Program are required" });
            return;
        }
        const newSemester = await prisma_1.prisma.semester.create({
            data: {
                name,
                classId,
                status: 'UPCOMING'
            }
        });
        res.status(201).json(newSemester);
    }
    catch (error) {
        console.error("Create Semester Error:", error);
        res.status(500).json({ error: 'Failed to create semester' });
    }
};
exports.createSemester = createSemester;
// DELETE Semester
const deleteSemester = async (req, res) => {
    try {
        // req.params.id is treated as a string matching a MongoDB ObjectId
        await prisma_1.prisma.semester.delete({ where: { id: req.params.id } });
        res.json({ message: 'Semester deleted' });
    }
    catch (error) {
        console.error("Delete Semester Error:", error);
        // Standardized error message for MongoDB relationship constraints
        res.status(500).json({ error: 'Failed to delete semester. It may be linked to active exams or subjects.' });
    }
};
exports.deleteSemester = deleteSemester;
