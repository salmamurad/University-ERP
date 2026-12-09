import { useMemo, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  Building2,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  DoorOpen,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Package,
  RefreshCw,
  School,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Button } from "./ui.jsx";
import { useToast } from "./Toast.jsx";

const NAV = [
  { label: "Dashboard", to: "/", icon: LayoutDashboard, end: true },
  {
    label: "Admissions",
    icon: UserPlus,
    items: [
      { label: "Overview", to: "/admissions", end: true },
      { label: "Applications", to: "/admissions/applications" },
      { label: "Admission Documents", to: "/admissions/documents" },
    ],
  },
  {
    label: "Student Management",
    icon: GraduationCap,
    items: [
      { label: "Overview", to: "/students", end: true },
      { label: "Students", to: "/students/list" },
      { label: "Courses", to: "/courses" },
      { label: "Course Registrations", to: "/registrations" },
      { label: "Academic Records", to: "/academic-records" },
    ],
  },
  {
    label: "Examination",
    icon: ClipboardList,
    items: [
      { label: "Overview", to: "/examinations", end: true },
      { label: "Exams", to: "/examinations/exams" },
      { label: "Exam Entries", to: "/examinations/entries" },
      { label: "Exam Results", to: "/examinations/results" },
      { label: "Invigilators", to: "/examinations/invigilators" },
    ],
  },
  {
    label: "Assets & Facilities",
    icon: Building2,
    items: [
      { label: "Overview", to: "/assets", end: true },
      { label: "Rooms", to: "/assets/rooms" },
      { label: "Equipment", to: "/assets/equipment" },
      { label: "Room Allocations", to: "/assets/allocations" },
    ],
  },
];

const LABELS = {
  admissions: "Admissions",
  applications: "Applications",
  documents: "Admission Documents",
  students: "Students",
  list: "Students",
  courses: "Courses",
  registrations: "Course Registrations",
  "academic-records": "Academic Records",
  examinations: "Examination",
  exams: "Exams",
  entries: "Exam Entries",
  results: "Exam Results",
  invigilators: "Invigilators",
  assets: "Assets & Facilities",
  rooms: "Rooms",
  equipment: "Equipment",
  allocations: "Room Allocations",
};

function Breadcrumbs() {
  const location = useLocation();
  const segments = location.pathname.split("/").filter(Boolean);

  if (segments.length === 0) {
    return (
      <div className="breadcrumbs">
        <span className="breadcrumb-current">Dashboard</span>
      </div>
    );
  }

  let path = "";
  const crumbs = segments.map((segment) => {
    path += `/${segment}`;
    const isId = /^\d+$/.test(segment);
    const label = isId ? `#${segment}` : LABELS[segment] || segment;
    return { path, label, isId };
  });

  return (
    <div className="breadcrumbs">
      <Link to="/" className="breadcrumb-link">
        Dashboard
      </Link>
      {crumbs.map((crumb, index) => (
        <span key={crumb.path} className="breadcrumb-item">
          <span className="breadcrumb-sep">/</span>
          {index === crumbs.length - 1 ? (
            <span className="breadcrumb-current">{crumb.label}</span>
          ) : (
            <Link to={crumb.path} className="breadcrumb-link">
              {crumb.label}
            </Link>
          )}
        </span>
      ))}
    </div>
  );
}

function SidebarNav({ onNavigate }) {
  const location = useLocation();
  const [openGroups, setOpenGroups] = useState(() => {
    const initial = {};
    for (const item of NAV) {
      if (item.items) {
        initial[item.label] = item.items.some((child) =>
          location.pathname === child.to || location.pathname.startsWith(child.to + "/")
        );
      }
    }
    return initial;
  });

  const toggleGroup = (label) => {
    setOpenGroups((current) => ({ ...current, [label]: !current[label] }));
  };

  return (
    <nav className="sidebar-nav">
      {NAV.map((item) => {
        if (!item.items) {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.label}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-link nav-link-top ${isActive ? "active" : ""}`}
              onClick={onNavigate}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </NavLink>
          );
        }

        const Icon = item.icon;
        const isOpen = !!openGroups[item.label];
        const isActiveGroup = item.items.some(
          (child) => location.pathname === child.to || location.pathname.startsWith(child.to + "/")
        );

        return (
          <div key={item.label} className={`nav-group ${isActiveGroup ? "active-group" : ""}`}>
            <button
              type="button"
              className="nav-link nav-link-top nav-group-toggle"
              onClick={() => toggleGroup(item.label)}
            >
              <Icon size={18} />
              <span className="nav-group-label">{item.label}</span>
              <ChevronDown size={16} className={`nav-chevron ${isOpen ? "open" : ""}`} />
            </button>
            {isOpen ? (
              <div className="nav-children">
                {item.items.map((child) => (
                  <NavLink
                    key={child.to}
                    to={child.to}
                    end={child.end}
                    className={({ isActive }) => `nav-link nav-link-child ${isActive ? "active" : ""}`}
                    onClick={onNavigate}
                  >
                    <span className="nav-child-dot" />
                    <span>{child.label}</span>
                  </NavLink>
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const queryClient = useQueryClient();
  const toast = useToast();

  const handleRefresh = () => {
    queryClient.invalidateQueries();
    toast.info("Data refresh started.");
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? "open" : ""}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <School size={22} />
          </div>
          <div>
            <p className="brand-name">University ERP</p>
            <p className="brand-sub">Management System</p>
          </div>
          <button type="button" className="sidebar-close" onClick={() => setMobileOpen(false)} aria-label="Close menu">
            <X size={18} />
          </button>
        </div>

        <SidebarNav onNavigate={() => setMobileOpen(false)} />

        <div className="sidebar-footer">
          <div className="sidebar-footer-card">
            <p className="sidebar-footer-title">Connected database</p>
            <p className="sidebar-footer-value">UniversityERP</p>
          </div>
        </div>
      </aside>

      {mobileOpen ? <button type="button" className="sidebar-overlay" aria-label="Close menu" onClick={() => setMobileOpen(false)} /> : null}

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button type="button" className="mobile-menu-btn" onClick={() => setMobileOpen(true)} aria-label="Open menu">
              <Menu size={20} />
            </button>
            <Breadcrumbs />
          </div>
          <div className="topbar-right">
            <Button variant="secondary" size="sm" icon={RefreshCw} onClick={handleRefresh}>
              Refresh
            </Button>
            <div className="topbar-user">
              <div className="topbar-avatar">A</div>
              <div className="topbar-user-meta">
                <p className="topbar-user-name">Administrator</p>
                <p className="topbar-user-role">University ERP</p>
              </div>
            </div>
          </div>
        </header>

        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
