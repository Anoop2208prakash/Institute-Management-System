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
// OBJECT ID VALIDATION
// ======================================================

const isValidObjectId = (id: unknown): id is string => {
    return (
        typeof id === 'string' &&
        /^[a-fA-F0-9]{24}$/.test(id)
    );
};

// ======================================================
// NORMALIZE LEGACY ORDER STATUS
// ======================================================

const normalizeOrderStatus = (status: string): string => {
    return status === 'COMPLETED'
        ? 'DELIVERED'
        : status;
};

// ======================================================
// CENTRALIZED ERROR HANDLER
// ======================================================

const handleControllerError = (
    res: Response,
    error: unknown,
    operation: string
) => {
    console.error(`[OrderController] ${operation}:`, error);

    if (error instanceof ApiError) {
        return res.status(error.statusCode).json({
            message: error.message
        });
    }

    if (
        error instanceof Prisma.PrismaClientKnownRequestError
    ) {
        console.error('[Prisma Error]', {
            code: error.code,
            message: error.message,
            meta: error.meta
        });

        switch (error.code) {
            case 'P2025':
                return res.status(404).json({
                    message: 'Requested record not found.'
                });

            case 'P2023':
                return res.status(500).json({
                    message: 'Database contains inconsistent records.'
                });

            case 'P2002':
                return res.status(409).json({
                    message: 'Duplicate record already exists.'
                });

            case 'P2034':
                return res.status(409).json({
                    message:
                        'Transaction conflict. Please try again.'
                });

            case 'P2031':
                return res.status(503).json({
                    message:
                        'Database transaction service unavailable.'
                });
        }
    }

    if (
        error instanceof Prisma.PrismaClientInitializationError
    ) {
        console.error('[Prisma Initialization Error]', {
            message: error.message,
            errorCode: error.errorCode
        });

        return res.status(503).json({
            message: 'Database connection unavailable.'
        });
    }

    if (
        error instanceof Prisma.PrismaClientValidationError
    ) {
        console.error(
            '[Prisma Validation Error]',
            error.message
        );

        return res.status(500).json({
            message: 'Database configuration error.'
        });
    }

    return res.status(500).json({
        message: operation,

        ...(process.env.NODE_ENV === 'development' &&
        error instanceof Error
            ? { details: error.message }
            : {})
    });
};

// ======================================================
// HELPER: FETCH INVENTORY DETAILS
// ======================================================

const getInventoryMap = async (itemIds: string[]) => {
    const validIds = [
        ...new Set(itemIds.filter(isValidObjectId))
    ];

    if (validIds.length === 0) {
        return new Map<
            string,
            { name: string; category: string }
        >();
    }

    const inventoryItems =
        await prisma.inventoryItem.findMany({
            where: {
                id: {
                    in: validIds
                }
            },

            select: {
                id: true,
                name: true,
                category: true
            }
        });

    return new Map(
        inventoryItems.map(item => [
            item.id,
            {
                name: item.name,
                category: item.category
            }
        ])
    );
};

// ======================================================
// 1. GET ALL ORDERS (ADMIN VIEW)
// ======================================================

