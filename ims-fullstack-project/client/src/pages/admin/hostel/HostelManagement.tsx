// client/src/pages/admin/hostel/HostelManagement.tsx

import React, {
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef
} from 'react';

import {
  FaHotel,
  FaBuilding,
  FaBed,
  FaSearch,
  FaExchangeAlt,
  FaDoorOpen,
  FaPlus,
  FaTimes,
  FaChevronRight,
  FaSync,
  FaUserFriends,
  FaTrash
} from 'react-icons/fa';

import Skeleton from '@mui/material/Skeleton';

import './HostelManagement.scss';

import FeedbackAlert from '../../../components/common/FeedbackAlert';
import CustomSelect from '../../../components/common/CustomSelect';
import { DeleteModal } from '../../../components/common/DeleteModal';

// --- DATA INTERFACES ---

interface Room {
  id: string;
  roomNumber: string;
  capacity: number;
  floor?: number | null;
  _count: {
    allocations: number;
  };
}

interface HostelStats {
  id: string;
  name: string;
  type: string;
  roomCount: number;
  totalCapacity: number;
  occupied: number;
  available: number;
  rooms: Room[];
}

interface PendingStudent {
  studentId: string;
  name: string;
  className: string;
  admissionNo: string;
  gender: string;
}

interface Resident {
  id: string;
  name: string;
  admissionNo: string;
  className: string;
  roomNumber: string;
  floor: number;
  gender: string;
}

interface SelectedStudent {
  studentId: string;
  name: string;
  gender: string;
  currentRoomNumber?: string;
  currentHostelId?: string;
}

interface DeleteTarget {
  id: string;
  name: string;
  type: 'ROOM' | 'HOSTEL';
  hostelId?: string;
}

interface AlertState {
  show: boolean;
  msg: string;
  type: 'success' | 'error';
}

// --- API CONFIGURATION ---

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
)
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

// --- API ERROR HANDLER ---

const getErrorMessage = async (
  response: Response,
  fallback: string
): Promise<string> => {
  const data = await response.json().catch(() => ({}));

  return (
    data.message ||
    data.error ||
    `${fallback} (${response.status})`
  );
};

