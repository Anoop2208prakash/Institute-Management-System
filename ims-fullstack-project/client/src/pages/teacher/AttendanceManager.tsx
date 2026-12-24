// client/src/pages/teacher/AttendanceManager.tsx

import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
    FaCheckSquare,
    FaSave,
    FaSearch,
    FaCheckCircle,
    FaTimesCircle,
    FaUserCircle
} from 'react-icons/fa';

import FeedbackAlert from '../../components/common/FeedbackAlert';
import CustomSelect from '../../components/common/CustomSelect';
import CustomDateTimePicker from '../../components/common/CustomDateTimePicker';
import { type AlertColor } from '@mui/material/Alert';

import './AttendanceManager.scss';

// Define Interfaces
interface ClassOption {
    id: string;
    name: string;
}

interface SubjectOption {
    id: string;
    name: string;
    classId: string;
}

interface StudentRecord {
    studentId: string;
    name: string;
    rollNo: string;
    status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
    avatar?: string;
}

const API_BASE_URL = (
    import.meta.env.VITE_API_URL || 'http://localhost:5000'
)
    .replace(/\/+$/, '')
    .replace(/\/api$/, '');

// Convert Date to YYYY-MM-DD using local timezone
const formatDate = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
};

// Convert YYYY-MM-DD string to Date
const stringToDate = (value: string): Date | null => {
    if (!value) return null;

    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(year, month - 1, day);

    return Number.isNaN(date.getTime()) ? null : date;
};

