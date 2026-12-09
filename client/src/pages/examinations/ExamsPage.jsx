import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { qk } from "../../api/queryKeys.js";
import { useDebounce } from "../../hooks/useDebounce.js";
import { useToast } from "../../components/Toast.jsx";
import { Button, Card, ConfirmDialog, DataTable, ErrorState, Field, IconButton, Input, PageHeader, Pagination, SearchBar } from "../../components/ui.jsx";
import { EntitySelect, FormModal } from "../../components/forms.jsx";
import { formatDate } from "../../utils/format.js";

const emptyForm = { course_id: "", exam_date: "" };

export default function ExamsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState("");
  const search = useDebounce(searchInput, 300);
  const [courseId, setCourseId] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("exam_id");
  const [sortDir, setSortDir] = useState("desc");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    if (searchParams.get("new") === "1") {
      setEditing(null); setForm(emptyForm); setModalOpen(true);
      searchParams.delete("new"); setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);
  useEffect(() => { setPage(1); }, [search, courseId, dateFrom, dateTo]);

  const params = useMemo(() => ({ page, pageSize: 10, search, course_id: courseId || undefined, date_from: dateFrom || undefined, date_to: dateTo || undefined, sortBy, sortDir }), [page, search, courseId, dateFrom, dateTo, sortBy, sortDir]);
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: qk.exams(params), queryFn: () => endpoints.exams.list(params) });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["exams"] });
    queryClient.invalidateQueries({ queryKey: ["exam-entries"] });
    queryClient.invalidateQueries({ queryKey: ["exam-results"] });
    queryClient.invalidateQueries({ queryKey: ["course"] });
    queryClient.invalidateQueries({ queryKey: ["courses"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const saveMutation = useMutation({
    mutationFn: (payload) => editing ? endpoints.exams.update(editing.exam_id, payload) : endpoints.exams.create(payload),
    onSuccess: () => { toast.success(editing ? "Exam updated." : "Exam created."); setModalOpen(false); setEditing(null); setForm(emptyForm); setFieldErrors({}); setFormError(""); invalidate(); },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => endpoints.exams.remove(id),
    onSuccess: () => { toast.success("Exam deleted."); setDeleteTarget(null); invalidate(); },
    onError: (err) => toast.error(err.message),
  });

  const openEdit = (row) => { setEditing(row); setForm({ course_id: row.course_id, exam_date: row.exam_date ? String(row.exam_date).slice(0, 10) : "" }); setFormError(""); setFieldErrors({}); setModalOpen(true); };

  const onSubmit = (e) => {
    e.preventDefault();
    const errors = {};
    if (!form.course_id) errors.course_id = "Select a course.";
    if (!form.exam_date) errors.exam_date = "Exam date is required.";
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    saveMutation.mutate({ course_id: Number(form.course_id), exam_date: form.exam_date });
  };
  const handleSort = (key) => { if (sortBy === key) setSortDir((d) => d === "asc" ? "desc" : "asc"); else { setSortBy(key); setSortDir("asc"); } };

  const rows = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className="page">
      <PageHeader eyebrow="Examination Management" title="Exams" description="Schedule exams for courses, then manage entries, results, invigilators, and room allocations." actions={<Button icon={Plus} onClick={() => { setEditing(null); setForm(emptyForm); setFormError(""); setFieldErrors({}); setModalOpen(true); }}>New exam</Button>} />
      <Card>
        <div className="filter-bar">
          <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search course..." />
          <div style={{ minWidth: 230 }}><EntitySelect label="Course" value={courseId} onChange={(v) => setCourseId(v ? String(v) : "")} queryKey={["courses", "options"]} queryFn={() => endpoints.courses.list({ page: 1, pageSize: 100, sortBy: "title", sortDir: "asc" })} getOption={(c) => ({ value: c.course_id, label: c.title })} placeholder="All courses" /></div>
          <Field label="From"><Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} style={{ width: 160 }} /></Field>
          <Field label="To"><Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} style={{ width: 160 }} /></Field>
        </div>
        {isError ? <div style={{ padding: 20 }}><ErrorState message={error.message} onRetry={refetch} /></div> : (
          <>
            <DataTable
              loading={isLoading} rows={rows} sortBy={sortBy} sortDir={sortDir} onSort={handleSort}
              emptyTitle="No exams found" emptyDescription="Create an exam to start entering students."
              columns={[
                { key: "exam_id", header: "ID", sortKey: "exam_id", render: (r) => `#${r.exam_id}` },
                { key: "course_title", header: "Course", render: (r) => <Link className="table-link" to={`/examinations/exams/${r.exam_id}`}>{r.course_title}</Link> },
                { key: "credits", header: "Credits" },
                { key: "exam_date", header: "Exam date", sortKey: "exam_date", render: (r) => formatDate(r.exam_date) },
                { key: "entry_count", header: "Entries" },
                { key: "result_count", header: "Results" },
                { key: "invigilator_count", header: "Invigilators" },
                { key: "room_count", header: "Rooms" },
                { key: "actions", header: "Actions", align: "right", render: (r) => (
                  <div className="table-actions">
                    <Link to={`/examinations/exams/${r.exam_id}`} className="icon-btn" title="View" aria-label="View"><Eye size={16} /></Link>
                    <IconButton label="Edit" icon={Pencil} onClick={() => openEdit(r)} />
                    <IconButton label="Delete" icon={Trash2} className="danger" onClick={() => setDeleteTarget(r)} />
                  </div>
                ) },
              ]}
            />
            <Pagination page={meta?.page || 1} totalPages={meta?.totalPages || 0} total={meta?.total || 0} pageSize={meta?.pageSize || 10} onPageChange={setPage} />
          </>
        )}
      </Card>

      <FormModal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit exam" : "New exam"} description="An exam belongs to exactly one course." submitLabel={editing ? "Save changes" : "Create exam"} submitting={saveMutation.isPending} error={formError} onSubmit={onSubmit}>
        <EntitySelect label="Course" required error={fieldErrors.course_id} value={form.course_id} onChange={(v) => setForm((f) => ({ ...f, course_id: v }))} queryKey={["courses", "options"]} queryFn={() => endpoints.courses.list({ page: 1, pageSize: 100, sortBy: "title", sortDir: "asc" })} getOption={(c) => ({ value: c.course_id, label: `${c.title} — ${c.credits} credits` })} placeholder="Select a course" />
        <Field label="Exam date" required error={fieldErrors.exam_date}><Input type="date" value={form.exam_date} onChange={(e) => setForm((f) => ({ ...f, exam_date: e.target.value }))} /></Field>
      </FormModal>

      <ConfirmDialog open={!!deleteTarget} title="Delete exam" message={deleteTarget ? `Delete exam #${deleteTarget.exam_id} (${deleteTarget.course_title})? This is blocked while entries, invigilators, or room allocations exist.` : ""} loading={deleteMutation.isPending} onCancel={() => setDeleteTarget(null)} onConfirm={() => deleteMutation.mutate(deleteTarget.exam_id)} />
    </div>
  );
}