const HostelManagement: React.FC = () => {

  // --- STATE MANAGEMENT ---

  const [stats, setStats] = useState<HostelStats[]>([]);
  const [pending, setPending] = useState<PendingStudent[]>([]);
  const [loading, setLoading] = useState(true);

  const [alert, setAlert] = useState<AlertState>({
    show: false,
    msg: '',
    type: 'success'
  });

  // --- MODALS TOGGLE STATE ---

  const [isHostelModalOpen, setIsHostelModalOpen] = useState(false);
  const [isRoomModalOpen, setIsRoomModalOpen] = useState(false);
  const [isAllocationModalOpen, setIsAllocationModalOpen] = useState(false);
  const [isResidentModalOpen, setIsResidentModalOpen] = useState(false);
  const [isManageRoomsModalOpen, setIsManageRoomsModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);

  // --- SELECTION & FORM STATE ---

  const [selectedHostelId, setSelectedHostelId] = useState<string | null>(null);

  const [residents, setResidents] = useState<Resident[]>([]);

  const [selectedStudent, setSelectedStudent] =
    useState<SelectedStudent | null>(null);

  const [targetRoomId, setTargetRoomId] = useState('');
  const [roomSearchTerm, setRoomSearchTerm] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // --- DELETE MODAL STATE ---

  const [deleteTarget, setDeleteTarget] =
    useState<DeleteTarget | null>(null);

  const [isDeleting, setIsDeleting] = useState(false);

  const deletingRef = useRef(false);
  const submittingRef = useRef(false);

  // --- FORM DATA ---

  const [hostelData, setHostelData] = useState({
    name: '',
    type: 'BOYS',
    capacity: '50'
  });

  const [roomData, setRoomData] = useState({
    roomNumber: '',
    floor: '',
    capacity: '1'
  });

  const token = sessionStorage.getItem('token');

  // Always use the latest hostel data.
  // This prevents stale room lists after deletion.

  const selectedHostel = useMemo(() => {
    return stats.find(hostel => hostel.id === selectedHostelId) || null;
  }, [stats, selectedHostelId]);

  // --- ALERT HANDLER ---

  const showAlert = useCallback(
    (type: 'success' | 'error', msg: string) => {
      setAlert({
        show: true,
        type,
        msg
      });
    },
    []
  );

  // --- DATA FETCHING ---

  const fetchData = useCallback(async () => {
    if (!token) {
      setLoading(false);
      showAlert('error', 'Session expired. Please login again.');
      return;
    }

    setLoading(true);

    try {
      const headers = {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      };

      const [statsRes, pendingRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/hostel/stats`, {
          headers
        }),

        fetch(`${API_BASE_URL}/api/hostel/pending`, {
          headers
        })
      ]);

      if (!statsRes.ok) {
        throw new Error(
          await getErrorMessage(
            statsRes,
            'Failed to load hostel statistics'
          )
        );
      }

      if (!pendingRes.ok) {
        throw new Error(
          await getErrorMessage(
            pendingRes,
            'Failed to load pending students'
          )
        );
      }

      const [statsData, pendingData] = await Promise.all([
        statsRes.json(),
        pendingRes.json()
      ]);

      if (!Array.isArray(statsData) || !Array.isArray(pendingData)) {
        throw new Error('Invalid response received from server.');
      }

      setStats(statsData);
      setPending(pendingData);

    } catch (error) {
      console.error('Hostel Fetch Error:', error);

      showAlert(
        'error',
        error instanceof Error
          ? error.message
          : 'Failed to connect to server'
      );

    } finally {
      setLoading(false);
    }
  }, [token, showAlert]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // --- GENDER-SPECIFIC ROOM OPTIONS ---

  const availableRoomOptions = useMemo(() => {
    if (!selectedStudent) return [];

    const options: {
      value: string;
      label: string;
    }[] = [];

    const targetType =
      selectedStudent.gender === 'MALE'
        ? 'BOYS'
        : selectedStudent.gender === 'FEMALE'
          ? 'GIRLS'
          : null;

    if (!targetType) return [];

    stats.forEach(hostel => {
      if (hostel.type !== targetType) return;

      hostel.rooms
        ?.filter(room => {
          const hasVacancy =
            room._count.allocations < room.capacity;

          const isCurrentRoom =
            hostel.id === selectedStudent.currentHostelId &&
            room.roomNumber === selectedStudent.currentRoomNumber;

          return hasVacancy && !isCurrentRoom;
        })
        .forEach(room => {
          options.push({
            value: room.id,
            label: `${hostel.name} - Room ${room.roomNumber} (${
              room.capacity - room._count.allocations
            } vacant)`
          });
        });
    });

    return options;
  }, [stats, selectedStudent]);

  const genderOptions = [
    {
      value: 'BOYS',
      label: 'Boys Hostel'
    },
    {
      value: 'GIRLS',
      label: 'Girls Hostel'
    }
  ];

  // --- FILTERED ROOMS ---

  const filteredRooms = useMemo(() => {
    return (
      selectedHostel?.rooms.filter(room =>
        room.roomNumber
          .toLowerCase()
          .includes(roomSearchTerm.toLowerCase().trim())
      ) || []
    );
  }, [selectedHostel, roomSearchTerm]);

  // Hostel deletion must depend on the complete room list,
  // not the filtered search results.

  const canDeleteHostel =
    selectedHostel !== null &&
    selectedHostel.roomCount === 0 &&
    selectedHostel.rooms.length === 0;

  // --- MANAGE ROOMS MODAL ---

  const handleOpenManageRooms = (hostel: HostelStats) => {
    setSelectedHostelId(hostel.id);
    setRoomSearchTerm('');
    setIsManageRoomsModalOpen(true);
  };

  const handleCloseManageRooms = () => {
    if (isDeleting || deleteTarget) return;

    setIsManageRoomsModalOpen(false);
    setRoomSearchTerm('');
  };

  // --- VIEW RESIDENTS ---

  const handleViewResidents = async (hostel: HostelStats) => {
    if (!token) {
      showAlert('error', 'Session expired. Please login again.');
      return;
    }

    setSelectedHostelId(hostel.id);
    setResidents([]);

    try {
      const res = await fetch(
        `${API_BASE_URL}/api/hostel/${hostel.id}/residents`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      if (!res.ok) {
        throw new Error(
          await getErrorMessage(res, 'Error loading residents')
        );
      }

      const data = await res.json();

      setResidents(Array.isArray(data) ? data : []);
      setIsResidentModalOpen(true);

    } catch (error) {
      console.error('View Residents Error:', error);

      showAlert(
        'error',
        error instanceof Error
          ? error.message
          : 'Error loading residents'
      );
    }
  };

  // --- TRANSFER RESIDENT ---

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();

    if (
      !selectedStudent ||
      !targetRoomId ||
      submittingRef.current
    ) return;

    if (!token) {
      showAlert('error', 'Session expired. Please login again.');
      return;
    }

    if (!availableRoomOptions.some(room => room.value === targetRoomId)) {
      showAlert('error', 'Please select an available room.');
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const res = await fetch(
        `${API_BASE_URL}/api/hostel/transfer`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            studentId: selectedStudent.studentId,
            newRoomId: targetRoomId
          })
        }
      );

      if (!res.ok) {
        throw new Error(
          await getErrorMessage(res, 'Transfer failed')
        );
      }

      showAlert('success', 'Resident transferred successfully!');

      setIsTransferModalOpen(false);
      setIsResidentModalOpen(false);
      setTargetRoomId('');
      setSelectedStudent(null);

      await fetchData();

    } catch (error) {
      console.error('Transfer Error:', error);

      showAlert(
        'error',
        error instanceof Error
          ? error.message
          : 'Transfer failed'
      );

    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  // --- OPEN DELETE ROOM MODAL ---

  const handleOpenDeleteRoom = (room: Room) => {
    if (isDeleting || !selectedHostel) return;

    if (room._count.allocations > 0) {
      showAlert(
        'error',
        'Cannot delete an occupied room. Transfer or check out residents first.'
      );

      return;
    }

    setDeleteTarget({
      id: room.id,
      name: `Room ${room.roomNumber}`,
      type: 'ROOM',
      hostelId: selectedHostel.id
    });
  };

  // --- OPEN DELETE HOSTEL MODAL ---

  const handleOpenDeleteHostel = () => {
    if (!selectedHostel || isDeleting || loading) return;

    if (!canDeleteHostel) {
      showAlert(
        'error',
        'Please delete all rooms before deleting the hostel block.'
      );

      return;
    }

    setDeleteTarget({
      id: selectedHostel.id,
      name: selectedHostel.name,
      type: 'HOSTEL'
    });
  };

  // --- COMMON DELETE HANDLER ---
  // Supports both room deletion and hostel block deletion.

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deletingRef.current) return;

    if (!token) {
      showAlert('error', 'Session expired. Please login again.');
      return;
    }

    const target = deleteTarget;

    // Additional validation before hostel deletion.

    if (target.type === 'HOSTEL') {
      const hostel = stats.find(item => item.id === target.id);

      if (
        !hostel ||
        hostel.roomCount !== 0 ||
        hostel.rooms.length !== 0
      ) {
        showAlert(
          'error',
          'Hostel cannot be deleted while rooms still exist.'
        );

        setDeleteTarget(null);
        return;
      }
    }

    deletingRef.current = true;
    setIsDeleting(true);

    try {
      const endpoint =
        target.type === 'ROOM'
          ? `${API_BASE_URL}/api/hostel/room/${target.id}`
          : `${API_BASE_URL}/api/hostel/block/${target.id}`;

      const res = await fetch(endpoint, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (!res.ok) {
        throw new Error(
          await getErrorMessage(
            res,
            target.type === 'ROOM'
              ? 'Failed to delete room'
              : 'Failed to delete hostel block'
          )
        );
      }

      const data = await res.json().catch(() => ({}));

      if (target.type === 'ROOM') {

        // Update the room list immediately.
        // Keep Manage Rooms modal open.

        setStats(previous =>
          previous.map(hostel => {
            if (hostel.id !== target.hostelId) {
              return hostel;
            }

            const updatedRooms = hostel.rooms.filter(
              room => room.id !== target.id
            );

            const totalCapacity = updatedRooms.reduce(
              (total, room) => total + room.capacity,
              0
            );

            const occupied = updatedRooms.reduce(
              (total, room) => total + room._count.allocations,
              0
            );

            return {
              ...hostel,
              rooms: updatedRooms,
              roomCount: updatedRooms.length,
              totalCapacity,
              occupied,
              available: totalCapacity - occupied
            };
          })
        );

        setRoomSearchTerm('');

        showAlert(
          'success',
          data.message || 'Room removed successfully!'
        );

      } else {

        // Remove the deleted hostel from the dashboard.

        setStats(previous =>
          previous.filter(hostel => hostel.id !== target.id)
        );

        setIsManageRoomsModalOpen(false);
        setSelectedHostelId(null);
        setRoomSearchTerm('');

        showAlert(
          'success',
          data.message || 'Hostel block deleted successfully!'
        );
      }

      setDeleteTarget(null);

      // Synchronize with the database.

      await fetchData();

    } catch (error) {
      console.error('Delete Error:', error);

      showAlert(
        'error',
        error instanceof Error
          ? error.message
          : 'Delete request failed'
      );

    } finally {
      deletingRef.current = false;
      setIsDeleting(false);
    }
  };

  // --- CREATE HOSTEL BLOCK ---

  const handleCreateHostel = async (e: React.FormEvent) => {
    e.preventDefault();

    if (submittingRef.current) return;

    if (!token) {
      showAlert('error', 'Session expired. Please login again.');
      return;
    }

    if (!hostelData.name.trim()) {
      showAlert('error', 'Please enter the hostel block name.');
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const res = await fetch(
        `${API_BASE_URL}/api/hostel/create-hostel`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            ...hostelData,
            name: hostelData.name.trim()
          })
        }
      );

      if (!res.ok) {
        throw new Error(
          await getErrorMessage(res, 'Failed to create hostel block')
        );
      }

      showAlert('success', 'Hostel block created!');

      setIsHostelModalOpen(false);

      setHostelData({
        name: '',
        type: 'BOYS',
        capacity: '50'
      });

      await fetchData();

    } catch (error) {
      console.error('Create Hostel Error:', error);

      showAlert(
        'error',
        error instanceof Error
          ? error.message
          : 'Failed to create hostel block'
      );

    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  // --- ADD ROOM ---

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedHostel || submittingRef.current) return;

    if (!token) {
      showAlert('error', 'Session expired. Please login again.');
      return;
    }

    const floor = Number(roomData.floor);
    const capacity = Number(roomData.capacity);

    if (!roomData.roomNumber.trim()) {
      showAlert('error', 'Please enter a room number.');
      return;
    }

    if (
      roomData.floor.trim() === '' ||
      !Number.isInteger(floor)
    ) {
      showAlert('error', 'Please enter a valid floor number.');
      return;
    }

    if (!Number.isInteger(capacity) || capacity < 1) {
      showAlert('error', 'Room capacity must be at least 1.');
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const res = await fetch(
        `${API_BASE_URL}/api/hostel/rooms`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            roomNumber: roomData.roomNumber.trim(),
            floor,
            capacity,
            hostelId: selectedHostel.id
          })
        }
      );

      if (!res.ok) {
        throw new Error(
          await getErrorMessage(res, 'Failed to add room')
        );
      }

      showAlert('success', 'Room added!');

      setIsRoomModalOpen(false);

      setRoomData({
        roomNumber: '',
        floor: '',
        capacity: '1'
      });

      await fetchData();

    } catch (error) {
      console.error('Add Room Error:', error);

      showAlert(
        'error',
        error instanceof Error
          ? error.message
          : 'Failed to add room'
      );

    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  // --- ALLOCATE ROOM ---

  const handleAllocate = async (e: React.FormEvent) => {
    e.preventDefault();

    if (
      !selectedStudent ||
      !targetRoomId ||
      submittingRef.current
    ) return;

    if (!token) {
      showAlert('error', 'Session expired. Please login again.');
      return;
    }

    if (!availableRoomOptions.some(room => room.value === targetRoomId)) {
      showAlert('error', 'Please select an available room.');
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const res = await fetch(
        `${API_BASE_URL}/api/hostel/allocate`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            studentId: selectedStudent.studentId,
            roomId: targetRoomId
          })
        }
      );

      if (!res.ok) {
        throw new Error(
          await getErrorMessage(res, 'Allocation failed')
        );
      }

      showAlert('success', 'Allocation successful!');

      setIsAllocationModalOpen(false);
      setTargetRoomId('');
      setSelectedStudent(null);

      await fetchData();

    } catch (error) {
      console.error('Allocation Error:', error);

      showAlert(
        'error',
        error instanceof Error
          ? error.message
          : 'Allocation failed'
      );

    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modern-hostel-container">

      {/* HEADER */}

      <header className="glass-header">
        <div className="title-block">
          <div className="icon-badge">
            <FaHotel />
          </div>

          <div>
            <h1>Hostel Management</h1>

            <p>
              {stats.length} active blocks • {pending.length} pending students
            </p>
          </div>
        </div>

        <div className="header-actions">
          <button
            className="primary-action-btn"
            onClick={() => {
              setHostelData({
                name: '',
                type: 'BOYS',
                capacity: '50'
              });

              setIsHostelModalOpen(true);
            }}
            disabled={isSubmitting || isDeleting}
          >
            <FaPlus /> New Block
          </button>

          <button
            className="refresh-btn"
            onClick={fetchData}
            disabled={loading || isDeleting}
            title="Refresh hostel data"
          >
            <FaSync />
          </button>
        </div>
      </header>

      <div className="dashboard-content">

        {/* LEFT: HOSTEL CARDS */}

        <section className="analytics-section">
          <div className="hostel-grid">

            {loading ? (
              <Skeleton variant="rectangular" height={250} />
            ) : stats.length === 0 ? (
              <div className="empty-state">
                No hostel blocks found.
              </div>
            ) : (
              stats.map(hostel => {

                const occupancyRate =
                  hostel.totalCapacity > 0
                    ? Math.round(
                        (hostel.occupied / hostel.totalCapacity) * 100
                      )
                    : 0;

                return (
                  <div
                    key={hostel.id}
                    className="hostel-modern-card"
                  >

                    <div className="card-top">
                      <div className="block-name">
                        <FaBuilding />
                        <span>{hostel.name}</span>
                      </div>

                      <div className="room-action-group">

                        <button
                          className="manage-rooms-inline"
                          onClick={() => handleOpenManageRooms(hostel)}
                        >
                          <FaTrash /> Manage
                        </button>

                        <button
                          className="add-room-inline"
                          onClick={() => {
                            setSelectedHostelId(hostel.id);

                            setRoomData({
                              roomNumber: '',
                              floor: '',
                              capacity: '1'
                            });

                            setIsRoomModalOpen(true);
                          }}
                        >
                          <FaPlus /> Add
                        </button>

                      </div>
                    </div>

                    <div className="occupancy-circle">
                      <svg
                        viewBox="0 0 36 36"
                        className="circular-chart"
                      >
                        <path
                          className="circle-bg"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        />

                        <path
                          className="circle"
                          strokeDasharray={`${occupancyRate}, 100`}
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        />

                        <text
                          x="18"
                          y="20.35"
                          className="percentage"
                        >
                          {occupancyRate}%
                        </text>
                      </svg>
                    </div>

                    <div className="stats-row">
                      <div className="stat">
                        <FaDoorOpen /> {hostel.roomCount} Rooms
                      </div>

                      <div className="stat">
                        <FaBed /> {hostel.available} Vacant
                      </div>
                    </div>

                    <div className="card-footer">
                      <button
                        className="view-residents-btn"
                        onClick={() => handleViewResidents(hostel)}
                      >
                        <FaUserFriends /> View Students
                      </button>
                    </div>

                  </div>
                );
              })
            )}

          </div>
        </section>

        {/* RIGHT: PENDING PLACEMENT */}

        <section className="allocation-panel">
          <div className="panel-header">
            <h3>Pending Placement</h3>

            <span className="count-tag">
              {pending.length}
            </span>
          </div>

          <div className="student-queue">

            {loading ? (
              <Skeleton variant="rectangular" height={80} />
            ) : pending.length === 0 ? (
              <div className="empty-state">
                No pending students.
              </div>
            ) : (
              pending.map(student => (
                <div
                  key={student.studentId}
                  className="queue-card"
                >
                  <div className="student-profile">

                    <div className="avatar-initial">
                      {student.name.charAt(0)}
                    </div>

                    <div className="details">
                      <h4>{student.name}</h4>

                      <p>
                        {student.className} • {student.gender}
                      </p>
                    </div>

                  </div>

                  <button
                    className="action-arrow"
                    onClick={() => {
                      setSelectedStudent(student);
                      setTargetRoomId('');
                      setIsAllocationModalOpen(true);
                    }}
                  >
                    <FaChevronRight />
                  </button>

                </div>
              ))
            )}

          </div>
        </section>
      </div>

      {/* MODAL: MANAGE ROOMS */}

      {isManageRoomsModalOpen && selectedHostel && (
        <div
          className="modal-overlay"
          onClick={handleCloseManageRooms}
        >
          <div
            className="glass-modal manage-rooms-modal"
            onClick={e => e.stopPropagation()}
          >

            <div className="modal-header">
              <h3>
                <FaDoorOpen /> {selectedHostel.name} Rooms
              </h3>

              <button
                type="button"
                onClick={handleCloseManageRooms}
                disabled={isDeleting}
              >
                <FaTimes />
              </button>
            </div>

            {/* ROOM SEARCH */}

            <div className="search-bar-container">
              <FaSearch className="search-icon" />

              <input
                type="text"
                placeholder="Search room number..."
                value={roomSearchTerm}
                onChange={e => setRoomSearchTerm(e.target.value)}
                autoFocus
                disabled={isDeleting}
              />
            </div>

            {/* ROOM LIST */}

            <div className="room-list-container">

              {filteredRooms.length === 0 ? (
                <div className="empty-state">
                  {selectedHostel.rooms.length === 0
                    ? 'No rooms available in this hostel block.'
                    : 'No matching rooms found.'}
                </div>
              ) : (
                filteredRooms.map(room => (
                  <div
                    key={room.id}
                    className="room-item-row"
                  >

                    <div className="info">
                      <strong>
                        Room {room.roomNumber}
                      </strong>

                      <span>
                        {room.capacity} Beds •{' '}
                        {room._count.allocations} Occupied
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenDeleteRoom(room)}
                      className="delete-btn"
                      disabled={
                        isDeleting ||
                        loading ||
                        room._count.allocations > 0
                      }
                      title={
                        room._count.allocations > 0
                          ? 'Cannot delete an occupied room'
                          : 'Delete room'
                      }
                      aria-label={`Delete room ${room.roomNumber}`}
                    >
                      <FaTrash />
                    </button>

                  </div>
                ))
              )}

            </div>

            {/* DELETE HOSTEL BLOCK */}
            {/* Visible only when ALL rooms have been deleted. */}

            {canDeleteHostel && (
              <div className="room-list-container">

                <div className="room-item-row">

                  <div className="info">
                    <strong>Delete Hostel Block</strong>

                    <span>
                      All rooms have been removed.
                      You can now delete this hostel.
                    </span>
                  </div>

                  <button
                    type="button"
                    className="delete-btn"
                    onClick={handleOpenDeleteHostel}
                    disabled={isDeleting || loading}
                    title="Delete hostel block"
                    aria-label={`Delete hostel ${selectedHostel.name}`}
                  >
                    <FaTrash />
                  </button>

                </div>

              </div>
            )}

          </div>
        </div>
      )}

      {/* MODAL: RESIDENTS LIST WITH TRANSFER OPTION */}

      {isResidentModalOpen && (
        <div
          className="modal-overlay"
          onClick={() => {
            if (!isSubmitting && !isTransferModalOpen) {
              setIsResidentModalOpen(false);
            }
          }}
        >
          <div
            className="glass-modal resident-list-modal"
            onClick={e => e.stopPropagation()}
          >

            <div className="modal-header">
              <h3>
                Residents: {selectedHostel?.name}
              </h3>

              <button
                type="button"
                onClick={() => setIsResidentModalOpen(false)}
                disabled={isSubmitting}
              >
                <FaTimes />
              </button>
            </div>

            <div className="resident-table-wrapper">
              <table className="modern-table">

                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Room</th>
                    <th>ID</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>

                  {residents.length === 0 ? (
                    <tr>
                      <td colSpan={4}>
                        <div className="empty-state">
                          No residents found.
                        </div>
                      </td>
                    </tr>
                  ) : (
                    residents.map(resident => (
                      <tr key={resident.id}>

                        <td>
                          <strong>{resident.name}</strong>
                          <br />
                          <small>{resident.className}</small>
                        </td>

                        <td>{resident.roomNumber}</td>

                        <td>
                          <code>{resident.admissionNo}</code>
                        </td>

                        <td>
                          <button
                            type="button"
                            className="transfer-inline-btn"
                            onClick={() => {
                              setSelectedStudent({
                                studentId: resident.id,
                                name: resident.name,
                                gender: resident.gender,
                                currentRoomNumber: resident.roomNumber,
                                currentHostelId:
                                  selectedHostel?.id
                              });

                              setTargetRoomId('');
                              setIsTransferModalOpen(true);
                            }}
                          >
                            <FaExchangeAlt /> Transfer
                          </button>
                        </td>

                      </tr>
                    ))
                  )}

                </tbody>
              </table>
            </div>

          </div>
        </div>
      )}

      {/* MODAL: TRANSFER ROOM */}

      {isTransferModalOpen && (
        <div
          className="modal-overlay"
          onClick={() => {
            if (!isSubmitting) {
              setIsTransferModalOpen(false);
              setTargetRoomId('');
            }
          }}
        >
          <div
            className="glass-modal"
            onClick={e => e.stopPropagation()}
          >

            <div className="modal-header">
              <h3>
                <FaExchangeAlt /> Room Transfer
              </h3>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setIsTransferModalOpen(false);
                  setTargetRoomId('');
                }}
              >
                <FaTimes />
              </button>
            </div>

            <p>
              Transferring <strong>{selectedStudent?.name}</strong>
            </p>

            <form onSubmit={handleTransfer}>

              <CustomSelect
                label={`Available ${
                  selectedStudent?.gender === 'MALE'
                    ? 'Boys'
                    : 'Girls'
                } Rooms`}
                placeholder={
                  availableRoomOptions.length > 0
                    ? 'Choose new room...'
                    : 'No available rooms found'
                }
                value={targetRoomId}
                options={availableRoomOptions}
                onChange={e =>
                  setTargetRoomId(String(e.target.value))
                }
                required={true}
                disabled={
                  isSubmitting ||
                  availableRoomOptions.length === 0
                }
              />

              <button
                type="submit"
                className="confirm-btn"
                disabled={
                  isSubmitting ||
                  !targetRoomId ||
                  availableRoomOptions.length === 0
                }
              >
                {isSubmitting
                  ? 'Transferring...'
                  : 'Complete Transfer'}
              </button>

            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE HOSTEL */}

      {isHostelModalOpen && (
        <div
          className="modal-overlay"
          onClick={() => {
            if (!isSubmitting) {
              setIsHostelModalOpen(false);
            }
          }}
        >
          <div
            className="glass-modal"
            onClick={e => e.stopPropagation()}
          >

            <div className="modal-header">
              <h3>New Hostel Block</h3>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setIsHostelModalOpen(false)}
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleCreateHostel}>

              <div className="form-group">
                <label>Block Name</label>

                <input
                  type="text"
                  required
                  value={hostelData.name}
                  disabled={isSubmitting}
                  onChange={e =>
                    setHostelData({
                      ...hostelData,
                      name: e.target.value
                    })
                  }
                />
              </div>

              <CustomSelect
                label="Gender Type"
                value={hostelData.type}
                options={genderOptions}
                onChange={e =>
                  setHostelData({
                    ...hostelData,
                    type: String(e.target.value)
                  })
                }
                disabled={isSubmitting}
              />

              <button
                type="submit"
                className="confirm-btn"
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? 'Creating...'
                  : 'Create Block'}
              </button>

            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD ROOM */}

      {isRoomModalOpen && selectedHostel && (
        <div
          className="modal-overlay"
          onClick={() => {
            if (!isSubmitting) {
              setIsRoomModalOpen(false);
            }
          }}
        >
          <div
            className="glass-modal"
            onClick={e => e.stopPropagation()}
          >

            <div className="modal-header">
              <h3>
                Add Room to {selectedHostel.name}
              </h3>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setIsRoomModalOpen(false)}
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleAddRoom}>

              <div className="form-group">
                <label>Room Number / Name</label>

                <input
                  type="text"
                  required
                  value={roomData.roomNumber}
                  disabled={isSubmitting}
                  onChange={e =>
                    setRoomData({
                      ...roomData,
                      roomNumber: e.target.value
                    })
                  }
                />
              </div>

              <div
                className="form-row-dual"
                style={{
                  display: 'flex',
                  gap: '1rem'
                }}
              >

                <div
                  className="form-group"
                  style={{ flex: 1 }}
                >
                  <label>Floor</label>

                  <input
                    type="number"
                    required
                    step={1}
                    value={roomData.floor}
                    disabled={isSubmitting}
                    onChange={e =>
                      setRoomData({
                        ...roomData,
                        floor: e.target.value
                      })
                    }
                  />
                </div>

                <div
                  className="form-group"
                  style={{ flex: 1 }}
                >
                  <label>Total Beds</label>

                  <input
                    type="number"
                    required
                    min={1}
                    step={1}
                    value={roomData.capacity}
                    disabled={isSubmitting}
                    onChange={e =>
                      setRoomData({
                        ...roomData,
                        capacity: e.target.value
                      })
                    }
                  />
                </div>

              </div>

              <button
                type="submit"
                className="confirm-btn"
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? 'Adding Room...'
                  : 'Add Room'}
              </button>

            </form>
          </div>
        </div>
      )}

      {/* MODAL: ALLOCATION */}

      {isAllocationModalOpen && (
        <div
          className="modal-overlay"
          onClick={() => {
            if (!isSubmitting) {
              setIsAllocationModalOpen(false);
              setTargetRoomId('');
            }
          }}
        >
          <div
            className="glass-modal"
            onClick={e => e.stopPropagation()}
          >

            <div className="modal-header">
              <h3>Allocate Room</h3>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setIsAllocationModalOpen(false);
                  setTargetRoomId('');
                }}
              >
                <FaTimes />
              </button>
            </div>

            <p>
              Assigning <strong>{selectedStudent?.name}</strong>
              {' '}(
              {selectedStudent?.gender === 'MALE'
                ? 'Male'
                : 'Female'}
              )
            </p>

            <form onSubmit={handleAllocate}>

              <CustomSelect
                label={`Select Available ${
                  selectedStudent?.gender === 'MALE'
                    ? 'Boys'
                    : 'Girls'
                } Room`}
                placeholder={
                  availableRoomOptions.length > 0
                    ? 'Choose an empty bed...'
                    : 'No matching rooms found'
                }
                value={targetRoomId}
                options={availableRoomOptions}
                onChange={e =>
                  setTargetRoomId(String(e.target.value))
                }
                required={true}
                disabled={
                  isSubmitting ||
                  availableRoomOptions.length === 0
                }
              />

              <button
                type="submit"
                className="confirm-btn"
                disabled={
                  isSubmitting ||
                  !targetRoomId ||
                  availableRoomOptions.length === 0
                }
              >
                {isSubmitting
                  ? 'Allocating...'
                  : 'Confirm Placement'}
              </button>

            </form>
          </div>
        </div>
      )}

      {/* COMMON DELETE MODAL */}
      {/* Handles both Room and Hostel Block deletion */}

      <DeleteModal
        isOpen={deleteTarget !== null}
        onClose={() => {
          if (!isDeleting) {
            setDeleteTarget(null);
          }
        }}
        onConfirm={handleConfirmDelete}
        title={
          deleteTarget?.type === 'HOSTEL'
            ? 'Delete Hostel Block'
            : 'Delete Room'
        }
        message={
          deleteTarget?.type === 'HOSTEL'
            ? 'Are you sure you want to permanently delete this hostel block from the database? This action cannot be undone.'
            : 'Are you sure you want to remove this room from the database? This action cannot be undone.'
        }
        itemName={deleteTarget?.name || ''}
        isLoading={isDeleting}
      />

      {/* FEEDBACK ALERT */}

      <FeedbackAlert
        isOpen={alert.show}
        message={alert.msg}
        type={alert.type}
        onClose={() =>
          setAlert(previous => ({
            ...previous,
            show: false
          }))
        }
      />

    </div>
  );
};

export default HostelManagement;