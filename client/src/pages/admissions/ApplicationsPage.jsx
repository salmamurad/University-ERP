import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { qk } from "../../api/queryKeys.js";
import { useDebounce } from "../../hooks/useDebounce.js";
import { useToast } from "../../components/Toast.jsx";
import { Button, Card, ConfirmDialog, DataTable, ErrorState, Field, IconButton, Input, PageHeader, Pagination, SearchBar, Select, StatusBadge } from "../../components/ui.jsx";
import { FormModal } from "../../components/forms.jsx";
import { APPLICATION_STATUSES } from "../../utils/constants.js";

const emptyForm = { applicant_name: "" };

export default function ApplicationsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchInput, setSearchInput] = useState("");
  const search = useDebounce(searchInput, 300);
  const [status, setStatus] = useState("");
  const [hasStudent, setHasStudent] = useState("");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("application_id");
  const [sortDir, setSortDir] = useState("desc");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    if (searchParams.get("new") === "1") {
      setEditing(null);
      setForm(emptyForm);
      setModalOpen(true);
      searchParams.delete("new");
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => { setPage(1); }, [search, status, hasStudent]);

  const params = useMemo(() => ({
    page,
    pageSize: 10,
    search,
    status,
    hasStudent,
    sortBy,
    sortDir,
  }), [page, search, status, hasStudent, sortBy, sortDir]);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: qk.applications(params),
    queryFn: () => endpoints.applications.list(params),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["applications"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    queryClient.invalidateQueries({ queryKey: ["students"] });
  };

  const saveMutation = useMutation({
    mutationFn: (payload) =>
      editing
        ? endpoints.applications.update(editing.application_id, payload)
        : endpoints.applications.create(payload),
    onSuccess: () => {
      toast.success(editing ? "Application updated." : "Application created.");
      setModalOpen(false);
      setEditing(null);
      setForm(emptyForm);
      setFieldErrors({});
      setFormError("");
      invalidate();
    },
    onError: (err) => {
      setFormError(err.message);
      setFieldErrors(err.fields || {});
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => endpoints.applications.remove(id),
    onSuccess: () => {
      toast.success("Application deleted.");
      setDeleteTarget(null);
      invalidate();
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFieldErrors({});
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({ applicant_name: row.applicant_name || "" });
    setFieldErrors({});
    setFormError("");
    setModalOpen(true);
  };

  const onSubmit = (e) => {
    e.preventDefault();
    const errors = {};
    if (!form.applicant_name.trim()) errors.applicant_name = "Applicant name is required.";
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    saveMutation.mutate({
      applicant_name: form.applicant_name.trim(),
    });
  };

  const handleSort = (key) => {
    if (sortBy === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortBy(key);
      setSortDir("asc");
    }
  };

  const rows = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className="page">
      <PageHeader
        eyebrow="Admissions"
        title="Applications"
        description="Submit applications, review them later, and let approval create the student record automatically."
        actions={<Button icon={Plus} onClick={openCreate}>New application</Button>}
      />

      <Card>
        <div className="filter-bar">
          <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search applicant or status..." />
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {APPLICATION_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </Field>
          <Field label="Student record">
            <Select value={hasStudent} onChange={(e) => setHasStudent(e.target.value)}>
              <option value="">All applications</option>
              <option value="true">Has student record</option>
              <option value="false">No student record</option>
            </Select>
          </Field>
        </div>

        {isError ? (
          <div style={{ padding: 20 }}><ErrorState message={error.message} onRetry={refetch} /></div>
        ) : (
          <>
            <DataTable
              loading={isLoading}
              rows={rows}
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={handleSort}
              emptyTitle="No applications found"
              emptyDescription="Create a new application to start the admissions workflow."
              columns={[
                { key: "application_id", header: "ID", sortKey: "application_id", render: (r) => <span className="mono">#{r.application_id}</span> },
                { key: "applicant_name", header: "Applicant", sortKey: "applicant_name", render: (r) => <Link className="table-link" to={`/admissions/applications/${r.application_id}`}>{r.applicant_name}</Link> },
                { key: "status", header: "Status", sortKey: "status", render: (r) => <StatusBadge status={r.status} /> },
                { key: "document_count", header: "Documents", render: (r) => r.document_count ?? 0 },
                { key: "student", header: "Student", render: (r) => r.student_id ? <Link className="table-link" to={`/students/${r.student_id}`}>{r.student_name || `Student #${r.student_id}`}</Link> : <span className="muted">Not created</span> },
                {
                  key: "actions",
                  header: "Actions",
                  align: "right",
                  render: (r) => (
                    <div className="table-actions">
                      <Link to={`/admissions/applications/${r.application_id}`} className="icon-btn" title="View" aria-label="View"><Eye size={16} /></Link>
                      <IconButton label="Edit" icon={Pencil} onClick={() => openEdit(r)} />
                      <IconButton label="Delete" icon={Trash2} className="danger" onClick={() => setDeleteTarget(r)} />
                    </div>
                  ),
                },
              ]}
            />
            <Pagination
              page={meta?.page || 1}
              totalPages={meta?.totalPages || 0}
              total={meta?.total || 0}
              pageSize={meta?.pageSize || 10}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <FormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit application" : "New application"}
        description={editing ? "Update the applicant details." : "New applications are saved as Submitted. Review and approve them from the application page."}
        onSubmit={onSubmit}
        submitting={saveMutation.isPending}
        error={formError}
        submitLabel={editing ? "Save changes" : "Create application"}
      >
        <Field label="Applicant name" required error={fieldErrors.applicant_name} htmlFor="applicant_name">
          <Input
            id="applicant_name"
            value={form.applicant_name}
            onChange={(e) => setForm((f) => ({ ...f, applicant_name: e.target.value }))}
            placeholder="e.g. Sara Ahmed"
            maxLength={100}
          />
        </Field>
      </FormModal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete application"
        message={deleteTarget ? `Delete the application for "${deleteTarget.applicant_name}"? Related admission documents will also be removed. This cannot be undone.` : ""}
        confirmLabel="Delete application"
        loading={deleteMutation.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteMutation.mutate(deleteTarget.application_id)}
      />
    </div>
  );
}
