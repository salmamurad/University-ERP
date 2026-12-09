import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { qk } from "../../api/queryKeys.js";
import { useDebounce } from "../../hooks/useDebounce.js";
import { useToast } from "../../components/Toast.jsx";
import { Button, Card, ConfirmDialog, DataTable, ErrorState, Field, IconButton, PageHeader, Pagination, SearchBar } from "../../components/ui.jsx";
import { EntitySelect, FormModal } from "../../components/forms.jsx";

export default function RegistrationsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState("");
  const search = useDebounce(searchInput, 300);
  const [studentId, setStudentId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("reg_id");
  const [sortDir, setSortDir] = useState("desc");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ student_id: "", course_id: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    if (searchParams.get("new") === "1") { setModalOpen(true); searchParams.delete("new"); setSearchParams(searchParams, { replace: true }); }
  }, [searchParams, setSearchParams]);
  useEffect(() => { setPage(1); }, [search, studentId, courseId]);

  const params = useMemo(() => ({ page, pageSize: 10, search, student_id: studentId || undefined, course_id: courseId || undefined, sortBy, sortDir }), [page, search, studentId, courseId, sortBy, sortDir]);
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: qk.registrations(params), queryFn: () => endpoints.registrations.list(params) });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["course-registrations"] });
    queryClient.invalidateQueries({ queryKey: ["students"] });
    queryClient.invalidateQueries({ queryKey: ["student"] });
    queryClient.invalidateQueries({ queryKey: ["courses"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const createMutation = useMutation({
    mutationFn: (payload) => endpoints.registrations.create(payload),
    onSuccess: () => { toast.success("Student registered in course."); setModalOpen(false); setForm({ student_id: "", course_id: "" }); setFieldErrors({}); setFormError(""); invalidate(); },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => endpoints.registrations.remove(id),
    onSuccess: () => { toast.success("Registration removed."); setDeleteTarget(null); invalidate(); },
    onError: (err) => toast.error(err.message),
  });

  const onSubmit = (e) => {
    e.preventDefault();
    const errors = {};
    if (!form.student_id) errors.student_id = "Select a student.";
    if (!form.course_id) errors.course_id = "Select a course.";
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    createMutation.mutate({ student_id: Number(form.student_id), course_id: Number(form.course_id) });
  };
  const handleSort = (key) => { if (sortBy === key) setSortDir((d) => d === "asc" ? "desc" : "asc"); else { setSortBy(key); setSortDir("asc"); } };

  const rows = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className="page">
      <PageHeader eyebrow="Student Management" title="Course Registrations" description="Register students in courses. Duplicate registrations are blocked automatically." actions={<Button icon={Plus} onClick={() => { setForm({ student_id: "", course_id: "" }); setFormError(""); setFieldErrors({}); setModalOpen(true); }}>New registration</Button>} />
      <Card>
        <div className="filter-bar">
          <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search student or course..." />
          <div style={{ minWidth: 240 }}><EntitySelect label="Student" value={studentId} onChange={(v) => setStudentId(v ? String(v) : "")} queryKey={["students", "options"]} queryFn={() => endpoints.students.list({ page: 1, pageSize: 100, sortBy: "name", sortDir: "asc" })} getOption={(s) => ({ value: s.student_id, label: `#${s.student_id} — ${s.name}` })} placeholder="All students" /></div>
          <div style={{ minWidth: 240 }}><EntitySelect label="Course" value={courseId} onChange={(v) => setCourseId(v ? String(v) : "")} queryKey={["courses", "options"]} queryFn={() => endpoints.courses.list({ page: 1, pageSize: 100, sortBy: "title", sortDir: "asc" })} getOption={(c) => ({ value: c.course_id, label: c.title })} placeholder="All courses" /></div>
        </div>
        {isError ? <div style={{ padding: 20 }}><ErrorState message={error.message} onRetry={refetch} /></div> : (
          <>
            <DataTable
              loading={isLoading} rows={rows} sortBy={sortBy} sortDir={sortDir} onSort={handleSort}
              emptyTitle="No course registrations" emptyDescription="Register a student in a course to start building their academic path."
              columns={[
                { key: "reg_id", header: "ID", sortKey: "reg_id", render: (r) => `#${r.reg_id}` },
                { key: "student_name", header: "Student", render: (r) => <Link className="table-link" to={`/students/${r.student_id}`}>{r.student_name}</Link> },
                { key: "course_title", header: "Course", render: (r) => <Link className="table-link" to={`/courses/${r.course_id}`}>{r.course_title}</Link> },
                { key: "credits", header: "Credits" },
                { key: "actions", header: "Actions", align: "right", render: (r) => <IconButton label="Remove registration" icon={Trash2} className="danger" onClick={() => setDeleteTarget(r)} /> },
              ]}
            />
            <Pagination page={meta?.page || 1} totalPages={meta?.totalPages || 0} total={meta?.total || 0} pageSize={meta?.pageSize || 10} onPageChange={setPage} />
          </>
        )}
      </Card>

      <FormModal open={modalOpen} onClose={() => setModalOpen(false)} title="New course registration" submitLabel="Register student" submitting={createMutation.isPending} error={formError} onSubmit={onSubmit}>
        <EntitySelect label="Student" required error={fieldErrors.student_id} value={form.student_id} onChange={(v) => setForm((f) => ({ ...f, student_id: v }))} queryKey={["students", "options"]} queryFn={() => endpoints.students.list({ page: 1, pageSize: 100, sortBy: "name", sortDir: "asc" })} getOption={(s) => ({ value: s.student_id, label: `#${s.student_id} — ${s.name}` })} placeholder="Select a student" />
        <EntitySelect label="Course" required error={fieldErrors.course_id} value={form.course_id} onChange={(v) => setForm((f) => ({ ...f, course_id: v }))} queryKey={["courses", "options"]} queryFn={() => endpoints.courses.list({ page: 1, pageSize: 100, sortBy: "title", sortDir: "asc" })} getOption={(c) => ({ value: c.course_id, label: `${c.title} — ${c.credits} credits` })} placeholder="Select a course" />
      </FormModal>

      <ConfirmDialog open={!!deleteTarget} title="Remove registration" message={deleteTarget ? `Remove ${deleteTarget.student_name} from "${deleteTarget.course_title}"?` : ""} loading={deleteMutation.isPending} onCancel={() => setDeleteTarget(null)} onConfirm={() => deleteMutation.mutate(deleteTarget.reg_id)} />
    </div>
  );
}
