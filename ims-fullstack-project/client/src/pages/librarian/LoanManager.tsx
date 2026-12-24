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

// =============================================
// TYPES AND INTERFACES
// =============================================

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

interface StudentUser {
    id?: string;
    fullName?: string;
    name?: string;
    firstName?: string;
    lastName?: string;
    avatar?: string | null;
    email?: string;
}

interface StudentClass {
    id?: string;
    name?: string;
    className?: string;
    section?: string;
}

interface Student {
    id?: string;
    _id?: string;
    studentId?: string;

    fullName?: string;
    name?: string;
    studentName?: string;
    firstName?: string;
    middleName?: string;
    lastName?: string;

    admissionNo?: string | number;
    admissionNumber?: string | number;

    className?: string;
    section?: string;

    avatar?: string | null;
    studentAvatar?: string | null;
    profileImage?: string | null;
    profilePhoto?: string | null;

    class?: StudentClass | string | null;
    classDetails?: StudentClass | null;

    user?: StudentUser | null;
}

interface StudentOption {
    value: string;
    label: string;
    studentName: string;
    admissionNo: string;
    className: string;
    avatar: string | null;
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

// =============================================
// API CONFIGURATION
// =============================================

const API_BASE_URL = (
    import.meta.env.VITE_API_URL || 'http://localhost:5000'
)
    .replace(/\/+$/, '')
    .replace(/\/api$/, '');

const STUDENT_API_URL =
    `${API_BASE_URL}/api/students`;

// =============================================
// INITIAL FORM DATA
// =============================================

const INITIAL_ISSUE_DATA: IssueData = {
    bookId: '',
    admissionNo: '',
    dueDate: ''
};

// =============================================
// STUDENT DATA HELPERS
// =============================================

const getText = (value: unknown): string => {

    if (typeof value === 'string') {
        return value.trim();
    }

    if (typeof value === 'number') {
        return String(value);
    }

    return '';
};

// --- GET STUDENT FULL NAME ---

const getStudentName = (student: Student): string => {

    const studentFullName = [
        student.firstName,
        student.middleName,
        student.lastName
    ]
        .map(getText)
        .filter(Boolean)
        .join(' ');

    const userFullName = [
        student.user?.firstName,
        student.user?.lastName
    ]
        .map(getText)
        .filter(Boolean)
        .join(' ');

    return (
        getText(student.fullName) ||
        getText(student.name) ||
        getText(student.studentName) ||
        getText(student.user?.fullName) ||
        getText(student.user?.name) ||
        studentFullName ||
        userFullName ||
        'Unknown Student'
    );
};

// --- GET STUDENT ADMISSION NUMBER ---

const getStudentAdmissionNo = (
    student: Student
): string => {

    return (
        getText(student.admissionNo) ||
        getText(student.admissionNumber)
    );
};

// --- GET STUDENT CLASS NAME ---

const getStudentClassName = (
    student: Student
): string => {

    const classObject =
        typeof student.class === 'object'
            ? student.class
            : null;

    const className =
        getText(classObject?.name) ||
        getText(classObject?.className) ||
        getText(student.className) ||
        getText(student.classDetails?.name) ||
        getText(student.classDetails?.className) ||
        getText(student.class);

    const section =
        getText(classObject?.section) ||
        getText(student.section) ||
        getText(student.classDetails?.section);

    if (!className) {
        return 'N/A';
    }

    if (section) {
        return `${className} - ${section}`;
    }

    return className;
};

// --- GET STUDENT AVATAR ---

const getStudentAvatar = (
    student: Student
): string | null => {

    return (
        getText(student.user?.avatar) ||
        getText(student.avatar) ||
        getText(student.studentAvatar) ||
        getText(student.profileImage) ||
        getText(student.profilePhoto) ||
        null
    );
};

// =============================================
// DATE HELPERS
// =============================================

const dateToString = (date: Date): string => {

    if (Number.isNaN(date.getTime())) {
        return '';
    }

    const year = date.getFullYear();

    const month = String(
        date.getMonth() + 1
    ).padStart(2, '0');

    const day = String(
        date.getDate()
    ).padStart(2, '0');

    return `${year}-${month}-${day}`;
};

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

const getTodayDate = (): string => {
    return dateToString(new Date());
};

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

// =============================================
// API ERROR HANDLER
// =============================================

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
        : `${fallbackMessage} (${response.status})`;
};

// =============================================
// BORROWER AVATAR COMPONENT
// =============================================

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

// =============================================
// MAIN COMPONENT
// =============================================

