// client/src/pages/admin/inventory/OrderList.tsx

import React, { useState, useEffect, useCallback } from 'react';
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
import FeedbackAlert from '../../../components/common/FeedbackAlert';
import { type AlertColor } from '@mui/material/Alert';
import './OrderList.scss';
import { ViewOrderModal } from '../../student/ViewOrderModal';

interface OrderItem {
  name: string;
  category: string;
  qty: number;
  price: number;
}

interface Order {
  id: string;
  orderedBy: string;
  avatar?: string | null;
  status: string;
  date: string;
  totalPrice: number;
  itemSummary: string;
  itemCount: number;
  items: OrderItem[];
}

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
)
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

const getAuthHeaders = (): Record<string, string> => {
  const token = sessionStorage.getItem('token');

  if (!token) {
    throw new Error('Session expired. Please login again.');
  }

  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  };
};

const getApiError = async (
  response: Response,
  fallbackMessage: string
): Promise<string> => {
  try {
    const data = await response.json();

    console.error('Order API Error:', {
      status: response.status,
      response: data
    });

    if (typeof data.message === 'string') {
      return data.message;
    }

    if (typeof data.error === 'string') {
      return data.error;
    }
  } catch {
    console.error('Order API Error:', response.status);
  }

  if (response.status === 401) {
    return 'Session expired. Please login again.';
  }

  if (response.status === 403) {
    return 'You do not have permission to perform this action.';
  }

  if (response.status === 404) {
    return 'Order not found.';
  }

  if (response.status === 500) {
    return `${fallbackMessage} (Server error: 500)`;
  }

  return fallbackMessage;
};

