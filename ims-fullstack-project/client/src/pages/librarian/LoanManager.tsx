// client/src/pages/librarian/LoanManager.tsx

import React, {
    useState,
    useEffect,
    useCallback,
    useRef
} from 'react';

import {
    FaClipboardList,
    FaUndo,
    FaUserCircle
} from 'react-icons/fa';

import Skeleton from '@mui/material/Skeleton';
import { type AlertColor } from '@mui/material/Alert';

import FeedbackAlert from '../../components/common/FeedbackAlert';
import { DeleteModal } from '../../components/common/DeleteModal';
import CustomSelect from '../../components/common/CustomSelect';

import './LoanManager.scss';

// --- TYPES AND INTERFACES ---

type LoanStatus = 'ISSUED' | 'RETURNED' | 'OVERDUE';

interface Book {
    id: string;
    title: string;
    available: number;
}

interface Loan {
    id: string;
    bookTitle: string;
    studentName: string;
    admissionNo: string;
    avatar: string | null;
    dueDate: string;
    status: LoanStatus;
}

interface IssueData {
    bookId: string;
    admissionNo: string;
    dueDate: string;
}

interface AlertInfo {
    show: boolean;
    type: AlertColor;
    msg: string;
}

interface ReturnModalState {
    show: boolean;
    loanId: string | null;
}

// --- API CONFIGURATION ---

const API_BASE_URL = (
    import.meta.env.VITE_API_URL || 'http://localhost:5000'
)
    .replace(/\/+$/, '')
    .replace(/\/api$/, '');

// --- INITIAL FORM DATA ---

const INITIAL_ISSUE_DATA: IssueData = {
    bookId: '',
    admissionNo: '',
    dueDate: ''
};

// --- GET CURRENT LOCAL DATE ---

