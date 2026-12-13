"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.returnBook = exports.issueBook = exports.getLoans = exports.createBook = exports.getBooks = void 0;
const prisma_1 = require("../utils/prisma");
// --- BOOK MANAGEMENT ---
// 1. GET ALL BOOKS
const getBooks = async (req, res) => {
    try {
        const books = await prisma_1.prisma.book.findMany({ orderBy: { title: 'asc' } });
        res.json(books);
    }
    catch (e) {
        res.status(500).json({ error: "Failed to fetch books" });
    }
};
exports.getBooks = getBooks;
// 2. ADD BOOK
const createBook = async (req, res) => {
    try {
        const role = req.user?.role?.toUpperCase().replace(/_/g, ' '); // Normalize role check
        const allowedRoles = ['LIBRARIAN', 'SUPER ADMIN', 'ADMIN'];
        if (!role || !allowedRoles.includes(role)) {
            return res.status(403).json({ message: "Access Denied: Librarians only" });
        }
        const { title, author, isbn, category, quantity } = req.body;
        const existing = await prisma_1.prisma.book.findUnique({ where: { isbn } });
        if (existing)
            return res.status(400).json({ message: "Book with this ISBN already exists" });
        const newBook = await prisma_1.prisma.book.create({
            data: {
                title, author, isbn, category,
                quantity: Number(quantity),
                available: Number(quantity)
            }
        });
        res.status(201).json(newBook);
    }
    catch (e) {
        res.status(500).json({ error: "Failed to add book" });
    }
};
exports.createBook = createBook;
// --- LOAN MANAGEMENT ---
// 4. GET LOANS (UPDATED for Avatars)
const getLoans = async (req, res) => {
    try {
        const loans = await prisma_1.prisma.loan.findMany({
            include: {
                book: true,
                // FIXED: Include 'user' for student and teacher to get Cloudinary avatars
                student: { include: { user: { select: { avatar: true } } } },
                teacher: { include: { user: { select: { avatar: true } } } }
            },
            orderBy: { issueDate: 'desc' }
        });
        const formatted = loans.map(l => ({
            id: l.id,
            bookTitle: l.book.title,
            studentName: l.student?.fullName || l.teacher?.fullName || 'Unknown',
            admissionNo: l.student?.admissionNo || l.teacher?.userId || 'N/A',
            // FIXED: Delivering full Cloudinary URL directly
            avatar: l.student?.user?.avatar || l.teacher?.user?.avatar || null,
            dueDate: l.dueDate,
            status: l.status
        }));
        res.json(formatted);
    }
    catch (e) {
        console.error("Fetch Loans Error:", e);
        res.status(500).json({ error: "Failed to fetch loans" });
    }
};
exports.getLoans = getLoans;
// 5. ISSUE BOOK
const issueBook = async (req, res) => {
    try {
        const role = req.user?.role?.toUpperCase().replace(/_/g, ' ');
        if (role !== 'LIBRARIAN' && role !== 'SUPER ADMIN')
            return res.status(403).json({ message: "Denied" });
        const { bookId, admissionNo, dueDate } = req.body;
        let student = await prisma_1.prisma.student.findUnique({ where: { admissionNo } });
        if (!student)
            return res.status(404).json({ message: "Student not found" });
        const book = await prisma_1.prisma.book.findUnique({ where: { id: bookId } });
        if (!book || book.available < 1)
            return res.status(400).json({ message: "Book not available" });
        await prisma_1.prisma.$transaction(async (tx) => {
            await tx.loan.create({
                data: {
                    bookId,
                    studentId: student?.id, // MongoDB ObjectId
                    dueDate: new Date(dueDate),
                    status: 'ISSUED'
                }
            });
            await tx.book.update({
                where: { id: bookId },
                data: { available: { decrement: 1 } }
            });
        });
        res.json({ message: "Book issued" });
    }
    catch (e) {
        console.error("Issue failed:", e);
        res.status(500).json({ error: "Issue failed" });
    }
};
exports.issueBook = issueBook;
// 6. RETURN BOOK
const returnBook = async (req, res) => {
    try {
        const role = req.user?.role?.toUpperCase().replace(/_/g, ' ');
        if (role !== 'LIBRARIAN' && role !== 'SUPER ADMIN')
            return res.status(403).json({ message: "Denied" });
        const { loanId } = req.body; // loanId is a MongoDB ObjectId
        const loan = await prisma_1.prisma.loan.findUnique({ where: { id: loanId } });
        if (!loan || loan.status === 'RETURNED')
            return res.status(400).json({ message: "Invalid loan" });
        await prisma_1.prisma.$transaction(async (tx) => {
            await tx.loan.update({
                where: { id: loanId },
                data: { status: 'RETURNED', returnDate: new Date() }
            });
            await tx.book.update({
                where: { id: loan.bookId },
                data: { available: { increment: 1 } }
            });
        });
        res.json({ message: "Book returned" });
    }
    catch (e) {
        res.status(500).json({ error: "Return failed" });
    }
};
exports.returnBook = returnBook;
