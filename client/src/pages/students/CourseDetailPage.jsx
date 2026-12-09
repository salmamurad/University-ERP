import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CalendarPlus, Pencil, Plus, Trash2 } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { qk } from "../../api/queryKeys.js";
import { useToast } from "../../components/Toast.jsx";
import { Button, Card, ConfirmDialog, DataTable, DetailGrid, ErrorState, Field, IconButton, Input, PageHeader, Spinner } from "../../components/ui.jsx";
import { EntitySelect, FormModal } from "../../components/forms.jsx";
import { formatDate } from "../../utils/format.js";

export default function CourseDetailPage() {
  const { id } = useParams();
  const courseId = Number(id);
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ title: "", credits: 3 });
  const [regOpen, setRegOpen] = useState(false);
  const [studentId, setStudentId] = useState("");
  const [examOpen, setExamOpen] = useState(false);
  const [examDate, setExamDate] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [removeReg, setRemoveReg] = useState(null);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: qk.course(courseId), queryFn: () => endpoints.courses.get(courseId) });
  const course = data?.data;

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["course", courseId] });
    queryClient.invalidateQueries({ queryKey: ["courses"] });
    queryClient.invalidateQueries({ queryKey: ["course-registrations"] });
    queryClient.invalidateQueries({ queryKey: ["exams"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const updateMutation = useMutation({
    mutationFn: (payload) => endpoints.courses.update(courseId, payload),
    onSuccess: () => { toast.success("Course updated."); setEditOpen(false); setFormError(""); setFieldErrors({}); invalidate(); },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const deleteMutation = useMutation({
    mutationFn: () => endpoints.courses.remove(courseId),
    onSuccess: () => { toast.success("Course deleted."); navigate("/courses"); },
    onError: (err) => toast.error(err.message),
  });

  const regMutation = useMutation({
    mutationFn: () => endpoints.registrations.create({ student_id: Number(studentId), course_id: courseId }),
    onSuccess: () => { toast.success("Student registered in course."); setRegOpen(false); setStudentId(""); setFormError(""); invalidate(); },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const removeRegMutation = useMutation({
    mutationFn: (regId) => endpoints.registrations.remove(regId),
    onSuccess: () => { toast.success("Registration removed."); setRemoveReg(null); invalidate(); },
    onError: (err) => toast.error(err.message),
  });

  const examMutation = useMutation({
    mutationFn: () => endpoints.exams.create({ course_id: courseId, exam_date: examDate }),
    onSuccess: (response) => { toast.success("Exam created."); setExamOpen(false); setExamDate(""); setFormError(""); invalidate(); navigate(`/examinations/exams/${response.data.exam_id}`); },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  if (isLoading) return <div className="page"><Spinner label="Loading course..." /></div>;
  if (isError) return <div className="page"><ErrorState message={error.message} onRetry={refetch} /></div>;

  return (
    <div className="page">
      <PageHeader
        eyebrow="Student Management"
        title={course.title}
        description={`Course #${course.course_id} — ${course.credits} credits`}
        actions={<><Button variant="secondary" icon={ArrowLeft} onClick={() => navigate("/courses")}>Back</Button><Button variant="secondary" icon={Pencil} onClick={() => { setEditForm({ title: course.title, credits: course.credits }); setFormError(""); setFieldErrors({}); setEditOpen(true); }}>Edit</Button><Button variant="danger" icon={Trash2} onClick={() => setDeleteOpen(true)}>Delete</Button></>}
      />

      <Card title="Course details">
        <DetailGrid items={[
          { label: "Course ID", value: `#${course.course_id}` },
          { label: "Title", value: course.title },
          { label: "Credits", value: course.credits },
          { label: "Registrations", value: course.registrations.length },
          { label: "Exams", value: course.exams.length },
          { label: "Total result records", value: course.exams.reduce((sum, e) => sum + Number(e.result_count || 0), 0) },
        ]} />
      </Card>

      <div className="two-col">
        <Card title="Registered students" description="Students registered in this course." actions={<Button variant="secondary" size="sm" icon={Plus} onClick={() => { setFormError(""); setFieldErrors({}); setRegOpen(true); }}>Register student</Button>}>
          <DataTable rows={course.registrations} emptyTitle="No registrations" emptyDescription="Register a student in this course." columns={[
            { key: "student_name", header: "Student", render: (r) => <Link className="table-link" to={`/students/${r.student_id}`}>{r.student_name}</Link> },
            { key: "reg_id", header: "Registration", render: (r) => `#${r.reg_id}` },
            { key: "actions", header: "Actions", align: "right", render: (r) => <IconButton label="Remove registration" icon={Trash2} className="danger" onClick={() => setRemoveReg(r)} /> },
          ]} />
        </Card>

        <Card title="Course exams" description="Exams created for this course." actions={<Button variant="secondary" size="sm" icon={CalendarPlus} onClick={() => { setFormError(""); setFieldErrors({}); setExamOpen(true); }}>Create exam</Button>}>
          <DataTable rows={course.exams} emptyTitle="No exams" emptyDescription="Create an exam for this course." columns={[
            { key: "exam", header: "Exam", render: (r) => <Link className="table-link" to={`/examinations/exams/${r.exam_id}`}>#{r.exam_id}</Link> },
            { key: "exam_date", header: "Date", render: (r) => formatDate(r.exam_date) },
            { key: "entry_count", header: "Entries" },
            { key: "result_count", header: "Results" },
            { key: "invigilator_count", header: "Invigilators" },
            { key: "room_count", header: "Rooms" },
          ]} />
        </Card>
      </div>

      <FormModal open={editOpen} onClose={() => setEditOpen(false)} title="Edit course" submitting={updateMutation.isPending} error={formError} onSubmit={(e) => { e.preventDefault(); const errors = {}; if (!editForm.title.trim()) errors.title = "Course title is required."; if (!editForm.credits || Number(editForm.credits) < 1) errors.credits = "Credits must be at least 1."; setFieldErrors(errors); if (Object.keys(errors).length) return; updateMutation.mutate({ title: editForm.title.trim(), credits: Number(editForm.credits) }); }}>
        <Field label="Course title" required error={fieldErrors.title}><Input value={editForm.title} onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))} maxLength={100} /></Field>
        <Field label="Credits" required error={fieldErrors.credits}><Input type="number" min="1" max="30" value={editForm.credits} onChange={(e) => setEditForm((f) => ({ ...f, credits: e.target.value }))} /></Field>
      </FormModal>

      <FormModal open={regOpen} onClose={() => setRegOpen(false)} title="Register student" submitLabel="Register" submitting={regMutation.isPending} error={formError} onSubmit={(e) => { e.preventDefault(); if (!studentId) { setFieldErrors({ student_id: "Select a student." }); return; } setFieldErrors({}); regMutation.mutate(); }}>
        <EntitySelect label="Student" required error={fieldErrors.student_id || fieldErrors.student} value={studentId} onChange={setStudentId} queryKey={["students", "options"]} queryFn={() => endpoints.students.list({ page: 1, pageSize: 100, sortBy: "name", sortDir: "asc" })} getOption={(s) => ({ value: s.student_id, label: `#${s.student_id} — ${s.name}` })} placeholder="Select a student" />
      </FormModal>

      <FormModal open={examOpen} onClose={() => setExamOpen(false)} title="Create exam" description={`Course: ${course.title}`} submitLabel="Create exam" submitting={examMutation.isPending} error={formError} onSubmit={(e) => { e.preventDefault(); if (!examDate) { setFieldErrors({ exam_date: "Exam date is required." }); return; } setFieldErrors({}); examMutation.mutate(); }}>
        <Field label="Exam date" required error={fieldErrors.exam_date}><Input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} /></Field>
      </FormModal>

      <ConfirmDialog open={deleteOpen} title="Delete course" message={`Delete "${course.title}"? This is blocked if the course has registrations or exams.`} loading={deleteMutation.isPending} onCancel={() => setDeleteOpen(false)} onConfirm={() => deleteMutation.mutate()} />
      <ConfirmDialog open={!!removeReg} title="Remove registration" message={removeReg ? `Remove ${removeReg.student_name} from this course?` : ""} loading={removeRegMutation.isPending} onCancel={() => setRemoveReg(null)} onConfirm={() => removeRegMutation.mutate(removeReg.reg_id)} />
    </div>
  );
}
