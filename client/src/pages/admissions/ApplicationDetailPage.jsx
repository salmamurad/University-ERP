import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, Clock3, Pencil, Plus, Trash2, XCircle } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { qk } from "../../api/queryKeys.js";
import { useToast } from "../../components/Toast.jsx";
import { Button, Card, ConfirmDialog, DataTable, DetailGrid, ErrorState, Field, IconButton, InfoBanner, Input, PageHeader, Select, Spinner, StatusBadge } from "../../components/ui.jsx";
import { FormModal } from "../../components/forms.jsx";
import { APPLICATION_STATUSES } from "../../utils/constants.js";

const emptyDoc = { doc_type: "" };

export default function ApplicationDetailPage() {
  const { id } = useParams();
  const applicationId = Number(id);
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ applicant_name: "" });
  const [statusForm, setStatusForm] = useState("");
  const [docModal, setDocModal] = useState({ open: false, doc: null });
  const [docForm, setDocForm] = useState(emptyDoc);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [deleteAppTarget, setDeleteAppTarget] = useState(false);
  const [deleteDocTarget, setDeleteDocTarget] = useState(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: qk.application(applicationId),
    queryFn: () => endpoints.applications.get(applicationId),
  });

  const application = data?.data;
  const documents = application?.documents ?? [];

  useEffect(() => {
    if (application) {
      setEditForm({ applicant_name: application.applicant_name || "" });
      setStatusForm(application.status || "Submitted");
    }
  }, [application]);

  const invalidateApplication = () => {
    queryClient.invalidateQueries({ queryKey: ["application", applicationId] });
    queryClient.invalidateQueries({ queryKey: ["applications"] });
    queryClient.invalidateQueries({ queryKey: ["admission-documents"] });
    queryClient.invalidateQueries({ queryKey: ["students"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const updateMutation = useMutation({
    mutationFn: (payload) => endpoints.applications.update(applicationId, payload),
    onSuccess: () => { toast.success("Application updated."); setEditOpen(false); setFormError(""); setFieldErrors({}); invalidateApplication(); },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const statusMutation = useMutation({
    mutationFn: (status) => endpoints.applications.updateStatus(applicationId, status),
    onSuccess: (response) => {
      const created = response?.data?.createdStudent;
      toast.success(
        created
          ? `Application approved. Student #${created.student_id} was created automatically.`
          : "Application status updated."
      );
      setFormError("");
      invalidateApplication();
    },
    onError: (err) => { setFormError(err.message); },
  });

  const deleteAppMutation = useMutation({
    mutationFn: () => endpoints.applications.remove(applicationId),
    onSuccess: () => { toast.success("Application deleted."); navigate("/admissions/applications"); },
    onError: (err) => toast.error(err.message),
  });

  const docMutation = useMutation({
    mutationFn: ({ doc, payload }) =>
      doc ? endpoints.documents.update(doc.doc_id, payload) : endpoints.documents.create(payload),
    onSuccess: () => {
      toast.success(docModal.doc ? "Document updated." : "Document added.");
      setDocModal({ open: false, doc: null });
      setDocForm(emptyDoc);
      setFormError("");
      setFieldErrors({});
      invalidateApplication();
    },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const deleteDocMutation = useMutation({
    mutationFn: (docId) => endpoints.documents.remove(docId),
    onSuccess: () => { toast.success("Document deleted."); setDeleteDocTarget(null); invalidateApplication(); },
    onError: (err) => toast.error(err.message),
  });

  const openDoc = (doc = null) => {
    setDocModal({ open: true, doc });
    setDocForm(doc ? { doc_type: doc.doc_type || "" } : emptyDoc);
    setFormError("");
    setFieldErrors({});
  };

  if (isLoading) return <div className="page"><Spinner label="Loading application..." /></div>;
  if (isError) return <div className="page"><ErrorState message={error.message} onRetry={refetch} /></div>;

  return (
    <div className="page">
      <PageHeader
        eyebrow="Admissions"
        title={application.applicant_name}
        description={`Application #${application.application_id}`}
        actions={
          <>
            <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate("/admissions/applications")}>Back</Button>
            <Button variant="secondary" icon={Pencil} onClick={() => { setFormError(""); setFieldErrors({}); setEditOpen(true); }}>Edit</Button>
            <Button variant="danger" icon={Trash2} onClick={() => setDeleteAppTarget(true)}>Delete</Button>
          </>
        }
      />

      {application.student_id ? (
        <InfoBanner tone="success" title="Student record created">
          Approving this application created the student record automatically. The admission decision is now locked.
        </InfoBanner>
      ) : application.status === "Approved" ? (
        <InfoBanner tone="warning" title="Student record missing">
          This application is approved but has no student record. Click <strong>Approve</strong> again to create it.
        </InfoBanner>
      ) : (
        <InfoBanner tone="info" title="Review before approval">
          New applications start as <strong>Submitted</strong>. Approving this application will automatically create the student record.
        </InfoBanner>
      )}

      <Card title="Application details">
        <DetailGrid items={[
          { label: "Application ID", value: `#${application.application_id}` },
          { label: "Applicant name", value: application.applicant_name },
          { label: "Status", value: <StatusBadge status={application.status} /> },
          { label: "Linked student", value: application.student_id ? <Link className="link" to={`/students/${application.student_id}`}>{application.student_name || `Student #${application.student_id}`}</Link> : <span className="muted">Not created</span> },
          { label: "Documents", value: documents.length },
        ]} />
        <div style={{ marginTop: 16 }}>
          <Field
            label="Admission decision"
            hint={application.student_id
              ? "A student record exists, so the decision is locked."
              : "Approving the application creates the student record automatically."}
          >
            <div className="inline-actions" style={{ flexWrap: "wrap" }}>
              <Button
                variant="secondary"
                icon={Clock3}
                disabled={!!application.student_id || application.status === "Under Review"}
                loading={statusMutation.isPending && statusForm === "Under Review"}
                onClick={() => { setStatusForm("Under Review"); statusMutation.mutate("Under Review"); }}
              >
                Mark under review
              </Button>
              <Button
                icon={CheckCircle2}
                disabled={!!application.student_id}
                loading={statusMutation.isPending && statusForm === "Approved"}
                onClick={() => { setStatusForm("Approved"); statusMutation.mutate("Approved"); }}
              >
                {application.status === "Approved" && !application.student_id ? "Create student" : "Approve"}
              </Button>
              <Button
                variant="danger"
                icon={XCircle}
                disabled={!!application.student_id || application.status === "Rejected"}
                loading={statusMutation.isPending && statusForm === "Rejected"}
                onClick={() => { setStatusForm("Rejected"); statusMutation.mutate("Rejected"); }}
              >
                Reject
              </Button>
            </div>
          </Field>
          <details style={{ marginTop: 12 }}>
            <summary className="muted" style={{ cursor: "pointer", fontSize: "0.84rem" }}>Change status manually</summary>
            <div className="inline-actions" style={{ marginTop: 10 }}>
              <Select value={statusForm} onChange={(e) => setStatusForm(e.target.value)} style={{ maxWidth: 240 }} disabled={!!application.student_id}>
                {APPLICATION_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </Select>
              <Button
                variant="secondary"
                disabled={!!application.student_id || statusForm === application.status}
                loading={statusMutation.isPending}
                onClick={() => statusMutation.mutate(statusForm)}
              >
                Update status
              </Button>
            </div>
          </details>
        </div>
      </Card>

      <Card
        title="Admission documents"
        description="Document types recorded for this application. File uploads are not available in the current schema."
        actions={<Button variant="secondary" size="sm" icon={Plus} onClick={() => openDoc()}>Add document</Button>}
      >
        <DataTable
          rows={documents}
          emptyTitle="No documents recorded"
          emptyDescription="Add the document types submitted with this application."
          columns={[
            { key: "doc_id", header: "ID", render: (r) => `#${r.doc_id}` },
            { key: "doc_type", header: "Document type", render: (r) => r.doc_type },
            {
              key: "actions",
              header: "Actions",
              align: "right",
              render: (r) => (
                <div className="table-actions">
                  <IconButton label="Edit" icon={Pencil} onClick={() => openDoc(r)} />
                  <IconButton label="Delete" icon={Trash2} className="danger" onClick={() => setDeleteDocTarget(r)} />
                </div>
              ),
            },
          ]}
        />
      </Card>

      <FormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit application"
        onSubmit={(e) => {
          e.preventDefault();
          const errors = {};
          if (!editForm.applicant_name.trim()) errors.applicant_name = "Applicant name is required.";
          setFieldErrors(errors);
          if (Object.keys(errors).length > 0) return;
          updateMutation.mutate({ applicant_name: editForm.applicant_name.trim() });
        }}
        submitting={updateMutation.isPending}
        error={formError}
      >
        <Field label="Applicant name" required error={fieldErrors.applicant_name}>
          <Input value={editForm.applicant_name} onChange={(e) => setEditForm((f) => ({ ...f, applicant_name: e.target.value }))} maxLength={100} />
        </Field>
      </FormModal>

      <FormModal
        open={docModal.open}
        onClose={() => setDocModal({ open: false, doc: null })}
        title={docModal.doc ? "Edit document" : "Add document"}
        submitLabel={docModal.doc ? "Save changes" : "Add document"}
        submitting={docMutation.isPending}
        error={formError}
        onSubmit={(e) => {
          e.preventDefault();
          if (!docForm.doc_type.trim()) { setFieldErrors({ doc_type: "Document type is required." }); return; }
          setFieldErrors({});
          docMutation.mutate({ doc: docModal.doc, payload: { application_id: applicationId, doc_type: docForm.doc_type.trim() } });
        }}
      >
        <Field label="Document type" required error={fieldErrors.doc_type} hint="Examples: National ID, Transcript, Certificate">
          <Input value={docForm.doc_type} onChange={(e) => setDocForm({ doc_type: e.target.value })} maxLength={100} />
        </Field>
      </FormModal>

      <ConfirmDialog
        open={deleteAppTarget}
        title="Delete application"
        message="Delete this application? Its admission documents will also be deleted. This cannot be undone."
        loading={deleteAppMutation.isPending}
        onCancel={() => setDeleteAppTarget(false)}
        onConfirm={() => deleteAppMutation.mutate()}
      />

      <ConfirmDialog
        open={!!deleteDocTarget}
        title="Delete document"
        message={deleteDocTarget ? `Delete the "${deleteDocTarget.doc_type}" document record?` : ""}
        loading={deleteDocMutation.isPending}
        onCancel={() => setDeleteDocTarget(null)}
        onConfirm={() => deleteDocMutation.mutate(deleteDocTarget.doc_id)}
      />
    </div>
  );
}
