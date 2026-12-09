import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { qk } from "../../api/queryKeys.js";
import { Button, Card, DetailGrid, ErrorState, GradeBadge, InfoBanner, PageHeader, Spinner, StatusBadge } from "../../components/ui.jsx";
import { formatDate } from "../../utils/format.js";

export default function AcademicRecordDetailPage() {
  const { id } = useParams();
  const recordId = Number(id);
  const navigate = useNavigate();
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: qk.academicRecord(recordId), queryFn: () => endpoints.academicRecords.get(recordId) });
  const record = data?.data;

  if (isLoading) return <div className="page"><Spinner label="Loading academic record..." /></div>;
  if (isError) return <div className="page"><ErrorState message={error.message} onRetry={refetch} /></div>;

  return (
    <div className="page">
      <PageHeader eyebrow="Student Management" title={`Academic Record #${record.record_id}`} description="Read-only record generated from an exam result." actions={<Button variant="secondary" icon={ArrowLeft} onClick={() => navigate("/academic-records")}>Back</Button>} />

      {!record.student_matches_result ? (
        <InfoBanner tone="danger" title="Data integrity warning">
          The academic record student does not match the student on the exam entry. This should be corrected through the exam results workflow.
        </InfoBanner>
      ) : (
        <InfoBanner tone="success" title="Consistency check passed">The academic record student matches the exam entry student.</InfoBanner>
      )}

      <Card title="Record details">
        <DetailGrid items={[
          { label: "Record ID", value: `#${record.record_id}` },
          { label: "Student", value: <Link className="link" to={`/students/${record.student_id}`}>{record.student_name} (#{record.student_id})</Link> },
          { label: "Consistency", value: record.student_matches_result ? <StatusBadge status="Available" /> : <StatusBadge status="Rejected" /> },
          { label: "Course", value: <Link className="link" to={`/courses/${record.course_id}`}>{record.course_title}</Link> },
          { label: "Exam", value: <Link className="link" to={`/examinations/exams/${record.exam_id}`}>Exam #{record.exam_id} — {formatDate(record.exam_date)}</Link> },
          { label: "Exam entry", value: `#${record.entry_id}` },
          { label: "Result ID", value: `#${record.result_id}` },
          { label: "Score", value: record.score },
          { label: "Final grade", value: <GradeBadge grade={record.final_grade} /> },
        ]} />
      </Card>

      <Card title="How this record was created" description="Academic records are managed by the examination workflow.">
        <p className="muted" style={{ fontSize: "0.9rem" }}>
          A result is recorded for an exam entry, and an academic record is created automatically with the final grade.
          Updating the result score recalculates the grade and updates this record. Deleting the result removes this record.
        </p>
        <div style={{ marginTop: 14 }}>
          <Link to={`/examinations/exams/${record.exam_id}`}>
            <Button variant="secondary">Open exam</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
