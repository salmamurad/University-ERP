import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { qk } from "../../api/queryKeys.js";
import { useDebounce } from "../../hooks/useDebounce.js";
import { useToast } from "../../components/Toast.jsx";
import { Button, Card, ConfirmDialog, DataTable, ErrorState, Field, IconButton, Input, PageHeader, Pagination, SearchBar, Select, StatusBadge } from "../../components/ui.jsx";
import { EntitySelect, FormModal } from "../../components/forms.jsx";
import { EQUIPMENT_STATUSES } from "../../utils/constants.js";
import { roomLabel } from "../../utils/format.js";

export default function EquipmentPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState("");
  const search = useDebounce(searchInput, 300);
  const [roomId, setRoomId] = useState(searchParams.get("room_id") || "");
  const [status, setStatus] = useState(searchParams.get("status") || "");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("equipment_id");
  const [sortDir, setSortDir] = useState("desc");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ room_id: "", name: "", availability_status: "Available" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    setRoomId(searchParams.get("room_id") || "");
    setStatus(searchParams.get("status") || "");
    if (searchParams.get("new") === "1") { setEditing(null); setForm({ room_id: searchParams.get("room_id") || "", name: "", availability_status: "Available" }); setModalOpen(true); searchParams.delete("new"); setSearchParams(searchParams, { replace: true }); }
  }, [searchParams, setSearchParams]);
  useEffect(() => { setPage(1); }, [search, roomId, status]);

  const params = useMemo(() => ({ page, pageSize: 10, search, room_id: roomId || undefined, status: status || undefined, sortBy, sortDir }), [page, search, roomId, status, sortBy, sortDir]);
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: qk.equipment(params), queryFn: () => endpoints.equipment.list(params) });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["equipment"] });
    queryClient.invalidateQueries({ queryKey: ["room"] });
    queryClient.invalidateQueries({ queryKey: ["rooms"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const saveMutation = useMutation({
    mutationFn: (payload) => editing ? endpoints.equipment.update(editing.equipment_id, payload) : endpoints.equipment.create(payload),
    onSuccess: () => { toast.success(editing ? "Equipment updated." : "Equipment created."); setModalOpen(false); setEditing(null); setForm({ room_id: roomId || "", name: "", availability_status: "Available" }); setFieldErrors({}); setFormError(""); invalidate(); },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => endpoints.equipment.remove(id),
    onSuccess: () => { toast.success("Equipment deleted."); setDeleteTarget(null); invalidate(); },
    onError: (err) => toast.error(err.message),
  });

  const onSubmit = (e) => {
    e.preventDefault();
    const errors = {};
    if (!form.room_id) errors.room_id = "Select a room.";
    if (!form.name.trim()) errors.name = "Equipment name is required.";
    if (!form.availability_status) errors.availability_status = "Status is required.";
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    saveMutation.mutate({ room_id: Number(form.room_id), name: form.name.trim(), availability_status: form.availability_status });
  };
  const handleSort = (key) => { if (sortBy === key) setSortDir((d) => d === "asc" ? "desc" : "asc"); else { setSortBy(key); setSortDir("asc"); } };

  const rows = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className="page">
      <PageHeader eyebrow="Assets & Facilities" title="Equipment" description="Track equipment by room and availability status." actions={<Button icon={Plus} onClick={() => { setEditing(null); setForm({ room_id: roomId || "", name: "", availability_status: "Available" }); setFormError(""); setFieldErrors({}); setModalOpen(true); }}>New equipment</Button>} />
      <Card>
        <div className="filter-bar">
          <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search equipment or room..." />
          <div style={{ minWidth: 250 }}><EntitySelect label="Room" value={roomId} onChange={(v) => { const s = v ? String(v) : ""; setRoomId(s); const next = new URLSearchParams(searchParams); if (s) next.set("room_id", s); else next.delete("room_id"); setSearchParams(next, { replace: true }); }} queryKey={["rooms", "options"]} queryFn={() => endpoints.rooms.list({ page: 1, pageSize: 100, sortBy: "room_id", sortDir: "asc" })} getOption={(r) => ({ value: r.room_id, label: roomLabel(r) })} placeholder="All rooms" /></div>
          <Field label="Availability"><Select value={status} onChange={(e) => { const s = e.target.value; setStatus(s); const next = new URLSearchParams(searchParams); if (s) next.set("status", s); else next.delete("status"); setSearchParams(next, { replace: true }); }}><option value="">All statuses</option>{EQUIPMENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</Select></Field>
        </div>
        {isError ? <div style={{ padding: 20 }}><ErrorState message={error.message} onRetry={refetch} /></div> : (
          <>
            <DataTable
              loading={isLoading} rows={rows} sortBy={sortBy} sortDir={sortDir} onSort={handleSort}
              emptyTitle="No equipment found" emptyDescription="Add equipment and assign it to a room."
              columns={[
                { key: "equipment_id", header: "ID", sortKey: "equipment_id", render: (r) => `#${r.equipment_id}` },
                { key: "name", header: "Equipment", sortKey: "name", render: (r) => r.name },
                { key: "room", header: "Room", render: (r) => <Link className="table-link" to={`/assets/rooms/${r.room_id}`}>{roomLabel(r)}</Link> },
                { key: "availability_status", header: "Status", sortKey: "availability_status", render: (r) => <StatusBadge status={r.availability_status} /> },
                { key: "actions", header: "Actions", align: "right", render: (r) => (
                  <div className="table-actions">
                    <IconButton label="Edit" icon={Pencil} onClick={() => { setEditing(r); setForm({ room_id: r.room_id, name: r.name || "", availability_status: r.availability_status || "Available" }); setFormError(""); setFieldErrors({}); setModalOpen(true); }} />
                    <IconButton label="Delete" icon={Trash2} className="danger" onClick={() => setDeleteTarget(r)} />
                  </div>
                ) },
              ]}
            />
            <Pagination page={meta?.page || 1} totalPages={meta?.totalPages || 0} total={meta?.total || 0} pageSize={meta?.pageSize || 10} onPageChange={setPage} />
          </>
        )}
      </Card>

      <FormModal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit equipment" : "New equipment"} submitLabel={editing ? "Save changes" : "Create equipment"} submitting={saveMutation.isPending} error={formError} onSubmit={onSubmit}>
        <EntitySelect label="Room" required error={fieldErrors.room_id || fieldErrors.room} value={form.room_id} onChange={(v) => setForm((f) => ({ ...f, room_id: v }))} queryKey={["rooms", "options"]} queryFn={() => endpoints.rooms.list({ page: 1, pageSize: 100, sortBy: "room_id", sortDir: "asc" })} getOption={(r) => ({ value: r.room_id, label: roomLabel(r) })} placeholder="Select a room" />
        <Field label="Equipment name" required error={fieldErrors.name}><Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} maxLength={100} placeholder="e.g. Projector" /></Field>
        <Field label="Availability status" required error={fieldErrors.availability_status}><Select value={form.availability_status} onChange={(e) => setForm((f) => ({ ...f, availability_status: e.target.value }))}>{EQUIPMENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</Select></Field>
      </FormModal>

      <ConfirmDialog open={!!deleteTarget} title="Delete equipment" message={deleteTarget ? `Delete "${deleteTarget.name}" from ${roomLabel(deleteTarget)}?` : ""} loading={deleteMutation.isPending} onCancel={() => setDeleteTarget(null)} onConfirm={() => deleteMutation.mutate(deleteTarget.equipment_id)} />
    </div>
  );
}
