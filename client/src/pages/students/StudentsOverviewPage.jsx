import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen, ClipboardList, GraduationCap, Plus, UserCheck, Users } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { Button, Card, PageHeader, StatCard, Spinner } from "../../components/ui.jsx";
import { formatNumber } from "../../utils/format.js";

export default function StudentsOverviewPage() {
  const students = useQuery({ queryKey: ["students", "overview"], queryFn: () => endpoints.students.list({ page: 1, pageSize: 1 }) });
  const courses = useQuery({ queryKey: ["courses", "overview"], queryFn: () => endpoints.courses.list({ page: 1, pageSize: 1 }) });
  const registrations = useQuery({ queryKey: ["course-registrations", "overview"], queryFn: () => endpoints.registrations.list({ page: 1, pageSize: 1 }) });
  const records = useQuery({ queryKey: ["academic-records", "overview"], queryFn: () => endpoints.academicRecords.list({ page: 1, pageSize: 1 }) });

  return (
    <div className="page">
      <PageHeader
        eyebrow="Module 2"
        title="Student Management"
        description="Manage student profiles, courses, registrations, and academic records generated from exam results."
        actions={<Link to="/students/list?new=1"><Button icon={Plus}>New student</Button></Link>}
      />

      <div className="stat-grid" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
        <StatCard label="Students" value={formatNumber(students.data?.meta?.total ?? 0)} icon={Users} tone="success" to="/students/list" />
        <StatCard label="Courses" value={formatNumber(courses.data?.meta?.total ?? 0)} icon={BookOpen} tone="primary" to="/courses" />
        <StatCard label="Course Registrations" value={formatNumber(registrations.data?.meta?.total ?? 0)} icon={UserCheck} tone="info" to="/registrations" />
        <StatCard label="Academic Records" value={formatNumber(records.data?.meta?.total ?? 0)} icon={ClipboardList} tone="purple" to="/academic-records" />
      </div>

      <div className="module-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
        <Link to="/students/list" className="module-card"><div className="module-card-icon"><Users size={20} /></div><p className="module-card-title">Students</p><p className="module-card-description">Create students from approved applications, review their courses, exams, and academic records.</p><span className="module-card-link">Open students <ArrowRight size={14} /></span></Link>
        <Link to="/courses" className="module-card"><div className="module-card-icon"><BookOpen size={20} /></div><p className="module-card-title">Courses</p><p className="module-card-description">Create courses and manage their registrations and exams.</p><span className="module-card-link">Open courses <ArrowRight size={14} /></span></Link>
        <Link to="/registrations" className="module-card"><div className="module-card-icon"><UserCheck size={20} /></div><p className="module-card-title">Course Registrations</p><p className="module-card-description">Register students in courses with duplicate protection.</p><span className="module-card-link">Open registrations <ArrowRight size={14} /></span></Link>
        <Link to="/academic-records" className="module-card"><div className="module-card-icon"><GraduationCap size={20} /></div><p className="module-card-title">Academic Records</p><p className="module-card-description">View final grades generated automatically from exam results.</p><span className="module-card-link">Open records <ArrowRight size={14} /></span></Link>
      </div>

      <Card title="Workflow" description="How the student module connects to admissions and examinations.">
        <ol className="workflow-list">
          <li><strong>Admissions:</strong> approve an application and create a student.</li>
          <li><strong>Student Management:</strong> create courses and register students in courses.</li>
          <li><strong>Examinations:</strong> enter students for exams and record results.</li>
          <li><strong>Academic Records:</strong> grades are generated automatically and shown here and on the student profile.</li>
        </ol>
      </Card>
    </div>
  );
}
