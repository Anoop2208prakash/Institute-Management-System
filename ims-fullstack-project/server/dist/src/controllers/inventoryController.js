"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteItem = exports.createItem = exports.getInventory = void 0;
const prisma_1 = require("../utils/prisma");
// GET All Items
const getInventory = async (req, res) => {
    try {
        const items = await prisma_1.prisma.inventoryItem.findMany({
            orderBy: { name: 'asc' }
        });
        res.json(items);
    }
    catch (error) {
        console.error("Fetch Inventory Error:", error);
        res.status(500).json({ error: 'Failed to fetch inventory' });
    }
};
exports.getInventory = getInventory;
// CREATE Item
const createItem = async (req, res) => {
    try {
        const { name, category, quantity, price } = req.body;
        // Enforce Category Restriction
        if (!['Uniform', 'Stationery'].includes(category)) {
            res.status(400).json({ message: "Category must be 'Uniform' or 'Stationery'" });
            return;
        }
        // MongoDB Atlas requires explicit number types for float/int fields
        const newItem = await prisma_1.prisma.inventoryItem.create({
            data: {
                name,
                category,
                quantity: Number(quantity),
                price: Number(price)
            }
        });
        res.status(201).json(newItem);
    }
    catch (error) {
        console.error("Create Item Error:", error);
        res.status(500).json({ error: 'Failed to create item' });
    }
};
exports.createItem = createItem;
// DELETE Item
const deleteItem = async (req, res) => {
    try {
        // req.params.id is treated as a string matching a MongoDB ObjectId
        await prisma_1.prisma.inventoryItem.delete({
            where: { id: req.params.id }
        });
        res.json({ message: 'Item deleted' });
    }
    catch (error) {
        console.error("Delete Item Error:", error);
        res.status(500).json({ error: 'Failed to delete item' });
    }
};
exports.deleteItem = deleteItem;
