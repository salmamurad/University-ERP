import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, ClipboardCheck, ClipboardList, Plus, ShieldCheck } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { Button, Card, DataTable, PageHeader, StatCard } from "../../components/ui.jsx";
import { formatDate, formatNumber } from "../../utils/format.js";

export default function ExaminationsOverviewPage() {
  const exams = useQuery({ queryKey: ["exams", "overview"], queryFn: () => endpoints.exams.list({ page: 1, pageSize: 5, sortBy: "exam_id", sortDir: "desc" }) });
  const entries = useQuery({ queryKey: ["exam-entries", "overview"], queryFn: () => endpoints.entries.list({ page: 1, pageSize: 1 }) });
  const results = useQuery({ queryKey: ["exam-results", "overview"], queryFn: () => endpoints.results.list({ page: 1, pageSize: 1 }) });
  const invigilators = useQuery({ queryKey: ["invigilators", "overview"], queryFn: () => endpoints.invigilators.list({ page: 1, pageSize: 1 }) });

  return (
    <div className="page">
      <PageHeader
        eyebrow="Module 3"
        title="Examination Management"
        description="Schedule exams, enter students, record results and grades, and assign invigilators."
        actions={<Link to="/examinations/exams?new=1"><Button icon={Plus}>New exam</Button></Link>}
      />

      <div className="stat-grid" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
        <StatCard label="Exams" value={formatNumber(exams.data?.meta?.total ?? 0)} icon={CalendarDays} tone="warning" to="/examinations/exams" />
        <StatCard label="Exam Entries" value={formatNumber(entries.data?.meta?.total ?? 0)} icon={ClipboardList} tone="primary" to="/examinations/entries" />
        <StatCard label="Results" value={formatNumber(results.data?.meta?.total ?? 0)} icon={ClipboardCheck} tone="success" to="/examinations/results" />
        <StatCard label="Invigilators" value={formatNumber(invigilators.data?.meta?.total ?? 0)} icon={ShieldCheck} tone="info" to="/examinations/invigilators" />
      </div>

      <div className="module-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
        <Link to="/examinations/exams" className="module-card"><div className="module-card-icon"><CalendarDays size={20} /></div><p className="module-card-title">Exams</p><p className="module-card-description">Create exams, manage entries, assign invigilators, and allocate rooms.</p><span className="module-card-link">Open exams <ArrowRight size={14} /></span></Link>
        <Link to="/examinations/entries" className="module-card"><div className="module-card-icon"><ClipboardList size={20} /></div><p className="module-card-title">Exam Entries</p><p className="module-card-description">Enter students for exams and track which entries have results.</p><span className="module-card-link">Open entries <ArrowRight size={14} /></span></Link>
        <Link to="/examinations/results" className="module-card"><div className="module-card-icon"><ClipboardCheck size={20} /></div><p className="module-card-title">Exam Results</p><p className="module-card-description">Record and update scores; grades and academic records are generated automatically.</p><span className="module-card-link">Open results <ArrowRight size={14} /></span></Link>
        <Link to="/examinations/invigilators" className="module-card"><div className="module-card-icon"><ShieldCheck size={20} /></div><p className="module-card-title">Invigilators</p><p className="module-card-description">Maintain invigilators and their exam assignments.</p><span className="module-card-link">Open invigilators <ArrowRight size={14} /></span></Link>
      </div>

      <Card title="Recent exams" description="Latest exams by ID." actions={<Link to="/examinations/exams" className="module-card-link">View all <ArrowRight size={14} /></Link>}>
        <DataTable
          rows={exams.data?.data ?? []}
          emptyTitle="No exams yet"
          emptyDescription="Create an exam to start the examination workflow."
          columns={[
            { key: "exam_id", header: "ID", render: (r) => `#${r.exam_id}` },
            { key: "course_title", header: "Course", render: (r) => <Link className="table-link" to={`/examinations/exams/${r.exam_id}`}>{r.course_title}</Link> },
            { key: "exam_date", header: "Exam date", render: (r) => formatDate(r.exam_date) },
            { key: "entry_count", header: "Entries" },
            { key: "result_count", header: "Results" },
            { key: "invigilator_count", header: "Invigilators" },
            { key: "room_count", header: "Rooms" },
          ]}
        />
      </Card>
    </div>
  );
}
