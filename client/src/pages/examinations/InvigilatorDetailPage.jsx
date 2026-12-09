import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Pencil, ShieldCheck, Trash2 } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { qk } from "../../api/queryKeys.js";
import { useToast } from "../../components/Toast.jsx";
import { Button, Card, ConfirmDialog, DataTable, DetailGrid, ErrorState, Field, Input, PageHeader, Spinner } from "../../components/ui.jsx";
import { EntitySelect, FormModal } from "../../components/forms.jsx";
import { formatDate } from "../../utils/format.js";

export default function InvigilatorDetailPage() {
  const { id } = useParams();
  const invigilatorId = Number(id);
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [examId, setExamId] = useState("");
  const [removeTarget, setRemoveTarget] = useState(null);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: qk.invigilator(invigilatorId), queryFn: () => endpoints.invigilators.get(invigilatorId) });
  const invigilator = data?.data;

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["invigilator", invigilatorId] });
    queryClient.invalidateQueries({ queryKey: ["invigilators"] });
    queryClient.invalidateQueries({ queryKey: ["exam"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const updateMutation = useMutation({
    mutationFn: () => endpoints.invigilators.update(invigilatorId, { name: editName.trim() }),
    onSuccess: () => { toast.success("Invigilator updated."); setEditOpen(false); setFormError(""); setFieldErrors({}); invalidate(); },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const deleteMutation = useMutation({
    mutationFn: () => endpoints.invigilators.remove(invigilatorId),
    onSuccess: () => { toast.success("Invigilator deleted."); navigate("/examinations/invigilators"); },
    onError: (err) => toast.error(err.message),
  });

  const assignMutation = useMutation({
    mutationFn: () => endpoints.assignments.create({ exam_id: Number(examId), invigilator_id: invigilatorId }),
    onSuccess: () => { toast.success("Invigilator assigned to exam."); setAssignOpen(false); setExamId(""); setFormError(""); setFieldErrors({}); invalidate(); },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const removeMutation = useMutation({
    mutationFn: (target) => endpoints.assignments.remove(target.exam_id, invigilatorId),
    onSuccess: () => { toast.success("Assignment removed."); setRemoveTarget(null); invalidate(); },
    onError: (err) => toast.error(err.message),
  });

  if (isLoading) return <div className="page"><Spinner label="Loading invigilator..." /></div>;
  if (isError) return <div className="page"><ErrorState message={error.message} onRetry={refetch} /></div>;

  return (
    <div className="page">
      <PageHeader
        eyebrow="Examination Management"
        title={invigilator.name}
        description={`Invigilator #${invigilator.invigilator_id}`}
        actions={
          <>
            <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate("/examinations/invigilators")}>Back</Button>
            <Button variant="secondary" icon={Pencil} onClick={() => { setEditName(invigilator.name || ""); setFormError(""); setFieldErrors({}); setEditOpen(true); }}>Edit</Button>
            <Button variant="danger" icon={Trash2} onClick={() => setDeleteOpen(true)}>Delete</Button>
          </>
        }
      />

      <Card title="Invigilator details">
        <DetailGrid items={[
          { label: "Invigilator ID", value: `#${invigilator.invigilator_id}` },
          { label: "Name", value: invigilator.name },
          { label: "Assigned exams", value: invigilator.exams.length },
        ]} />
      </Card>

      <Card title="Assigned exams" description="Exams this invigilator is assigned to." actions={<Button variant="secondary" size="sm" icon={ShieldCheck} onClick={() => { setFormError(""); setFieldErrors({}); setAssignOpen(true); }}>Assign to exam</Button>}>
        <DataTable
          rows={invigilator.exams}
          emptyTitle="No exam assignments"
          emptyDescription="Assign this invigilator to an exam."
          columns={[
            { key: "exam", header: "Exam", render: (r) => <Link className="table-link" to={`/examinations/exams/${r.exam_id}`}>#{r.exam_id} — {r.course_title}</Link> },
            { key: "exam_date", header: "Exam date", render: (r) => formatDate(r.exam_date) },
            { key: "entry_count", header: "Entries" },
            { key: "room_count", header: "Rooms" },
            { key: "actions", header: "", align: "right", render: (r) => <Button variant="secondary" size="sm" onClick={() => setRemoveTarget(r)}>Remove</Button> },
          ]}
        />
      </Card>

      <FormModal open={editOpen} onClose={() => setEditOpen(false)} title="Edit invigilator" submitting={updateMutation.isPending} error={formError} onSubmit={(e) => { e.preventDefault(); if (!editName.trim()) { setFieldErrors({ name: "Name is required." }); return; } setFieldErrors({}); updateMutation.mutate(); }}>
        <Field label="Name" required error={fieldErrors.name}><Input value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={100} /></Field>
      </FormModal>

      <FormModal open={assignOpen} onClose={() => setAssignOpen(false)} title="Assign invigilator to exam" submitLabel="Assign" submitting={assignMutation.isPending} error={formError} onSubmit={(e) => { e.preventDefault(); if (!examId) { setFieldErrors({ exam_id: "Select an exam." }); return; } setFieldErrors({}); assignMutation.mutate(); }}>
        <EntitySelect label="Exam" required error={fieldErrors.exam_id || fieldErrors.exam} value={examId} onChange={setExamId} queryKey={["exams", "options"]} queryFn={() => endpoints.exams.list({ page: 1, pageSize: 100, sortBy: "exam_date", sortDir: "desc" })} getOption={(e) => ({ value: e.exam_id, label: `#${e.exam_id} — ${e.course_title} — ${formatDate(e.exam_date)}` })} placeholder="Select an exam" />
      </FormModal>

      <ConfirmDialog open={deleteOpen} title="Delete invigilator" message={`Delete ${invigilator.name}? This is blocked while assigned to exams.`} loading={deleteMutation.isPending} onCancel={() => setDeleteOpen(false)} onConfirm={() => deleteMutation.mutate()} />
      <ConfirmDialog open={!!removeTarget} title="Remove assignment" message={removeTarget ? `Remove this invigilator from exam #${removeTarget.exam_id} (${removeTarget.course_title})?` : ""} loading={removeMutation.isPending} onCancel={() => setRemoveTarget(null)} onConfirm={() => removeMutation.mutate(removeTarget)} />
    </div>
  );
}
