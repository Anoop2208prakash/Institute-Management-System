// client/src/router.tsx

import { createBrowserRouter } from 'react-router-dom';
import ProtectedRoute from './components/common/ProtectedRoute';

import Login from './features/auth/Login';
import StaffRegister from './features/auth/StaffRegister';
import Dashboard from './pages/Dashboard';
import MainLayout from './layouts/MainLayout';
import IDCardPage from './pages/IDCardPage';
import ProfilePage from './pages/ProfilePage';

// ------------------------------------------
// ADMIN PAGES
// ------------------------------------------
import RoleManagement from './pages/admin/RoleManagement';
import StaffList from './pages/admin/StaffList';
import ClassManager from './pages/admin/academic/ClassManager';
import SubjectManager from './pages/admin/academic/SubjectManager';
import SemesterManager from './pages/admin/academic/SemesterManager';
import ExamManager from './pages/admin/academic/ExamManager';
import InventoryManager from './pages/admin/inventory/InventoryManager';
import OrderList from './pages/admin/inventory/OrderList';
import AnnouncementManager from './pages/admin/communication/AnnouncementManager';
import SystemLogsPage from './pages/admin/SystemLogsPage';

// ------------------------------------------
// ADMIN ADMISSION PAGES
// ------------------------------------------
import NewAdmissionPage from './pages/admin/admission/NewAdmissionPage';
import AdmissionList from './pages/admin/admission/AdmissionList';
import InquiryList from './pages/admin/admission/InquiryList';

// ------------------------------------------
// ADMIN HOSTEL MANAGEMENT PAGES
// ------------------------------------------
import HostelManagement from './pages/admin/hostel/HostelManagement';
import RoomAllocation from './pages/admin/hostel/RoomAllocation';
import ViewHostelStudents from './pages/admin/hostel/ViewHostelStudents';
import ManageGatePasses from './pages/admin/hostel/ManageGatePasses';
import ViewComplaints from './pages/admin/hostel/ViewComplaints';
import GatePassHistory from './pages/admin/hostel/GatePassHistory';

// ------------------------------------------
// LIBRARIAN PAGES
// ------------------------------------------
import BookList from './pages/librarian/BookList';
import LoanManager from './pages/librarian/LoanManager';

// ------------------------------------------
// TEACHER PAGES
// ------------------------------------------
import EnterMarks from './pages/teacher/EnterMarks';
import AttendanceManager from './pages/teacher/AttendanceManager';
import TeacherSubjects from './pages/teacher/TeacherSubjects';
import OnlineTestManager from './pages/teacher/OnlineTestManager';
import { AddQuestionsStepper } from './pages/teacher/AddQuestionsStepper';

// ------------------------------------------
// STUDENT PAGES
// ------------------------------------------
import StationeryStore from './pages/student/StationeryStore';
import AdmitCardPage from './pages/student/AdmitCardPage';
import MySubjects from './pages/student/MySubjects';
import MyAttendance from './pages/student/MyAttendance';
import MyResults from './pages/student/MyResults';
import MyInvoices from './pages/student/MyInvoices';
import MyOrders from './pages/student/MyOrders';
import HostelPortal from './pages/student/HostelPortal';
import MyComplaints from './pages/student/MyComplaints';
import ApplyGatePass from './pages/student/ApplyGatePass';

// ------------------------------------------
// PUBLIC PAGES
// ------------------------------------------
import LandingPage from './pages/LandingPage';
import NotFoundPage from './pages/NotFoundPage';

// ------------------------------------------
// ROLE-BASED ACCESS CONFIGURATION
// ------------------------------------------
const ADMIN_ROLES = [
  'SUPER ADMIN',
  'ADMIN',
  'ADMINISTRATOR'
];

const HOSTEL_ROLES = [
  'SUPER ADMIN',
  'ADMIN',
  'ADMINISTRATOR',
  'WARDEN'
];

const LIBRARIAN_ROLES = [
  'SUPER ADMIN',
  'ADMIN',
  'ADMINISTRATOR',
  'LIBRARIAN'
];

const TEACHER_ROLES = [
  'SUPER ADMIN',
  'ADMIN',
  'ADMINISTRATOR',
  'TEACHER'
];

const STUDENT_ROLES = [
  'STUDENT'
];