const OrderList: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);

  const [updatingOrderId, setUpdatingOrderId] =
    useState<string | null>(null);

  const [selectedOrder, setSelectedOrder] =
    useState<Order | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);

  const [alertInfo, setAlertInfo] = useState<{
    show: boolean;
    type: AlertColor;
    msg: string;
  }>({
    show: false,
    type: 'success',
    msg: ''
  });

  const showAlert = useCallback(
    (type: AlertColor, msg: string) => {
      setAlertInfo({
        show: true,
        type,
        msg
      });
    },
    []
  );

  useEffect(() => {
    if (!alertInfo.show) return;

    const timer = setTimeout(() => {
      setAlertInfo(prev => ({
        ...prev,
        show: false
      }));
    }, 3000);

    return () => clearTimeout(timer);
  }, [alertInfo]);

  // ==========================================
  // FETCH ALL ORDERS
  // ==========================================

  const fetchOrders = useCallback(
    async (showLoading = true, signal?: AbortSignal) => {
      if (showLoading) {
        setLoading(true);
      }

      try {
        const res = await fetch(
          `${API_BASE_URL}/api/orders`,
          {
            method: 'GET',
            headers: getAuthHeaders(),
            signal
          }
        );

        if (!res.ok) {
          throw new Error(
            await getApiError(res, 'Failed to load orders.')
          );
        }

        const data = await res.json();

        if (!Array.isArray(data)) {
          throw new Error('Invalid order response from server.');
        }

        const formattedOrders: Order[] = data.map(order => ({
          ...order,

          orderedBy: order.orderedBy || 'Unknown User',

          status:
            order.status === 'COMPLETED'
              ? 'DELIVERED'
              : order.status || 'PENDING',

          itemSummary: order.itemSummary || '',

          itemCount: Number(order.itemCount) || 0,

          totalPrice: Number(order.totalPrice) || 0,

          items: Array.isArray(order.items)
            ? order.items
            : []
        }));

        if (signal?.aborted) return;

        setOrders(formattedOrders);

        setSelectedOrder(prev => {
          if (!prev) return null;

          return (
            formattedOrders.find(
              order => order.id === prev.id
            ) || prev
          );
        });

      } catch (error) {
        if (signal?.aborted) return;

        console.error('Fetch Orders Error:', error);

        showAlert(
          'error',
          error instanceof Error
            ? error.message
            : 'Failed to load orders.'
        );

      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [showAlert]
  );

  useEffect(() => {
    const controller = new AbortController();

    void fetchOrders(true, controller.signal);

    return () => controller.abort();
  }, [fetchOrders]);

  // ==========================================
  // UPDATE ORDER STATUS
  // ==========================================

  const handleStatusChange = async (
    e: React.MouseEvent,
    id: string,
    newStatus: string
  ) => {
    e.stopPropagation();

    if (updatingOrderId !== null) return;

    setUpdatingOrderId(id);

    try {
      const res = await fetch(
        `${API_BASE_URL}/api/orders/${id}/status`,
        {
          method: 'PUT',
          headers: getAuthHeaders(),
          body: JSON.stringify({
            status: newStatus
          })
        }
      );

      if (!res.ok) {
        throw new Error(
          await getApiError(res, 'Failed to update order.')
        );
      }

      // Update the order immediately.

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

      // Synchronize the selected order modal.

      setSelectedOrder(prev =>
        prev?.id === id
          ? {
              ...prev,
              status: newStatus
            }
          : prev
      );

      showAlert(
        'success',
        `Order marked as ${newStatus}`
      );

      // Refresh without displaying skeleton loaders.

      await fetchOrders(false);

    } catch (error) {
      console.error('Update Order Status Error:', error);

      showAlert(
        'error',
        error instanceof Error
          ? error.message
          : 'Failed to update order.'
      );

    } finally {
      setUpdatingOrderId(null);
    }
  };

  // ==========================================
  // OPEN ORDER DETAILS
  // ==========================================

  const openDetails = (order: Order) => {
    setSelectedOrder(order);
    setIsModalOpen(true);
  };

  // ==========================================
  // SEARCH ORDERS
  // ==========================================

  const searchValue = searchTerm.trim().toLowerCase();

  const filteredOrders = orders.filter(order =>
    (order.orderedBy || '')
      .toLowerCase()
      .includes(searchValue) ||

    (order.itemSummary || '')
      .toLowerCase()
      .includes(searchValue) ||

    (order.status || '')
      .toLowerCase()
      .includes(searchValue) ||

    order.id.toLowerCase().includes(searchValue)
  );

  // ==========================================
  // STATUS BADGE
  // ==========================================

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
      case 'COMPLETED':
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

  return (
    <div className="order-page">

      <div className="page-header">
        <div className="header-content">
          <h2>
            <FaShoppingCart /> View Orders
          </h2>

          <p>Track and fulfill inventory requests.</p>
        </div>

        <div className="header-actions">
          <div className="search-box">
            <FaSearch />

            <input
              placeholder="Search User or Items..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      </div>

      <FeedbackAlert
        isOpen={alertInfo.show}
        type={alertInfo.type}
        message={alertInfo.msg}
        onClose={() =>
          setAlertInfo(prev => ({
            ...prev,
            show: false
          }))
        }
      />

      <div className="orders-grid">

        {/* --- SKELETON LOADER --- */}

        {loading ? (
          Array.from(new Array(5)).map((_, index) => (
            <div key={index} className="order-card">

              <div className="card-top">
                <div className="item-info">

                  <Skeleton
                    variant="text"
                    width={120}
                    height={28}
                    style={{ marginBottom: 4 }}
                  />

                  <Skeleton
                    variant="rectangular"
                    width={80}
                    height={20}
                    style={{ borderRadius: 4 }}
                  />

                </div>

                <Skeleton
                  variant="rectangular"
                  width={70}
                  height={24}
                  style={{ borderRadius: 20 }}
                />
              </div>

              <div className="card-details">

                <Skeleton
                  variant="text"
                  width="90%"
                  height={20}
                  style={{ marginBottom: 8 }}
                />

                <Skeleton
                  variant="text"
                  width="60%"
                  height={20}
                  style={{ marginBottom: 8 }}
                />

                <Skeleton
                  variant="text"
                  width="40%"
                  height={20}
                />

              </div>

              <div
                className="card-actions"
                style={{ justifyContent: 'flex-start' }}
              >
                <Skeleton
                  variant="rectangular"
                  width={90}
                  height={32}
                  style={{ borderRadius: 6 }}
                />
              </div>

            </div>
          ))
        ) : (
          filteredOrders.map(order => (
            <div
              key={order.id}
              className="order-card"
              onClick={() => openDetails(order)}
              style={{ cursor: 'pointer' }}
            >

              <div className="card-top">

                <div className="item-info">
                  <h3>{order.orderedBy}</h3>

                  <span className="category-tag">
                    {order.date &&
                    !Number.isNaN(new Date(order.date).getTime())
                      ? new Date(order.date).toLocaleDateString()
                      : 'N/A'}
                  </span>
                </div>

                {getStatusBadge(order.status)}

              </div>

              <div className="card-details">

                <div className="detail-row">
                  <FaClipboardList className="icon" />

                  <span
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
                    <strong>{order.itemCount}</strong>
                  </span>
                </div>

                <div className="detail-row">
                  <span>
                    Value:{' '}
                    <strong>
                      ₹{order.totalPrice.toFixed(2)}
                    </strong>
                  </span>
                </div>

              </div>

              <div className="card-actions">

                {order.status === 'PENDING' && (
                  <button
                    className="btn-approve"
                    disabled={updatingOrderId !== null}
                    onClick={e =>
                      handleStatusChange(
                        e,
                        order.id,
                        'APPROVED'
                      )
                    }
                  >
                    <FaCheck />

                    {updatingOrderId === order.id
                      ? 'Approving...'
                      : 'Approve'}
                  </button>
                )}

                {order.status === 'APPROVED' && (
                  <button
                    className="btn-deliver"
                    disabled={updatingOrderId !== null}
                    onClick={e =>
                      handleStatusChange(
                        e,
                        order.id,
                        'DELIVERED'
                      )
                    }
                  >
                    <FaTruck />

                    {updatingOrderId === order.id
                      ? 'Delivering...'
                      : 'Deliver'}
                  </button>
                )}

                {(order.status === 'DELIVERED' ||
                  order.status === 'COMPLETED') && (
                  <span className="completed-text">
                    Completed <FaCheck />
                  </span>
                )}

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

        {!loading && filteredOrders.length === 0 && (
          <div className="empty-state">
            No orders found.
          </div>
        )}

      </div>

      <ViewOrderModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        order={selectedOrder}
      />

    </div>
  );
};

export default OrderList;