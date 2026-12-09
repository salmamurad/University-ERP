import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { qk } from "../../api/queryKeys.js";
import { useDebounce } from "../../hooks/useDebounce.js";
import { useToast } from "../../components/Toast.jsx";
import { Button, Card, ConfirmDialog, DataTable, ErrorState, Field, IconButton, Input, PageHeader, Pagination, SearchBar, Select, StatusBadge } from "../../components/ui.jsx";
import { EntitySelect, FormModal } from "../../components/forms.jsx";
import { APPLICATION_STATUSES } from "../../utils/constants.js";

const emptyForm = { application_id: "", name: "" };

export default function StudentsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState("");
  const search = useDebounce(searchInput, 300);
  const [applicationStatus, setApplicationStatus] = useState("");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("student_id");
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
  useEffect(() => { setPage(1); }, [search, applicationStatus]);

  const params = useMemo(() => ({ page, pageSize: 10, search, application_status: applicationStatus || undefined, sortBy, sortDir }), [page, search, applicationStatus, sortBy, sortDir]);
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: qk.students(params), queryFn: () => endpoints.students.list(params) });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["students"] });
    queryClient.invalidateQueries({ queryKey: ["applications"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const saveMutation = useMutation({
    mutationFn: (payload) => editing ? endpoints.students.update(editing.student_id, payload) : endpoints.students.create(payload),
    onSuccess: () => { toast.success(editing ? "Student updated." : "Student created."); setModalOpen(false); setEditing(null); setForm(emptyForm); setFieldErrors({}); setFormError(""); invalidate(); },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => endpoints.students.remove(id),
    onSuccess: () => { toast.success("Student deleted."); setDeleteTarget(null); invalidate(); },
    onError: (err) => toast.error(err.message),
  });

  const openEdit = (row) => { setEditing(row); setForm({ application_id: row.application_id, name: row.name || "" }); setFormError(""); setFieldErrors({}); setModalOpen(true); };
  const onSubmit = (e) => {
    e.preventDefault();
    const errors = {};
    if (!form.application_id) errors.application_id = "Select an application.";
    if (!form.name.trim()) errors.name = "Student name is required.";
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    saveMutation.mutate({ application_id: Number(form.application_id), name: form.name.trim() });
  };
  const handleSort = (key) => { if (sortBy === key) setSortDir((d) => d === "asc" ? "desc" : "asc"); else { setSortBy(key); setSortDir("asc"); } };

  const rows = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className="page">
      <PageHeader eyebrow="Student Management" title="Students" description="Manage student profiles created from approved applications." actions={<Button icon={Plus} onClick={() => { setEditing(null); setForm(emptyForm); setFormError(""); setFieldErrors({}); setModalOpen(true); }}>New student</Button>} />
      <Card>
        <div className="filter-bar">
          <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search student or applicant..." />
          <Field label="Application status">
            <Select value={applicationStatus} onChange={(e) => setApplicationStatus(e.target.value)}>
              <option value="">All statuses</option>
              {APPLICATION_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </Field>
        </div>
        {isError ? <div style={{ padding: 20 }}><ErrorState message={error.message} onRetry={refetch} /></div> : (
          <>
            <DataTable
              loading={isLoading}
              rows={rows}
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={handleSort}
              emptyTitle="No students found"
              emptyDescription="Create a student from an approved application or add one manually."
              columns={[
                { key: "student_id", header: "ID", sortKey: "student_id", render: (r) => `#${r.student_id}` },
                { key: "name", header: "Student", sortKey: "name", render: (r) => <Link className="table-link" to={`/students/${r.student_id}`}>{r.name}</Link> },
                { key: "application", header: "Application", render: (r) => <Link className="table-link" to={`/admissions/applications/${r.application_id}`}>#{r.application_id} — {r.applicant_name || "Application"}</Link> },
                { key: "application_status", header: "Status", render: (r) => <StatusBadge status={r.application_status} /> },
                { key: "registration_count", header: "Registrations" },
                { key: "exam_count", header: "Exams" },
                { key: "academic_record_count", header: "Records" },
                { key: "actions", header: "Actions", align: "right", render: (r) => (
                  <div className="table-actions">
                    <Link to={`/students/${r.student_id}`} className="icon-btn" title="View" aria-label="View"><Eye size={16} /></Link>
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

      <FormModal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit student" : "New student"} description={editing ? "Update student details." : "Create a student record linked to an approved application."} onSubmit={onSubmit} submitting={saveMutation.isPending} error={formError} submitLabel={editing ? "Save changes" : "Create student"}>
        <EntitySelect
          label="Application"
          required
          error={fieldErrors.application_id}
          value={form.application_id}
          onChange={(v) => setForm((f) => ({ ...f, application_id: v }))}
          queryKey={["applications", "options", editing ? "all" : "available"]}
          queryFn={() => endpoints.applications.list({ page: 1, pageSize: 100, sortBy: "applicant_name", sortDir: "asc", ...(editing ? {} : { status: "Approved", hasStudent: "false" }) })}
          getOption={(a) => ({ value: a.application_id, label: `#${a.application_id} — ${a.applicant_name} (${a.status}${a.student_id ? ", has student" : ""})` })}
          placeholder={editing ? "Select an application" : "Select an approved application"}
          hint={editing ? "The application link can be changed if needed." : "Only approved applications without a student are listed."}
        />
        <Field label="Student name" required error={fieldErrors.name}>
          <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} maxLength={100} placeholder="e.g. Sara Ahmed" />
        </Field>
      </FormModal>

      <ConfirmDialog open={!!deleteTarget} title="Delete student" message={deleteTarget ? `Delete student "${deleteTarget.name}"? This is only possible if there are no registrations, exam entries, or academic records.` : ""} loading={deleteMutation.isPending} onCancel={() => setDeleteTarget(null)} onConfirm={() => deleteMutation.mutate(deleteTarget.student_id)} />
    </div>
  );
}
