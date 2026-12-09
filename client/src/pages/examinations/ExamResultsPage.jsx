import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { qk } from "../../api/queryKeys.js";
import { useDebounce } from "../../hooks/useDebounce.js";
import { useToast } from "../../components/Toast.jsx";
import { Button, Card, ConfirmDialog, DataTable, ErrorState, Field, GradeBadge, IconButton, Input, PageHeader, Pagination, SearchBar } from "../../components/ui.jsx";
import { EntitySelect, FormModal } from "../../components/forms.jsx";
import { formatDate } from "../../utils/format.js";

export default function ExamResultsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchInput, setSearchInput] = useState("");
  const search = useDebounce(searchInput, 300);
  const [examId, setExamId] = useState(searchParams.get("exam_id") || "");
  const [studentId, setStudentId] = useState(searchParams.get("student_id") || "");
  const [minScore, setMinScore] = useState("");
  const [maxScore, setMaxScore] = useState("");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("result_id");
  const [sortDir, setSortDir] = useState("desc");

  const [createOpen, setCreateOpen] = useState(false);
  const [entryId, setEntryId] = useState("");
  const [scoreValue, setScoreValue] = useState("");

  const [editTarget, setEditTarget] = useState(null);
  const [editScore, setEditScore] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    const e = searchParams.get("exam_id") || "";
    const s = searchParams.get("student_id") || "";
    setExamId(e);
    setStudentId(s);
    if (searchParams.get("new") === "1") { setCreateOpen(true); searchParams.delete("new"); setSearchParams(searchParams, { replace: true }); }
  }, [searchParams, setSearchParams]);
  useEffect(() => { setPage(1); }, [search, examId, studentId, minScore, maxScore]);

  const params = useMemo(() => ({ page, pageSize: 10, search, exam_id: examId || undefined, student_id: studentId || undefined, min_score: minScore || undefined, max_score: maxScore || undefined, sortBy, sortDir }), [page, search, examId, studentId, minScore, maxScore, sortBy, sortDir]);
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: qk.results(params), queryFn: () => endpoints.results.list(params) });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["exam-results"] });
    queryClient.invalidateQueries({ queryKey: ["exam-entries"] });
    queryClient.invalidateQueries({ queryKey: ["exam"] });
    queryClient.invalidateQueries({ queryKey: ["exams"] });
    queryClient.invalidateQueries({ queryKey: ["academic-records"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const createMutation = useMutation({
    mutationFn: () => endpoints.results.create({ entry_id: Number(entryId), score: Number(scoreValue) }),
    onSuccess: () => { toast.success("Result recorded and academic record generated."); setCreateOpen(false); setEntryId(""); setScoreValue(""); setFormError(""); setFieldErrors({}); invalidate(); },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const updateMutation = useMutation({
    mutationFn: () => endpoints.results.update(editTarget.result_id, { score: Number(editScore) }),
    onSuccess: () => { toast.success("Result updated and grade recalculated."); setEditTarget(null); setEditScore(""); setFormError(""); setFieldErrors({}); invalidate(); },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => endpoints.results.remove(id),
    onSuccess: () => { toast.success("Result and academic record deleted."); setDeleteTarget(null); invalidate(); },
    onError: (err) => toast.error(err.message),
  });

  const validateScore = () => {
    const n = Number(scoreValue);
    if (scoreValue === "" || Number.isNaN(n) || n < 0 || n > 100) { setFieldErrors({ score: "Score must be between 0 and 100." }); return false; }
    setFieldErrors({});
    return true;
  };
  const validateEditScore = () => {
    const n = Number(editScore);
    if (editScore === "" || Number.isNaN(n) || n < 0 || n > 100) { setFieldErrors({ score: "Score must be between 0 and 100." }); return false; }
    setFieldErrors({});
    return true;
  };
  const handleSort = (key) => { if (sortBy === key) setSortDir((d) => d === "asc" ? "desc" : "asc"); else { setSortBy(key); setSortDir("asc"); } };

  const rows = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className="page">
      <PageHeader eyebrow="Examination Management" title="Exam Results" description="Record and update scores. Final grades and academic records are generated automatically." actions={<Button icon={Plus} onClick={() => { setEntryId(""); setScoreValue(""); setFormError(""); setFieldErrors({}); setCreateOpen(true); }}>Record result</Button>} />
      <Card>
        <div className="filter-bar">
          <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search student or course..." />
          <div style={{ minWidth: 250 }}><EntitySelect label="Exam" value={examId} onChange={(v) => { const s = v ? String(v) : ""; setExamId(s); const next = new URLSearchParams(searchParams); if (s) next.set("exam_id", s); else next.delete("exam_id"); setSearchParams(next, { replace: true }); }} queryKey={["exams", "options"]} queryFn={() => endpoints.exams.list({ page: 1, pageSize: 100, sortBy: "exam_date", sortDir: "desc" })} getOption={(e) => ({ value: e.exam_id, label: `#${e.exam_id} — ${e.course_title}` })} placeholder="All exams" /></div>
          <div style={{ minWidth: 220 }}><EntitySelect label="Student" value={studentId} onChange={(v) => { const s = v ? String(v) : ""; setStudentId(s); const next = new URLSearchParams(searchParams); if (s) next.set("student_id", s); else next.delete("student_id"); setSearchParams(next, { replace: true }); }} queryKey={["students", "options"]} queryFn={() => endpoints.students.list({ page: 1, pageSize: 100, sortBy: "name", sortDir: "asc" })} getOption={(s) => ({ value: s.student_id, label: s.name })} placeholder="All students" /></div>
          <Field label="Min score"><Input type="number" min="0" max="100" value={minScore} onChange={(e) => setMinScore(e.target.value)} placeholder="0" style={{ width: 110 }} /></Field>
          <Field label="Max score"><Input type="number" min="0" max="100" value={maxScore} onChange={(e) => setMaxScore(e.target.value)} placeholder="100" style={{ width: 110 }} /></Field>
        </div>
        {isError ? <div style={{ padding: 20 }}><ErrorState message={error.message} onRetry={refetch} /></div> : (
          <>
            <DataTable
              loading={isLoading} rows={rows} sortBy={sortBy} sortDir={sortDir} onSort={handleSort}
              emptyTitle="No exam results" emptyDescription="Record a result for an exam entry."
              columns={[
                { key: "result_id", header: "Result", sortKey: "result_id", render: (r) => `#${r.result_id}` },
                { key: "student_name", header: "Student", render: (r) => <Link className="table-link" to={`/students/${r.student_id}`}>{r.student_name}</Link> },
                { key: "exam", header: "Exam", render: (r) => <Link className="table-link" to={`/examinations/exams/${r.exam_id}`}>#{r.exam_id} — {r.course_title}</Link> },
                { key: "exam_date", header: "Exam date", render: (r) => formatDate(r.exam_date) },
                { key: "score", header: "Score", sortKey: "score", render: (r) => r.score },
                { key: "final_grade", header: "Grade", render: (r) => <GradeBadge grade={r.final_grade} /> },
                { key: "record", header: "Academic record", render: (r) => r.record_id ? <Link className="table-link" to={`/academic-records/${r.record_id}`}>#{r.record_id}</Link> : <span className="muted">—</span> },
                { key: "actions", header: "Actions", align: "right", render: (r) => (
                  <div className="table-actions">
                    {r.record_id ? <Link to={`/academic-records/${r.record_id}`} className="icon-btn" title="Academic record" aria-label="Academic record"><Eye size={16} /></Link> : null}
                    <IconButton label="Edit result" icon={Pencil} onClick={() => { setEditTarget(r); setEditScore(String(r.score)); setFormError(""); setFieldErrors({}); }} />
                    <IconButton label="Delete result" icon={Trash2} className="danger" onClick={() => setDeleteTarget(r)} />
                  </div>
                ) },
              ]}
            />
            <Pagination page={meta?.page || 1} totalPages={meta?.totalPages || 0} total={meta?.total || 0} pageSize={meta?.pageSize || 10} onPageChange={setPage} />
          </>
        )}
      </Card>

      <FormModal open={createOpen} onClose={() => setCreateOpen(false)} title="Record result" description="Only exam entries without a recorded result are available." submitLabel="Record result" submitting={createMutation.isPending} error={formError} onSubmit={(e) => { e.preventDefault(); if (!entryId) { setFieldErrors({ entry_id: "Select an exam entry." }); return; } if (!validateScore()) return; createMutation.mutate(); }}>
        <EntitySelect label="Exam entry" required error={fieldErrors.entry_id || fieldErrors.entry} value={entryId} onChange={setEntryId} queryKey={["exam-entries", "options", "no-result"]} queryFn={() => endpoints.entries.list({ page: 1, pageSize: 100, hasResult: "false", sortBy: "entry_id", sortDir: "desc" })} getOption={(r) => ({ value: r.entry_id, label: `#${r.entry_id} — ${r.student_name} — ${r.course_title} (${formatDate(r.exam_date)})` })} placeholder="Select an exam entry" />
        <Field label="Score" required error={fieldErrors.score} hint="Grade is calculated automatically: A ≥ 90, B ≥ 80, C ≥ 70, D ≥ 60, F below 60.">
          <Input type="number" min="0" max="100" step="0.01" value={scoreValue} onChange={(e) => setScoreValue(e.target.value)} />
        </Field>
      </FormModal>

      <FormModal open={!!editTarget} onClose={() => setEditTarget(null)} title="Edit result" description={editTarget ? `${editTarget.student_name} — ${editTarget.course_title}` : ""} submitLabel="Save score" submitting={updateMutation.isPending} error={formError} onSubmit={(e) => { e.preventDefault(); if (!validateEditScore()) return; updateMutation.mutate(); }}>
        <Field label="Score" required error={fieldErrors.score}>
          <Input type="number" min="0" max="100" step="0.01" value={editScore} onChange={(e) => setEditScore(e.target.value)} />
        </Field>
      </FormModal>

      <ConfirmDialog open={!!deleteTarget} title="Delete result" message={deleteTarget ? `Delete the result for ${deleteTarget.student_name}? The linked academic record will also be deleted.` : ""} loading={deleteMutation.isPending} onCancel={() => setDeleteTarget(null)} onConfirm={() => deleteMutation.mutate(deleteTarget.result_id)} />
    </div>
  );
}
