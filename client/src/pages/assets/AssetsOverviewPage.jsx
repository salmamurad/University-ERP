import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Building2, DoorOpen, Package, Plus, Wrench } from "lucide-react";
import { endpoints } from "../../api/endpoints.js";
import { Button, Card, DataTable, PageHeader, StatCard } from "../../components/ui.jsx";
import { formatNumber, roomLabel } from "../../utils/format.js";

export default function AssetsOverviewPage() {
  const rooms = useQuery({ queryKey: ["rooms", "overview"], queryFn: () => endpoints.rooms.list({ page: 1, pageSize: 5, sortBy: "room_id", sortDir: "desc" }) });
  const equipment = useQuery({ queryKey: ["equipment", "overview"], queryFn: () => endpoints.equipment.list({ page: 1, pageSize: 1 }) });
  const available = useQuery({ queryKey: ["equipment", "overview", "Available"], queryFn: () => endpoints.equipment.list({ page: 1, pageSize: 1, status: "Available" }) });
  const allocations = useQuery({ queryKey: ["room-allocations", "overview"], queryFn: () => endpoints.allocations.list({ page: 1, pageSize: 1 }) });

  return (
    <div className="page">
      <PageHeader
        eyebrow="Module 4"
        title="Assets & Facilities"
        description="Manage rooms, equipment, and room allocations for exams."
        actions={<Link to="/assets/rooms?new=1"><Button icon={Plus}>New room</Button></Link>}
      />

      <div className="stat-grid" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
        <StatCard label="Rooms" value={formatNumber(rooms.data?.meta?.total ?? 0)} icon={Building2} tone="primary" to="/assets/rooms" />
        <StatCard label="Equipment" value={formatNumber(equipment.data?.meta?.total ?? 0)} icon={Package} tone="info" to="/assets/equipment" />
        <StatCard label="Available Equipment" value={formatNumber(available.data?.meta?.total ?? 0)} icon={Wrench} tone="success" to="/assets/equipment?status=Available" />
        <StatCard label="Room Allocations" value={formatNumber(allocations.data?.meta?.total ?? 0)} icon={DoorOpen} tone="purple" to="/assets/allocations" />
      </div>

      <div className="module-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
        <Link to="/assets/rooms" className="module-card"><div className="module-card-icon"><Building2 size={20} /></div><p className="module-card-title">Rooms</p><p className="module-card-description">Manage classrooms, laboratories, lecture halls, and exam halls with capacities.</p><span className="module-card-link">Open rooms <ArrowRight size={14} /></span></Link>
        <Link to="/assets/equipment" className="module-card"><div className="module-card-icon"><Package size={20} /></div><p className="module-card-title">Equipment</p><p className="module-card-description">Track equipment by room and availability status.</p><span className="module-card-link">Open equipment <ArrowRight size={14} /></span></Link>
        <Link to="/assets/allocations" className="module-card"><div className="module-card-icon"><DoorOpen size={20} /></div><p className="module-card-title">Room Allocations</p><p className="module-card-description">Allocate rooms to exams and check capacity against entries.</p><span className="module-card-link">Open allocations <ArrowRight size={14} /></span></Link>
        <Link to="/examinations/exams" className="module-card"><div className="module-card-icon"><DoorOpen size={20} /></div><p className="module-card-title">Exam rooms</p><p className="module-card-description">Allocate rooms from an exam, and see capacity warnings there too.</p><span className="module-card-link">Open exams <ArrowRight size={14} /></span></Link>
      </div>

      <Card title="Recent rooms" description="Latest rooms by ID." actions={<Link to="/assets/rooms" className="module-card-link">View all <ArrowRight size={14} /></Link>}>
        <DataTable
          rows={rooms.data?.data ?? []}
          emptyTitle="No rooms yet"
          emptyDescription="Create a room to begin allocating it to exams."
          columns={[
            { key: "room_id", header: "ID", render: (r) => `#${r.room_id}` },
            { key: "room", header: "Room", render: (r) => <Link className="table-link" to={`/assets/rooms/${r.room_id}`}>{roomLabel(r)}</Link> },
            { key: "equipment_count", header: "Equipment" },
            { key: "allocation_count", header: "Allocations" },
          ]}
        />
      </Card>
    </div>
  );
}
