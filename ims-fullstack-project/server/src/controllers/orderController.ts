// server/src/controllers/orderController.ts

import { Request, Response } from 'express';
import { Prisma, OrderStatus } from '@prisma/client';

import { prisma } from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth';

// ======================================================
// INTERFACES
// ======================================================

interface ProcessedItem {
    itemId: string;
    quantity: number;
    price: number;
    name: string;
}

interface CartItem {
    itemId: string;
    quantity: number;
}

// ======================================================
// CUSTOM API ERROR
// ======================================================

class ApiError extends Error {
    public statusCode: number;

    constructor(statusCode: number, message: string) {
        super(message);
        this.name = 'ApiError';
        this.statusCode = statusCode;
    }
}

// ======================================================
// MONGODB OBJECT ID VALIDATION
// ======================================================

const isValidObjectId = (id: unknown): id is string => {
    return (
        typeof id === 'string' &&
        /^[a-fA-F0-9]{24}$/.test(id)
    );
};

// ======================================================
// PRISMA ERROR HANDLER
// ======================================================

const handleControllerError = (
    res: Response,
    error: unknown,
    fallbackMessage: string
) => {

    console.error(fallbackMessage, error);

    // Custom API errors.

    if (error instanceof ApiError) {
        return res.status(error.statusCode).json({
            message: error.message
        });
    }

    // Known Prisma errors.

    if (
        error instanceof
        Prisma.PrismaClientKnownRequestError
    ) {

        switch (error.code) {

            case 'P2025':
                return res.status(404).json({
                    message: 'Requested record not found.'
                });

            case 'P2023':
                return res.status(400).json({
                    message: 'Invalid MongoDB ObjectId.'
                });

            case 'P2002':
                return res.status(409).json({
                    message: 'Duplicate record already exists.'
                });

            case 'P2034':
                return res.status(409).json({
                    message:
                        'Transaction conflict. Please refresh and try again.'
                });
        }
    }

    // Prisma validation errors.

    if (
        error instanceof
        Prisma.PrismaClientValidationError
    ) {
        return res.status(500).json({
            message:
                'Database validation failed. Check your Prisma schema and generated client.',

            ...(process.env.NODE_ENV === 'development'
                ? { details: error.message }
                : {})
        });
    }

    // Unexpected server errors.

    return res.status(500).json({
        message: fallbackMessage,

        ...(process.env.NODE_ENV === 'development' &&
        error instanceof Error
            ? { details: error.message }
            : {})
    });
};

// ======================================================
// 1. GET ALL ORDERS (ADMIN VIEW)
// ======================================================

export const getOrders = async (
    _req: Request,
    res: Response
) => {

    try {

        const orders = await prisma.order.findMany({

            include: {
                items: {
                    include: {
                        item: true
                    }
                }
            },

            orderBy: {
                date: 'desc'
            }

        });

        // Return empty array if no orders exist.

        if (orders.length === 0) {
            return res.status(200).json([]);
        }

        // Get unique user IDs.

        const userIds = [
            ...new Set(
                orders.map(order => order.orderBy)
            )
        ];

        // Fetch associated user profiles.

        const users = await prisma.user.findMany({

            where: {
                id: {
                    in: userIds
                }
            },

            include: {
                studentProfile: true,
                teacherProfile: true,
                adminProfile: true
            }

        });

        // Map user information.

        const userMap = new Map(

            users.map(user => [

                user.id,

                {
                    name:
                        user.studentProfile?.fullName ||
                        user.teacherProfile?.fullName ||
                        user.adminProfile?.fullName ||
                        'Unknown',

                    avatar: user.avatar || null
                }

            ])

        );

        // Format orders for the admin frontend.

        const formatted = orders.map(order => {

            const userInfo = userMap.get(
                order.orderBy
            );

            return {

                id: order.id,

                orderedBy:
                    userInfo?.name || 'Unknown User',

                // Preserve Cloudinary avatar URL.

                avatar:
                    userInfo?.avatar || null,

                status: order.status,

                date: order.date,

                totalPrice: order.total,

                itemSummary: order.items
                    .map(item =>
                        `${item.item.name} (x${item.quantity})`
                    )
                    .join(', '),

                itemCount: order.items.length,

                items: order.items.map(item => ({

                    name: item.item.name,

                    category: item.item.category,

                    qty: item.quantity,

                    price: item.price

                }))

            };

        });

        return res.status(200).json(formatted);

    } catch (error) {

        return handleControllerError(
            res,
            error,
            'Failed to fetch orders.'
        );

    }
};