const LoanManager: React.FC = () => {

    // --- DATA STATE ---

    const [loans, setLoans] = useState<Loan[]>([]);
    const [books, setBooks] = useState<Book[]>([]);
    const [students, setStudents] = useState<Student[]>([]);

    const [issueData, setIssueData] = useState<IssueData>({
        ...INITIAL_ISSUE_DATA
    });

    // --- LOADING STATE ---

    const [loading, setLoading] = useState(true);

    const [studentsLoading, setStudentsLoading] =
        useState(true);

    const [studentFetchError, setStudentFetchError] =
        useState('');

    const [fetchError, setFetchError] = useState('');

    const [isProcessing, setIsProcessing] =
        useState(false);

    // --- SEARCH STATE ---

    const [bookSearch, setBookSearch] = useState('');

    const [studentSearch, setStudentSearch] =
        useState('');

    // --- SELECTED STUDENT STATE ---

    const [selectedStudent, setSelectedStudent] =
        useState<StudentOption | null>(null);

    // --- FEEDBACK ALERT ---

    const [alertInfo, setAlertInfo] = useState<AlertInfo>({
        show: false,
        type: 'success',
        msg: ''
    });

    // --- RETURN CONFIRMATION MODAL ---

    const [confirmReturnModal, setConfirmReturnModal] =
        useState<ReturnModalState>({
            show: false,
            loanId: null
        });

    // --- AUTHENTICATION TOKEN ---

    const token = sessionStorage.getItem('token');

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

    // =============================================
    // FEEDBACK ALERT
    // =============================================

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

    useEffect(() => {

        return () => {

            if (alertTimer.current) {
                clearTimeout(alertTimer.current);
            }
        };

    }, []);

    // =============================================
    // FETCH BOOKS AND LOANS
    // =============================================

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

    // =============================================
    // FETCH STUDENTS FROM DATABASE
    // =============================================

    const fetchStudents = useCallback(async (
        signal?: AbortSignal
    ) => {

        setStudentsLoading(true);
        setStudentFetchError('');

        try {

            if (!token) {
                throw new Error(
                    'Session expired. Please log in again.'
                );
            }

            const response = await fetch(
                STUDENT_API_URL,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    signal
                }
            );

            if (!response.ok) {

                throw new Error(
                    await getApiError(
                        response,
                        'Failed to load students.'
                    )
                );
            }

            const data = await response.json();

            // Support different API response structures.

            const studentList = Array.isArray(data)
                ? data
                : Array.isArray(data?.students)
                    ? data.students
                    : Array.isArray(data?.data)
                        ? data.data
                        : Array.isArray(data?.data?.students)
                            ? data.data.students
                            : Array.isArray(data?.results)
                                ? data.results
                                : null;

            if (!studentList) {

                throw new Error(
                    'Invalid student API response.'
                );
            }

            if (signal?.aborted) return;

            // Store valid student records.

            const validStudents = studentList.filter(
                (student: unknown) =>
                    student !== null &&
                    typeof student === 'object'
            ) as Student[];

            setStudents(validStudents);

        } catch (error) {

            if (signal?.aborted) return;

            console.error(
                'Failed to fetch students:',
                error
            );

            const message = error instanceof Error
                ? error.message
                : 'Failed to load student records.';

            setStudentFetchError(message);
            showAlert('error', message);

        } finally {

            if (!signal?.aborted) {
                setStudentsLoading(false);
            }
        }

    }, [token, showAlert]);

    // =============================================
    // INITIAL DATA FETCH
    // =============================================

    useEffect(() => {

        const controller = new AbortController();

        void fetchData(controller.signal);
        void fetchStudents(controller.signal);

        return () => {
            controller.abort();
        };

    }, [fetchData, fetchStudents]);

    // =============================================
    // SEARCHABLE BOOK OPTIONS
    // =============================================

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

    // --- FILTER BOOKS ---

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

    // =============================================
    // SEARCHABLE STUDENT OPTIONS
    // =============================================

    const studentOptions = useMemo<StudentOption[]>(() => {

        const uniqueStudents = new Map<
            string,
            StudentOption
        >();

        students.forEach(student => {

            const admissionNo =
                getStudentAdmissionNo(student);

            const studentId =
                getText(student.id) ||
                getText(student._id) ||
                getText(student.studentId) ||
                admissionNo;

            if (!studentId || !admissionNo) {
                return;
            }

            // Resolve student name from available API fields.

            const studentName =
                getStudentName(student);

            // Resolve class name.

            const className =
                getStudentClassName(student);

            // Resolve profile photo.

            const avatar =
                getStudentAvatar(student);

            const option: StudentOption = {

                value: studentId,

                label: admissionNo,

                studentName,

                admissionNo,

                className,

                avatar

            };

            uniqueStudents.set(studentId, option);

        });

        return Array.from(uniqueStudents.values());

    }, [students]);

    // =============================================
    // FILTER STUDENTS BY NAME, ID OR CLASS
    // =============================================

    const filterStudentOptions = (
        options: StudentOption[],
        inputValue: string
    ): StudentOption[] => {

        const query = inputValue
            .trim()
            .toLowerCase();

        // Show results only after entering a search term.

        if (!query) {
            return [];
        }

        const searchWords = query.split(/\s+/);

        return options

            .filter(student => {

                const searchableText = [
                    student.studentName,
                    student.admissionNo,
                    student.className
                ]
                    .join(' ')
                    .toLowerCase();

                return searchWords.every(word =>
                    searchableText.includes(word)
                );

            })

            .sort((first, second) => {

                const firstId =
                    first.admissionNo.toLowerCase();

                const secondId =
                    second.admissionNo.toLowerCase();

                const firstName =
                    first.studentName.toLowerCase();

                const secondName =
                    second.studentName.toLowerCase();

                // Exact admission number matches first.

                const firstExact = firstId === query;
                const secondExact = secondId === query;

                if (firstExact !== secondExact) {
                    return firstExact ? -1 : 1;
                }

                // Admission number starting matches.

                const firstStarts =
                    firstId.startsWith(query);

                const secondStarts =
                    secondId.startsWith(query);

                if (firstStarts !== secondStarts) {
                    return firstStarts ? -1 : 1;
                }

                // Student name starting matches.

                const firstNameStarts =
                    firstName.startsWith(query);

                const secondNameStarts =
                    secondName.startsWith(query);

                if (firstNameStarts !== secondNameStarts) {
                    return firstNameStarts ? -1 : 1;
                }

                return firstName.localeCompare(secondName);

            })

            .slice(0, 30);

    };

    // =============================================
    // HANDLE STUDENT SELECTION
    // =============================================

    const handleStudentSelection = (
        student: StudentOption | null
    ) => {

        setSelectedStudent(student);

        setStudentSearch(
            student?.admissionNo || ''
        );

        setIssueData(prev => ({
            ...prev,
            admissionNo: student?.admissionNo || ''
        }));
    };

    // =============================================
    // HANDLE CUSTOM DATE PICKER
    // =============================================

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

    // =============================================
    // ISSUE BOOK
    // =============================================

    const handleIssue = async () => {

        if (processingRef.current) return;

        if (!token) {

            showAlert(
                'error',
                'Session expired. Please log in again.'
            );

            return;
        }

        // --- VALIDATE BOOK ---

        if (!issueData.bookId) {

            showAlert(
                'warning',
                'Please select a book.'
            );

            return;
        }

        // --- VALIDATE SELECTED STUDENT ---

        if (
            !selectedStudent ||
            !issueData.admissionNo ||
            selectedStudent.admissionNo !== issueData.admissionNo
        ) {

            showAlert(
                'warning',
                'Please search and select a valid student.'
            );

            return;
        }

        const validStudent = studentOptions.find(
            student =>
                student.value === selectedStudent.value &&
                student.admissionNo === issueData.admissionNo
        );

        if (!validStudent) {

            showAlert(
                'warning',
                'Selected student could not be verified.'
            );

            return;
        }

        // --- VALIDATE DUE DATE ---

        if (!issueData.dueDate) {

            showAlert(
                'warning',
                'Please select a due date.'
            );

            return;
        }

        if (
            !stringToDate(issueData.dueDate) ||
            issueData.dueDate < getTodayDate()
        ) {

            showAlert(
                'warning',
                'Due date cannot be in the past.'
            );

            return;
        }

        // --- VALIDATE BOOK AVAILABILITY ---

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
                        admissionNo: validStudent.admissionNo,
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
                validStudent.studentName === 'Unknown Student'
                    ? 'Book issued successfully.'
                    : `Book issued successfully to ${validStudent.studentName}.`
            );

            // --- RESET COMPLETE FORM ---

            setIssueData({
                ...INITIAL_ISSUE_DATA
            });

            setBookSearch('');
            setStudentSearch('');
            setSelectedStudent(null);

            // --- REFRESH BOOKS AND LOANS ---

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

    // =============================================
    // RETURN CONFIRMATION MODAL
    // =============================================

    const requestReturn = (loanId: string) => {

        if (processingRef.current) return;

        setConfirmReturnModal({
            show: true,
            loanId
        });
    };

    const handleCloseReturnModal = () => {

        if (processingRef.current) return;

        setConfirmReturnModal({
            show: false,
            loanId: null
        });
    };

    // =============================================
    // CONFIRM BOOK RETURN
    // =============================================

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

    // =============================================
    // GET LOAN STATUS CLASS
    // =============================================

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

        return due < today
            ? 'overdue'
            : 'issued';
    };

    // =============================================
    // RENDER COMPONENT
    // =============================================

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

                    {/* =================================
                        SEARCHABLE BOOK DROPDOWN
                    ================================= */}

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

                            getOptionLabel={option =>
                                option.label
                            }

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
                                    key: _key,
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

                    {/* =================================
                        SEARCHABLE STUDENT DROPDOWN
                    ================================= */}

                    <div className="issue-field">

                        <label
                            className="issue-label"
                            htmlFor="loan-student-id"
                        >
                            Student ID <span>*</span>
                        </label>

                        <Autocomplete<StudentOption>

                            id="loan-student-id"

                            className="book-autocomplete student-autocomplete"

                            options={studentOptions}

                            value={selectedStudent}

                            inputValue={studentSearch}

                            getOptionLabel={option =>
                                option.admissionNo
                            }

                            isOptionEqualToValue={(option, value) =>
                                option.value === value.value
                            }

                            onChange={(_, student) => {

                                handleStudentSelection(student);

                            }}

                            onInputChange={(_, newInputValue, reason) => {

                                if (reason === 'input') {

                                    setStudentSearch(newInputValue);

                                    // Clear previous student selection.

                                    setSelectedStudent(null);

                                    setIssueData(prev => ({
                                        ...prev,
                                        admissionNo: ''
                                    }));

                                } else if (reason === 'clear') {

                                    handleStudentSelection(null);
                                }
                            }}

                            filterOptions={(options, { inputValue }) =>

                                filterStudentOptions(
                                    options,
                                    inputValue
                                )

                            }

                            disabled={
                                isFormDisabled ||
                                Boolean(studentFetchError)
                            }

                            loading={studentsLoading}

                            loadingText="Loading students..."

                            noOptionsText={
                                studentFetchError
                                    ? studentFetchError
                                    : studentSearch.trim()
                                        ? 'No matching students found'
                                        : 'Enter student name or admission number'
                            }

                            autoHighlight
                            openOnFocus
                            selectOnFocus
                            clearOnEscape

                            clearOnBlur={false}

                            fullWidth

                            renderInput={params => (

                                <TextField
                                    {...params}

                                    placeholder="Search Student ID..."

                                    size="small"

                                    required

                                    error={Boolean(studentFetchError)}
                                />

                            )}

                            // --- STUDENT DETAILS IN DROPDOWN ---

                            renderOption={(props, student) => {

                                const {
                                    key: _key,
                                    ...optionProps
                                } = props;

                                return (

                                    <li
                                        key={student.value}
                                        {...optionProps}
                                    >

                                        <div className="student-option">

                                            {/* --- STUDENT AVATAR --- */}

                                            <div className="student-option-avatar">

                                                <BorrowerAvatar
                                                    avatar={student.avatar}
                                                    studentName={student.studentName}
                                                />

                                            </div>

                                            {/* --- STUDENT DETAILS --- */}

                                            <div className="student-option-details">

                                                <span className="student-option-name">

                                                    {student.studentName}

                                                </span>

                                                <span className="student-option-id">

                                                    {student.admissionNo}

                                                </span>

                                                <span className="student-option-class">

                                                    {student.className}

                                                </span>

                                            </div>

                                        </div>

                                    </li>

                                );
                            }}

                            slotProps={{

                                paper: {

                                    className:
                                        'book-autocomplete-paper student-autocomplete-paper'

                                }

                            }}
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

                        disabled={
                            isFormDisabled ||
                            studentsLoading ||
                            Boolean(studentFetchError)
                        }

                    >

                        {isProcessing
                            ? 'Processing...'
                            : 'Issue Book'
                        }

                    </button>

                </div>

                {/* =====================================
                    SELECTED STUDENT PROFILE
                ===================================== */}

                {selectedStudent && (

                    <div className="selected-student-card">

                        <div className="selected-student-avatar">

                            <BorrowerAvatar
                                avatar={selectedStudent.avatar}
                                studentName={selectedStudent.studentName}
                            />

                        </div>

                        <div className="selected-student-details">

                            <span className="selected-student-label">

                                Selected Student

                            </span>

                            <strong>

                                {selectedStudent.studentName}

                            </strong>

                            <div className="selected-student-meta">

                                <span>
                                    ID: {selectedStudent.admissionNo}
                                </span>

                                <span>
                                    Class: {selectedStudent.className}
                                </span>

                            </div>

                        </div>

                        <button
                            type="button"
                            className="change-student-btn"
                            disabled={isFormDisabled}
                            onClick={() =>
                                handleStudentSelection(null)
                            }
                        >
                            Change
                        </button>

                    </div>

                )}

                {/* --- STUDENT API ERROR --- */}

                {studentFetchError && (

                    <div className="student-fetch-error">

                        <span>{studentFetchError}</span>

                        <button
                            type="button"
                            disabled={studentsLoading || isProcessing}
                            onClick={() => void fetchStudents()}
                        >
                            Try Again
                        </button>

                    </div>

                )}

            </div>

            {/* =====================================
                LOAN RECORDS GRID
            ===================================== */}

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