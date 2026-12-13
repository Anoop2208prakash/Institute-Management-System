"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// server/src/routes/inventoryRoutes.ts
const express_1 = require("express");
const inventoryController_1 = require("../controllers/inventoryController");
const router = (0, express_1.Router)();
router.get('/', inventoryController_1.getInventory);
router.post('/', inventoryController_1.createItem);
router.delete('/:id', inventoryController_1.deleteItem);
exports.default = router;
