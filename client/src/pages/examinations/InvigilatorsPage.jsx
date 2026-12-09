import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { qk } from "../../api/queryKeys.js";
import { useDebounce } from "../../hooks/useDebounce.js";
import { useToast } from "../../components/Toast.jsx";
import { Button, Card, ConfirmDialog, DataTable, ErrorState, Field, IconButton, Input, PageHeader, Pagination, SearchBar } from "../../components/ui.jsx";
import { FormModal } from "../../components/forms.jsx";

export default function InvigilatorsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState("");
  const search = useDebounce(searchInput, 300);
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("invigilator_id");
  const [sortDir, setSortDir] = useState("desc");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => { setPage(1); }, [search]);

  const params = useMemo(() => ({ page, pageSize: 10, search, sortBy, sortDir }), [page, search, sortBy, sortDir]);
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: qk.invigilators(params), queryFn: () => endpoints.invigilators.list(params) });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["invigilators"] });
    queryClient.invalidateQueries({ queryKey: ["exam"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const saveMutation = useMutation({
    mutationFn: () => editing ? endpoints.invigilators.update(editing.invigilator_id, { name: name.trim() }) : endpoints.invigilators.create({ name: name.trim() }),
    onSuccess: () => { toast.success(editing ? "Invigilator updated." : "Invigilator created."); setModalOpen(false); setEditing(null); setName(""); setFieldErrors({}); setFormError(""); invalidate(); },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => endpoints.invigilators.remove(id),
    onSuccess: () => { toast.success("Invigilator deleted."); setDeleteTarget(null); invalidate(); },
    onError: (err) => toast.error(err.message),
  });

  const handleSort = (key) => { if (sortBy === key) setSortDir((d) => d === "asc" ? "desc" : "asc"); else { setSortBy(key); setSortDir("asc"); } };
  const rows = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className="page">
      <PageHeader eyebrow="Examination Management" title="Invigilators" description="Maintain invigilator records and review the exams each is assigned to." actions={<Button icon={Plus} onClick={() => { setEditing(null); setName(""); setFormError(""); setFieldErrors({}); setModalOpen(true); }}>New invigilator</Button>} />
      <Card>
        <div className="filter-bar">
          <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search invigilator..." />
        </div>
        {isError ? <div style={{ padding: 20 }}><ErrorState message={error.message} onRetry={refetch} /></div> : (
          <>
            <DataTable
              loading={isLoading} rows={rows} sortBy={sortBy} sortDir={sortDir} onSort={handleSort}
              emptyTitle="No invigilators" emptyDescription="Create invigilator records to assign them to exams."
              columns={[
                { key: "invigilator_id", header: "ID", sortKey: "invigilator_id", render: (r) => `#${r.invigilator_id}` },
                { key: "name", header: "Name", sortKey: "name", render: (r) => <Link className="table-link" to={`/examinations/invigilators/${r.invigilator_id}`}>{r.name}</Link> },
                { key: "exam_count", header: "Assigned exams" },
                { key: "actions", header: "Actions", align: "right", render: (r) => (
                  <div className="table-actions">
                    <Link to={`/examinations/invigilators/${r.invigilator_id}`} className="icon-btn" title="View" aria-label="View"><Eye size={16} /></Link>
                    <IconButton label="Edit" icon={Pencil} onClick={() => { setEditing(r); setName(r.name || ""); setFormError(""); setFieldErrors({}); setModalOpen(true); }} />
                    <IconButton label="Delete" icon={Trash2} className="danger" onClick={() => setDeleteTarget(r)} />
                  </div>
                ) },
              ]}
            />
            <Pagination page={meta?.page || 1} totalPages={meta?.totalPages || 0} total={meta?.total || 0} pageSize={meta?.pageSize || 10} onPageChange={setPage} />
          </>
        )}
      </Card>

      <FormModal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit invigilator" : "New invigilator"} submitLabel={editing ? "Save changes" : "Create invigilator"} submitting={saveMutation.isPending} error={formError} onSubmit={(e) => { e.preventDefault(); if (!name.trim()) { setFieldErrors({ name: "Name is required." }); return; } setFieldErrors({}); saveMutation.mutate(); }}>
        <Field label="Name" required error={fieldErrors.name}><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} placeholder="e.g. Dr. Khalid Hassan" /></Field>
      </FormModal>

      <ConfirmDialog open={!!deleteTarget} title="Delete invigilator" message={deleteTarget ? `Delete ${deleteTarget.name}? This is blocked while the invigilator is assigned to exams.` : ""} loading={deleteMutation.isPending} onCancel={() => setDeleteTarget(null)} onConfirm={() => deleteMutation.mutate(deleteTarget.invigilator_id)} />
    </div>
  );
}
