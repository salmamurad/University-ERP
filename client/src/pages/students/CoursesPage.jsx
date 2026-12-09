import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { qk } from "../../api/queryKeys.js";
import { useDebounce } from "../../hooks/useDebounce.js";
import { useToast } from "../../components/Toast.jsx";
import { Button, Card, ConfirmDialog, DataTable, ErrorState, Field, IconButton, Input, PageHeader, Pagination, SearchBar } from "../../components/ui.jsx";
import { FormModal } from "../../components/forms.jsx";

const emptyForm = { title: "", credits: 3 };

export default function CoursesPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState("");
  const search = useDebounce(searchInput, 300);
  const [minCredits, setMinCredits] = useState("");
  const [maxCredits, setMaxCredits] = useState("");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("course_id");
  const [sortDir, setSortDir] = useState("desc");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    if (searchParams.get("new") === "1") { setEditing(null); setForm(emptyForm); setModalOpen(true); searchParams.delete("new"); setSearchParams(searchParams, { replace: true }); }
  }, [searchParams, setSearchParams]);
  useEffect(() => { setPage(1); }, [search, minCredits, maxCredits]);

  const params = useMemo(() => ({ page, pageSize: 10, search, min_credits: minCredits || undefined, max_credits: maxCredits || undefined, sortBy, sortDir }), [page, search, minCredits, maxCredits, sortBy, sortDir]);
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: qk.courses(params), queryFn: () => endpoints.courses.list(params) });

  const invalidate = () => { queryClient.invalidateQueries({ queryKey: ["courses"] }); queryClient.invalidateQueries({ queryKey: ["dashboard"] }); };

  const saveMutation = useMutation({
    mutationFn: (payload) => editing ? endpoints.courses.update(editing.course_id, payload) : endpoints.courses.create(payload),
    onSuccess: () => { toast.success(editing ? "Course updated." : "Course created."); setModalOpen(false); setEditing(null); setForm(emptyForm); setFieldErrors({}); setFormError(""); invalidate(); },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => endpoints.courses.remove(id),
    onSuccess: () => { toast.success("Course deleted."); setDeleteTarget(null); invalidate(); },
    onError: (err) => toast.error(err.message),
  });

  const openEdit = (row) => { setEditing(row); setForm({ title: row.title || "", credits: row.credits ?? 3 }); setFormError(""); setFieldErrors({}); setModalOpen(true); };
  const onSubmit = (e) => {
    e.preventDefault();
    const errors = {};
    if (!form.title.trim()) errors.title = "Course title is required.";
    if (!form.credits || Number(form.credits) < 1) errors.credits = "Credits must be at least 1.";
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    saveMutation.mutate({ title: form.title.trim(), credits: Number(form.credits) });
  };
  const handleSort = (key) => { if (sortBy === key) setSortDir((d) => d === "asc" ? "desc" : "asc"); else { setSortBy(key); setSortDir("asc"); } };

  const rows = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className="page">
      <PageHeader eyebrow="Student Management" title="Courses" description="Define courses, credit values, and related registrations and exams." actions={<Button icon={Plus} onClick={() => { setEditing(null); setForm(emptyForm); setFormError(""); setFieldErrors({}); setModalOpen(true); }}>New course</Button>} />
      <Card>
        <div className="filter-bar">
          <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search course title..." />
          <Field label="Min credits"><Input type="number" min="1" value={minCredits} onChange={(e) => setMinCredits(e.target.value)} placeholder="Min" style={{ width: 120 }} /></Field>
          <Field label="Max credits"><Input type="number" min="1" value={maxCredits} onChange={(e) => setMaxCredits(e.target.value)} placeholder="Max" style={{ width: 120 }} /></Field>
        </div>
        {isError ? <div style={{ padding: 20 }}><ErrorState message={error.message} onRetry={refetch} /></div> : (
          <>
            <DataTable
              loading={isLoading} rows={rows} sortBy={sortBy} sortDir={sortDir} onSort={handleSort}
              emptyTitle="No courses found" emptyDescription="Create a course to begin registering students."
              columns={[
                { key: "course_id", header: "ID", sortKey: "course_id", render: (r) => `#${r.course_id}` },
                { key: "title", header: "Course title", sortKey: "title", render: (r) => <Link className="table-link" to={`/courses/${r.course_id}`}>{r.title}</Link> },
                { key: "credits", header: "Credits", sortKey: "credits" },
                { key: "registration_count", header: "Registrations" },
                { key: "exam_count", header: "Exams" },
                { key: "actions", header: "Actions", align: "right", render: (r) => (
                  <div className="table-actions">
                    <Link to={`/courses/${r.course_id}`} className="icon-btn" title="View" aria-label="View"><Eye size={16} /></Link>
                    <IconButton label="Edit" icon={Pencil} onClick={() => openEdit(r)} />
                    <IconButton label="Delete" icon={Trash2} className="danger" onClick={() => setDeleteTarget(r)} />
                  </div>
                )},
              ]}
            />
            <Pagination page={meta?.page || 1} totalPages={meta?.totalPages || 0} total={meta?.total || 0} pageSize={meta?.pageSize || 10} onPageChange={setPage} />
          </>
        )}
      </Card>

      <FormModal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit course" : "New course"} onSubmit={onSubmit} submitting={saveMutation.isPending} error={formError} submitLabel={editing ? "Save changes" : "Create course"}>
        <Field label="Course title" required error={fieldErrors.title}><Input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} maxLength={100} placeholder="e.g. Data Structures" /></Field>
        <Field label="Credits" required error={fieldErrors.credits} hint="Whole number between 1 and 30."><Input type="number" min="1" max="30" value={form.credits} onChange={(e) => setForm((f) => ({ ...f, credits: e.target.value }))} /></Field>
      </FormModal>

      <ConfirmDialog open={!!deleteTarget} title="Delete course" message={deleteTarget ? `Delete "${deleteTarget.title}"? This is blocked if the course has registrations or exams.` : ""} loading={deleteMutation.isPending} onCancel={() => setDeleteTarget(null)} onConfirm={() => deleteMutation.mutate(deleteTarget.course_id)} />
    </div>
  );
}
