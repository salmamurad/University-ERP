import { Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "./components/layout.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";

import AdmissionsOverviewPage from "./pages/admissions/AdmissionsOverviewPage.jsx";
import ApplicationsPage from "./pages/admissions/ApplicationsPage.jsx";
import ApplicationDetailPage from "./pages/admissions/ApplicationDetailPage.jsx";
import DocumentsPage from "./pages/admissions/DocumentsPage.jsx";

import StudentsOverviewPage from "./pages/students/StudentsOverviewPage.jsx";
import StudentsPage from "./pages/students/StudentsPage.jsx";
import StudentDetailPage from "./pages/students/StudentDetailPage.jsx";
import CoursesPage from "./pages/students/CoursesPage.jsx";
import CourseDetailPage from "./pages/students/CourseDetailPage.jsx";
import RegistrationsPage from "./pages/students/RegistrationsPage.jsx";
import AcademicRecordsPage from "./pages/students/AcademicRecordsPage.jsx";
import AcademicRecordDetailPage from "./pages/students/AcademicRecordDetailPage.jsx";

import ExaminationsOverviewPage from "./pages/examinations/ExaminationsOverviewPage.jsx";
import ExamsPage from "./pages/examinations/ExamsPage.jsx";
import ExamDetailPage from "./pages/examinations/ExamDetailPage.jsx";
import ExamEntriesPage from "./pages/examinations/ExamEntriesPage.jsx";
import ExamResultsPage from "./pages/examinations/ExamResultsPage.jsx";
import InvigilatorsPage from "./pages/examinations/InvigilatorsPage.jsx";
import InvigilatorDetailPage from "./pages/examinations/InvigilatorDetailPage.jsx";

import AssetsOverviewPage from "./pages/assets/AssetsOverviewPage.jsx";
import RoomsPage from "./pages/assets/RoomsPage.jsx";
import RoomDetailPage from "./pages/assets/RoomDetailPage.jsx";
import EquipmentPage from "./pages/assets/EquipmentPage.jsx";
import AllocationsPage from "./pages/assets/AllocationsPage.jsx";

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />

        <Route path="admissions" element={<AdmissionsOverviewPage />} />
        <Route path="admissions/applications" element={<ApplicationsPage />} />
        <Route path="admissions/applications/:id" element={<ApplicationDetailPage />} />
        <Route path="admissions/documents" element={<DocumentsPage />} />

        <Route path="students" element={<StudentsOverviewPage />} />
        <Route path="students/list" element={<StudentsPage />} />
        <Route path="students/:id" element={<StudentDetailPage />} />
        <Route path="courses" element={<CoursesPage />} />
        <Route path="courses/:id" element={<CourseDetailPage />} />
        <Route path="registrations" element={<RegistrationsPage />} />
        <Route path="academic-records" element={<AcademicRecordsPage />} />
        <Route path="academic-records/:id" element={<AcademicRecordDetailPage />} />

        <Route path="examinations" element={<ExaminationsOverviewPage />} />
        <Route path="examinations/exams" element={<ExamsPage />} />
        <Route path="examinations/exams/:id" element={<ExamDetailPage />} />
        <Route path="examinations/entries" element={<ExamEntriesPage />} />
        <Route path="examinations/results" element={<ExamResultsPage />} />
        <Route path="examinations/invigilators" element={<InvigilatorsPage />} />
        <Route path="examinations/invigilators/:id" element={<InvigilatorDetailPage />} />

        <Route path="assets" element={<AssetsOverviewPage />} />
        <Route path="assets/rooms" element={<RoomsPage />} />
        <Route path="assets/rooms/:id" element={<RoomDetailPage />} />
        <Route path="assets/equipment" element={<EquipmentPage />} />
        <Route path="assets/allocations" element={<AllocationsPage />} />

        <Route path="home" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
