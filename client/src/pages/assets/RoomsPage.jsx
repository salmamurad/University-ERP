import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { qk } from "../../api/queryKeys.js";
import { useDebounce } from "../../hooks/useDebounce.js";
import { useToast } from "../../components/Toast.jsx";
import { Button, Card, ConfirmDialog, DataTable, ErrorState, Field, IconButton, Input, PageHeader, Pagination, SearchBar, Select } from "../../components/ui.jsx";
import { FormModal } from "../../components/forms.jsx";
import { ROOM_TYPES } from "../../utils/constants.js";
import { roomLabel } from "../../utils/format.js";

const emptyForm = { room_type: "Classroom", capacity: 30 };

export default function RoomsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState("");
  const search = useDebounce(searchInput, 300);
  const [roomType, setRoomType] = useState("");
  const [minCapacity, setMinCapacity] = useState("");
  const [maxCapacity, setMaxCapacity] = useState("");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("room_id");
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
  useEffect(() => { setPage(1); }, [search, roomType, minCapacity, maxCapacity]);

  const params = useMemo(() => ({ page, pageSize: 10, search, room_type: roomType || undefined, min_capacity: minCapacity || undefined, max_capacity: maxCapacity || undefined, sortBy, sortDir }), [page, search, roomType, minCapacity, maxCapacity, sortBy, sortDir]);
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: qk.rooms(params), queryFn: () => endpoints.rooms.list(params) });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["rooms"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const saveMutation = useMutation({
    mutationFn: (payload) => editing ? endpoints.rooms.update(editing.room_id, payload) : endpoints.rooms.create(payload),
    onSuccess: () => { toast.success(editing ? "Room updated." : "Room created."); setModalOpen(false); setEditing(null); setForm(emptyForm); setFieldErrors({}); setFormError(""); invalidate(); },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => endpoints.rooms.remove(id),
    onSuccess: () => { toast.success("Room deleted."); setDeleteTarget(null); invalidate(); },
    onError: (err) => toast.error(err.message),
  });

  const onSubmit = (e) => {
    e.preventDefault();
    const errors = {};
    if (!form.room_type) errors.room_type = "Room type is required.";
    if (!form.capacity || Number(form.capacity) < 1) errors.capacity = "Capacity must be at least 1.";
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    saveMutation.mutate({ room_type: form.room_type, capacity: Number(form.capacity) });
  };
  const handleSort = (key) => { if (sortBy === key) setSortDir((d) => d === "asc" ? "desc" : "asc"); else { setSortBy(key); setSortDir("asc"); } };

  const rows = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className="page">
      <PageHeader eyebrow="Assets & Facilities" title="Rooms" description="Manage classrooms, laboratories, lecture halls, and exam halls." actions={<Button icon={Plus} onClick={() => { setEditing(null); setForm(emptyForm); setFormError(""); setFieldErrors({}); setModalOpen(true); }}>New room</Button>} />
      <Card>
        <div className="filter-bar">
          <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search room type..." />
          <Field label="Room type"><Select value={roomType} onChange={(e) => setRoomType(e.target.value)}><option value="">All types</option>{ROOM_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}</Select></Field>
          <Field label="Min capacity"><Input type="number" min="1" value={minCapacity} onChange={(e) => setMinCapacity(e.target.value)} placeholder="Min" style={{ width: 110 }} /></Field>
          <Field label="Max capacity"><Input type="number" min="1" value={maxCapacity} onChange={(e) => setMaxCapacity(e.target.value)} placeholder="Max" style={{ width: 110 }} /></Field>
        </div>
        {isError ? <div style={{ padding: 20 }}><ErrorState message={error.message} onRetry={refetch} /></div> : (
          <>
            <DataTable
              loading={isLoading} rows={rows} sortBy={sortBy} sortDir={sortDir} onSort={handleSort}
              emptyTitle="No rooms found" emptyDescription="Create a room to allocate it to exams and attach equipment."
              columns={[
                { key: "room_id", header: "ID", sortKey: "room_id", render: (r) => `#${r.room_id}` },
                { key: "room_type", header: "Room", sortKey: "room_type", render: (r) => <Link className="table-link" to={`/assets/rooms/${r.room_id}`}>{roomLabel(r)}</Link> },
                { key: "capacity", header: "Capacity", sortKey: "capacity" },
                { key: "equipment_count", header: "Equipment" },
                { key: "allocation_count", header: "Allocations" },
                { key: "actions", header: "Actions", align: "right", render: (r) => (
                  <div className="table-actions">
                    <Link to={`/assets/rooms/${r.room_id}`} className="icon-btn" title="View" aria-label="View"><Eye size={16} /></Link>
                    <IconButton label="Edit" icon={Pencil} onClick={() => { setEditing(r); setForm({ room_type: r.room_type || "Classroom", capacity: r.capacity ?? 30 }); setFormError(""); setFieldErrors({}); setModalOpen(true); }} />
                    <IconButton label="Delete" icon={Trash2} className="danger" onClick={() => setDeleteTarget(r)} />
                  </div>
                ) },
              ]}
            />
            <Pagination page={meta?.page || 1} totalPages={meta?.totalPages || 0} total={meta?.total || 0} pageSize={meta?.pageSize || 10} onPageChange={setPage} />
          </>
        )}
      </Card>

      <FormModal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit room" : "New room"} submitLabel={editing ? "Save changes" : "Create room"} submitting={saveMutation.isPending} error={formError} onSubmit={onSubmit}>
        <Field label="Room type" required error={fieldErrors.room_type}><Select value={form.room_type} onChange={(e) => setForm((f) => ({ ...f, room_type: e.target.value }))}>{ROOM_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}</Select></Field>
        <Field label="Capacity" required error={fieldErrors.capacity} hint="Maximum number of seats in the room."><Input type="number" min="1" value={form.capacity} onChange={(e) => setForm((f) => ({ ...f, capacity: e.target.value }))} /></Field>
      </FormModal>

      <ConfirmDialog open={!!deleteTarget} title="Delete room" message={deleteTarget ? `Delete ${roomLabel(deleteTarget)}? This is blocked while the room has equipment or allocations.` : ""} loading={deleteMutation.isPending} onCancel={() => setDeleteTarget(null)} onConfirm={() => deleteMutation.mutate(deleteTarget.room_id)} />
    </div>
  );
}
