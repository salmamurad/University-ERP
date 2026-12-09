import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { qk } from "../../api/queryKeys.js";
import { useDebounce } from "../../hooks/useDebounce.js";
import { useToast } from "../../components/Toast.jsx";
import { Button, Card, ConfirmDialog, DataTable, ErrorState, Field, GradeBadge, IconButton, PageHeader, Pagination, SearchBar, Select } from "../../components/ui.jsx";
import { EntitySelect, FormModal } from "../../components/forms.jsx";
import { formatDate } from "../../utils/format.js";

export default function ExamEntriesPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchInput, setSearchInput] = useState("");
  const search = useDebounce(searchInput, 300);
  const [examId, setExamId] = useState(searchParams.get("exam_id") || "");
  const [studentId, setStudentId] = useState("");
  const [hasResult, setHasResult] = useState("");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("entry_id");
  const [sortDir, setSortDir] = useState("desc");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ exam_id: searchParams.get("exam_id") || "", student_id: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    const q = searchParams.get("exam_id") || "";
    setExamId(q);
    if (searchParams.get("new") === "1") { setModalOpen(true); setForm((f) => ({ ...f, exam_id: q })); searchParams.delete("new"); setSearchParams(searchParams, { replace: true }); }
  }, [searchParams, setSearchParams]);
  useEffect(() => { setPage(1); }, [search, examId, studentId, hasResult]);

  const params = useMemo(() => ({ page, pageSize: 10, search, exam_id: examId || undefined, student_id: studentId || undefined, hasResult: hasResult || undefined, sortBy, sortDir }), [page, search, examId, studentId, hasResult, sortBy, sortDir]);
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: qk.entries(params), queryFn: () => endpoints.entries.list(params) });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["exam-entries"] });
    queryClient.invalidateQueries({ queryKey: ["exams"] });
    queryClient.invalidateQueries({ queryKey: ["exam"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const createMutation = useMutation({
    mutationFn: (payload) => endpoints.entries.create(payload),
    onSuccess: (response) => {
      toast.success("Exam entry created.");
      if (response.warning) toast.warning(response.warning);
      setModalOpen(false); setForm({ exam_id: examId || "", student_id: "" }); setFieldErrors({}); setFormError(""); invalidate();
    },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => endpoints.entries.remove(id),
    onSuccess: () => { toast.success("Exam entry removed."); setDeleteTarget(null); invalidate(); },
    onError: (err) => toast.error(err.message),
  });

  const onSubmit = (e) => {
    e.preventDefault();
    const errors = {};
    if (!form.exam_id) errors.exam_id = "Select an exam.";
    if (!form.student_id) errors.student_id = "Select a student.";
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    createMutation.mutate({ exam_id: Number(form.exam_id), student_id: Number(form.student_id) });
  };
  const handleSort = (key) => { if (sortBy === key) setSortDir((d) => d === "asc" ? "desc" : "asc"); else { setSortBy(key); setSortDir("asc"); } };

  const rows = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className="page">
      <PageHeader eyebrow="Examination Management" title="Exam Entries" description="Students entered for each exam. Add or remove entries and track whether a result has been recorded." actions={<Button icon={Plus} onClick={() => { setForm({ exam_id: examId || "", student_id: "" }); setFormError(""); setFieldErrors({}); setModalOpen(true); }}>New entry</Button>} />
      <Card>
        <div className="filter-bar">
          <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search student or course..." />
          <div style={{ minWidth: 260 }}><EntitySelect label="Exam" value={examId} onChange={(v) => { const s = v ? String(v) : ""; setExamId(s); const next = new URLSearchParams(searchParams); if (s) next.set("exam_id", s); else next.delete("exam_id"); setSearchParams(next, { replace: true }); }} queryKey={["exams", "options"]} queryFn={() => endpoints.exams.list({ page: 1, pageSize: 100, sortBy: "exam_date", sortDir: "desc" })} getOption={(e) => ({ value: e.exam_id, label: `#${e.exam_id} — ${e.course_title} — ${formatDate(e.exam_date)}` })} placeholder="All exams" /></div>
          <div style={{ minWidth: 230 }}><EntitySelect label="Student" value={studentId} onChange={(v) => setStudentId(v ? String(v) : "")} queryKey={["students", "options"]} queryFn={() => endpoints.students.list({ page: 1, pageSize: 100, sortBy: "name", sortDir: "asc" })} getOption={(s) => ({ value: s.student_id, label: `#${s.student_id} — ${s.name}` })} placeholder="All students" /></div>
          <Field label="Result">
            <Select value={hasResult} onChange={(e) => setHasResult(e.target.value)}>
              <option value="">All entries</option>
              <option value="true">Has result</option>
              <option value="false">No result yet</option>
            </Select>
          </Field>
        </div>
        {isError ? <div style={{ padding: 20 }}><ErrorState message={error.message} onRetry={refetch} /></div> : (
          <>
            <DataTable
              loading={isLoading} rows={rows} sortBy={sortBy} sortDir={sortDir} onSort={handleSort}
              emptyTitle="No exam entries" emptyDescription="Add students to an exam to record their results."
              columns={[
                { key: "entry_id", header: "Entry", sortKey: "entry_id", render: (r) => `#${r.entry_id}` },
                { key: "student_name", header: "Student", sortKey: "student_id", render: (r) => <Link className="table-link" to={`/students/${r.student_id}`}>{r.student_name}</Link> },
                { key: "exam", header: "Exam", render: (r) => <Link className="table-link" to={`/examinations/exams/${r.exam_id}`}>#{r.exam_id} — {r.course_title}</Link> },
                { key: "exam_date", header: "Exam date", render: (r) => formatDate(r.exam_date) },
                { key: "score", header: "Score", render: (r) => r.result_id ? r.score : <span className="muted">Not recorded</span> },
                { key: "grade", header: "Grade", render: (r) => <GradeBadge grade={r.final_grade} /> },
                { key: "actions", header: "Actions", align: "right", render: (r) => (
                  <div className="table-actions">
                    <Link to={`/examinations/results?exam_id=${r.exam_id}&student_id=${r.student_id}`} className="btn btn-secondary btn-sm">Results</Link>
                    <IconButton label="Remove entry" icon={Trash2} className="danger" onClick={() => setDeleteTarget(r)} />
                  </div>
                ) },
              ]}
            />
            <Pagination page={meta?.page || 1} totalPages={meta?.totalPages || 0} total={meta?.total || 0} pageSize={meta?.pageSize || 10} onPageChange={setPage} />
          </>
        )}
      </Card>

      <FormModal open={modalOpen} onClose={() => setModalOpen(false)} title="New exam entry" description="A warning is shown if the student is not registered in the exam's course." submitLabel="Add entry" submitting={createMutation.isPending} error={formError} onSubmit={onSubmit}>
        <EntitySelect label="Exam" required error={fieldErrors.exam_id || fieldErrors.exam} value={form.exam_id} onChange={(v) => setForm((f) => ({ ...f, exam_id: v }))} queryKey={["exams", "options"]} queryFn={() => endpoints.exams.list({ page: 1, pageSize: 100, sortBy: "exam_date", sortDir: "desc" })} getOption={(e) => ({ value: e.exam_id, label: `#${e.exam_id} — ${e.course_title} — ${formatDate(e.exam_date)}` })} placeholder="Select an exam" />
        <EntitySelect label="Student" required error={fieldErrors.student_id || fieldErrors.student} value={form.student_id} onChange={(v) => setForm((f) => ({ ...f, student_id: v }))} queryKey={["students", "options"]} queryFn={() => endpoints.students.list({ page: 1, pageSize: 100, sortBy: "name", sortDir: "asc" })} getOption={(s) => ({ value: s.student_id, label: `#${s.student_id} — ${s.name}` })} placeholder="Select a student" />
      </FormModal>

      <ConfirmDialog open={!!deleteTarget} title="Remove exam entry" message={deleteTarget ? `Remove ${deleteTarget.student_name} from exam #${deleteTarget.exam_id}? Entries with a recorded result must have the result deleted first.` : ""} loading={deleteMutation.isPending} onCancel={() => setDeleteTarget(null)} onConfirm={() => deleteMutation.mutate(deleteTarget.entry_id)} />
    </div>
  );
}
