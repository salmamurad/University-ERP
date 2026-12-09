import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Eye } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { qk } from "../../api/queryKeys.js";
import { useDebounce } from "../../hooks/useDebounce.js";
import { Card, DataTable, ErrorState, InfoBanner, PageHeader, Pagination, SearchBar, Select, StatusBadge, GradeBadge } from "../../components/ui.jsx";
import { EntitySelect } from "../../components/forms.jsx";
import { GRADE_OPTIONS } from "../../utils/constants.js";
import { formatDate } from "../../utils/format.js";

export default function AcademicRecordsPage() {
  const [searchInput, setSearchInput] = useState("");
  const search = useDebounce(searchInput, 300);
  const [studentId, setStudentId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [grade, setGrade] = useState("");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("record_id");
  const [sortDir, setSortDir] = useState("desc");

  useEffect(() => { setPage(1); }, [search, studentId, courseId, grade]);

  const params = useMemo(() => ({ page, pageSize: 10, search, student_id: studentId || undefined, course_id: courseId || undefined, grade: grade || undefined, sortBy, sortDir }), [page, search, studentId, courseId, grade, sortBy, sortDir]);
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: qk.academicRecords(params), queryFn: () => endpoints.academicRecords.list(params) });

  const rows = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className="page">
      <PageHeader eyebrow="Student Management" title="Academic Records" description="Academic records are generated automatically when exam results are recorded." />

      <InfoBanner tone="info" title="Read-only records">
        Academic records are created and updated through <Link className="link" to="/examinations/results">Exam Results</Link>. This page provides a consolidated view for verification.
      </InfoBanner>

      <Card>
        <div className="filter-bar">
          <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search student or course..." />
          <div style={{ minWidth: 230 }}><EntitySelect label="Student" value={studentId} onChange={(v) => setStudentId(v ? String(v) : "")} queryKey={["students", "options"]} queryFn={() => endpoints.students.list({ page: 1, pageSize: 100, sortBy: "name", sortDir: "asc" })} getOption={(s) => ({ value: s.student_id, label: s.name })} placeholder="All students" /></div>
          <div style={{ minWidth: 230 }}><EntitySelect label="Course" value={courseId} onChange={(v) => setCourseId(v ? String(v) : "")} queryKey={["courses", "options"]} queryFn={() => endpoints.courses.list({ page: 1, pageSize: 100, sortBy: "title", sortDir: "asc" })} getOption={(c) => ({ value: c.course_id, label: c.title })} placeholder="All courses" /></div>
          <div style={{ minWidth: 150 }}>
            <label className="field-label" style={{ display: "block", marginBottom: 6 }}>Final grade</label>
            <Select value={grade} onChange={(e) => setGrade(e.target.value)}>
              <option value="">All grades</option>
              {GRADE_OPTIONS.map((g) => <option key={g} value={g}>{g}</option>)}
            </Select>
          </div>
        </div>
        {isError ? <div style={{ padding: 20 }}><ErrorState message={error.message} onRetry={refetch} /></div> : (
          <>
            <DataTable
              loading={isLoading} rows={rows} sortBy={sortBy} sortDir={sortDir} onSort={(key) => { if (sortBy === key) setSortDir((d) => d === "asc" ? "desc" : "asc"); else { setSortBy(key); setSortDir("asc"); } }}
              emptyTitle="No academic records" emptyDescription="Record an exam result to generate academic records."
              columns={[
                { key: "record_id", header: "Record", sortKey: "record_id", render: (r) => <Link className="table-link" to={`/academic-records/${r.record_id}`}>#{r.record_id}</Link> },
                { key: "student_name", header: "Student", render: (r) => <Link className="table-link" to={`/students/${r.student_id}`}>{r.student_name}</Link> },
                { key: "course_title", header: "Course", render: (r) => <Link className="table-link" to={`/courses/${r.course_id}`}>{r.course_title}</Link> },
                { key: "exam_date", header: "Exam date", render: (r) => formatDate(r.exam_date) },
                { key: "score", header: "Score", sortKey: "score", render: (r) => r.score },
                { key: "final_grade", header: "Final grade", sortKey: "final_grade", render: (r) => <GradeBadge grade={r.final_grade} /> },
                { key: "consistency", header: "Consistency", render: (r) => r.student_matches_result ? <StatusBadge status="Available" /> : <StatusBadge status="Rejected" /> },
                { key: "actions", header: "Actions", align: "right", render: (r) => <Link to={`/academic-records/${r.record_id}`} className="icon-btn" title="View" aria-label="View"><Eye size={16} /></Link> },
              ]}
            />
            <Pagination page={meta?.page || 1} totalPages={meta?.totalPages || 0} total={meta?.total || 0} pageSize={meta?.pageSize || 10} onPageChange={setPage} />
          </>
        )}
      </Card>
    </div>
  );
}