// ------------------------------------------
// APPLICATION ROUTER
// ------------------------------------------
export const router = createBrowserRouter([

  // ------------------------------------------
  // PUBLIC ROUTES
  // ------------------------------------------
  {
    path: '/',
    element: <LandingPage />,
  },

  {
    path: '/login',
    element: <Login />,
  },

  // ------------------------------------------
  // PROTECTED APPLICATION ROUTES
  // ------------------------------------------
  // ProtectedRoute validates the authentication
  // state provided by AuthContext.
  //
  // AuthContext stores authentication data
  // in sessionStorage.
  // ------------------------------------------
  {
    element: (
      <ProtectedRoute>
        <MainLayout />
      </ProtectedRoute>
    ),

    children: [

      // ------------------------------------------
      // COMMON AUTHENTICATED ROUTES
      // ------------------------------------------
      {
        path: '/dashboard',
        element: <Dashboard />,
      },

      {
        path: '/profile',
        element: <ProfilePage />,
      },

      {
        path: '/id-card',
        element: <IDCardPage />,
      },

      // ------------------------------------------
      // ADMIN MODULES
      // ------------------------------------------
      {
        path: '/staff-register',
        element: (
          <ProtectedRoute allowedRoles={ADMIN_ROLES}>
            <StaffRegister />
          </ProtectedRoute>
        ),
      },

      {
        path: '/roles',
        element: (
          <ProtectedRoute allowedRoles={ADMIN_ROLES}>
            <RoleManagement />
          </ProtectedRoute>
        ),
      },

      {
        path: '/staff',
        element: (
          <ProtectedRoute allowedRoles={ADMIN_ROLES}>
            <StaffList />
          </ProtectedRoute>
        ),
      },

      {
        path: '/new-admission',
        element: (
          <ProtectedRoute allowedRoles={ADMIN_ROLES}>
            <NewAdmissionPage />
          </ProtectedRoute>
        ),
      },

      {
        path: '/view-admission',
        element: (
          <ProtectedRoute allowedRoles={ADMIN_ROLES}>
            <AdmissionList />
          </ProtectedRoute>
        ),
      },

      {
        path: '/programs',
        element: (
          <ProtectedRoute allowedRoles={ADMIN_ROLES}>
            <ClassManager />
          </ProtectedRoute>
        ),
      },

      {
        path: '/semesters',
        element: (
          <ProtectedRoute allowedRoles={ADMIN_ROLES}>
            <SemesterManager />
          </ProtectedRoute>
        ),
      },

      {
        path: '/subjects',
        element: (
          <ProtectedRoute allowedRoles={ADMIN_ROLES}>
            <SubjectManager />
          </ProtectedRoute>
        ),
      },

      {
        path: '/exams',
        element: (
          <ProtectedRoute allowedRoles={ADMIN_ROLES}>
            <ExamManager />
          </ProtectedRoute>
        ),
      },

      {
        path: '/inventory',
        element: (
          <ProtectedRoute allowedRoles={ADMIN_ROLES}>
            <InventoryManager />
          </ProtectedRoute>
        ),
      },

      {
        path: '/orders',
        element: (
          <ProtectedRoute allowedRoles={ADMIN_ROLES}>
            <OrderList />
          </ProtectedRoute>
        ),
      },

      {
        path: '/announcements',
        element: (
          <ProtectedRoute allowedRoles={ADMIN_ROLES}>
            <AnnouncementManager />
          </ProtectedRoute>
        ),
      },

      {
        path: '/activity-logs',
        element: (
          <ProtectedRoute allowedRoles={ADMIN_ROLES}>
            <SystemLogsPage />
          </ProtectedRoute>
        ),
      },

      {
        path: '/inquiries',
        element: (
          <ProtectedRoute allowedRoles={ADMIN_ROLES}>
            <InquiryList />
          </ProtectedRoute>
        ),
      },

      // ------------------------------------------
      // HOSTEL MANAGEMENT ROUTES
      // ------------------------------------------
      {
        path: '/hostel-management',
        element: (
          <ProtectedRoute allowedRoles={HOSTEL_ROLES}>
            <HostelManagement />
          </ProtectedRoute>
        ),
      },

      {
        path: '/room-allocation',
        element: (
          <ProtectedRoute allowedRoles={HOSTEL_ROLES}>
            <RoomAllocation />
          </ProtectedRoute>
        ),
      },

      {
        path: '/view-students',
        element: (
          <ProtectedRoute allowedRoles={HOSTEL_ROLES}>
            <ViewHostelStudents />
          </ProtectedRoute>
        ),
      },

      {
        path: '/manage-gatepasses',
        element: (
          <ProtectedRoute allowedRoles={HOSTEL_ROLES}>
            <ManageGatePasses />
          </ProtectedRoute>
        ),
      },

      {
        path: '/view-complaints',
        element: (
          <ProtectedRoute allowedRoles={HOSTEL_ROLES}>
            <ViewComplaints />
          </ProtectedRoute>
        ),
      },

      {
        path: '/gatepass-history',
        element: (
          <ProtectedRoute allowedRoles={HOSTEL_ROLES}>
            <GatePassHistory />
          </ProtectedRoute>
        ),
      },

      // ------------------------------------------
      // STUDENT HOSTEL ROUTES
      // ------------------------------------------
      {
        path: '/hostel-portal',
        element: (
          <ProtectedRoute allowedRoles={STUDENT_ROLES}>
            <HostelPortal />
          </ProtectedRoute>
        ),
      },

      {
        path: '/my-complaints',
        element: (
          <ProtectedRoute allowedRoles={STUDENT_ROLES}>
            <MyComplaints />
          </ProtectedRoute>
        ),
      },

      {
        path: '/apply-gatepass',
        element: (
          <ProtectedRoute allowedRoles={STUDENT_ROLES}>
            <ApplyGatePass />
          </ProtectedRoute>
        ),
      },

      // ------------------------------------------
      // LIBRARIAN ROUTES
      // ------------------------------------------
      {
        path: '/books',
        element: (
          <ProtectedRoute allowedRoles={LIBRARIAN_ROLES}>
            <BookList />
          </ProtectedRoute>
        ),
      },

      {
        path: '/loans',
        element: (
          <ProtectedRoute allowedRoles={LIBRARIAN_ROLES}>
            <LoanManager />
          </ProtectedRoute>
        ),
      },

      {
        path: '/library-catalog',
        element: (
          <ProtectedRoute
            allowedRoles={[
              ...LIBRARIAN_ROLES,
              ...STUDENT_ROLES,
              ...TEACHER_ROLES
            ]}
          >
            <BookList />
          </ProtectedRoute>
        ),
      },

      // ------------------------------------------
      // TEACHER ROUTES
      // ------------------------------------------
      {
        path: '/teacher-subjects',
        element: (
          <ProtectedRoute allowedRoles={TEACHER_ROLES}>
            <TeacherSubjects />
          </ProtectedRoute>
        ),
      },

      {
        path: '/attendance',
        element: (
          <ProtectedRoute allowedRoles={TEACHER_ROLES}>
            <AttendanceManager />
          </ProtectedRoute>
        ),
      },

      {
        path: '/enter-marks',
        element: (
          <ProtectedRoute allowedRoles={TEACHER_ROLES}>
            <EnterMarks />
          </ProtectedRoute>
        ),
      },

      {
        path: '/online-tests',
        element: (
          <ProtectedRoute allowedRoles={TEACHER_ROLES}>
            <OnlineTestManager />
          </ProtectedRoute>
        ),
      },

      {
        path: '/teacher/tests/:id/questions',
        element: (
          <ProtectedRoute allowedRoles={TEACHER_ROLES}>
            <AddQuestionsStepper
              isOpen={true}
              onClose={() => window.history.back()}
              examId={window.location.pathname.split('/')[3]}
              onSave={async () => {}}
            />
          </ProtectedRoute>
        ),
      },

      // ------------------------------------------
      // STUDENT ROUTES
      // ------------------------------------------
      {
        path: '/stationery',
        element: (
          <ProtectedRoute
            allowedRoles={[
              ...STUDENT_ROLES,
              ...ADMIN_ROLES
            ]}
          >
            <StationeryStore />
          </ProtectedRoute>
        ),
      },

      {
        path: '/admit-card',
        element: (
          <ProtectedRoute allowedRoles={STUDENT_ROLES}>
            <AdmitCardPage />
          </ProtectedRoute>
        ),
      },

      {
        path: '/my-subjects',
        element: (
          <ProtectedRoute allowedRoles={STUDENT_ROLES}>
            <MySubjects />
          </ProtectedRoute>
        ),
      },

      {
        path: '/my-attendance',
        element: (
          <ProtectedRoute allowedRoles={STUDENT_ROLES}>
            <MyAttendance />
          </ProtectedRoute>
        ),
      },

      {
        path: '/my-results',
        element: (
          <ProtectedRoute allowedRoles={STUDENT_ROLES}>
            <MyResults />
          </ProtectedRoute>
        ),
      },

      {
        path: '/my-invoices',
        element: (
          <ProtectedRoute allowedRoles={STUDENT_ROLES}>
            <MyInvoices />
          </ProtectedRoute>
        ),
      },

      {
        path: '/my-orders',
        element: (
          <ProtectedRoute allowedRoles={STUDENT_ROLES}>
            <MyOrders />
          </ProtectedRoute>
        ),
      },

    ],
  },

  // ------------------------------------------
  // 404 NOT FOUND ROUTE
  // ------------------------------------------
  {
    path: '*',
    element: <NotFoundPage />,
  },

]);