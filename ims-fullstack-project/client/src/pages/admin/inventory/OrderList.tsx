// client/src/pages/admin/inventory/OrderList.tsx

import React, {
    useState,
    useEffect,
    useCallback,
    useRef
} from 'react';

import {
    FaShoppingCart,
    FaCheck,
    FaTruck,
    FaSearch,
    FaBox,
    FaClipboardList,
    FaChevronRight
} from 'react-icons/fa';

import Skeleton from '@mui/material/Skeleton';
import { type AlertColor } from '@mui/material/Alert';

import FeedbackAlert from '../../../components/common/FeedbackAlert';
import { ViewOrderModal } from '../../student/ViewOrderModal';

import './OrderList.scss';

// --- TYPES AND INTERFACES ---

type OrderUpdateStatus = 'APPROVED' | 'DELIVERED';

interface OrderItem {
    name: string;
    category: string;
    qty: number;
    price: number;
}

interface Order {
    id: string;
    orderedBy: string;
    status: string;
    date: string;
    totalPrice: number;
    itemSummary: string;
    itemCount: number;
    items: OrderItem[];
}

interface AlertInfo {
    show: boolean;
    type: AlertColor;
    msg: string;
}

// --- API CONFIGURATION ---

const API_BASE_URL = (
    import.meta.env.VITE_API_URL || 'http://localhost:5000'
)
    .replace(/\/+$/, '')
    .replace(/\/api$/, '');

// --- API ERROR HANDLER ---

const getApiError = async (
    response: Response,
    fallbackMessage: string
): Promise<string> => {

    const responseText = await response.text();

    let errorData = null;

    try {
        errorData = JSON.parse(responseText);
    } catch {
        // Response may not contain JSON.
    }

    // Log diagnostic information in development.

    if (import.meta.env.DEV) {
        console.error('Order API Error:', {
            url: response.url,
            status: response.status,
            statusText: response.statusText,
            response: errorData || responseText
        });
    }

    if (response.status === 401) {
        return 'Unauthorized access. Please log in again.';
    }

    if (response.status === 403) {
        return 'You do not have permission to perform this action.';
    }

    if (response.status === 404) {
        return 'Order or requested resource not found.';
    }

    const backendMessage =
        typeof errorData?.message === 'string'
            ? errorData.message
            : typeof errorData?.error === 'string'
                ? errorData.error
                : typeof errorData?.error?.message === 'string'
                    ? errorData.error.message
                    : '';

    if (response.status >= 500) {
        return import.meta.env.DEV && backendMessage
            ? backendMessage
            : 'Server error. Unable to complete the order operation.';
    }

    return backendMessage || fallbackMessage;
};

// --- FORMAT DATE ---

const formatDate = (date: string): string => {

    const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
        ? new Date(`${date}T00:00:00`)
        : new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        return 'N/A';
    }

    return parsedDate.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });
};

// --- FORMAT CURRENCY ---

const formatCurrency = (
    amount: number | string
): string => {

    const value = Number(amount);

    if (!Number.isFinite(value)) {
        return 'N/A';
    }

    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(value);
};

// --- MAIN COMPONENT ---

