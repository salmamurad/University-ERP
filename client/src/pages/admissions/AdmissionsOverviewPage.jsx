import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, FileText, UserCheck, UserPlus, Users } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { Card, DataTable, PageHeader, Spinner, StatCard, StatusBadge } from "../../components/ui.jsx";
import { formatNumber } from "../../utils/format.js";

export default function AdmissionsOverviewPage() {
  const apps = useQuery({ queryKey: ["applications", { page: 1, pageSize: 5, sortBy: "application_id", sortDir: "desc" }], queryFn: () => endpoints.applications.list({ page: 1, pageSize: 5, sortBy: "application_id", sortDir: "desc" }) });
  const approved = useQuery({ queryKey: ["applications", "count-approved"], queryFn: () => endpoints.applications.list({ page: 1, pageSize: 1, status: "Approved" }) });
  const docs = useQuery({ queryKey: ["admission-documents", "count"], queryFn: () => endpoints.documents.list({ page: 1, pageSize: 1 }) });
  const withStudent = useQuery({ queryKey: ["applications", "count-has-student"], queryFn: () => endpoints.applications.list({ page: 1, pageSize: 1, hasStudent: "true" }) });

  const loading = apps.isLoading;

  return (
    <div className="page">
      <PageHeader
        eyebrow="Module 1"
        title="Admissions"
        description="Receive applications, record documents, review status, and create student records for approved applicants."
        actions={<Link to="/admissions/applications?new=1"><button className="btn btn-primary" type="button">New application</button></Link>}
      />

      <div className="stat-grid" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
        <StatCard label="Total Applications" value={formatNumber(apps.data?.meta?.total ?? 0)} icon={UserPlus} tone="primary" to="/admissions/applications" />
        <StatCard label="Approved" value={formatNumber(approved.data?.meta?.total ?? 0)} icon={UserCheck} tone="success" to="/admissions/applications" hint="Ready for student creation" />
        <StatCard label="Documents" value={formatNumber(docs.data?.meta?.total ?? 0)} icon={FileText} tone="info" to="/admissions/documents" />
        <StatCard label="Students Created" value={formatNumber(withStudent.data?.meta?.total ?? 0)} icon={Users} tone="purple" to="/students/list" hint="From applications" />
      </div>

      <div className="module-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
        <Link to="/admissions/applications" className="module-card">
          <div className="module-card-icon"><UserPlus size={20} /></div>
          <p className="module-card-title">Applications</p>
          <p className="module-card-description">Create, review, approve/reject applications, and create students from approved applications.</p>
          <span className="module-card-link">Open applications <ArrowRight size={14} /></span>
        </Link>
        <Link to="/admissions/documents" className="module-card">
          <div className="module-card-icon"><FileText size={20} /></div>
          <p className="module-card-title">Admission Documents</p>
          <p className="module-card-description">Record and manage document types submitted with each application.</p>
          <span className="module-card-link">Open documents <ArrowRight size={14} /></span>
        </Link>
      </div>

      <Card title="Recent applications" description="Latest applications by ID." actions={<Link to="/admissions/applications" className="module-card-link">View all <ArrowRight size={14} /></Link>}>
        {loading ? <Spinner label="Loading..." /> : (
          <DataTable
            rows={apps.data?.data ?? []}
            emptyTitle="No applications yet"
            emptyDescription="New applications will appear here."
            columns={[
              { key: "application_id", header: "ID", render: (r) => `#${r.application_id}` },
              { key: "applicant_name", header: "Applicant", render: (r) => <Link className="table-link" to={`/admissions/applications/${r.application_id}`}>{r.applicant_name}</Link> },
              { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
              { key: "student", header: "Student", render: (r) => r.student_id ? <Link className="table-link" to={`/students/${r.student_id}`}>{r.student_name || `#${r.student_id}`}</Link> : <span className="muted">—</span> },
            ]}
          />
        )}
      </Card>
    </div>
  );
}
