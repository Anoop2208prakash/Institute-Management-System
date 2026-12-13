"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// server/src/routes/orderRoutes.ts
const express_1 = require("express");
const orderController_1 = require("../controllers/orderController");
const auth_1 = require("../middlewares/auth"); // UPDATED: Changed from authenticate to protect
const router = (0, express_1.Router)();
/**
 * @route   GET /api/orders
 * @desc    Admin Only: View all orders across the institution
 * @access  Private (Admin/Super Admin)
 */
router.get('/', auth_1.authenticate, (0, auth_1.authorize)(['super_admin', 'admin']), orderController_1.getOrders);
/**
 * @route   POST /api/orders
 * @desc    Logged-in users can place new orders (Inventory/Hostel supplies)
 * @access  Private
 */
router.post('/', auth_1.authenticate, orderController_1.createOrder);
/**
 * @route   GET /api/orders/my-orders
 * @desc    Fetch order history for the currently logged-in user
 * @access  Private
 */
router.get('/my-orders', auth_1.authenticate, orderController_1.getMyOrders);
/**
 * @route   PUT /api/orders/:id/status
 * @desc    Admin Only: Update the fulfillment status of an order
 * @access  Private (Admin/Super Admin)
 */
router.put('/:id/status', auth_1.authenticate, (0, auth_1.authorize)(['super_admin', 'admin']), orderController_1.updateOrderStatus);
exports.default = router;
