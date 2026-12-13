"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// server/src/routes/libraryRoutes.ts
const express_1 = require("express");
const libraryController_1 = require("../controllers/libraryController");
const auth_1 = require("../middlewares/auth"); // UPDATED: Changed from authenticate to protect
const router = (0, express_1.Router)();
// --- Books Management ---
/**
 * @route   GET /api/library/books
 * @desc    All logged-in users can view the library catalog
 */
router.get('/books', auth_1.authenticate, libraryController_1.getBooks);
/**
 * @route   POST /api/library/books
 * @desc    Librarian Only: Add new books to the inventory
 */
router.post('/books', auth_1.authenticate, libraryController_1.createBook);
/**
 * @route   DELETE /api/library/books/:id
 * @desc    Librarian Only: Remove books from the inventory
 */
router.delete('/books/:id', auth_1.authenticate);
// --- Loans & Circulation ---
/**
 * @route   GET /api/library/loans
 * @desc    Fetch active and historical book loans
 */
router.get('/loans', auth_1.authenticate, libraryController_1.getLoans);
/**
 * @route   POST /api/library/loans/issue
 * @desc    Issue a book to a student or teacher
 */
router.post('/loans/issue', auth_1.authenticate, libraryController_1.issueBook);
/**
 * @route   POST /api/library/loans/return
 * @desc    Process a book return
 */
router.post('/loans/return', auth_1.authenticate, libraryController_1.returnBook);
exports.default = router;
