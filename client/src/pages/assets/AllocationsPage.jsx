import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { qk } from "../../api/queryKeys.js";
import { useDebounce } from "../../hooks/useDebounce.js";
import { useToast } from "../../components/Toast.jsx";
import { Button, Card, ConfirmDialog, DataTable, ErrorState, Field, IconButton, PageHeader, Pagination, SearchBar } from "../../components/ui.jsx";
import { EntitySelect, FormModal } from "../../components/forms.jsx";
import { formatDate, roomLabel } from "../../utils/format.js";

export default function AllocationsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState("");
  const search = useDebounce(searchInput, 300);
  const [examId, setExamId] = useState(searchParams.get("exam_id") || "");
  const [roomId, setRoomId] = useState(searchParams.get("room_id") || "");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("alloc_id");
  const [sortDir, setSortDir] = useState("desc");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ exam_id: searchParams.get("exam_id") || "", room_id: searchParams.get("room_id") || "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    setExamId(searchParams.get("exam_id") || "");
    setRoomId(searchParams.get("room_id") || "");
    if (searchParams.get("new") === "1") { setModalOpen(true); setForm({ exam_id: searchParams.get("exam_id") || "", room_id: searchParams.get("room_id") || "" }); searchParams.delete("new"); setSearchParams(searchParams, { replace: true }); }
  }, [searchParams, setSearchParams]);
  useEffect(() => { setPage(1); }, [search, examId, roomId]);

  const params = useMemo(() => ({ page, pageSize: 10, search, exam_id: examId || undefined, room_id: roomId || undefined, sortBy, sortDir }), [page, search, examId, roomId, sortBy, sortDir]);
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: qk.allocations(params), queryFn: () => endpoints.allocations.list(params) });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["room-allocations"] });
    queryClient.invalidateQueries({ queryKey: ["rooms"] });
    queryClient.invalidateQueries({ queryKey: ["room"] });
    queryClient.invalidateQueries({ queryKey: ["exam"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const createMutation = useMutation({
    mutationFn: () => endpoints.allocations.create({ exam_id: Number(form.exam_id), room_id: Number(form.room_id) }),
    onSuccess: (response) => {
      toast.success("Room allocated to the exam.");
      if (response.warning) toast.warning(response.warning);
      setModalOpen(false); setForm({ exam_id: examId || "", room_id: roomId || "" }); setFieldErrors({}); setFormError(""); invalidate();
    },
    onError: (err) => { setFormError(err.message); setFieldErrors(err.fields || {}); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => endpoints.allocations.remove(id),
    onSuccess: () => { toast.success("Room allocation removed."); setDeleteTarget(null); invalidate(); },
    onError: (err) => toast.error(err.message),
  });

  const onSubmit = (e) => {
    e.preventDefault();
    const errors = {};
    if (!form.exam_id) errors.exam_id = "Select an exam.";
    if (!form.room_id) errors.room_id = "Select a room.";
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    createMutation.mutate();
  };
  const handleSort = (key) => { if (sortBy === key) setSortDir((d) => d === "asc" ? "desc" : "asc"); else { setSortBy(key); setSortDir("asc"); } };

  const rows = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className="page">
      <PageHeader eyebrow="Assets & Facilities" title="Room Allocations" description="Allocate rooms to exams. A warning is shown when total room capacity is below the number of exam entries." actions={<Button icon={Plus} onClick={() => { setForm({ exam_id: examId || "", room_id: roomId || "" }); setFormError(""); setFieldErrors({}); setModalOpen(true); }}>New allocation</Button>} />
      <Card>
        <div className="filter-bar">
          <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search course or room type..." />
          <div style={{ minWidth: 250 }}><EntitySelect label="Exam" value={examId} onChange={(v) => { const s = v ? String(v) : ""; setExamId(s); const next = new URLSearchParams(searchParams); if (s) next.set("exam_id", s); else next.delete("exam_id"); setSearchParams(next, { replace: true }); }} queryKey={["exams", "options"]} queryFn={() => endpoints.exams.list({ page: 1, pageSize: 100, sortBy: "exam_date", sortDir: "desc" })} getOption={(e) => ({ value: e.exam_id, label: `#${e.exam_id} — ${e.course_title} — ${formatDate(e.exam_date)}` })} placeholder="All exams" /></div>
          <div style={{ minWidth: 250 }}><EntitySelect label="Room" value={roomId} onChange={(v) => { const s = v ? String(v) : ""; setRoomId(s); const next = new URLSearchParams(searchParams); if (s) next.set("room_id", s); else next.delete("room_id"); setSearchParams(next, { replace: true }); }} queryKey={["rooms", "options"]} queryFn={() => endpoints.rooms.list({ page: 1, pageSize: 100, sortBy: "room_id", sortDir: "asc" })} getOption={(r) => ({ value: r.room_id, label: roomLabel(r) })} placeholder="All rooms" /></div>
        </div>
        {isError ? <div style={{ padding: 20 }}><ErrorState message={error.message} onRetry={refetch} /></div> : (
          <>
            <DataTable
              loading={isLoading} rows={rows} sortBy={sortBy} sortDir={sortDir} onSort={handleSort}
              emptyTitle="No room allocations" emptyDescription="Allocate a room to an exam."
              columns={[
                { key: "alloc_id", header: "Allocation", sortKey: "alloc_id", render: (r) => `#${r.alloc_id}` },
                { key: "exam", header: "Exam", render: (r) => <Link className="table-link" to={`/examinations/exams/${r.exam_id}`}>#{r.exam_id} — {r.course_title}</Link> },
                { key: "exam_date", header: "Exam date", render: (r) => formatDate(r.exam_date) },
                { key: "room", header: "Room", render: (r) => <Link className="table-link" to={`/assets/rooms/${r.room_id}`}>{roomLabel(r)}</Link> },
                { key: "entry_count", header: "Entries" },
                { key: "actions", header: "Actions", align: "right", render: (r) => <IconButton label="Remove allocation" icon={Trash2} className="danger" onClick={() => setDeleteTarget(r)} /> },
              ]}
            />
            <Pagination page={meta?.page || 1} totalPages={meta?.totalPages || 0} total={meta?.total || 0} pageSize={meta?.pageSize || 10} onPageChange={setPage} />
          </>
        )}
      </Card>

      <FormModal open={modalOpen} onClose={() => setModalOpen(false)} title="New room allocation" description="A warning is shown if the total allocated capacity is less than the exam entry count." submitLabel="Allocate room" submitting={createMutation.isPending} error={formError} onSubmit={onSubmit}>
        <EntitySelect label="Exam" required error={fieldErrors.exam_id || fieldErrors.exam} value={form.exam_id} onChange={(v) => setForm((f) => ({ ...f, exam_id: v }))} queryKey={["exams", "options"]} queryFn={() => endpoints.exams.list({ page: 1, pageSize: 100, sortBy: "exam_date", sortDir: "desc" })} getOption={(e) => ({ value: e.exam_id, label: `#${e.exam_id} — ${e.course_title} — ${formatDate(e.exam_date)}` })} placeholder="Select an exam" />
        <EntitySelect label="Room" required error={fieldErrors.room_id || fieldErrors.room} value={form.room_id} onChange={(v) => setForm((f) => ({ ...f, room_id: v }))} queryKey={["rooms", "options"]} queryFn={() => endpoints.rooms.list({ page: 1, pageSize: 100, sortBy: "room_id", sortDir: "asc" })} getOption={(r) => ({ value: r.room_id, label: roomLabel(r) })} placeholder="Select a room" />
      </FormModal>

      <ConfirmDialog open={!!deleteTarget} title="Remove room allocation" message={deleteTarget ? `Remove ${roomLabel(deleteTarget)} from exam #${deleteTarget.exam_id} (${deleteTarget.course_title})?` : ""} loading={deleteMutation.isPending} onCancel={() => setDeleteTarget(null)} onConfirm={() => deleteMutation.mutate(deleteTarget.alloc_id)} />
    </div>
  );
}