// ======================================================
// 2. GET MY ORDERS (STUDENT / TEACHER)
// ======================================================

export const getMyOrders = async (
    req: AuthRequest,
    res: Response
) => {

    try {

        const userId = req.user?.id;

        // Validate authentication.

        if (!userId) {
            return res.status(401).json({
                message: 'Unauthorized.'
            });
        }

        // Validate MongoDB ObjectId.

        if (!isValidObjectId(userId)) {
            return res.status(400).json({
                message: 'Invalid user ID.'
            });
        }

        // Fetch authenticated user's orders.

        const orders = await prisma.order.findMany({

            where: {
                orderBy: userId
            },

            include: {
                items: {
                    include: {
                        item: true
                    }
                }
            },

            orderBy: {
                date: 'desc'
            }

        });

        // Format response.

        const formatted = orders.map(order => ({

            id: order.id,

            status: order.status,

            date: order.date,

            totalPrice: order.total,

            itemSummary: order.items
                .map(item =>
                    `${item.item.name} (x${item.quantity})`
                )
                .join(', '),

            itemCount: order.items.length,

            items: order.items.map(item => ({

                name: item.item.name,

                category: item.item.category,

                qty: item.quantity,

                price: item.price

            }))

        }));

        return res.status(200).json(formatted);

    } catch (error) {

        return handleControllerError(
            res,
            error,
            'Failed to fetch my orders.'
        );

    }
};

// ======================================================
// 3. UPDATE ORDER STATUS (ADMIN VIEW)
// ======================================================

export const updateOrderStatus = async (
    req: Request,
    res: Response
) => {

    try {

        const { id } = req.params;

        const requestedStatus: unknown =
            req.body?.status;

        // --------------------------------------------------
        // VALIDATE ORDER ID
        // --------------------------------------------------

        if (!isValidObjectId(id)) {

            return res.status(400).json({
                message: 'Invalid order ID.'
            });

        }

        // --------------------------------------------------
        // VALIDATE REQUESTED STATUS
        // --------------------------------------------------

        if (
            typeof requestedStatus !== 'string' ||
            !requestedStatus.trim()
        ) {

            return res.status(400).json({
                message: 'Order status is required.'
            });

        }

        const status = requestedStatus
            .trim()
            .toUpperCase();

        // --------------------------------------------------
        // CHECK GENERATED PRISMA ENUM
        // --------------------------------------------------

        const allowedStatuses = Object.values(
            OrderStatus
        );

        console.log('Order Status Update:', {

            orderId: id,

            requestedStatus: status,

            allowedStatuses

        });

        // FIX: Ensure generated Prisma Client supports
        // the frontend order workflow.

        const requiredStatuses = [
            'PENDING',
            'APPROVED',
            'DELIVERED'
        ];

        const missingStatuses = requiredStatuses.filter(
            requiredStatus =>
                !allowedStatuses.some(
                    value => String(value) === requiredStatus
                )
        );

        if (missingStatuses.length > 0) {

            console.error(
                'Prisma OrderStatus configuration error:',
                {
                    allowedStatuses,
                    missingStatuses
                }
            );

            return res.status(500).json({

                message:
                    'Prisma OrderStatus configuration is outdated. Update schema.prisma and regenerate Prisma Client.',

                allowedStatuses,

                missingStatuses

            });

        }

        // --------------------------------------------------
        // VALIDATE SUPPORTED STATUS
        // --------------------------------------------------

        if (
            status !== 'APPROVED' &&
            status !== 'DELIVERED'
        ) {

            return res.status(400).json({

                message: `Invalid order status: ${status}`,

                allowedStatuses: [
                    'APPROVED',
                    'DELIVERED'
                ]

            });

        }

        // Find matching generated Prisma enum value.

        const newStatus = allowedStatuses.find(
            value => String(value) === status
        );

        if (!newStatus) {

            return res.status(400).json({

                message: `Unsupported order status: ${status}`,

                allowedStatuses

            });

        }

        // --------------------------------------------------
        // TRANSACTIONAL ORDER STATUS UPDATE
        // --------------------------------------------------

        const updatedOrder = await prisma.$transaction(
            async tx => {

                // Find existing order.

                const existingOrder =
                    await tx.order.findUnique({

                        where: {
                            id
                        }

                    });

                if (!existingOrder) {

                    throw new ApiError(
                        404,
                        'Order not found.'
                    );

                }

                // Prevent duplicate status updates.

                if (existingOrder.status === newStatus) {
                    return existingOrder;
                }

                // ------------------------------------------
                // VALIDATE STATUS TRANSITION
                // ------------------------------------------

                const currentStatus = String(
                    existingOrder.status
                );

                const isValidTransition =

                    (
                        currentStatus === 'PENDING' &&
                        status === 'APPROVED'
                    ) ||

                    (
                        currentStatus === 'APPROVED' &&
                        status === 'DELIVERED'
                    );

                if (!isValidTransition) {

                    throw new ApiError(

                        409,

                        `Cannot change order status from ${currentStatus} to ${status}.`

                    );

                }

                // ------------------------------------------
                // UPDATE ORDER STATUS
                // ------------------------------------------

                const updateResult =
                    await tx.order.updateMany({

                        where: {

                            id,

                            status: existingOrder.status

                        },

                        data: {

                            status: newStatus

                        }

                    });

                if (updateResult.count !== 1) {

                    throw new ApiError(

                        409,

                        'Order status has changed. Please refresh and try again.'

                    );

                }

                // ------------------------------------------
                // SYNCHRONIZE ASSOCIATED FEE RECORD
                // ------------------------------------------

                // Preserve existing business rule:
                // mark pending fee records as paid on delivery.

                if (status === 'DELIVERED') {

                    await tx.feeRecord.updateMany({

                        where: {

                            orderId: id,

                            status: 'PENDING'

                        },

                        data: {

                            status: 'PAID',

                            paidDate: new Date()

                        }

                    });

                }

                // Return updated order.

                const updated =
                    await tx.order.findUniqueOrThrow({

                        where: {
                            id
                        }

                    });

                return updated;

            }
        );

        // --------------------------------------------------
        // SUCCESS RESPONSE
        // --------------------------------------------------

        console.log('Order Updated Successfully:', {

            orderId: updatedOrder.id,

            status: updatedOrder.status

        });

        return res.status(200).json(updatedOrder);

    } catch (error) {

        return handleControllerError(
            res,
            error,
            'Failed to update order.'
        );

    }
};