const getTodayDate = (): string => {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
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

// --- API ERROR HANDLER ---

const getApiError = async (
    response: Response,
    fallbackMessage: string
): Promise<string> => {

    if (response.status === 401) {
        return 'Unauthorized access. Please log in again.';
    }

    if (response.status === 403) {
        return 'You do not have permission to perform this action.';
    }

    const data = await response.json().catch(() => null);

    return typeof data?.message === 'string'
        ? data.message
        : fallbackMessage;
};

// --- BORROWER AVATAR COMPONENT ---

interface BorrowerAvatarProps {
    avatar: string | null;
    studentName: string;
}

const BorrowerAvatar: React.FC<BorrowerAvatarProps> = ({
    avatar,
    studentName
}) => {

    const [imageError, setImageError] = useState(false);

    useEffect(() => {
        setImageError(false);
    }, [avatar]);

    if (!avatar || imageError) {
        return (
            <FaUserCircle className="borrower-placeholder" />
        );
    }

    return (
        <img
            src={avatar}
            alt={studentName}
            className="borrower-avatar"
            loading="lazy"
            onError={() => setImageError(true)}
        />
    );
};

// --- MAIN COMPONENT ---

const LoanManager: React.FC = () => {

    const [loans, setLoans] = useState<Loan[]>([]);
    const [books, setBooks] = useState<Book[]>([]);

    const [issueData, setIssueData] = useState<IssueData>({
        ...INITIAL_ISSUE_DATA
    });

    const [loading, setLoading] = useState(true);
    const [fetchError, setFetchError] = useState('');
    const [isProcessing, setIsProcessing] = useState(false);

    const [alertInfo, setAlertInfo] = useState<AlertInfo>({
        show: false,
        type: 'success',
        msg: ''
    });

    const [confirmReturnModal, setConfirmReturnModal] =
        useState<ReturnModalState>({
            show: false,
            loanId: null
        });

    // --- AUTHENTICATION TOKEN ---

    const token = localStorage.getItem('token');

    // --- REFS ---

    const alertTimer = useRef<
        ReturnType<typeof setTimeout> | null
    >(null);

    const processingRef = useRef(false);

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

        }, 3000);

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

    // --- CLEANUP ALERT TIMER ---

    useEffect(() => {
        return () => {
            if (alertTimer.current) {
                clearTimeout(alertTimer.current);
            }
        };
    }, []);

    // --- FETCH BOOKS AND LOANS ---

    const fetchData = useCallback(async (
        signal?: AbortSignal
    ) => {

        setLoading(true);
        setFetchError('');

        try {

            if (!token) {
                throw new Error(
                    'Session expired. Please log in again.'
                );
            }

            const [loansRes, booksRes] = await Promise.all([

                fetch(`${API_BASE_URL}/api/library/loans`, {
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    signal
                }),

                fetch(`${API_BASE_URL}/api/library/books`, {
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    signal
                })

            ]);

            if (!loansRes.ok) {
                throw new Error(
                    await getApiError(
                        loansRes,
                        'Failed to load loan records.'
                    )
                );
            }

            if (!booksRes.ok) {
                throw new Error(
                    await getApiError(
                        booksRes,
                        'Failed to load library books.'
                    )
                );
            }

            const [loansData, booksData] = await Promise.all([
                loansRes.json(),
                booksRes.json()
            ]);

            if (
                !Array.isArray(loansData) ||
                !Array.isArray(booksData)
            ) {
                throw new Error(
                    'Invalid library API response.'
                );
            }

            if (signal?.aborted) return;

            setLoans(loansData);
            setBooks(booksData);

            // Reset selected book if it is no longer available.

            setIssueData(prev => {

                if (
                    prev.bookId &&
                    !booksData.some(
                        (book: Book) =>
                            book.id === prev.bookId &&
                            book.available > 0
                    )
                ) {
                    return {
                        ...prev,
                        bookId: ''
                    };
                }

                return prev;
            });

        } catch (error) {

            if (signal?.aborted) return;

            console.error(
                'Failed to load library data:',
                error
            );

            const message = error instanceof Error
                ? error.message
                : 'Failed to load library data.';

            setFetchError(message);
            showAlert('error', message);

        } finally {

            if (!signal?.aborted) {
                setLoading(false);
            }
        }

    }, [token, showAlert]);

    // --- INITIAL DATA FETCH ---

    useEffect(() => {

        const controller = new AbortController();

        void fetchData(controller.signal);

        return () => {
            controller.abort();
        };

    }, [fetchData]);

    // --- CUSTOM SELECT BOOK OPTIONS ---
    // Only available books can be selected.

    const bookOptions = books
        .filter(book => book.available > 0)
        .map(book => ({
            value: book.id,
            label: `${book.title} (${book.available})`
        }));

    // --- ISSUE BOOK ---

    const handleIssue = async () => {

        if (processingRef.current) return;

        // Validate authentication.

        if (!token) {

            showAlert(
                'error',
                'Session expired. Please log in again.'
            );

            return;
        }

        // Validate required fields.

        if (
            !issueData.bookId ||
            !issueData.admissionNo.trim() ||
            !issueData.dueDate
        ) {

            showAlert(
                'warning',
                'Please fill in all fields: Book, Student ID, and Due Date.'
            );

            return;
        }

        // Validate due date.

        if (issueData.dueDate < getTodayDate()) {

            showAlert(
                'warning',
                'Due date cannot be in the past.'
            );

            return;
        }

        // Validate book availability.

        const selectedBook = books.find(
            book => book.id === issueData.bookId
        );

        if (!selectedBook || selectedBook.available < 1) {

            showAlert(
                'warning',
                'The selected book is currently out of stock.'
            );

            return;
        }

        processingRef.current = true;
        setIsProcessing(true);

        try {

            const res = await fetch(
                `${API_BASE_URL}/api/library/loans/issue`,
                {
                    method: 'POST',

                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    },

                    body: JSON.stringify({
                        bookId: issueData.bookId,
                        admissionNo: issueData.admissionNo.trim(),
                        dueDate: issueData.dueDate
                    })
                }
            );

            if (!res.ok) {

                throw new Error(
                    await getApiError(
                        res,
                        'Failed to issue book.'
                    )
                );
            }

            showAlert(
                'success',
                'Book Issued Successfully'
            );

            // Reset issue form.

            setIssueData({
                ...INITIAL_ISSUE_DATA
            });

            // Refresh books and loans.

            await fetchData();

        } catch (error) {

            console.error('Book issue error:', error);

            showAlert(
                'error',
                error instanceof Error
                    ? error.message
                    : 'Network error occurred while issuing book.'
            );

        } finally {

            processingRef.current = false;
            setIsProcessing(false);

        }
    };

    // --- OPEN RETURN CONFIRMATION MODAL ---

    const requestReturn = (loanId: string) => {

        if (processingRef.current) return;

        setConfirmReturnModal({
            show: true,
            loanId
        });
    };

    // --- CLOSE RETURN CONFIRMATION MODAL ---

    const handleCloseReturnModal = () => {

        if (processingRef.current) return;

        setConfirmReturnModal({
            show: false,
            loanId: null
        });
    };

    // --- CONFIRM BOOK RETURN ---

    const handleConfirmReturn = async () => {

        if (processingRef.current) return;

        const loanId = confirmReturnModal.loanId;

        if (!loanId) return;

        // Validate authentication.

        if (!token) {

            showAlert(
                'error',
                'Session expired. Please log in again.'
            );

            return;
        }

        const selectedLoan = loans.find(
            loan => loan.id === loanId
        );

        if (!selectedLoan) {

            showAlert(
                'error',
                'Loan record not found.'
            );

            return;
        }

        // Prevent duplicate book returns.

        if (selectedLoan.status === 'RETURNED') {

            showAlert(
                'warning',
                'This book has already been returned.'
            );

            setConfirmReturnModal({
                show: false,
                loanId: null
            });

            return;
        }

        processingRef.current = true;
        setIsProcessing(true);

        try {

            const res = await fetch(
                `${API_BASE_URL}/api/library/loans/return`,
                {
                    method: 'POST',

                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    },

                    body: JSON.stringify({
                        loanId
                    })
                }
            );

            if (!res.ok) {

                throw new Error(
                    await getApiError(
                        res,
                        'Failed to return book.'
                    )
                );
            }

            showAlert(
                'success',
                'Book marked as returned successfully.'
            );

            // Close return confirmation modal.

            setConfirmReturnModal({
                show: false,
                loanId: null
            });

            // Refresh books and loans.

            await fetchData();

        } catch (error) {

            console.error('Book return error:', error);

            showAlert(
                'error',
                error instanceof Error
                    ? error.message
                    : 'Network error occurred during return process.'
            );

        } finally {

            processingRef.current = false;
            setIsProcessing(false);

        }
    };

    // --- GET LOAN STATUS CLASS ---

    const getStatusClass = (
        status: LoanStatus,
        dueDate: string
    ): 'returned' | 'overdue' | 'issued' => {

        if (status === 'RETURNED') {
            return 'returned';
        }

        if (status === 'OVERDUE') {
            return 'overdue';
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const due = /^\d{4}-\d{2}-\d{2}$/.test(dueDate)
            ? new Date(`${dueDate}T00:00:00`)
            : new Date(dueDate);

        due.setHours(0, 0, 0, 0);

        if (
            !Number.isNaN(due.getTime()) &&
            due < today
        ) {
            return 'overdue';
        }

        return 'issued';
    };

    // --- RENDER COMPONENT ---

    return (
        <div className="loan-page">

            {/* --- FEEDBACK ALERT --- */}

            <FeedbackAlert
                isOpen={alertInfo.show}
                type={alertInfo.type}
                message={alertInfo.msg}
                onClose={handleCloseAlert}
            />

            {/* --- RETURN CONFIRMATION MODAL --- */}

            <DeleteModal
                isOpen={confirmReturnModal.show}
                onClose={handleCloseReturnModal}
                onConfirm={handleConfirmReturn}
                title="Confirm Return"
                message="Are you sure you want to mark this book as returned?"
                itemName="this loan record"
                isLoading={isProcessing}
            />

            {/* --- PAGE HEADER --- */}

            <div className="page-header">

                <div className="header-content">

                    <h2>
                        <FaClipboardList /> Manage Loans
                    </h2>

                </div>

                {/* --- ISSUE BOOK FORM --- */}

                <div className="issue-form">

                    {/* --- CUSTOM SELECT BOOK --- */}

                    <CustomSelect
                        label="Book"
                        placeholder="Select Book..."
                        options={bookOptions}
                        value={issueData.bookId}
                        onChange={e =>
                            setIssueData(prev => ({
                                ...prev,
                                bookId: String(e.target.value)
                            }))
                        }
                        width="100%"
                        disabled={
                            isProcessing ||
                            loading ||
                            Boolean(fetchError)
                        }
                        required
                    />

                    {/* --- STUDENT ADMISSION NUMBER --- */}

                    <input
                        type="text"
                        placeholder="Student ID (Adm No)"
                        aria-label="Student admission number"
                        value={issueData.admissionNo}
                        onChange={e =>
                            setIssueData(prev => ({
                                ...prev,
                                admissionNo: e.target.value
                            }))
                        }
                        disabled={isProcessing}
                    />

                    {/* --- DUE DATE --- */}

                    <input
                        type="date"
                        aria-label="Book due date"
                        min={getTodayDate()}
                        value={issueData.dueDate}
                        onChange={e =>
                            setIssueData(prev => ({
                                ...prev,
                                dueDate: e.target.value
                            }))
                        }
                        disabled={isProcessing}
                    />

                    {/* --- ISSUE BOOK BUTTON --- */}

                    <button
                        type="button"
                        className="btn-issue"
                        onClick={handleIssue}
                        disabled={
                            isProcessing ||
                            loading ||
                            Boolean(fetchError)
                        }
                    >
                        {isProcessing
                            ? 'Processing...'
                            : 'Issue Book'
                        }
                    </button>

                </div>

            </div>

            {/* --- LOAN RECORDS GRID --- */}

            <div className="loans-grid">

                {loading ? (

                    /* --- LOADING SKELETON --- */

                    Array.from({ length: 5 }).map((_, index) => (

                        <div
                            key={index}
                            className="loan-card"
                        >

                            <div className="card-content">

                                <Skeleton
                                    variant="text"
                                    width="80%"
                                    height={30}
                                    style={{
                                        marginBottom: 8
                                    }}
                                />

                                <div
                                    style={{
                                        marginBottom: 15
                                    }}
                                >

                                    <Skeleton
                                        variant="text"
                                        width="60%"
                                        height={20}
                                    />

                                    <Skeleton
                                        variant="text"
                                        width="40%"
                                        height={16}
                                    />

                                </div>

                                <Skeleton
                                    variant="text"
                                    width="50%"
                                    height={20}
                                />

                                <Skeleton
                                    variant="rectangular"
                                    width={80}
                                    height={24}
                                    style={{
                                        borderRadius: 20,
                                        marginTop: 10
                                    }}
                                />

                            </div>

                            <div className="card-actions">

                                <Skeleton
                                    variant="rectangular"
                                    width="100%"
                                    height={36}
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
                            className="btn-issue"
                            onClick={() => void fetchData()}
                            disabled={isProcessing}
                        >
                            Try Again
                        </button>

                    </div>

                ) : loans.length === 0 ? (

                    /* --- EMPTY STATE --- */

                    <div className="empty-state">
                        No active or past loans found.
                    </div>

                ) : (

                    /* --- LOAN CARDS --- */

                    loans.map(loan => {

                        const statusClass = getStatusClass(
                            loan.status,
                            loan.dueDate
                        );

                        return (

                            <div
                                key={loan.id}
                                className={`loan-card ${statusClass}`}
                            >

                                <div className="card-content">

                                    {/* --- BOOK TITLE --- */}

                                    <h3>{loan.bookTitle}</h3>

                                    {/* --- BORROWER PROFILE --- */}

                                    <div className="borrower-profile">

                                        <BorrowerAvatar
                                            avatar={loan.avatar}
                                            studentName={loan.studentName}
                                        />

                                        <div className="student-info">

                                            Student:{' '}

                                            <strong>
                                                {loan.studentName}
                                            </strong>

                                            <span>
                                                ({loan.admissionNo})
                                            </span>

                                        </div>

                                    </div>

                                    {/* --- DUE DATE --- */}

                                    <div className="due-date">

                                        Due: {formatDate(loan.dueDate)}

                                    </div>

                                    {/* --- STATUS BADGE --- */}

                                    <span
                                        className={`status-badge ${statusClass}`}
                                    >

                                        {statusClass === 'overdue'
                                            ? 'Overdue'
                                            : loan.status
                                        }

                                    </span>

                                </div>

                                {/* --- RETURN BOOK ACTION --- */}

                                {loan.status !== 'RETURNED' && (

                                    <div className="card-actions">

                                        <button
                                            type="button"
                                            className="return-btn"
                                            onClick={() =>
                                                requestReturn(loan.id)
                                            }
                                            disabled={isProcessing}
                                        >
                                            <FaUndo /> Return Book
                                        </button>

                                    </div>

                                )}

                            </div>

                        );

                    })

                )}

            </div>

        </div>
    );
};

export default LoanManager;