export const getOrders = async (
    _req: Request,
    res: Response
) => {
    try {
        console.log('[Orders] Fetching all orders');

        console.log(
            '[Orders] Available Prisma statuses:',
            Object.values(OrderStatus)
        );

        // Fetch orders without directly including
        // the required inventory item relationship.
        // This prevents missing inventory references
        // from breaking the entire order list.

        const orders = await prisma.order.findMany({
            select: {
                id: true,
                orderBy: true,
                status: true,
                date: true,
                total: true,

                items: {
                    select: {
                        id: true,
                        itemId: true,
                        quantity: true,
                        price: true
                    }
                }
            },

            orderBy: {
                date: 'desc'
            }
        });

        console.log(
            '[Orders] Total orders found:',
            orders.length
        );

        if (orders.length === 0) {
            return res.status(200).json([]);
        }

        // ----------------------------------------------
        // COLLECT USER IDS
        // ----------------------------------------------

        const userIds = [
            ...new Set(
                orders
                    .map(order => order.orderBy)
                    .filter(isValidObjectId)
            )
        ];

        // ----------------------------------------------
        // COLLECT INVENTORY ITEM IDS
        // ----------------------------------------------

        const itemIds = [
            ...new Set(
                orders.flatMap(order =>
                    order.items.map(item => item.itemId)
                )
            )
        ];

        // ----------------------------------------------
        // FETCH USERS AND INVENTORY IN PARALLEL
        // ----------------------------------------------

        const [users, inventoryMap] = await Promise.all([
            prisma.user.findMany({
                where: {
                    id: {
                        in: userIds
                    }
                },

                select: {
                    id: true,
                    avatar: true,

                    studentProfile: {
                        select: {
                            fullName: true
                        }
                    },

                    teacherProfile: {
                        select: {
                            fullName: true
                        }
                    },

                    adminProfile: {
                        select: {
                            fullName: true
                        }
                    }
                }
            }),

            getInventoryMap(itemIds)
        ]);

        // ----------------------------------------------
        // MAP USER DETAILS
        // ----------------------------------------------

        const userMap = new Map(
            users.map(user => [
                user.id,
                {
                    name:
                        user.studentProfile?.fullName ||
                        user.teacherProfile?.fullName ||
                        user.adminProfile?.fullName ||
                        'Unknown User',

                    avatar: user.avatar || null
                }
            ])
        );

        // ----------------------------------------------
        // FORMAT ORDERS
        // ----------------------------------------------

        const formattedOrders = orders.map(order => {
            const userInfo = userMap.get(order.orderBy);

            const formattedItems = order.items.map(item => {
                const inventoryItem = inventoryMap.get(
                    item.itemId
                );

                return {
                    name:
                        inventoryItem?.name ||
                        'Deleted Inventory Item',

                    category:
                        inventoryItem?.category ||
                        'Unknown',

                    qty: item.quantity,

                    price: item.price
                };
            });

            return {
                id: order.id,

                orderedBy:
                    userInfo?.name || 'Unknown User',

                avatar:
                    userInfo?.avatar || null,

                status: normalizeOrderStatus(
                    order.status
                ),

                date: order.date,

                totalPrice: order.total,

                itemSummary: formattedItems
                    .map(item =>
                        `${item.name} (x${item.qty})`
                    )
                    .join(', '),

                itemCount: formattedItems.length,

                items: formattedItems
            };
        });

        console.log(
            '[Orders] Successfully fetched all orders'
        );

        return res.status(200).json(formattedOrders);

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

        if (!userId) {
            return res.status(401).json({
                message: 'Unauthorized.'
            });
        }

        if (!isValidObjectId(userId)) {
            return res.status(400).json({
                message: 'Invalid user ID.'
            });
        }

        // ----------------------------------------------
        // FETCH USER ORDERS
        // ----------------------------------------------

        const orders = await prisma.order.findMany({
            where: {
                orderBy: userId
            },

            select: {
                id: true,
                status: true,
                date: true,
                total: true,

                items: {
                    select: {
                        itemId: true,
                        quantity: true,
                        price: true
                    }
                }
            },

            orderBy: {
                date: 'desc'
            }
        });

        if (orders.length === 0) {
            return res.status(200).json([]);
        }

        // ----------------------------------------------
        // FETCH INVENTORY DETAILS SEPARATELY
        // ----------------------------------------------

        const itemIds = orders.flatMap(order =>
            order.items.map(item => item.itemId)
        );

        const inventoryMap = await getInventoryMap(
            itemIds
        );

        // ----------------------------------------------
        // FORMAT USER ORDERS
        // ----------------------------------------------

        const formattedOrders = orders.map(order => {
            const formattedItems = order.items.map(item => {
                const inventoryItem = inventoryMap.get(
                    item.itemId
                );

                return {
                    name:
                        inventoryItem?.name ||
                        'Deleted Inventory Item',

                    category:
                        inventoryItem?.category ||
                        'Unknown',

                    qty: item.quantity,

                    price: item.price
                };
            });

            return {
                id: order.id,

                status: normalizeOrderStatus(
                    order.status
                ),

                date: order.date,

                totalPrice: order.total,

                itemSummary: formattedItems
                    .map(item =>
                        `${item.name} (x${item.qty})`
                    )
                    .join(', '),

                itemCount: formattedItems.length,

                items: formattedItems
            };
        });

        return res.status(200).json(formattedOrders);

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
        const requestedStatus = req.body?.status;

        // ----------------------------------------------
        // VALIDATE ORDER ID
        // ----------------------------------------------

        if (!isValidObjectId(id)) {
            return res.status(400).json({
                message: 'Invalid order ID.'
            });
        }

        // ----------------------------------------------
        // VALIDATE REQUESTED STATUS
        // ----------------------------------------------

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

        // ----------------------------------------------
        // VALIDATE GENERATED PRISMA ENUM
        // ----------------------------------------------

        const allowedStatuses = Object.values(
            OrderStatus
        );

        console.log('[Orders] Updating order:', {
            orderId: id,
            requestedStatus: status,
            allowedStatuses
        });

        const newStatus = allowedStatuses.find(
            value => String(value) === status
        );

        if (!newStatus) {
            console.error(
                '[Orders] Outdated Prisma Client:',
                allowedStatuses
            );

            return res.status(500).json({
                message:
                    'Order status configuration is outdated. Regenerate Prisma Client.',

                allowedStatuses
            });
        }

        // ----------------------------------------------
        // UPDATE ORDER TRANSACTION
        // ----------------------------------------------

        const updatedOrder = await prisma.$transaction(
            async tx => {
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

                const currentStatus = normalizeOrderStatus(
                    existingOrder.status
                );

                // Prevent duplicate updates.

                if (currentStatus === status) {
                    return existingOrder;
                }

                // --------------------------------------
                // VALIDATE ORDER WORKFLOW
                // --------------------------------------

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

                // --------------------------------------
                // UPDATE ORDER STATUS
                // --------------------------------------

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
                        'Order status changed. Please refresh and try again.'
                    );
                }

                // --------------------------------------
                // SYNCHRONIZE STUDENT FEE RECORD
                // --------------------------------------

                if (status === 'DELIVERED') {
                    const feeRecords =
                        await tx.feeRecord.findMany({
                            where: {
                                orderId: id,
                                status: 'PENDING'
                            }
                        });

                    for (const fee of feeRecords) {
                        await tx.feeRecord.updateMany({
                            where: {
                                id: fee.id,
                                status: 'PENDING'
                            },

                            data: {
                                status: 'PAID',
                                paidAmount: fee.amount,
                                paidDate: new Date()
                            }
                        });
                    }
                }

                return tx.order.findUniqueOrThrow({
                    where: {
                        id
                    }
                });
            }
        );

        console.log(
            '[Orders] Order updated successfully:',
            {
                id: updatedOrder.id,
                status: updatedOrder.status
            }
        );

        return res.status(200).json({
            ...updatedOrder,

            status: normalizeOrderStatus(
                updatedOrder.status
            )
        });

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

        // ----------------------------------------------
        // VALIDATE AUTHENTICATION
        // ----------------------------------------------

        if (!authenticatedUserId) {
            return res.status(401).json({
                message: 'Unauthorized.'
            });
        }

        if (!isValidObjectId(authenticatedUserId)) {
            return res.status(400).json({
                message: 'Invalid user ID.'
            });
        }

        // Prevent unauthorized order creation.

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

        // ----------------------------------------------
        // VALIDATE CART
        // ----------------------------------------------

        if (!Array.isArray(cart) || cart.length === 0) {
            return res.status(400).json({
                message: 'Cart is empty.'
            });
        }

        // ----------------------------------------------
        // MERGE DUPLICATE CART ITEMS
        // ----------------------------------------------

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
                        'Quantity must be a positive integer.'
                });
            }

            const totalQuantity =
                (cartMap.get(cartItem.itemId) || 0) +
                quantity;

            if (
                !Number.isSafeInteger(totalQuantity) ||
                totalQuantity > 2147483647
            ) {
                return res.status(400).json({
                    message: 'Invalid total item quantity.'
                });
            }

            cartMap.set(
                cartItem.itemId,
                totalQuantity
            );
        }

        // ----------------------------------------------
        // CREATE ORDER TRANSACTION
        // ----------------------------------------------

        const createdOrder = await prisma.$transaction(
            async tx => {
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

                // --------------------------------------
                // VALIDATE INVENTORY ITEMS
                // --------------------------------------

                for (const [itemId, quantity] of cartMap) {
                    const inventoryItem =
                        await tx.inventoryItem.findUnique({
                            where: {
                                id: itemId
                            }
                        });

                    if (!inventoryItem) {
                        throw new ApiError(
                            404,
                            'Inventory item not found.'
                        );
                    }

                    if (
                        inventoryItem.quantity < quantity
                    ) {
                        throw new ApiError(
                            400,

                            `Insufficient stock for item: ${inventoryItem.name}`
                        );
                    }

                    if (
                        !Number.isFinite(inventoryItem.price) ||
                        inventoryItem.price < 0
                    ) {
                        throw new ApiError(
                            500,
                            'Invalid inventory price.'
                        );
                    }

                    orderTotal +=
                        inventoryItem.price * quantity;

                    orderItemsData.push({
                        itemId,
                        quantity,
                        price: inventoryItem.price,
                        name: inventoryItem.name
                    });
                }

                if (!Number.isFinite(orderTotal)) {
                    throw new ApiError(
                        400,
                        'Invalid order total.'
                    );
                }

                orderTotal = Number(
                    orderTotal.toFixed(2)
                );

                // --------------------------------------
                // CREATE ORDER
                // --------------------------------------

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

                // --------------------------------------
                // DEDUCT INVENTORY STOCK
                // --------------------------------------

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

                    if (stockUpdate.count !== 1) {
                        throw new ApiError(
                            409,

                            `Insufficient stock for item: ${item.name}`
                        );
                    }
                }

                // --------------------------------------
                // FIND STUDENT PROFILE
                // --------------------------------------

                const student =
                    await tx.student.findUnique({
                        where: {
                            userId: orderUserId
                        }
                    });

                // --------------------------------------
                // CREATE ASSOCIATED FEE RECORD
                // --------------------------------------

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

                            paidAmount: 0,

                            dueDate: new Date(),

                            status: 'PENDING'
                        }
                    });
                }

                return newOrder;
            }
        );

        console.log(
            '[Orders] Order created successfully:',
            createdOrder.id
        );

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