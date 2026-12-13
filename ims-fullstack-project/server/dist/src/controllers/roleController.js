"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteRole = exports.createRole = exports.getRoles = void 0;
const prisma_1 = require("../utils/prisma");
// GET All Roles
const getRoles = async (req, res) => {
    try {
        // Fetches roles from MongoDB Atlas sorted alphabetically
        const roles = await prisma_1.prisma.role.findMany({ orderBy: { displayName: 'asc' } });
        res.json(roles);
    }
    catch (error) {
        console.error("Fetch Roles Error:", error);
        res.status(500).json({ error: 'Failed to fetch roles' });
    }
};
exports.getRoles = getRoles;
// CREATE New Role
const createRole = async (req, res) => {
    try {
        const { name, displayName, description } = req.body;
        // Auto-generate 'name' slug if not provided (e.g. "Vice Principal" -> "vice_principal")
        // This system name is used for authorization checks in auth.ts
        const systemName = name || displayName.toLowerCase().replace(/\s+/g, '_');
        const newRole = await prisma_1.prisma.role.create({
            data: {
                name: systemName,
                displayName,
                description
            }
        });
        res.status(201).json(newRole);
    }
    catch (error) {
        console.error("Create Role Error:", error);
        res.status(500).json({ error: 'Failed to create role' });
    }
};
exports.createRole = createRole;
// DELETE Role
const deleteRole = async (req, res) => {
    try {
        const { id } = req.params; // String representing a MongoDB ObjectId
        await prisma_1.prisma.role.delete({ where: { id } });
        res.json({ message: 'Role deleted successfully' });
    }
    catch (error) {
        console.error("Delete Role Error:", error);
        // Typical failure reason: Role is still assigned to users in the 'users' collection
        res.status(500).json({ error: 'Failed to delete role (It might be in use by active users)' });
    }
};
exports.deleteRole = deleteRole;
