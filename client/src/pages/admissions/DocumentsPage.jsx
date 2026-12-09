import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { qk } from "../../api/queryKeys.js";
import { useDebounce } from "../../hooks/useDebounce.js";
import { useToast } from "../../components/Toast.jsx";
import { Button, Card, ConfirmDialog, DataTable, ErrorState, Field, IconButton, Input, PageHeader, Pagination, SearchBar, StatusBadge } from "../../components/ui.jsx";
import { EntitySelect, FormModal } from "../../components/forms.jsx";

export default function DocumentsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchInput, setSearchInput] = useState("");
  const search = useDebounce(searchInput, 300);
  const [applicationId, setApplicationId] = useState(searchParams.get("application_id") || "");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("doc_id");
  const [sortDir, setSortDir] = useState("desc");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ application_id: "", doc_type: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    const q = searchParams.get("application_id") || "";
    setApplicationId(q);
  }, [searchParams]);

  useEffect(() => { setPage(1); }, [search, applicationId]);

  const params = useMemo(() => ({
    page, pageSize: 10, search, application_id: applicationId || undefined, sortBy, sortDir,
  }), [page, search, applicationId, sortBy, sortDir]);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: qk.documents(params),
    queryFn: () => endpoints.documents.list(params),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admission-documents"] });
    queryClient.invalidateQueries({ queryKey: ["applications"] });
    queryClient.invalidateQueries({ queryKey: ["application"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const saveMutation = useMutation({
    mutationFn: (payload) => editing ? endpoints.documents.update(editing.doc_id, payload) : endpoints.documents.create(payload),
    onSuccess: () => {
      toast.success(editing ? "Document updated." : "Document added.");
      setModalOpen(false); setEditing(null); setForm({ application_id: "", doc_type: "" }); setFieldErrors({}); setFormError("");
      invalidate();
    },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => endpoints.documents.remove(id),
    onSuccess: () => { toast.success("Document deleted."); setDeleteTarget(null); invalidate(); },
    onError: (err) => toast.error(err.message),
  });

  const openCreate = () => {
    setEditing(null);
    setForm({ application_id: applicationId || "", doc_type: "" });
    setFormError(""); setFieldErrors({}); setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({ application_id: row.application_id, doc_type: row.doc_type || "" });
    setFormError(""); setFieldErrors({}); setModalOpen(true);
  };

  const onSubmit = (e) => {
    e.preventDefault();
    const errors = {};
    if (!form.application_id) errors.application_id = "Select an application.";
    if (!form.doc_type.trim()) errors.doc_type = "Document type is required.";
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    saveMutation.mutate({ application_id: Number(form.application_id), doc_type: form.doc_type.trim() });
  };

  const handleSort = (key) => {
    if (sortBy === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortBy(key); setSortDir("asc"); }
  };

  const rows = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className="page">
      <PageHeader
        eyebrow="Admissions"
        title="Admission Documents"
        description="Track submitted document types for each application. The current schema stores document type metadata (no file upload)."
        actions={<Button icon={Plus} onClick={openCreate}>Add document</Button>}
      />

      <Card>
        <div className="filter-bar">
          <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search document type or applicant..." />
          <div style={{ minWidth: 280 }}>
            <EntitySelect
              label="Application"
              value={applicationId}
              onChange={(v) => { setApplicationId(v ? String(v) : ""); const next = new URLSearchParams(searchParams); if (v) next.set("application_id", String(v)); else next.delete("application_id"); setSearchParams(next, { replace: true }); }}
              queryKey={["applications", "options"]}
              queryFn={() => endpoints.applications.list({ page: 1, pageSize: 100, sortBy: "applicant_name", sortDir: "asc" })}
              getOption={(a) => ({ value: a.application_id, label: `#${a.application_id} — ${a.applicant_name}` })}
              placeholder="All applications"
            />
          </div>
        </div>

        {isError ? <div style={{ padding: 20 }}><ErrorState message={error.message} onRetry={refetch} /></div> : (
          <>
            <DataTable
              loading={isLoading}
              rows={rows}
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={handleSort}
              emptyTitle="No admission documents"
              emptyDescription="Add a document type for an application."
              columns={[
                { key: "doc_id", header: "ID", sortKey: "doc_id", render: (r) => `#${r.doc_id}` },
                { key: "application", header: "Application", render: (r) => <Link className="table-link" to={`/admissions/applications/${r.application_id}`}>#{r.application_id} — {r.applicant_name}</Link> },
                { key: "doc_type", header: "Document type", sortKey: "doc_type" },
                { key: "application_status", header: "Application status", render: (r) => <StatusBadge status={r.application_status} /> },
                {
                  key: "actions", header: "Actions", align: "right", render: (r) => (
                    <div className="table-actions">
                      <IconButton label="Edit" icon={Pencil} onClick={() => openEdit(r)} />
                      <IconButton label="Delete" icon={Trash2} className="danger" onClick={() => setDeleteTarget(r)} />
                    </div>
                  )
                },
              ]}
            />
            <Pagination page={meta?.page || 1} totalPages={meta?.totalPages || 0} total={meta?.total || 0} pageSize={meta?.pageSize || 10} onPageChange={setPage} />
          </>
        )}
      </Card>

      <FormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit document" : "Add document"}
        description="Record a document type submitted for an application."
        submitLabel={editing ? "Save changes" : "Add document"}
        submitting={saveMutation.isPending}
        error={formError}
        onSubmit={onSubmit}
      >
        <EntitySelect
          label="Application"
          required
          error={fieldErrors.application_id}
          value={form.application_id}
          onChange={(v) => setForm((f) => ({ ...f, application_id: v }))}
          queryKey={["applications", "options"]}
          queryFn={() => endpoints.applications.list({ page: 1, pageSize: 100, sortBy: "applicant_name", sortDir: "asc" })}
          getOption={(a) => ({ value: a.application_id, label: `#${a.application_id} — ${a.applicant_name} (${a.status})` })}
          placeholder="Select an application"
        />
        <Field label="Document type" required error={fieldErrors.doc_type} hint="Examples: National ID, Transcript, Passport photo">
          <Input value={form.doc_type} onChange={(e) => setForm((f) => ({ ...f, doc_type: e.target.value }))} maxLength={100} />
        </Field>
      </FormModal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete document"
        message={deleteTarget ? `Delete the "${deleteTarget.doc_type}" document record?` : ""}
        loading={deleteMutation.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteMutation.mutate(deleteTarget.doc_id)}
      />
    </div>
  );
}
