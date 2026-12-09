import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, DoorOpen, Pencil, Plus, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { qk } from "../../api/queryKeys.js";
import { useToast } from "../../components/Toast.jsx";
import { Button, Card, ConfirmDialog, DataTable, DetailGrid, ErrorState, Field, GradeBadge, IconButton, InfoBanner, Input, PageHeader, Spinner } from "../../components/ui.jsx";
import { EntitySelect, FormModal } from "../../components/forms.jsx";
import { formatDate, roomLabel } from "../../utils/format.js";

export default function ExamDetailPage() {
  const { id } = useParams();
  const examId = Number(id);
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ course_id: "", exam_date: "" });
  const [deleteExamOpen, setDeleteExamOpen] = useState(false);

  const [entryOpen, setEntryOpen] = useState(false);
  const [studentId, setStudentId] = useState("");
  const [deleteEntryTarget, setDeleteEntryTarget] = useState(null);

  const [scoreTarget, setScoreTarget] = useState(null);
  const [scoreValue, setScoreValue] = useState("");
  const [deleteResultTarget, setDeleteResultTarget] = useState(null);

  const [invigilatorOpen, setInvigilatorOpen] = useState(false);
  const [invigilatorId, setInvigilatorId] = useState("");
  const [removeInvigilatorTarget, setRemoveInvigilatorTarget] = useState(null);

  const [roomOpen, setRoomOpen] = useState(false);
  const [roomId, setRoomId] = useState("");
  const [removeRoomTarget, setRemoveRoomTarget] = useState(null);

  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: qk.exam(examId), queryFn: () => endpoints.exams.get(examId) });
  const exam = data?.data;

  useEffect(() => {
    if (exam) setEditForm({ course_id: exam.course_id, exam_date: exam.exam_date ? String(exam.exam_date).slice(0, 10) : "" });
  }, [exam]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["exam", examId] });
    queryClient.invalidateQueries({ queryKey: ["exams"] });
    queryClient.invalidateQueries({ queryKey: ["exam-entries"] });
    queryClient.invalidateQueries({ queryKey: ["exam-results"] });
    queryClient.invalidateQueries({ queryKey: ["academic-records"] });
    queryClient.invalidateQueries({ queryKey: ["room-allocations"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const updateMutation = useMutation({
    mutationFn: (payload) => endpoints.exams.update(examId, payload),
    onSuccess: () => { toast.success("Exam updated."); setEditOpen(false); setFormError(""); setFieldErrors({}); invalidate(); },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const deleteMutation = useMutation({
    mutationFn: () => endpoints.exams.remove(examId),
    onSuccess: () => { toast.success("Exam deleted."); navigate("/examinations/exams"); },
    onError: (err) => toast.error(err.message),
  });

  const entryMutation = useMutation({
    mutationFn: (sid) => endpoints.entries.create({ exam_id: examId, student_id: Number(sid) }),
    onSuccess: (response) => {
      toast.success("Student entered for the exam.");
      if (response.warning) toast.warning(response.warning);
      setEntryOpen(false); setStudentId(""); setFormError(""); setFieldErrors({}); invalidate();
    },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const deleteEntryMutation = useMutation({
    mutationFn: (entryIdValue) => endpoints.entries.remove(entryIdValue),
    onSuccess: () => { toast.success("Exam entry removed."); setDeleteEntryTarget(null); invalidate(); },
    onError: (err) => toast.error(err.message),
  });

  const scoreMutation = useMutation({
    mutationFn: ({ entry, score }) => entry.result_id
      ? endpoints.results.update(entry.result_id, { score: Number(score) })
      : endpoints.results.create({ entry_id: entry.entry_id, score: Number(score) }),
    onSuccess: () => { toast.success(scoreTarget?.result_id ? "Result updated." : "Result recorded."); setScoreTarget(null); setScoreValue(""); setFormError(""); setFieldErrors({}); invalidate(); },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const deleteResultMutation = useMutation({
    mutationFn: (resultId) => endpoints.results.remove(resultId),
    onSuccess: () => { toast.success("Result deleted."); setDeleteResultTarget(null); invalidate(); },
    onError: (err) => toast.error(err.message),
  });

  const assignMutation = useMutation({
    mutationFn: (iid) => endpoints.assignments.create({ exam_id: examId, invigilator_id: Number(iid) }),
    onSuccess: () => { toast.success("Invigilator assigned."); setInvigilatorOpen(false); setInvigilatorId(""); setFormError(""); setFieldErrors({}); invalidate(); },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const removeAssignmentMutation = useMutation({
    mutationFn: (target) => endpoints.assignments.remove(examId, target.invigilator_id),
    onSuccess: () => { toast.success("Invigilator assignment removed."); setRemoveInvigilatorTarget(null); invalidate(); },
    onError: (err) => toast.error(err.message),
  });

  const roomMutation = useMutation({
    mutationFn: (rid) => endpoints.allocations.create({ exam_id: examId, room_id: Number(rid) }),
    onSuccess: (response) => {
      toast.success("Room allocated to the exam.");
      if (response.warning) toast.warning(response.warning);
      setRoomOpen(false); setRoomId(""); setFormError(""); setFieldErrors({}); invalidate();
    },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const removeRoomMutation = useMutation({
    mutationFn: (allocId) => endpoints.allocations.remove(allocId),
    onSuccess: () => { toast.success("Room allocation removed."); setRemoveRoomTarget(null); invalidate(); },
    onError: (err) => toast.error(err.message),
  });

  if (isLoading) return <div className="page"><Spinner label="Loading exam..." /></div>;
  if (isError) return <div className="page"><ErrorState message={error.message} onRetry={refetch} /></div>;

  const capacity = exam.capacity_summary;
  const entries = exam.entries ?? [];

  return (
    <div className="page">
      <PageHeader
        eyebrow="Examination Management"
        title={exam.course_title}
        description={`Exam #${exam.exam_id} — ${formatDate(exam.exam_date)}`}
        actions={
          <>
            <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate("/examinations/exams")}>Back</Button>
            <Button variant="secondary" icon={Pencil} onClick={() => { setFormError(""); setFieldErrors({}); setEditOpen(true); }}>Edit</Button>
            <Button variant="danger" icon={Trash2} onClick={() => setDeleteExamOpen(true)}>Delete</Button>
          </>
        }
      />

      {!capacity.capacity_ok && entries.length > 0 ? (
        <InfoBanner tone="warning" title="Room capacity warning">
          Allocated rooms provide <strong>{capacity.total_capacity}</strong> seats for <strong>{capacity.entry_count}</strong> entries. Allocate additional rooms or a larger room.
        </InfoBanner>
      ) : null}

      <Card title="Exam overview">
        <DetailGrid items={[
          { label: "Exam ID", value: `#${exam.exam_id}` },
          { label: "Course", value: <Link className="link" to={`/courses/${exam.course_id}`}>{exam.course_title}</Link> },
          { label: "Exam date", value: formatDate(exam.exam_date) },
          { label: "Entries", value: capacity.entry_count },
          { label: "Total room capacity", value: capacity.total_capacity },
          { label: "Capacity status", value: capacity.capacity_ok ? "Sufficient" : "Insufficient" },
        ]} />
        <div style={{ marginTop: 16 }}>
          <Link to={`/assets/allocations?exam_id=${exam.exam_id}`}><Button variant="secondary" icon={DoorOpen}>View allocations</Button></Link>
        </div>
      </Card>

      <Card
        title="Exam entries & results"
        description="Students entered for this exam and their recorded results. Results generate academic records automatically."
        actions={<Button variant="secondary" size="sm" icon={UserPlus} onClick={() => { setFormError(""); setFieldErrors({}); setEntryOpen(true); }}>Add entry</Button>}
      >
        <DataTable
          rows={entries}
          emptyTitle="No exam entries"
          emptyDescription="Add students to this exam before recording results."
          columns={[
            { key: "entry_id", header: "Entry", render: (r) => `#${r.entry_id}` },
            { key: "student", header: "Student", render: (r) => <Link className="table-link" to={`/students/${r.student_id}`}>{r.student_name}</Link> },
            { key: "score", header: "Score", render: (r) => r.result_id ? r.score : <span className="muted">Not recorded</span> },
            { key: "grade", header: "Grade", render: (r) => <GradeBadge grade={r.final_grade} /> },
            {
              key: "actions",
              header: "Actions",
              align: "right",
              render: (r) => (
                <div className="table-actions">
                  <Button variant="secondary" size="sm" icon={r.result_id ? Pencil : Plus} onClick={() => { setScoreTarget(r); setScoreValue(r.result_id ? String(r.score) : ""); setFormError(""); setFieldErrors({}); }}>
                    {r.result_id ? "Edit result" : "Record result"}
                  </Button>
                  {r.result_id ? <IconButton label="Delete result" icon={Trash2} className="danger" onClick={() => setDeleteResultTarget({ result_id: r.result_id, student_name: r.student_name })} /> : null}
                  <IconButton label="Remove entry" icon={Trash2} className="danger" onClick={() => setDeleteEntryTarget(r)} />
                </div>
              ),
            },
          ]}
        />
      </Card>

      <div className="two-col">
        <Card
          title="Invigilators"
          description="Staff assigned to supervise this exam."
          actions={<Button variant="secondary" size="sm" icon={ShieldCheck} onClick={() => { setFormError(""); setFieldErrors({}); setInvigilatorOpen(true); }}>Assign invigilator</Button>}
        >
          <DataTable
            rows={exam.invigilators ?? []}
            emptyTitle="No invigilators assigned"
            emptyDescription="Assign at least one invigilator for this exam."
            columns={[
              { key: "name", header: "Invigilator", render: (r) => <Link className="table-link" to={`/examinations/invigilators/${r.invigilator_id}`}>{r.name}</Link> },
              { key: "invigilator_id", header: "ID", render: (r) => `#${r.invigilator_id}` },
              { key: "actions", header: "", align: "right", render: (r) => <IconButton label="Remove assignment" icon={Trash2} className="danger" onClick={() => setRemoveInvigilatorTarget(r)} /> },
            ]}
          />
        </Card>

        <Card
          title="Room allocations"
          description="Rooms assigned for this exam."
          actions={<Button variant="secondary" size="sm" icon={DoorOpen} onClick={() => { setFormError(""); setFieldErrors({}); setRoomOpen(true); }}>Allocate room</Button>}
        >
          <DataTable
            rows={exam.rooms ?? []}
            emptyTitle="No rooms allocated"
            emptyDescription="Allocate rooms so the exam has enough capacity."
            columns={[
              { key: "room", header: "Room", render: (r) => <Link className="table-link" to={`/assets/rooms/${r.room_id}`}>{roomLabel(r)}</Link> },
              { key: "equipment_count", header: "Equipment" },
              { key: "actions", header: "", align: "right", render: (r) => <IconButton label="Remove allocation" icon={Trash2} className="danger" onClick={() => setRemoveRoomTarget(r)} /> },
            ]}
          />
        </Card>
      </div>

      <FormModal open={editOpen} onClose={() => setEditOpen(false)} title="Edit exam" submitting={updateMutation.isPending} error={formError} onSubmit={(e) => { e.preventDefault(); const errors = {}; if (!editForm.course_id) errors.course_id = "Select a course."; if (!editForm.exam_date) errors.exam_date = "Exam date is required."; setFieldErrors(errors); if (Object.keys(errors).length) return; updateMutation.mutate({ course_id: Number(editForm.course_id), exam_date: editForm.exam_date }); }}>
        <EntitySelect label="Course" required error={fieldErrors.course_id} value={editForm.course_id} onChange={(v) => setEditForm((f) => ({ ...f, course_id: v }))} queryKey={["courses", "options"]} queryFn={() => endpoints.courses.list({ page: 1, pageSize: 100, sortBy: "title", sortDir: "asc" })} getOption={(c) => ({ value: c.course_id, label: c.title })} placeholder="Select a course" />
        <Field label="Exam date" required error={fieldErrors.exam_date}><Input type="date" value={editForm.exam_date} onChange={(e) => setEditForm((f) => ({ ...f, exam_date: e.target.value }))} /></Field>
      </FormModal>

      <FormModal open={entryOpen} onClose={() => setEntryOpen(false)} title="Add exam entry" description="Enter a student for this exam. A warning is shown if the student is not registered in the course." submitLabel="Add entry" submitting={entryMutation.isPending} error={formError} onSubmit={(e) => { e.preventDefault(); if (!studentId) { setFieldErrors({ student_id: "Select a student." }); return; } setFieldErrors({}); entryMutation.mutate(studentId); }}>
        <EntitySelect label="Student" required error={fieldErrors.student_id || fieldErrors.student} value={studentId} onChange={setStudentId} queryKey={["students", "options"]} queryFn={() => endpoints.students.list({ page: 1, pageSize: 100, sortBy: "name", sortDir: "asc" })} getOption={(s) => ({ value: s.student_id, label: `#${s.student_id} — ${s.name}` })} placeholder="Select a student" />
      </FormModal>

      <FormModal open={!!scoreTarget} onClose={() => setScoreTarget(null)} title={scoreTarget?.result_id ? "Edit result" : "Record result"} description={scoreTarget ? `${scoreTarget.student_name} — exam #${exam.exam_id}` : ""} submitLabel={scoreTarget?.result_id ? "Save score" : "Record result"} submitting={scoreMutation.isPending} error={formError} onSubmit={(e) => { e.preventDefault(); const n = Number(scoreValue); if (scoreValue === "" || Number.isNaN(n) || n < 0 || n > 100) { setFieldErrors({ score: "Score must be between 0 and 100." }); return; } setFieldErrors({}); scoreMutation.mutate({ entry: scoreTarget, score: n }); }}>
        <Field label="Score" required error={fieldErrors.score} hint="Grade is calculated automatically: A ≥ 90, B ≥ 80, C ≥ 70, D ≥ 60, F below 60.">
          <Input type="number" min="0" max="100" step="0.01" value={scoreValue} onChange={(e) => setScoreValue(e.target.value)} />
        </Field>
      </FormModal>

      <FormModal open={invigilatorOpen} onClose={() => setInvigilatorOpen(false)} title="Assign invigilator" submitLabel="Assign" submitting={assignMutation.isPending} error={formError} onSubmit={(e) => { e.preventDefault(); if (!invigilatorId) { setFieldErrors({ invigilator_id: "Select an invigilator." }); return; } setFieldErrors({}); assignMutation.mutate(invigilatorId); }}>
        <EntitySelect label="Invigilator" required error={fieldErrors.invigilator_id || fieldErrors.invigilator} value={invigilatorId} onChange={setInvigilatorId} queryKey={["invigilators", "options"]} queryFn={() => endpoints.invigilators.list({ page: 1, pageSize: 100, sortBy: "name", sortDir: "asc" })} getOption={(i) => ({ value: i.invigilator_id, label: i.name })} placeholder="Select an invigilator" />
      </FormModal>

      <FormModal open={roomOpen} onClose={() => setRoomOpen(false)} title="Allocate room" description="A warning is shown if total room capacity is below the entry count." submitLabel="Allocate" submitting={roomMutation.isPending} error={formError} onSubmit={(e) => { e.preventDefault(); if (!roomId) { setFieldErrors({ room_id: "Select a room." }); return; } setFieldErrors({}); roomMutation.mutate(roomId); }}>
        <EntitySelect label="Room" required error={fieldErrors.room_id || fieldErrors.room} value={roomId} onChange={setRoomId} queryKey={["rooms", "options"]} queryFn={() => endpoints.rooms.list({ page: 1, pageSize: 100, sortBy: "room_id", sortDir: "asc" })} getOption={(r) => ({ value: r.room_id, label: `${roomLabel(r)} — ${r.allocation_count ?? 0} allocations` })} placeholder="Select a room" />
      </FormModal>

      <ConfirmDialog open={deleteExamOpen} title="Delete exam" message={`Delete exam #${exam.exam_id}? This is blocked while entries, invigilators, or room allocations exist.`} loading={deleteMutation.isPending} onCancel={() => setDeleteExamOpen(false)} onConfirm={() => deleteMutation.mutate()} />
      <ConfirmDialog open={!!deleteEntryTarget} title="Remove exam entry" message={deleteEntryTarget ? `Remove ${deleteEntryTarget.student_name} from this exam? Entries with recorded results must have the result deleted first.` : ""} loading={deleteEntryMutation.isPending} onCancel={() => setDeleteEntryTarget(null)} onConfirm={() => deleteEntryMutation.mutate(deleteEntryTarget.entry_id)} />
      <ConfirmDialog open={!!deleteResultTarget} title="Delete result" message={deleteResultTarget ? `Delete the result for ${deleteResultTarget.student_name}? The linked academic record will also be deleted.` : ""} loading={deleteResultMutation.isPending} onCancel={() => setDeleteResultTarget(null)} onConfirm={() => deleteResultMutation.mutate(deleteResultTarget.result_id)} />
      <ConfirmDialog open={!!removeInvigilatorTarget} title="Remove invigilator" message={removeInvigilatorTarget ? `Remove ${removeInvigilatorTarget.name} from this exam?` : ""} loading={removeAssignmentMutation.isPending} onCancel={() => setRemoveInvigilatorTarget(null)} onConfirm={() => removeAssignmentMutation.mutate(removeInvigilatorTarget)} />
      <ConfirmDialog open={!!removeRoomTarget} title="Remove room allocation" message={removeRoomTarget ? `Remove ${roomLabel(removeRoomTarget)} from this exam?` : ""} loading={removeRoomMutation.isPending} onCancel={() => setRemoveRoomTarget(null)} onConfirm={() => removeRoomMutation.mutate(removeRoomTarget.alloc_id)} />
    </div>
  );
}