const OrderList: React.FC = () => {

    const [orders, setOrders] = useState<Order[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(true);
    const [fetchError, setFetchError] = useState('');

    const [selectedOrder, setSelectedOrder] =
        useState<Order | null>(null);

    const [isModalOpen, setIsModalOpen] = useState(false);

    const [updatingOrderId, setUpdatingOrderId] =
        useState<string | null>(null);

    const [alertInfo, setAlertInfo] = useState<AlertInfo>({
        show: false,
        type: 'success',
        msg: ''
    });

    // --- REFS ---

    const alertTimer = useRef<
        ReturnType<typeof setTimeout> | null
    >(null);

    const processingRef = useRef(false);

    const fetchControllerRef = useRef<AbortController | null>(
        null
    );

    // --- SHOW FEEDBACK ALERT ---

    const showAlert = useCallback((
        type: AlertColor,
        msg: string
    ) => {

        if (alertTimer.current) {
            clearTimeout(alertTimer.current);
        }

        setAlertInfo({
            show: true,
            type,
            msg
        });

        alertTimer.current = setTimeout(() => {

            setAlertInfo(prev => ({
                ...prev,
                show: false
            }));

            alertTimer.current = null;

        }, type === 'error' ? 6000 : 3000);

    }, []);

    // --- CLOSE FEEDBACK ALERT ---

    const handleCloseAlert = () => {

        if (alertTimer.current) {
            clearTimeout(alertTimer.current);
            alertTimer.current = null;
        }

        setAlertInfo(prev => ({
            ...prev,
            show: false
        }));
    };

    // --- FETCH ALL ORDERS ---

    const fetchOrders = useCallback(async (
        showLoading = true
    ): Promise<boolean> => {

        // Cancel any previous GET request.

        fetchControllerRef.current?.abort();

        const controller = new AbortController();

        fetchControllerRef.current = controller;

        if (showLoading) {
            setLoading(true);
            setFetchError('');
        }

        try {

            // Read the latest authentication token.

            const token = localStorage.getItem('token');

            if (!token) {
                throw new Error(
                    'Session expired. Please log in again.'
                );
            }

            const res = await fetch(
                `${API_BASE_URL}/api/orders`,
                {
                    method: 'GET',

                    headers: {
                        Authorization: `Bearer ${token}`,
                        Accept: 'application/json'
                    },

                    signal: controller.signal
                }
            );

            if (!res.ok) {
                throw new Error(
                    await getApiError(
                        res,
                        'Failed to load orders.'
                    )
                );
            }

            const data = await res.json();

            if (!Array.isArray(data)) {
                throw new Error(
                    'Invalid order API response.'
                );
            }

            if (controller.signal.aborted) {
                return false;
            }

            setOrders(data);
            setFetchError('');

            // Synchronize the selected order.

            setSelectedOrder(prev => {

                if (!prev) return null;

                return data.find(
                    (order: Order) => order.id === prev.id
                ) || null;

            });

            return true;

        } catch (error) {

            if (controller.signal.aborted) {
                return false;
            }

            console.error(
                'Failed to load orders:',
                error
            );

            const message = error instanceof Error
                ? error.message
                : 'Failed to load orders.';

            if (showLoading) {
                setFetchError(message);
                showAlert('error', message);
            }

            return false;

        } finally {

            if (!controller.signal.aborted) {
                setLoading(false);
            }

            if (fetchControllerRef.current === controller) {
                fetchControllerRef.current = null;
            }

        }

    }, [showAlert]);

    // --- INITIAL DATA FETCH AND CLEANUP ---

    useEffect(() => {

        void fetchOrders();

        return () => {

            fetchControllerRef.current?.abort();

            if (alertTimer.current) {
                clearTimeout(alertTimer.current);
            }

        };

    }, [fetchOrders]);

    // --- UPDATE ORDER STATUS ---

    const handleStatusChange = async (
        e: React.MouseEvent<HTMLButtonElement>,
        id: string,
        newStatus: OrderUpdateStatus
    ) => {

        // Prevent opening the details modal.

        e.stopPropagation();

        // Prevent duplicate requests.

        if (processingRef.current) return;

        // Validate order ID.

        if (!id || !id.trim()) {

            showAlert(
                'error',
                'Invalid order ID.'
            );

            return;
        }

        // Get latest authentication token.

        const token = localStorage.getItem('token');

        if (!token) {

            showAlert(
                'error',
                'Session expired. Please log in again.'
            );

            return;
        }

        // Find the current order.

        const currentOrder = orders.find(
            order => order.id === id
        );

        if (!currentOrder) {

            showAlert(
                'error',
                'Order record not found.'
            );

            return;
        }

        // Validate status transition.

        const isValidTransition =
            (
                currentOrder.status === 'PENDING' &&
                newStatus === 'APPROVED'
            ) ||
            (
                currentOrder.status === 'APPROVED' &&
                newStatus === 'DELIVERED'
            );

        if (!isValidTransition) {

            showAlert(
                'warning',
                'Invalid order status transition.'
            );

            return;
        }

        processingRef.current = true;
        setUpdatingOrderId(id);

        try {

            const requestUrl =
                `${API_BASE_URL}/api/orders/${encodeURIComponent(id)}/status`;

            const requestBody = {
                status: newStatus
            };

            // Development debugging.

            if (import.meta.env.DEV) {

                console.log('Updating Order:', {
                    orderId: id,
                    currentStatus: currentOrder.status,
                    newStatus,
                    url: requestUrl,
                    payload: requestBody
                });

            }

            // --- AUTHENTICATED PUT REQUEST ---

            const res = await fetch(requestUrl, {

                method: 'PUT',

                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    Accept: 'application/json'
                },

                body: JSON.stringify(requestBody)

            });

            // Handle backend errors.

            if (!res.ok) {

                const errorMessage = await getApiError(
                    res,
                    'Failed to update order status.'
                );

                throw new Error(errorMessage);
            }

            // Update the local state only after API success.

            setOrders(prev =>
                prev.map(order =>
                    order.id === id
                        ? {
                            ...order,
                            status: newStatus
                        }
                        : order
                )
            );

            // Synchronize the details modal.

            setSelectedOrder(prev =>
                prev?.id === id
                    ? {
                        ...prev,
                        status: newStatus
                    }
                    : prev
            );

            // Refresh data without showing skeleton loaders.

            const refreshed = await fetchOrders(false);

            const successMessage =
                newStatus === 'APPROVED'
                    ? 'Order approved successfully.'
                    : 'Order delivered successfully.';

            if (refreshed) {

                showAlert(
                    'success',
                    successMessage
                );

            } else {

                showAlert(
                    'warning',
                    `${successMessage} Unable to refresh order details.`
                );

            }

        } catch (error) {

            console.error(
                'Order Status Update Failed:',
                error
            );

            // Reconcile with the server in case the database
            // update succeeded before an error was returned.

            await fetchOrders(false);

            showAlert(
                'error',
                error instanceof Error
                    ? error.message
                    : 'Network error occurred while updating order.'
            );

        } finally {

            processingRef.current = false;
            setUpdatingOrderId(null);

        }
    };

    // --- OPEN ORDER DETAILS ---

    const openDetails = (order: Order) => {

        setSelectedOrder(order);
        setIsModalOpen(true);

    };

    // --- CLOSE ORDER DETAILS ---

    const handleCloseDetails = () => {

        setIsModalOpen(false);
        setSelectedOrder(null);

    };

    // --- FILTER ORDERS ---

    const filteredOrders = orders.filter(order => {

        const search = searchTerm.trim().toLowerCase();

        if (!search) return true;

        return (
            String(order.id || '')
                .toLowerCase()
                .includes(search) ||

            String(order.orderedBy || '')
                .toLowerCase()
                .includes(search) ||

            String(order.itemSummary || '')
                .toLowerCase()
                .includes(search) ||

            String(order.status || '')
                .toLowerCase()
                .includes(search) ||

            (
                Array.isArray(order.items) &&
                order.items.some(item =>
                    String(item.name || '')
                        .toLowerCase()
                        .includes(search) ||

                    String(item.category || '')
                        .toLowerCase()
                        .includes(search)
                )
            )
        );

    });

    // --- GET STATUS BADGE ---

    const getStatusBadge = (status: string) => {

        switch (status) {

            case 'PENDING':

                return (
                    <span className="badge pending">
                        Pending
                    </span>
                );

            case 'APPROVED':

                return (
                    <span className="badge approved">
                        Approved
                    </span>
                );

            case 'DELIVERED':

                return (
                    <span className="badge delivered">
                        Delivered
                    </span>
                );

            default:

                return (
                    <span className="badge">
                        {status}
                    </span>
                );
        }
    };

    // --- RENDER COMPONENT ---

    return (
        <div className="order-page">

            {/* --- PAGE HEADER --- */}

            <div className="page-header">

                <div className="header-content">

                    <h2>
                        <FaShoppingCart /> View Orders
                    </h2>

                    <p>
                        Track and fulfill inventory requests.
                    </p>

                </div>

                <div className="header-actions">

                    <div className="search-box">

                        <FaSearch />

                        <input
                            type="text"
                            placeholder="Search User or Items..."
                            aria-label="Search orders"
                            value={searchTerm}
                            onChange={e =>
                                setSearchTerm(e.target.value)
                            }
                        />

                    </div>

                </div>

            </div>

            {/* --- FEEDBACK ALERT --- */}

            <FeedbackAlert
                isOpen={alertInfo.show}
                type={alertInfo.type}
                message={alertInfo.msg}
                onClose={handleCloseAlert}
            />

            {/* --- ORDERS GRID --- */}

            <div className="orders-grid">

                {loading ? (

                    /* --- SKELETON LOADER --- */

                    Array.from({ length: 5 }).map((_, index) => (

                        <div
                            key={index}
                            className="order-card"
                        >

                            <div className="card-top">

                                <div className="item-info">

                                    <Skeleton
                                        variant="text"
                                        width={120}
                                        height={28}
                                        style={{
                                            marginBottom: 4
                                        }}
                                    />

                                    <Skeleton
                                        variant="rectangular"
                                        width={80}
                                        height={20}
                                        style={{
                                            borderRadius: 4
                                        }}
                                    />

                                </div>

                                <Skeleton
                                    variant="rectangular"
                                    width={70}
                                    height={24}
                                    style={{
                                        borderRadius: 20
                                    }}
                                />

                            </div>

                            <div className="card-details">

                                <Skeleton
                                    variant="text"
                                    width="90%"
                                    height={20}
                                    style={{
                                        marginBottom: 8
                                    }}
                                />

                                <Skeleton
                                    variant="text"
                                    width="60%"
                                    height={20}
                                    style={{
                                        marginBottom: 8
                                    }}
                                />

                                <Skeleton
                                    variant="text"
                                    width="40%"
                                    height={20}
                                />

                            </div>

                            <div
                                className="card-actions"
                                style={{
                                    justifyContent: 'flex-start'
                                }}
                            >

                                <Skeleton
                                    variant="rectangular"
                                    width={90}
                                    height={32}
                                    style={{
                                        borderRadius: 6
                                    }}
                                />

                            </div>

                        </div>

                    ))

                ) : fetchError ? (

                    /* --- API ERROR STATE --- */

                    <div className="empty-state">

                        <p>{fetchError}</p>

                        <button
                            type="button"
                            className="btn-approve"
                            onClick={() => void fetchOrders()}
                            disabled={updatingOrderId !== null}
                        >
                            Try Again
                        </button>

                    </div>

                ) : filteredOrders.length === 0 ? (

                    /* --- EMPTY STATE --- */

                    <div className="empty-state">

                        {searchTerm.trim()
                            ? 'No matching orders found.'
                            : 'No orders found.'
                        }

                    </div>

                ) : (

                    /* --- ORDER CARDS --- */

                    filteredOrders.map(order => (

                        <div
                            key={order.id}
                            className="order-card"
                            onClick={() => openDetails(order)}
                            style={{
                                cursor: 'pointer'
                            }}
                            tabIndex={0}
                            aria-label={`View order from ${order.orderedBy}`}
                            onKeyDown={e => {

                                if (e.target !== e.currentTarget) {
                                    return;
                                }

                                if (
                                    e.key === 'Enter' ||
                                    e.key === ' '
                                ) {

                                    e.preventDefault();
                                    openDetails(order);

                                }

                            }}
                        >

                            {/* --- CARD HEADER --- */}

                            <div className="card-top">

                                <div className="item-info">

                                    <h3>
                                        {order.orderedBy}
                                    </h3>

                                    <span className="category-tag">

                                        {formatDate(order.date)}

                                    </span>

                                </div>

                                {getStatusBadge(order.status)}

                            </div>

                            {/* --- CARD DETAILS --- */}

                            <div className="card-details">

                                <div className="detail-row">

                                    <FaClipboardList className="icon" />

                                    <span
                                        title={order.itemSummary}
                                        style={{
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            whiteSpace: 'nowrap',
                                            maxWidth: '200px'
                                        }}
                                    >

                                        {order.itemSummary}

                                    </span>

                                </div>

                                <div className="detail-row">

                                    <FaBox className="icon" />

                                    <span>

                                        Total Items:{' '}

                                        <strong>
                                            {order.itemCount}
                                        </strong>

                                    </span>

                                </div>

                                <div className="detail-row">

                                    <span>

                                        Value:{' '}

                                        <strong>
                                            {formatCurrency(
                                                order.totalPrice
                                            )}
                                        </strong>

                                    </span>

                                </div>

                            </div>

                            {/* --- CARD ACTIONS --- */}

                            <div className="card-actions">

                                {/* --- APPROVE ORDER --- */}

                                {order.status === 'PENDING' && (

                                    <button
                                        type="button"
                                        className="btn-approve"
                                        disabled={updatingOrderId !== null}
                                        onClick={e =>
                                            void handleStatusChange(
                                                e,
                                                order.id,
                                                'APPROVED'
                                            )
                                        }
                                    >

                                        <FaCheck />

                                        {updatingOrderId === order.id
                                            ? 'Approving...'
                                            : 'Approve'
                                        }

                                    </button>

                                )}

                                {/* --- DELIVER ORDER --- */}

                                {order.status === 'APPROVED' && (

                                    <button
                                        type="button"
                                        className="btn-deliver"
                                        disabled={updatingOrderId !== null}
                                        onClick={e =>
                                            void handleStatusChange(
                                                e,
                                                order.id,
                                                'DELIVERED'
                                            )
                                        }
                                    >

                                        <FaTruck />

                                        {updatingOrderId === order.id
                                            ? 'Delivering...'
                                            : 'Deliver'
                                        }

                                    </button>

                                )}

                                {/* --- COMPLETED ORDER --- */}

                                {order.status === 'DELIVERED' && (

                                    <span className="completed-text">

                                        Completed <FaCheck />

                                    </span>

                                )}

                                {/* --- VIEW ORDER DETAILS --- */}

                                <FaChevronRight
                                    style={{
                                        marginLeft: 'auto',
                                        color: 'var(--text-muted-color)'
                                    }}
                                />

                            </div>

                        </div>

                    ))

                )}

            </div>

            {/* --- VIEW ORDER MODAL --- */}

            <ViewOrderModal
                isOpen={isModalOpen && selectedOrder !== null}
                onClose={handleCloseDetails}
                order={selectedOrder}
            />

        </div>
    );
};

export default OrderList;