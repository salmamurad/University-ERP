import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpen,
  Building2,
  CalendarDays,
  ClipboardList,
  GraduationCap,
  Package,
  School,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { endpoints } from "../api/endpoints.js";
import { qk } from "../api/queryKeys.js";
import { Card, ErrorState, PageHeader, Spinner, StatCard, StatusBadge } from "../components/ui.jsx";
import { DonutChart, SimpleBarChart } from "../components/charts.jsx";
import { formatDate, formatNumber } from "../utils/format.js";

function LatestList({ title, icon: Icon, to, items, renderItem }) {
  return (
    <Card
      title={title}
      description="Ordered by most recent ID (the schema has no timestamps)."
      actions={
        <Link to={to} className="module-card-link">
          View all <ArrowRight size={14} />
        </Link>
      }
    >
      {items.length === 0 ? (
        <p className="muted" style={{ fontSize: "0.88rem" }}>No records yet.</p>
      ) : (
        <div className="latest-list">
          {items.map((item) => renderItem(item))}
        </div>
      )}
    </Card>
  );
}

export default function DashboardPage() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: qk.dashboard,
    queryFn: endpoints.dashboard,
  });

  if (isLoading) return <div className="page"><Spinner label="Loading dashboard statistics..." /></div>;
  if (isError) return <div className="page"><ErrorState message={error.message} onRetry={refetch} /></div>;

  const { counts, charts, latest } = data.data;
  const moduleCards = [
    { title: "Admissions", description: "Applications and admission documents", icon: UserPlus, to: "/admissions" },
    { title: "Student Management", description: "Students, courses, registrations, and records", icon: GraduationCap, to: "/students" },
    { title: "Examination", description: "Exams, entries, results, and invigilators", icon: ClipboardList, to: "/examinations" },
    { title: "Assets & Facilities", description: "Rooms, equipment, and room allocations", icon: Building2, to: "/assets" },
  ];

  return (
    <div className="page">
      <PageHeader
        eyebrow="University ERP"
        title="University Overview"
        description="Live statistics from the UniversityERP database across all four functional areas."
        actions={
          <Link to="/admissions/applications?new=1">
            <button className="btn btn-primary" type="button">New Application</button>
          </Link>
        }
      />

      <div className="stat-grid">
        <StatCard label="Applications" value={formatNumber(counts.applications)} icon={UserPlus} tone="primary" to="/admissions/applications" />
        <StatCard label="Students" value={formatNumber(counts.students)} icon={Users} tone="success" to="/students/list" />
        <StatCard label="Courses" value={formatNumber(counts.courses)} icon={BookOpen} tone="info" to="/courses" />
        <StatCard label="Course Registrations" value={formatNumber(counts.course_registrations)} icon={UserCheck} tone="purple" to="/registrations" />
        <StatCard label="Exams" value={formatNumber(counts.exams)} icon={CalendarDays} tone="warning" to="/examinations/exams" />
        <StatCard label="Exam Entries" value={formatNumber(counts.exam_entries)} icon={ClipboardList} tone="primary" to="/examinations/entries" />
        <StatCard label="Invigilators" value={formatNumber(counts.invigilators)} icon={School} tone="info" to="/examinations/invigilators" />
        <StatCard label="Rooms" value={formatNumber(counts.rooms)} icon={Building2} tone="purple" to="/assets/rooms" />
        <StatCard label="Equipment" value={formatNumber(counts.equipment)} icon={Package} tone="warning" to="/assets/equipment" />
        <StatCard label="Available Equipment" value={formatNumber(counts.available_equipment)} icon={Package} tone="success" to="/assets/equipment?status=Available" />
      </div>

      <div className="chart-grid">
        <Card title="Applications by Status" description="Current application pipeline" className="chart-card">
          <SimpleBarChart data={charts.applications_by_status} xKey="status" yKey="count" name="Applications" />
        </Card>
        <Card title="Students per Course" description="Registration counts by course" className="chart-card">
          <SimpleBarChart data={charts.students_per_course} xKey="title" yKey="count" name="Registrations" color="#2563eb" layout="vertical" />
        </Card>
        <Card title="Equipment Availability" description="Current equipment status distribution" className="chart-card">
          <DonutChart data={charts.equipment_by_status} />
        </Card>
        <Card title="Exams by Month" description="Exams grouped by exam date" className="chart-card">
          <SimpleBarChart data={charts.exams_by_month} xKey="month" yKey="count" name="Exams" color="#f59e0b" />
        </Card>
      </div>

      <div className="three-col">
        <LatestList
          title="Latest Applications"
          icon={UserPlus}
          to="/admissions/applications"
          items={latest.applications}
          renderItem={(item) => (
            <div key={item.application_id} className="latest-item">
              <div className="latest-item-icon"><UserPlus size={16} /></div>
              <div className="latest-item-body">
                <Link to={`/admissions/applications/${item.application_id}`} className="latest-item-title">{item.applicant_name}</Link>
                <div className="latest-item-subtitle"><StatusBadge status={item.status} /> <span>· #{item.application_id}</span></div>
              </div>
            </div>
          )}
        />
        <LatestList
          title="Latest Students"
          icon={Users}
          to="/students/list"
          items={latest.students}
          renderItem={(item) => (
            <div key={item.student_id} className="latest-item">
              <div className="latest-item-icon"><Users size={16} /></div>
              <div className="latest-item-body">
                <Link to={`/students/${item.student_id}`} className="latest-item-title">{item.name}</Link>
                <p className="latest-item-subtitle">Student #{item.student_id}</p>
              </div>
            </div>
          )}
        />
        <LatestList
          title="Latest Exams"
          icon={CalendarDays}
          to="/examinations/exams"
          items={latest.exams}
          renderItem={(item) => (
            <div key={item.exam_id} className="latest-item">
              <div className="latest-item-icon"><CalendarDays size={16} /></div>
              <div className="latest-item-body">
                <Link to={`/examinations/exams/${item.exam_id}`} className="latest-item-title">{item.course_title}</Link>
                <p className="latest-item-subtitle">{formatDate(item.exam_date)} · #{item.exam_id}</p>
              </div>
            </div>
          )}
        />
      </div>

      <div>
        <p className="section-title">Functional areas</p>
        <p className="muted" style={{ fontSize: "0.86rem", marginBottom: 14 }}>Every module shares the same database and APIs, so actions are reflected everywhere.</p>
        <div className="module-grid">
          {moduleCards.map((module) => {
            const Icon = module.icon;
            return (
              <Link key={module.title} to={module.to} className="module-card">
                <div className="module-card-icon"><Icon size={20} /></div>
                <p className="module-card-title">{module.title}</p>
                <p className="module-card-description">{module.description}</p>
                <span className="module-card-link">Open module <ArrowRight size={14} /></span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