// ======================================================
// 4. CREATE ORDER
// ======================================================

export const createOrder = async (
    req: AuthRequest,
    res: Response
) => {

    try {

        const authenticatedUserId = req.user?.id;

        const { userId, cart } = req.body;

        // --------------------------------------------------
        // VALIDATE AUTHENTICATION
        // --------------------------------------------------

        if (!authenticatedUserId) {

            return res.status(401).json({
                message: 'Unauthorized.'
            });

        }

        // Prevent users from placing orders for
        // another user's account.

        if (
            userId !== undefined &&
            userId !== authenticatedUserId
        ) {

            return res.status(403).json({
                message:
                    'You cannot place an order for another user.'
            });

        }

        const orderUserId = authenticatedUserId;

        // --------------------------------------------------
        // VALIDATE USER ID
        // --------------------------------------------------

        if (!isValidObjectId(orderUserId)) {

            return res.status(400).json({
                message: 'Invalid user ID.'
            });

        }

        // --------------------------------------------------
        // VALIDATE CART
        // --------------------------------------------------

        if (!Array.isArray(cart) || cart.length === 0) {

            return res.status(400).json({
                message: 'Cart is empty.'
            });

        }

        // --------------------------------------------------
        // MERGE DUPLICATE CART ITEMS
        // --------------------------------------------------

        const cartMap = new Map<string, number>();

        for (const cartItem of cart) {

            if (
                !cartItem ||
                !isValidObjectId(cartItem.itemId)
            ) {

                return res.status(400).json({
                    message: 'Invalid inventory item ID.'
                });

            }

            const quantity = Number(
                cartItem.quantity
            );

            if (
                !Number.isSafeInteger(quantity) ||
                quantity <= 0
            ) {

                return res.status(400).json({
                    message:
                        'Item quantity must be a positive integer.'
                });

            }

            const totalQuantity =

                (cartMap.get(cartItem.itemId) || 0) +

                quantity;

            if (!Number.isSafeInteger(totalQuantity)) {

                return res.status(400).json({
                    message: 'Invalid total item quantity.'
                });

            }

            cartMap.set(
                cartItem.itemId,
                totalQuantity
            );

        }

        const normalizedCart: CartItem[] = Array.from(
            cartMap.entries()
        ).map(([itemId, quantity]) => ({

            itemId,

            quantity

        }));

        // --------------------------------------------------
        // CREATE ORDER TRANSACTION
        // --------------------------------------------------

        const createdOrder = await prisma.$transaction(
            async tx => {

                // Verify authenticated user exists.

                const user = await tx.user.findUnique({

                    where: {
                        id: orderUserId
                    },

                    select: {
                        id: true
                    }

                });

                if (!user) {

                    throw new ApiError(
                        404,
                        'User not found.'
                    );

                }

                let orderTotal = 0;

                const orderItemsData: ProcessedItem[] = [];

                // ------------------------------------------
                // VALIDATE INVENTORY STOCK
                // ------------------------------------------

                for (const cartItem of normalizedCart) {

                    const inventoryItem =
                        await tx.inventoryItem.findUnique({

                            where: {
                                id: cartItem.itemId
                            }

                        });

                    if (!inventoryItem) {

                        throw new ApiError(
                            404,
                            'Inventory item not found.'
                        );

                    }

                    if (
                        inventoryItem.quantity <
                        cartItem.quantity
                    ) {

                        throw new ApiError(

                            400,

                            `Insufficient stock for item: ${inventoryItem.name}`

                        );

                    }

                    // Calculate price using database values.

                    orderTotal +=

                        inventoryItem.price *

                        cartItem.quantity;

                    orderItemsData.push({

                        itemId: cartItem.itemId,

                        quantity: cartItem.quantity,

                        price: inventoryItem.price,

                        name: inventoryItem.name

                    });

                }

                // Round order total.

                orderTotal = Number(
                    orderTotal.toFixed(2)
                );

                // ------------------------------------------
                // CREATE ORDER RECORD
                // ------------------------------------------

                const newOrder = await tx.order.create({

                    data: {

                        orderBy: orderUserId,

                        status: OrderStatus.PENDING,

                        total: orderTotal,

                        items: {

                            create: orderItemsData.map(
                                item => ({

                                    itemId: item.itemId,

                                    quantity: item.quantity,

                                    price: item.price

                                })
                            )

                        }

                    }

                });

                // ------------------------------------------
                // UPDATE INVENTORY STOCK
                // ------------------------------------------

                for (const item of orderItemsData) {

                    const stockUpdate =
                        await tx.inventoryItem.updateMany({

                            where: {

                                id: item.itemId,

                                quantity: {

                                    gte: item.quantity

                                }

                            },

                            data: {

                                quantity: {

                                    decrement: item.quantity

                                }

                            }

                        });

                    // Prevent negative inventory quantity.

                    if (stockUpdate.count !== 1) {

                        throw new ApiError(

                            409,

                            `Insufficient stock for item: ${item.name}`

                        );

                    }

                }

                // ------------------------------------------
                // GENERATE STUDENT FEE RECORD
                // ------------------------------------------

                const student =
                    await tx.student.findUnique({

                        where: {
                            userId: orderUserId
                        }

                    });

                if (student) {

                    let title =

                        `Store Purchase: ${orderItemsData.length} Items`;

                    if (orderItemsData.length <= 2) {

                        title =

                            'Purchase: ' +

                            orderItemsData
                                .map(item =>
                                    `${item.name} (x${item.quantity})`
                                )
                                .join(', ');

                    }

                    await tx.feeRecord.create({

                        data: {

                            studentId: student.id,

                            orderId: newOrder.id,

                            title,

                            amount: orderTotal,

                            dueDate: new Date(),

                            status: 'PENDING'

                        }

                    });

                }

                return newOrder;

            }
        );

        // --------------------------------------------------
        // SUCCESS RESPONSE
        // --------------------------------------------------

        return res.status(201).json({

            message: 'Order placed successfully.',

            orderId: createdOrder.id,

            status: createdOrder.status

        });

    } catch (error) {

        return handleControllerError(
            res,
            error,
            'Failed to place order.'
        );

    }
};