const AttendanceManager: React.FC = () => {
    const location = useLocation();

    const {
        prefillClassId,
        prefillSubjectId
    } = location.state || {};

    const [classes, setClasses] = useState<ClassOption[]>([]);
    const [subjects, setSubjects] = useState<SubjectOption[]>([]);

    const [selectedClass, setSelectedClass] = useState<string>(
        prefillClassId || ''
    );

    const [selectedSubject, setSelectedSubject] = useState<string>(
        prefillSubjectId || ''
    );

    const [selectedDate, setSelectedDate] = useState(
        formatDate(new Date())
    );

    const [records, setRecords] = useState<StudentRecord[]>([]);

    const [filterStatus, setFilterStatus] = useState<
        'ALL' | 'PRESENT' | 'ABSENT'
    >('ALL');

    const [searchStudent, setSearchStudent] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [hasLoadedSheet, setHasLoadedSheet] = useState(false);

    const [alertInfo, setAlertInfo] = useState<{
        show: boolean;
        type: AlertColor;
        msg: string;
    }>({
        show: false,
        type: 'success',
        msg: ''
    });

    const showAlert = (type: AlertColor, msg: string) => {
        setAlertInfo({
            show: true,
            type,
            msg
        });
    };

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

    // Load Attendance Sheet
    const loadSheetData = async (
        classId: string,
        subjectId: string,
        date: string
    ) => {
        if (!classId || !date) return;

        setIsLoading(true);
        setRecords([]);
        setHasLoadedSheet(false);

        try {
            const token = sessionStorage.getItem('token');

            if (!token) {
                showAlert('error', 'Please login again');
                return;
            }

            const query = new URLSearchParams({
                classId,
                subjectId: subjectId || '',
                date
            });

            const res = await fetch(
                `${API_BASE_URL}/api/attendance/sheet?${query.toString()}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (res.ok) {
                const data = await res.json();

                if (Array.isArray(data)) {
                    setRecords(data);
                    setHasLoadedSheet(true);
                } else {
                    showAlert('error', 'Invalid attendance data');
                }
            } else {
                showAlert('error', 'Failed to load sheet');
            }

        } catch (e) {
            console.error(e);
            showAlert('error', 'Failed to load sheet');

        } finally {
            setIsLoading(false);
        }
    };

    // Fetch Classes and Subjects
    useEffect(() => {
        const init = async () => {
            const token = sessionStorage.getItem('token');

            if (!token) {
                showAlert('error', 'Please login again');
                return;
            }

            try {
                const res = await fetch(
                    `${API_BASE_URL}/api/attendance/meta`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                );

                if (res.ok) {
                    const data = await res.json();

                    if (Array.isArray(data.classes)) {
                        setClasses(data.classes);
                    }

                    if (Array.isArray(data.subjects)) {
                        setSubjects(data.subjects);
                    }
                } else {
                    showAlert('error', 'Failed to load classes and subjects');
                }

            } catch (e) {
                console.error('Meta fetch error', e);
                showAlert('error', 'Failed to load attendance data');
            }

            if (prefillClassId) {
                await loadSheetData(
                    prefillClassId,
                    prefillSubjectId || '',
                    formatDate(new Date())
                );
            }
        };

        void init();

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Reset attendance sheet when selection changes
    const resetSheet = () => {
        setRecords([]);
        setHasLoadedSheet(false);
        setFilterStatus('ALL');
        setSearchStudent('');
    };

    // Handle Class Change
    const handleClassChange = (value: string) => {
        setSelectedClass(value);
        setSelectedSubject('');
        resetSheet();
    };

    // Handle Subject Change
    const handleSubjectChange = (value: string) => {
        setSelectedSubject(value);
        resetSheet();
    };

    // Handle Date Change
    const handleDateChange = (value: Date | null) => {
        setSelectedDate(value ? formatDate(value) : '');
        resetSheet();
    };

    // Load Sheet Button
    const handleFetchClick = () => {
        if (!selectedClass) {
            showAlert('warning', 'Please select a class');
            return;
        }

        if (!selectedDate) {
            showAlert('warning', 'Please select a date');
            return;
        }

        void loadSheetData(
            selectedClass,
            selectedSubject,
            selectedDate
        );
    };

    // Mark Attendance
    const mark = (
        studentId: string,
        status: StudentRecord['status']
    ) => {
        setRecords(prev =>
            prev.map(r =>
                r.studentId === studentId
                    ? { ...r, status }
                    : r
            )
        );
    };

    // Save Attendance
    const handleSave = async () => {
        if (isSaving || isLoading) return;

        if (!selectedClass || !selectedDate || !hasLoadedSheet) {
            showAlert('warning', 'Please load attendance sheet first');
            return;
        }

        if (records.length === 0) {
            showAlert('warning', 'No attendance records to save');
            return;
        }

        const token = sessionStorage.getItem('token');

        if (!token) {
            showAlert('error', 'Please login again');
            return;
        }

        setIsSaving(true);

        try {
            const res = await fetch(
                `${API_BASE_URL}/api/attendance`,
                {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        classId: selectedClass,
                        subjectId: selectedSubject || null,
                        date: selectedDate,
                        records: records.map(r => ({
                            studentId: r.studentId,
                            status: r.status
                        }))
                    })
                }
            );

            if (res.ok) {
                showAlert('success', 'Attendance Saved!');
            } else {
                showAlert('error', 'Save Failed');
            }

        } catch (e) {
            console.error(e);
            showAlert('error', 'Network Error');

        } finally {
            setIsSaving(false);
        }
    };

    // Filter Subjects according to Selected Class
    const filteredSubjects = subjects.filter(
        s => s.classId === selectedClass
    );

    // CustomSelect Class Options
    const classOptions = classes.map(c => ({
        value: c.id,
        label: c.name
    }));

    // CustomSelect Subject Options
    const subjectOptions = [
        {
            value: '',
            label: 'General / Homeroom'
        },
        ...filteredSubjects.map(s => ({
            value: s.id,
            label: s.name
        }))
    ];

    // Filter Students
    const displayedRecords = records.filter(r => {
        const searchValue = searchStudent.trim().toLowerCase();

        const matchesSearch =
            r.name.toLowerCase().includes(searchValue) ||
            String(r.rollNo || '').toLowerCase().includes(searchValue);

        const matchesFilter =
            filterStatus === 'ALL' ||
            r.status === filterStatus;

        return matchesSearch && matchesFilter;
    });

    return (
        <div className="attendance-page">

            <FeedbackAlert
                isOpen={alertInfo.show}
                type={alertInfo.type}
                message={alertInfo.msg}
                onClose={() =>
                    setAlertInfo({
                        ...alertInfo,
                        show: false
                    })
                }
            />

            <div className="page-header">
                <h2>
                    <FaCheckSquare /> Attendance Manager
                </h2>
            </div>

            <div className="selection-card">

                {/* Class CustomSelect */}
                <div className="form-group">
                    <CustomSelect
                        label="Select Class"
                        value={selectedClass}
                        onChange={e =>
                            handleClassChange(String(e.target.value))
                        }
                        options={classOptions}
                        placeholder="-- Choose Class --"
                        width="100%"
                        disabled={isLoading || isSaving}
                    />
                </div>

                {/* Subject CustomSelect */}
                <div className="form-group">
                    <CustomSelect
                        label="Select Subject"
                        value={selectedSubject}
                        onChange={e =>
                            handleSubjectChange(String(e.target.value))
                        }
                        options={subjectOptions}
                        placeholder="-- General / Homeroom --"
                        width="100%"
                        disabled={
                            !selectedClass || isLoading || isSaving
                        }
                    />
                </div>

                {/* CustomDateTimePicker */}
                <div className="form-group">
                    <fieldset
                        disabled={isLoading || isSaving}
                        style={{
                            border: 'none',
                            padding: 0,
                            margin: 0,
                            minWidth: 0,
                            width: '100%'
                        }}
                    >
                        <CustomDateTimePicker
                            label="Date"
                            type="date"
                            value={stringToDate(selectedDate)}
                            onChange={handleDateChange}
                        />
                    </fieldset>
                </div>

                <button
                    className="btn-fetch"
                    onClick={handleFetchClick}
                    disabled={
                        !selectedClass ||
                        !selectedDate ||
                        isLoading ||
                        isSaving
                    }
                >
                    {isLoading ? 'Loading...' : 'Load Sheet'}
                </button>

            </div>

            {records.length > 0 && (
                <div className="controls-bar">

                    <div className="filters">
                        <span>Filter:</span>

                        <button
                            className={
                                filterStatus === 'ALL' ? 'active' : ''
                            }
                            onClick={() => setFilterStatus('ALL')}
                        >
                            All
                        </button>

                        <button
                            className={
                                filterStatus === 'PRESENT' ? 'active' : ''
                            }
                            onClick={() => setFilterStatus('PRESENT')}
                        >
                            Present
                        </button>

                        <button
                            className={
                                filterStatus === 'ABSENT' ? 'active' : ''
                            }
                            onClick={() => setFilterStatus('ABSENT')}
                        >
                            Absent
                        </button>
                    </div>

                    <div className="search-box">
                        <FaSearch />

                        <input
                            placeholder="Search student..."
                            value={searchStudent}
                            onChange={e =>
                                setSearchStudent(e.target.value)
                            }
                        />
                    </div>

                </div>
            )}

            {isLoading ? (
                <div
                    style={{
                        padding: '2rem',
                        textAlign: 'center'
                    }}
                >
                    Loading...
                </div>
            ) : records.length > 0 ? (
                <>
                    <div className="table-container">

                        <div className="table-header">
                            <span>Student Details</span>
                            <span>Status</span>
                            <span>Action</span>
                        </div>

                        <div className="table-body">

                            {displayedRecords.map(student => (
                                <div
                                    key={student.studentId}
                                    className="student-row"
                                >

                                    <div className="student-info">

                                        {/* Cloudinary Avatar */}
                                        {student.avatar ? (
                                            <img
                                                src={student.avatar}
                                                alt={student.name}
                                                className="avatar"
                                                onError={e => {
                                                    const fallback =
                                                        `https://ui-avatars.com/api/?name=${encodeURIComponent(student.name)}&background=random`;

                                                    if (
                                                        e.currentTarget.src !== fallback
                                                    ) {
                                                        e.currentTarget.src = fallback;
                                                    }
                                                }}
                                            />
                                        ) : (
                                            <div className="avatar-placeholder">
                                                <FaUserCircle />
                                            </div>
                                        )}

                                        <div className="details">
                                            <span className="name">
                                                {student.name}
                                            </span>

                                            <span className="sid">
                                                SID: {student.rollNo}
                                            </span>
                                        </div>

                                    </div>

                                    <div className="status-cell">

                                        {student.status === 'PRESENT' ? (
                                            <span className="status-pill present">
                                                <FaCheckCircle /> Present
                                            </span>
                                        ) : (
                                            <span className="status-pill absent">
                                                <FaTimesCircle />
                                                {' '}
                                                {student.status === 'LATE'
                                                    ? 'Late'
                                                    : student.status === 'EXCUSED'
                                                        ? 'Excused'
                                                        : 'Absent'}
                                            </span>
                                        )}

                                    </div>

                                    <div className="action-cell">

                                        {student.status === 'PRESENT' ? (
                                            <button
                                                className="btn-mark-absent"
                                                disabled={isSaving}
                                                onClick={() =>
                                                    mark(
                                                        student.studentId,
                                                        'ABSENT'
                                                    )
                                                }
                                            >
                                                Mark Absent
                                            </button>
                                        ) : (
                                            <button
                                                className="btn-mark-present"
                                                disabled={isSaving}
                                                onClick={() =>
                                                    mark(
                                                        student.studentId,
                                                        'PRESENT'
                                                    )
                                                }
                                            >
                                                Mark Present
                                            </button>
                                        )}

                                    </div>

                                </div>
                            ))}

                            {displayedRecords.length === 0 && (
                                <div
                                    style={{
                                        textAlign: 'center',
                                        padding: '2rem',
                                        color: 'gray'
                                    }}
                                >
                                    No matching students found.
                                </div>
                            )}

                        </div>

                    </div>

                    <div className="save-bar">
                        <button
                            className="btn-save"
                            onClick={handleSave}
                            disabled={isSaving || isLoading}
                        >
                            <FaSave />

                            {isSaving
                                ? 'Saving Attendance...'
                                : 'Save Attendance'}
                        </button>
                    </div>
                </>
            ) : (
                hasLoadedSheet && selectedClass && (
                    <div
                        style={{
                            textAlign: 'center',
                            padding: '3rem',
                            color: 'gray'
                        }}
                    >
                        No students found.
                    </div>
                )
            )}

        </div>
    );
};

export default AttendanceManager;