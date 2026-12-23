import React, {
    useState,
    useEffect,
    useCallback,
    useRef,
    useMemo
} from 'react';

import {
    FaClipboardList,
    FaUndo,
    FaUserCircle
} from 'react-icons/fa';

import Skeleton from '@mui/material/Skeleton';
import Autocomplete from '@mui/material/Autocomplete';
import TextField from '@mui/material/TextField';
import { type AlertColor } from '@mui/material/Alert';

import FeedbackAlert from '../../components/common/FeedbackAlert';
import { DeleteModal } from '../../components/common/DeleteModal';
import CustomDateTimePicker from '../../components/common/CustomDateTimePicker';

import './LoanManager.scss';

// --- TYPES AND INTERFACES ---

type LoanStatus = 'ISSUED' | 'RETURNED' | 'OVERDUE';

interface Book {
    id: string;
    title: string;
    available: number;
}

interface BookOption {
    value: string;
    label: string;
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

// --- CONVERT DATE TO LOCAL DATE STRING ---

const dateToString = (date: Date): string => {

    if (Number.isNaN(date.getTime())) {
        return '';
    }

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
};

// --- CONVERT STRING TO DATE ---

const stringToDate = (value: string): Date | null => {

    if (!value) {
        return null;
    }

    const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
        ? new Date(`${value}T00:00:00`)
        : new Date(value);

    return Number.isNaN(date.getTime())
        ? null
        : date;
};

// --- GET CURRENT LOCAL DATE ---

const getTodayDate = (): string => {
    return dateToString(new Date());
};

// --- FORMAT DATE ---

const formatDate = (date: string): string => {

    const parsedDate = stringToDate(date);

    if (!parsedDate) {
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

    // --- BOOK SEARCH STATE ---

    const [bookSearch, setBookSearch] = useState('');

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

    // --- FORM DISABLED STATE ---

    const isFormDisabled =
        isProcessing ||
        loading ||
        Boolean(fetchError);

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

    // --- SEARCHABLE BOOK OPTIONS ---

    const bookOptions = useMemo<BookOption[]>(() => {

        return books
            .filter(book => book.available > 0)
            .map(book => ({
                value: book.id,
                label: `${book.title} (${book.available})`,
                title: book.title,
                available: book.available
            }));

    }, [books]);

    // --- CURRENTLY SELECTED BOOK ---

    const selectedBookOption = useMemo(() => {

        return bookOptions.find(
            book => book.value === issueData.bookId
        ) || null;

    }, [bookOptions, issueData.bookId]);

    // --- RESET INVALID SELECTED BOOK ---

    useEffect(() => {

        if (issueData.bookId && !selectedBookOption) {

            setIssueData(prev => ({
                ...prev,
                bookId: ''
            }));

            setBookSearch('');
        }

    }, [issueData.bookId, selectedBookOption]);

    // --- FILTER BOOKS BY SEARCH TEXT ---

    const filterBookOptions = (
        options: BookOption[],
        inputValue: string
    ): BookOption[] => {

        const searchTerm = inputValue
            .trim()
            .toLowerCase();

        if (!searchTerm) {
            return options;
        }

        const searchWords = searchTerm.split(/\s+/);

        return options
            .filter(option => {

                const bookTitle = option.title.toLowerCase();
                const bookLabel = option.label.toLowerCase();

                return searchWords.every(word =>
                    bookTitle.includes(word) ||
                    bookLabel.includes(word)
                );

            })
            .sort((first, second) => {

                const firstTitle = first.title.toLowerCase();
                const secondTitle = second.title.toLowerCase();

                const firstExact = firstTitle === searchTerm;
                const secondExact = secondTitle === searchTerm;

                if (firstExact !== secondExact) {
                    return firstExact ? -1 : 1;
                }

                const firstStarts =
                    firstTitle.startsWith(searchTerm);

                const secondStarts =
                    secondTitle.startsWith(searchTerm);

                if (firstStarts !== secondStarts) {
                    return firstStarts ? -1 : 1;
                }

                return firstTitle.localeCompare(secondTitle);

            });
    };

    // --- HANDLE BOOK SELECTION ---

    const handleBookSelection = (
        selectedBook: BookOption | null
    ) => {

        setIssueData(prev => ({
            ...prev,
            bookId: selectedBook?.value || ''
        }));

        setBookSearch(selectedBook?.label || '');
    };

    // --- HANDLE CUSTOM DATE PICKER ---

    const handleDueDateChange = (
        selectedDate: Date | null
    ) => {

        if (processingRef.current) return;

        if (
            !selectedDate ||
            Number.isNaN(selectedDate.getTime())
        ) {

            setIssueData(prev => ({
                ...prev,
                dueDate: ''
            }));

            return;
        }

        const formattedDate = dateToString(selectedDate);

        // Prevent selecting a past due date.

        if (formattedDate < getTodayDate()) {

            showAlert(
                'warning',
                'Due date cannot be in the past.'
            );

            setIssueData(prev => ({
                ...prev,
                dueDate: ''
            }));

            return;
        }

        setIssueData(prev => ({
            ...prev,
            dueDate: formattedDate
        }));
    };

    // --- ISSUE BOOK ---

    const handleIssue = async () => {

        if (processingRef.current) return;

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

        if (
            !stringToDate(issueData.dueDate) ||
            issueData.dueDate < getTodayDate()
        ) {

            showAlert(
                'warning',
                'Please select a valid due date. Due date cannot be in the past.'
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

            // Reset book, student ID and due date.

            setIssueData({
                ...INITIAL_ISSUE_DATA
            });

            setBookSearch('');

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

        const due = stringToDate(dueDate);

        if (!due) {
            return 'issued';
        }

        due.setHours(0, 0, 0, 0);

        if (due < today) {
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

                    {/* --- SEARCHABLE BOOK DROPDOWN --- */}

                    <div className="issue-field">

                        <label
                            className="issue-label"
                            htmlFor="loan-book"
                        >
                            Book <span>*</span>
                        </label>

                        <Autocomplete<BookOption>
                            id="loan-book"
                            className="book-autocomplete"

                            options={bookOptions}

                            value={selectedBookOption}

                            inputValue={bookSearch}

                            getOptionLabel={option => option.label}

                            isOptionEqualToValue={(option, value) =>
                                option.value === value.value
                            }

                            onChange={(_, selectedBook) => {
                                handleBookSelection(selectedBook);
                            }}

                            onInputChange={(_, newInputValue, reason) => {

                                if (reason === 'input') {

                                    setBookSearch(newInputValue);

                                    if (issueData.bookId) {

                                        setIssueData(prev => ({
                                            ...prev,
                                            bookId: ''
                                        }));
                                    }

                                } else if (reason === 'clear') {

                                    handleBookSelection(null);
                                }
                            }}

                            filterOptions={(options, { inputValue }) =>
                                filterBookOptions(options, inputValue)
                            }

                            disabled={isFormDisabled}

                            loading={loading}

                            loadingText="Loading books..."

                            noOptionsText="No matching books found"

                            autoHighlight
                            openOnFocus
                            selectOnFocus
                            clearOnEscape
                            clearOnBlur={false}
                            fullWidth

                            renderInput={params => (

                                <TextField
                                    {...params}
                                    placeholder="Search book name..."
                                    size="small"
                                    required
                                />

                            )}

                            renderOption={(props, option) => {

                                const {
                                    key,
                                    ...optionProps
                                } = props;

                                return (

                                    <li
                                        key={option.value}
                                        {...optionProps}
                                    >

                                        <div className="book-option">

                                            <span className="book-option-title">
                                                {option.title}
                                            </span>

                                            <span className="book-option-stock">
                                                {option.available} available
                                            </span>

                                        </div>

                                    </li>

                                );
                            }}

                            slotProps={{
                                paper: {
                                    className: 'book-autocomplete-paper'
                                }
                            }}
                        />

                    </div>

                    {/* --- STUDENT ADMISSION NUMBER --- */}

                    <div className="issue-field">

                        <label
                            className="issue-label"
                            htmlFor="loan-student-id"
                        >
                            Student ID <span>*</span>
                        </label>

                        <input
                            id="loan-student-id"
                            type="text"
                            placeholder="Student ID (Adm No)"
                            value={issueData.admissionNo}
                            onChange={e =>
                                setIssueData(prev => ({
                                    ...prev,
                                    admissionNo: e.target.value
                                }))
                            }
                            disabled={isFormDisabled}
                            required
                        />

                    </div>

                    {/* --- CUSTOM DATE TIME PICKER --- */}

                    <fieldset
                        className="due-date-picker"
                        disabled={isFormDisabled}
                    >

                        <CustomDateTimePicker
                            label="Due Date"
                            type="date"
                            value={stringToDate(issueData.dueDate)}
                            onChange={handleDueDateChange}
                            required
                        />

                    </fieldset>

                    {/* --- ISSUE BOOK BUTTON --- */}

                    <button
                        type="button"
                        className="btn-issue"
                        onClick={handleIssue}
                        disabled={isFormDisabled}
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