import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BookOpen, ClipboardList, Pencil, Plus, Trash2, UserPlus } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { qk } from "../../api/queryKeys.js";
import { useToast } from "../../components/Toast.jsx";
import { Button, Card, ConfirmDialog, DataTable, DetailGrid, ErrorState, Field, GradeBadge, IconButton, InfoBanner, Input, PageHeader, Spinner, StatusBadge } from "../../components/ui.jsx";
import { EntitySelect, FormModal } from "../../components/forms.jsx";
import { formatDate } from "../../utils/format.js";

export default function StudentDetailPage() {
  const { id } = useParams();
  const studentId = Number(id);
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [regOpen, setRegOpen] = useState(false);
  const [regCourse, setRegCourse] = useState("");
  const [examOpen, setExamOpen] = useState(false);
  const [examId, setExamId] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [removeReg, setRemoveReg] = useState(null);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: qk.student(studentId),
    queryFn: () => endpoints.students.get(studentId),
  });

  const student = data?.data;

  useEffect(() => { if (student) setEditName(student.name || ""); }, [student]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["student", studentId] });
    queryClient.invalidateQueries({ queryKey: ["students"] });
    queryClient.invalidateQueries({ queryKey: ["course-registrations"] });
    queryClient.invalidateQueries({ queryKey: ["exam-entries"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const updateMutation = useMutation({
    mutationFn: (payload) => endpoints.students.update(studentId, payload),
    onSuccess: () => { toast.success("Student updated."); setEditOpen(false); setFormError(""); setFieldErrors({}); invalidate(); },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const deleteMutation = useMutation({
    mutationFn: () => endpoints.students.remove(studentId),
    onSuccess: () => { toast.success("Student deleted."); navigate("/students/list"); },
    onError: (err) => toast.error(err.message),
  });

  const regMutation = useMutation({
    mutationFn: (courseId) => endpoints.registrations.create({ student_id: studentId, course_id: Number(courseId) }),
    onSuccess: () => { toast.success("Course registration added."); setRegOpen(false); setRegCourse(""); setFormError(""); invalidate(); },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const examMutation = useMutation({
    mutationFn: (idValue) => endpoints.entries.create({ student_id: studentId, exam_id: Number(idValue) }),
    onSuccess: (response) => {
      toast.success("Student added to the exam.");
      if (response.warning) toast.warning(response.warning);
      setExamOpen(false); setExamId(""); setFormError(""); invalidate();
    },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const removeRegMutation = useMutation({
    mutationFn: (regId) => endpoints.registrations.remove(regId),
    onSuccess: () => { toast.success("Course registration removed."); setRemoveReg(null); invalidate(); },
    onError: (err) => toast.error(err.message),
  });

  if (isLoading) return <div className="page"><Spinner label="Loading student..." /></div>;
  if (isError) return <div className="page"><ErrorState message={error.message} onRetry={refetch} /></div>;

  return (
    <div className="page">
      <PageHeader
        eyebrow="Student Management"
        title={student.name}
        description={`Student #${student.student_id}`}
        actions={
          <>
            <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate("/students/list")}>Back</Button>
            <Button variant="secondary" icon={Pencil} onClick={() => { setFormError(""); setFieldErrors({}); setEditOpen(true); }}>Edit</Button>
            <Button variant="danger" icon={Trash2} onClick={() => setDeleteOpen(true)}>Delete</Button>
          </>
        }
      />

      {student.academicRecords.some((r) => !r.student_matches_result) ? (
        <InfoBanner tone="danger" title="Data integrity warning">
          One or more academic records are linked to a different student than their exam entry. Review the academic records below.
        </InfoBanner>
      ) : null}

      <Card title="Student profile">
        <DetailGrid items={[
          { label: "Student ID", value: `#${student.student_id}` },
          { label: "Name", value: student.name },
          { label: "Application", value: <Link className="link" to={`/admissions/applications/${student.application_id}`}>#{student.application_id} — {student.applicant_name || "Application"}</Link> },
          { label: "Application status", value: <StatusBadge status={student.application_status} /> },
          { label: "Course registrations", value: student.registrations.length },
          { label: "Exam entries", value: student.exams.length },
        ]} />
      </Card>

      <Card
        title="Course registrations"
        description="Courses the student is currently registered in."
        actions={<Button variant="secondary" size="sm" icon={Plus} onClick={() => { setFormError(""); setFieldErrors({}); setRegOpen(true); }}>Register in course</Button>}
      >
        <DataTable
          rows={student.registrations}
          emptyTitle="No course registrations"
          emptyDescription="Register this student in a course to connect them with exams and results."
          columns={[
            { key: "course_title", header: "Course", render: (r) => <Link className="table-link" to={`/courses/${r.course_id}`}>{r.course_title}</Link> },
            { key: "credits", header: "Credits", render: (r) => r.credits },
            { key: "reg_id", header: "Registration", render: (r) => `#${r.reg_id}` },
            { key: "actions", header: "Actions", align: "right", render: (r) => <IconButton label="Remove registration" icon={Trash2} className="danger" onClick={() => setRemoveReg(r)} /> },
          ]}
        />
      </Card>

      <Card
        title="Exam history"
        description="Exam entries and results for this student."
        actions={<Button variant="secondary" size="sm" icon={ClipboardList} onClick={() => { setFormError(""); setFieldErrors({}); setExamOpen(true); }}>Add to exam</Button>}
      >
        <DataTable
          rows={student.exams}
          emptyTitle="No exam entries"
          emptyDescription="Add the student to an exam to record a result."
          columns={[
            { key: "exam", header: "Exam", render: (r) => <Link className="table-link" to={`/examinations/exams/${r.exam_id}`}>#{r.exam_id} — {r.course_title}</Link> },
            { key: "exam_date", header: "Exam date", render: (r) => formatDate(r.exam_date) },
            { key: "score", header: "Score", render: (r) => r.result_id ? r.score : <span className="muted">Pending</span> },
            { key: "grade", header: "Grade", render: (r) => <GradeBadge grade={r.final_grade} /> },
            { key: "entry_id", header: "Entry", render: (r) => `#${r.entry_id}` },
          ]}
        />
      </Card>

      <Card title="Academic records" description="Automatically generated from exam results. Read-only.">
        <DataTable
          rows={student.academicRecords}
          emptyTitle="No academic records"
          emptyDescription="Records appear after exam results are recorded."
          columns={[
            { key: "record_id", header: "Record", render: (r) => <Link className="table-link" to={`/academic-records/${r.record_id}`}>#{r.record_id}</Link> },
            { key: "course_title", header: "Course", render: (r) => <Link className="table-link" to={`/courses/${r.course_id}`}>{r.course_title}</Link> },
            { key: "exam_date", header: "Exam date", render: (r) => formatDate(r.exam_date) },
            { key: "score", header: "Score", render: (r) => r.score },
            { key: "final_grade", header: "Final grade", render: (r) => <GradeBadge grade={r.final_grade} /> },
            { key: "consistency", header: "Consistency", render: (r) => r.student_matches_result ? <StatusBadge status="Available" /> : <StatusBadge status="Rejected" /> },
          ]}
        />
      </Card>

      <FormModal open={editOpen} onClose={() => setEditOpen(false)} title="Edit student" onSubmit={(e) => { e.preventDefault(); if (!editName.trim()) { setFieldErrors({ name: "Student name is required." }); return; } setFieldErrors({}); updateMutation.mutate({ application_id: student.application_id, name: editName.trim() }); }} submitting={updateMutation.isPending} error={formError}>
        <Field label="Student name" required error={fieldErrors.name}>
          <Input value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={100} />
        </Field>
      </FormModal>

      <FormModal open={regOpen} onClose={() => setRegOpen(false)} title="Register in course" submitLabel="Register" submitting={regMutation.isPending} error={formError} onSubmit={(e) => { e.preventDefault(); if (!regCourse) { setFieldErrors({ course_id: "Select a course." }); return; } setFieldErrors({}); regMutation.mutate(regCourse); }}>
        <EntitySelect
          label="Course"
          required
          error={fieldErrors.course_id || fieldErrors.course}
          value={regCourse}
          onChange={setRegCourse}
          queryKey={["courses", "options"]}
          queryFn={() => endpoints.courses.list({ page: 1, pageSize: 100, sortBy: "title", sortDir: "asc" })}
          getOption={(c) => ({ value: c.course_id, label: `${c.title} — ${c.credits} credits` })}
          placeholder="Select a course"
        />
      </FormModal>

      <FormModal open={examOpen} onClose={() => setExamOpen(false)} title="Add student to exam" submitLabel="Add to exam" submitting={examMutation.isPending} error={formError} onSubmit={(e) => { e.preventDefault(); if (!examId) { setFieldErrors({ exam_id: "Select an exam." }); return; } setFieldErrors({}); examMutation.mutate(examId); }}>
        <EntitySelect
          label="Exam"
          required
          error={fieldErrors.exam_id || fieldErrors.exam}
          value={examId}
          onChange={setExamId}
          queryKey={["exams", "options"]}
          queryFn={() => endpoints.exams.list({ page: 1, pageSize: 100, sortBy: "exam_date", sortDir: "desc" })}
          getOption={(e) => ({ value: e.exam_id, label: `#${e.exam_id} — ${e.course_title} — ${formatDate(e.exam_date)}` })}
          placeholder="Select an exam"
        />
      </FormModal>

      <ConfirmDialog open={deleteOpen} title="Delete student" message={`Delete student "${student.name}"? This is blocked if related registrations, exam entries, or academic records exist.`} loading={deleteMutation.isPending} onCancel={() => setDeleteOpen(false)} onConfirm={() => deleteMutation.mutate()} />

      <ConfirmDialog open={!!removeReg} title="Remove course registration" message={removeReg ? `Remove the registration in "${removeReg.course_title}"?` : ""} loading={removeRegMutation.isPending} onCancel={() => setRemoveReg(null)} onConfirm={() => removeRegMutation.mutate(removeReg.reg_id)} />
    </div>
  );
}
