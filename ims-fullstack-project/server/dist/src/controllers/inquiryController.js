"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteInquiry = exports.updateInquiryStatus = exports.getInquiries = exports.createInquiry = void 0;
const prisma_1 = require("../utils/prisma");
// ------------------------------------------
// 1. CREATE INQUIRY (Public)
// ------------------------------------------
const createInquiry = async (req, res) => {
    try {
        const { fullName, email, phone, course, message } = req.body;
        if (!fullName || !email || !phone || !message) {
            return res.status(400).json({ message: "All fields are required" });
        }
        // MongoDB Atlas automatically handles the creation of the ObjectId string
        await prisma_1.prisma.inquiry.create({
            data: { fullName, email, phone, course, message }
        });
        res.status(201).json({ message: "Inquiry sent successfully! We will contact you soon." });
    }
    catch (e) {
        console.error("Create Inquiry Error:", e);
        res.status(500).json({ error: "Failed to send inquiry" });
    }
};
exports.createInquiry = createInquiry;
// ------------------------------------------
// 2. GET INQUIRIES (Admin Only)
// ------------------------------------------
const getInquiries = async (req, res) => {
    try {
        // Fetches list sorted by latest date
        const inquiries = await prisma_1.prisma.inquiry.findMany({ orderBy: { date: 'desc' } });
        res.json(inquiries);
    }
    catch (e) {
        console.error("Fetch Inquiries Error:", e);
        res.status(500).json({ error: "Failed to fetch inquiries" });
    }
};
exports.getInquiries = getInquiries;
// ------------------------------------------
// 3. UPDATE STATUS (Mark as Contacted)
// ------------------------------------------
const updateInquiryStatus = async (req, res) => {
    try {
        const { id } = req.params; // MongoDB ObjectId string
        const { status } = req.body; // e.g. "CONTACTED"
        const updated = await prisma_1.prisma.inquiry.update({
            where: { id },
            data: { status }
        });
        res.json(updated);
    }
    catch (e) {
        console.error("Update Status Error:", e);
        res.status(500).json({ error: "Failed to update status" });
    }
};
exports.updateInquiryStatus = updateInquiryStatus;
// ------------------------------------------
// 4. DELETE INQUIRY
// ------------------------------------------
const deleteInquiry = async (req, res) => {
    try {
        const { id } = req.params; // ID is a string representing a MongoDB ObjectId
        await prisma_1.prisma.inquiry.delete({ where: { id } });
        res.json({ message: "Inquiry deleted successfully" });
    }
    catch (e) {
        console.error("Delete Inquiry Error:", e);
        res.status(500).json({ error: "Failed to delete inquiry" });
    }
};
exports.deleteInquiry = deleteInquiry;
