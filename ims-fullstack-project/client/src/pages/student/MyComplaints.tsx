// client/src/pages/student/hostel/MyComplaints.tsx

import React, { useEffect, useState, useCallback } from 'react';
import {
    FaExclamationTriangle,
    FaPlus,
    FaClock,
    FaCheckCircle,
    FaTools,
    FaTimes
} from 'react-icons/fa';

import './MyComplaints.scss';
import FeedbackAlert from '../../components/common/FeedbackAlert';
import CustomSelect from '../../components/common/CustomSelect';

// --- TYPES ---

type ComplaintStatus = 'PENDING' | 'IN_PROGRESS' | 'RESOLVED';

interface Complaint {
    id: string;
    subject: string;
    category: string;
    description: string;
    status: ComplaintStatus;
    createdAt: string;
}

interface ComplaintFormData {
    subject: string;
    category: string;
    description: string;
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

// --- INITIAL FORM DATA ---

const INITIAL_FORM_DATA: ComplaintFormData = {
    subject: '',
    category: 'Maintenance',
    description: ''
};

// --- CATEGORY OPTIONS ---

const categoryOptions = [
    { value: 'Maintenance', label: 'Maintenance' },
    { value: 'Electrical', label: 'Electrical' },
    { value: 'Plumbing', label: 'Plumbing' },
    { value: 'Cleanliness', label: 'Cleanliness' },
    { value: 'Other', label: 'Other' },
];

// --- MAIN COMPONENT ---

const MyComplaints: React.FC = () => {

    const [complaints, setComplaints] = useState<Complaint[]>([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [loading, setLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [fetchError, setFetchError] = useState('');

    const [formData, setFormData] = useState<ComplaintFormData>({
        ...INITIAL_FORM_DATA
    });

    const [alert, setAlert] = useState<AlertState>({
        show: false,
        msg: '',
        type: 'success'
    });

    const token = sessionStorage.getItem('token');

    // --- FETCH STUDENT COMPLAINTS ---

    const fetchComplaints = useCallback(async () => {
        setLoading(true);
        setFetchError('');

        try {
            if (!token) {
                throw new Error(
                    'Session expired. Please log in again.'
                );
            }

            const res = await fetch(
                `${API_BASE_URL}/api/hostel/my-complaints`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (!res.ok) {
                const data = await res.json().catch(() => null);

                throw new Error(
                    data?.message || 'Failed to load complaints.'
                );
            }

            const data = await res.json();

            if (!Array.isArray(data)) {
                throw new Error('Invalid complaint response.');
            }

            setComplaints(data);

        } catch (error) {
            console.error('Fetch complaints error:', error);

            const message = error instanceof Error
                ? error.message
                : 'Failed to load complaints.';

            setFetchError(message);

            setAlert({
                show: true,
                msg: message,
                type: 'error'
            });

        } finally {
            setLoading(false);
        }

    }, [token]);

    // --- INITIAL DATA FETCH ---

    useEffect(() => {
        fetchComplaints();
    }, [fetchComplaints]);

    // --- OPEN COMPLAINT MODAL ---

    const handleOpenModal = () => {
        setIsModalOpen(true);
    };

    // --- CLOSE COMPLAINT MODAL ---

    const handleCloseModal = useCallback(() => {
        if (isSubmitting) return;

        setIsModalOpen(false);
    }, [isSubmitting]);

    // --- CLOSE MODAL WITH ESCAPE KEY ---

    useEffect(() => {
        if (!isModalOpen) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                handleCloseModal();
            }
        };

        window.addEventListener('keydown', handleKeyDown);

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };

    }, [isModalOpen, handleCloseModal]);

    // --- CATEGORY CHANGE HANDLER ---
    // FIX: Prevent PointerEvent objects from being stored in state.

    const handleCategoryChange = (event: unknown) => {

        let selectedValue: unknown;

        // Support CustomSelect returning a direct string value.
        if (typeof event === 'string') {
            selectedValue = event;
        }

        // Support CustomSelect returning an event object.
        else if (event && typeof event === 'object') {
            const selectEvent = event as {
                target?: {
                    value?: unknown;
                };
            };

            selectedValue = selectEvent.target?.value;
        }

        // Only accept valid category strings.
        if (
            typeof selectedValue === 'string' &&
            categoryOptions.some(
                option => option.value === selectedValue
            )
        ) {
            setFormData(prev => ({
                ...prev,
                category: selectedValue
            }));
        }
    };

    // --- SUBMIT NEW COMPLAINT ---

    const handleSubmit = async (
        e: React.FormEvent<HTMLFormElement>
    ) => {
        e.preventDefault();

        if (isSubmitting) return;

        // Validate authentication.
        if (!token) {
            setAlert({
                show: true,
                msg: 'Session expired. Please log in again.',
                type: 'error'
            });

            return;
        }

        // Validate subject.
        if (!formData.subject.trim()) {
            setAlert({
                show: true,
                msg: 'Please enter the complaint subject.',
                type: 'error'
            });

            return;
        }

        // Validate category.
        if (
            !categoryOptions.some(
                option => option.value === formData.category
            )
        ) {
            setAlert({
                show: true,
                msg: 'Please select a valid complaint category.',
                type: 'error'
            });

            return;
        }

        // Validate description.
        if (!formData.description.trim()) {
            setAlert({
                show: true,
                msg: 'Please enter the complaint description.',
                type: 'error'
            });

            return;
        }

        setIsSubmitting(true);

        try {
            const res = await fetch(
                `${API_BASE_URL}/api/hostel/submit-complaint`,
                {
                    method: 'POST',

                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    },

                    body: JSON.stringify({
                        subject: formData.subject.trim(),
                        category: formData.category,
                        description: formData.description.trim()
                    })
                }
            );

            if (!res.ok) {
                const data = await res.json().catch(() => null);

                throw new Error(
                    data?.message || 'Failed to submit complaint.'
                );
            }

            setAlert({
                show: true,
                msg: 'Complaint filed successfully',
                type: 'success'
            });

            // Close modal after successful submission.
            setIsModalOpen(false);

            // Reset complaint form.
            setFormData({
                ...INITIAL_FORM_DATA
            });

            // Refresh complaint records.
            await fetchComplaints();

        } catch (error) {
            console.error('Submit complaint error:', error);

            setAlert({
                show: true,
                msg: error instanceof Error
                    ? error.message
                    : 'Something went wrong. Please try again.',
                type: 'error'
            });

        } finally {
            setIsSubmitting(false);
        }
    };

    // --- STATUS ICON ---

    const getStatusIcon = (status: ComplaintStatus) => {
        switch (status) {

            case 'RESOLVED':
                return (
                    <FaCheckCircle className="status-resolved" />
                );

            case 'IN_PROGRESS':
                return (
                    <FaTools className="status-progress" />
                );

            case 'PENDING':
            default:
                return (
                    <FaClock className="status-pending" />
                );
        }
    };

    // --- FORMAT COMPLAINT DATE ---

    const formatDate = (date: string): string => {
        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return 'N/A';
        }

        return parsedDate.toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });
    };

    // --- RENDER COMPONENT ---

    return (
        <div className="complaints-container">

            {/* --- PAGE HEADER --- */}

            <header className="complaints-header">

                <div>
                    <h1>Maintenance & Grievances</h1>

                    <p>
                        Report issues with your room or hostel facilities
                    </p>
                </div>

                <button
                    type="button"
                    className="add-complaint-btn"
                    onClick={handleOpenModal}
                >
                    <FaPlus /> File New Complaint
                </button>

            </header>

            {/* --- COMPLAINT LIST --- */}

            <div className="complaints-list">

                {loading ? (

                    <p>Loading records...</p>

                ) : fetchError ? (

                    <div className="empty-state glass-card">

                        <FaExclamationTriangle />

                        <p>{fetchError}</p>

                        <button
                            type="button"
                            className="add-complaint-btn"
                            onClick={fetchComplaints}
                        >
                            Try Again
                        </button>

                    </div>

                ) : complaints.length === 0 ? (

                    <div className="empty-state glass-card">

                        <FaExclamationTriangle />

                        <p>No complaints filed yet.</p>

                    </div>

                ) : (

                    complaints.map(item => (

                        <div
                            key={item.id}
                            className="complaint-card glass-card"
                        >

                            {/* --- CARD HEADER --- */}

                            <div className="card-header">

                                <span
                                    className={`category-tag ${item.category.toLowerCase()}`}
                                >
                                    {item.category}
                                </span>

                                <div className="status-indicator">

                                    {getStatusIcon(item.status)}

                                    <span>
                                        {item.status.replace(/_/g, ' ')}
                                    </span>

                                </div>

                            </div>

                            {/* --- COMPLAINT CONTENT --- */}

                            <h3>{item.subject}</h3>

                            <p>{item.description}</p>

                            {/* --- CARD FOOTER --- */}

                            <div className="card-footer">

                                <span>
                                    Filed on: {formatDate(item.createdAt)}
                                </span>

                            </div>

                        </div>

                    ))

                )}

            </div>

            {/* --- FILE COMPLAINT MODAL --- */}

            {isModalOpen && (

                <div
                    className="modal-overlay"
                    onClick={handleCloseModal}
                >

                    <div
                        className="glass-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="complaint-modal-title"
                        onClick={e => e.stopPropagation()}
                    >

                        {/* --- MODAL HEADER --- */}

                        <div className="modal-header">

                            <h3 id="complaint-modal-title">
                                File a Complaint
                            </h3>

                            <button
                                type="button"
                                onClick={handleCloseModal}
                                className="close-btn"
                                disabled={isSubmitting}
                                aria-label="Close complaint form"
                            >
                                <FaTimes />
                            </button>

                        </div>

                        {/* --- COMPLAINT FORM --- */}

                        <form onSubmit={handleSubmit}>

                            {/* --- ISSUE SUBJECT --- */}

                            <div className="form-group">

                                <label htmlFor="complaint-subject">
                                    Issue Subject
                                </label>

                                <input
                                    id="complaint-subject"
                                    required
                                    type="text"
                                    value={formData.subject}
                                    disabled={isSubmitting}
                                    onChange={e =>
                                        setFormData(prev => ({
                                            ...prev,
                                            subject: e.target.value
                                        }))
                                    }
                                />

                            </div>

                            {/* --- COMPLAINT CATEGORY --- */}

                            <div className="form-group">

                                <CustomSelect
                                    label="Category"
                                    options={categoryOptions}
                                    value={formData.category}
                                    onChange={handleCategoryChange}
                                    disabled={isSubmitting}
                                />

                            </div>

                            {/* --- COMPLAINT DESCRIPTION --- */}

                            <div className="form-group">

                                <label htmlFor="complaint-description">
                                    Description
                                </label>

                                <textarea
                                    id="complaint-description"
                                    required
                                    rows={4}
                                    value={formData.description}
                                    disabled={isSubmitting}
                                    onChange={e =>
                                        setFormData(prev => ({
                                            ...prev,
                                            description: e.target.value
                                        }))
                                    }
                                />

                            </div>

                            {/* --- SUBMIT BUTTON --- */}

                            <button
                                type="submit"
                                className="confirm-btn"
                                disabled={isSubmitting}
                            >
                                {isSubmitting
                                    ? 'Submitting...'
                                    : 'Submit Complaint'}
                            </button>

                        </form>

                    </div>

                </div>

            )}

            {/* --- FEEDBACK ALERT --- */}

            <FeedbackAlert
                isOpen={alert.show}
                message={alert.msg}
                type={alert.type}
                onClose={() =>
                    setAlert(prev => ({
                        ...prev,
                        show: false
                    }))
                }
            />

        </div>
    );
};

export default MyComplaints;