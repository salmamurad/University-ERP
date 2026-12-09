import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, DoorOpen, Pencil, Plus, Trash2 } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { qk } from "../../api/queryKeys.js";
import { useToast } from "../../components/Toast.jsx";
import { Button, Card, ConfirmDialog, DataTable, DetailGrid, ErrorState, Field, IconButton, Input, PageHeader, Select, Spinner } from "../../components/ui.jsx";
import { FormModal } from "../../components/forms.jsx";
import { EQUIPMENT_STATUSES, ROOM_TYPES } from "../../utils/constants.js";
import { formatDate, roomLabel } from "../../utils/format.js";

export default function RoomDetailPage() {
  const { id } = useParams();
  const roomId = Number(id);
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ room_type: "Classroom", capacity: 30 });
  const [deleteOpen, setDeleteOpen] = useState(false);

  const [equipModal, setEquipModal] = useState({ open: false, equipment: null });
  const [equipForm, setEquipForm] = useState({ name: "", availability_status: "Available" });
  const [deleteEquipTarget, setDeleteEquipTarget] = useState(null);
  const [removeAllocTarget, setRemoveAllocTarget] = useState(null);

  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: qk.room(roomId), queryFn: () => endpoints.rooms.get(roomId) });
  const room = data?.data;

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["room", roomId] });
    queryClient.invalidateQueries({ queryKey: ["rooms"] });
    queryClient.invalidateQueries({ queryKey: ["equipment"] });
    queryClient.invalidateQueries({ queryKey: ["room-allocations"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const updateMutation = useMutation({
    mutationFn: (payload) => endpoints.rooms.update(roomId, payload),
    onSuccess: () => { toast.success("Room updated."); setEditOpen(false); setFormError(""); setFieldErrors({}); invalidate(); },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const deleteMutation = useMutation({
    mutationFn: () => endpoints.rooms.remove(roomId),
    onSuccess: () => { toast.success("Room deleted."); navigate("/assets/rooms"); },
    onError: (err) => toast.error(err.message),
  });

  const equipMutation = useMutation({
    mutationFn: ({ equipment, payload }) => equipment ? endpoints.equipment.update(equipment.equipment_id, payload) : endpoints.equipment.create(payload),
    onSuccess: () => { toast.success(equipModal.equipment ? "Equipment updated." : "Equipment added."); setEquipModal({ open: false, equipment: null }); setEquipForm({ name: "", availability_status: "Available" }); setFormError(""); setFieldErrors({}); invalidate(); },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const deleteEquipMutation = useMutation({
    mutationFn: (equipmentId) => endpoints.equipment.remove(equipmentId),
    onSuccess: () => { toast.success("Equipment removed."); setDeleteEquipTarget(null); invalidate(); },
    onError: (err) => toast.error(err.message),
  });

  const removeAllocMutation = useMutation({
    mutationFn: (allocId) => endpoints.allocations.remove(allocId),
    onSuccess: () => { toast.success("Room allocation removed."); setRemoveAllocTarget(null); invalidate(); },
    onError: (err) => toast.error(err.message),
  });

  const openEquip = (equipment = null) => {
    setEquipModal({ open: true, equipment });
    setEquipForm(equipment ? { name: equipment.name || "", availability_status: equipment.availability_status || "Available" } : { name: "", availability_status: "Available" });
    setFormError(""); setFieldErrors({});
  };

  if (isLoading) return <div className="page"><Spinner label="Loading room..." /></div>;
  if (isError) return <div className="page"><ErrorState message={error.message} onRetry={refetch} /></div>;

  return (
    <div className="page">
      <PageHeader
        eyebrow="Assets & Facilities"
        title={`Room #${room.room_id}`}
        description={`${room.room_type} — capacity ${room.capacity}`}
        actions={
          <>
            <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate("/assets/rooms")}>Back</Button>
            <Button variant="secondary" icon={Pencil} onClick={() => { setEditForm({ room_type: room.room_type, capacity: room.capacity }); setFormError(""); setFieldErrors({}); setEditOpen(true); }}>Edit</Button>
            <Button variant="danger" icon={Trash2} onClick={() => setDeleteOpen(true)}>Delete</Button>
          </>
        }
      />

      <Card title="Room details">
        <DetailGrid items={[
          { label: "Room ID", value: `#${room.room_id}` },
          { label: "Type", value: room.room_type },
          { label: "Capacity", value: room.capacity },
          { label: "Equipment", value: room.equipment.length },
          { label: "Exam allocations", value: room.allocations.length },
          { label: "Label", value: roomLabel(room) },
        ]} />
      </Card>

      <div className="two-col">
        <Card title="Equipment" description="Equipment assigned to this room." actions={<Button variant="secondary" size="sm" icon={Plus} onClick={() => openEquip()}>Add equipment</Button>}>
          <DataTable
            rows={room.equipment}
            emptyTitle="No equipment"
            emptyDescription="Add equipment to track availability."
            columns={[
              { key: "name", header: "Equipment", render: (r) => r.name },
              { key: "availability_status", header: "Status" },
              { key: "actions", header: "", align: "right", render: (r) => (
                <div className="table-actions">
                  <IconButton label="Edit" icon={Pencil} onClick={() => openEquip(r)} />
                  <IconButton label="Delete" icon={Trash2} className="danger" onClick={() => setDeleteEquipTarget(r)} />
                </div>
              ) },
            ]}
          />
        </Card>

        <Card title="Exam allocations" description="Exams using this room." actions={<Link to={`/assets/allocations?room_id=${room.room_id}`}><Button variant="secondary" size="sm" icon={DoorOpen}>Manage allocations</Button></Link>}>
          <DataTable
            rows={room.allocations}
            emptyTitle="No exam allocations"
            emptyDescription="Allocate this room to an exam from the allocations page or exam detail."
            columns={[
              { key: "exam", header: "Exam", render: (r) => <Link className="table-link" to={`/examinations/exams/${r.exam_id}`}>#{r.exam_id} — {r.course_title}</Link> },
              { key: "exam_date", header: "Exam date", render: (r) => formatDate(r.exam_date) },
              { key: "entry_count", header: "Entries" },
              { key: "actions", header: "", align: "right", render: (r) => <IconButton label="Remove allocation" icon={Trash2} className="danger" onClick={() => setRemoveAllocTarget(r)} /> },
            ]}
          />
        </Card>
      </div>

      <FormModal open={editOpen} onClose={() => setEditOpen(false)} title="Edit room" submitting={updateMutation.isPending} error={formError} onSubmit={(e) => { e.preventDefault(); const errors = {}; if (!editForm.room_type) errors.room_type = "Room type is required."; if (!editForm.capacity || Number(editForm.capacity) < 1) errors.capacity = "Capacity must be at least 1."; setFieldErrors(errors); if (Object.keys(errors).length) return; updateMutation.mutate({ room_type: editForm.room_type, capacity: Number(editForm.capacity) }); }}>
        <Field label="Room type" required error={fieldErrors.room_type}><Select value={editForm.room_type} onChange={(e) => setEditForm((f) => ({ ...f, room_type: e.target.value }))}>{ROOM_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}</Select></Field>
        <Field label="Capacity" required error={fieldErrors.capacity}><Input type="number" min="1" value={editForm.capacity} onChange={(e) => setEditForm((f) => ({ ...f, capacity: e.target.value }))} /></Field>
      </FormModal>

      <FormModal open={equipModal.open} onClose={() => setEquipModal({ open: false, equipment: null })} title={equipModal.equipment ? "Edit equipment" : "Add equipment"} submitLabel={equipModal.equipment ? "Save changes" : "Add equipment"} submitting={equipMutation.isPending} error={formError} onSubmit={(e) => {
        e.preventDefault();
        const errors = {};
        if (!equipForm.name.trim()) errors.name = "Equipment name is required.";
        if (!equipForm.availability_status) errors.availability_status = "Status is required.";
        setFieldErrors(errors);
        if (Object.keys(errors).length) return;
        equipMutation.mutate({ equipment: equipModal.equipment, payload: { room_id: roomId, name: equipForm.name.trim(), availability_status: equipForm.availability_status } });
      }}>
        <Field label="Equipment name" required error={fieldErrors.name}><Input value={equipForm.name} onChange={(e) => setEquipForm((f) => ({ ...f, name: e.target.value }))} maxLength={100} placeholder="e.g. Projector" /></Field>
        <Field label="Availability status" required error={fieldErrors.availability_status}><Select value={equipForm.availability_status} onChange={(e) => setEquipForm((f) => ({ ...f, availability_status: e.target.value }))}>{EQUIPMENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</Select></Field>
      </FormModal>

      <ConfirmDialog open={deleteOpen} title="Delete room" message={`Delete room #${room.room_id}? This is blocked while it has equipment or allocations.`} loading={deleteMutation.isPending} onCancel={() => setDeleteOpen(false)} onConfirm={() => deleteMutation.mutate()} />
      <ConfirmDialog open={!!deleteEquipTarget} title="Delete equipment" message={deleteEquipTarget ? `Delete "${deleteEquipTarget.name}" from this room?` : ""} loading={deleteEquipMutation.isPending} onCancel={() => setDeleteEquipTarget(null)} onConfirm={() => deleteEquipMutation.mutate(deleteEquipTarget.equipment_id)} />
      <ConfirmDialog open={!!removeAllocTarget} title="Remove allocation" message={removeAllocTarget ? `Remove this room from exam #${removeAllocTarget.exam_id} (${removeAllocTarget.course_title})?` : ""} loading={removeAllocMutation.isPending} onCancel={() => setRemoveAllocTarget(null)} onConfirm={() => removeAllocMutation.mutate(removeAllocTarget.alloc_id)} />
    </div>
  );
}
