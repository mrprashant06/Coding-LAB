import React, { useState } from "react";
import {
  IconAward,
  IconBarChart,
  IconBookmark,
  IconBookOpen,
  IconBrain,
  IconBug,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconClipboardList,
  IconCode,
  IconCompass,
  IconDashboard,
  IconDatabase,
  IconFlame,
  IconHistory,
  IconLayers,
  IconLogOut,
  IconSliders,
  IconTerminal,
  IconUser,
  IconX,
} from "./Icons";

export default function Sidebar({
  meta,
  user,
  view,
  theme,
  open,
  collapsed,
  onClose,
  onToggleCollapse,
  onNavigate,
  onOpenCodingFilter,
  onOpenPlayground,
  onOpenDaily,
  onStartPreset,
  onOpenAuth,
  onLogout,
}) {
  const [closedGroups, setClosedGroups] = useState({});
  const toggleGroup = (name) => setClosedGroups((prev) => ({ ...prev, [name]: !prev[name] }));

  const logoSrc = collapsed
    ? "/logo-icon.svg"
    : theme === "dark"
      ? "/logo-dark.svg"
      : "/logo-light.svg";

  const active = (id) => `nav-item ${view === id ? "active" : ""}`;

  const sections = [
    {
      title: "LEARN",
      items: [
        { id: "dashboard", label: "Dashboard", icon: IconDashboard, onClick: () => onNavigate("dashboard") },
        { id: "paths", label: "Learning Paths", icon: IconBookOpen, count: meta?.learning_paths_count || 4, onClick: () => onNavigate("paths") },
        { id: "subjects", label: "Programming Languages", icon: IconLayers, count: meta?.subjects?.length || 7, onClick: () => onNavigate("subjects") },
        { id: "bank", label: "Interview Preparation", icon: IconCompass, count: meta?.total_questions || 420, onClick: () => onNavigate("bank") },
        { id: "sql-lab", label: "SQL Learning", icon: IconDatabase, onClick: () => onOpenCodingFilter({ language: "sql" }) },
      ],
    },
    {
      title: "PRACTICE",
      items: [
        { id: "problems", label: "Coding Problems", icon: IconCode, count: meta?.coding_problems_count || 42, onClick: () => onOpenCodingFilter({}) },
        { id: "sql-practice", label: "SQL Practice", icon: IconDatabase, count: meta?.coding_by_language?.sql || 12, onClick: () => onOpenCodingFilter({ language: "sql" }) },
        { id: "java-practice", label: "Java Problems", icon: IconCode, count: meta?.coding_by_language?.java || 12, onClick: () => onOpenCodingFilter({ language: "java" }) },
        { id: "js-practice", label: "JavaScript Problems", icon: IconCode, count: meta?.coding_by_language?.javascript || 10, onClick: () => onOpenCodingFilter({ language: "javascript" }) },
        { id: "ts-practice", label: "TypeScript Problems", icon: IconCode, count: meta?.coding_by_language?.typescript || 8, onClick: () => onOpenCodingFilter({ language: "typescript" }) },
        { id: "aptitude", label: "Aptitude Practice", icon: IconBrain, onClick: () => onStartPreset("sprint-aptitude", "practice") },
        { id: "daily", label: "Daily Challenge", icon: IconFlame, onClick: onOpenDaily },
      ],
    },
    {
      title: "EXAMS",
      items: [
        { id: "mocks", label: "Company Mock Tests", icon: IconClipboardList, onClick: () => onNavigate("mocks") },
        { id: "tech-mock", label: "Technical Mock Tests", icon: IconClipboardList, onClick: () => onStartPreset("full-tech-100", "exam") },
        { id: "placement-mock", label: "Placement Preparation", icon: IconClipboardList, onClick: () => onStartPreset("full-placement-100", "exam") },
        { id: "timed-cbt", label: "Timed CBT Exams", icon: IconClipboardList, onClick: () => onNavigate("mocks") },
        { id: "builder", label: "Custom Mock Builder", icon: IconSliders, onClick: () => onNavigate("builder") },
      ],
    },
    {
      title: "DEVELOPMENT",
      items: [
        { id: "compiler", label: "Online Compiler", icon: IconTerminal, onClick: () => onOpenPlayground("java") },
        { id: "playground", label: "Code Playground", icon: IconCode, onClick: () => onOpenPlayground("javascript") },
        { id: "debugging", label: "Debugging Practice", icon: IconBug, onClick: () => onOpenCodingFilter({ type: "debugging" }) },
        { id: "challenges", label: "Code Challenges", icon: IconFlame, onClick: () => onOpenCodingFilter({ type: "dsa" }) },
      ],
    },
    {
      title: "PERFORMANCE",
      items: [
        { id: "analytics", label: "My Progress", icon: IconBarChart, onClick: () => onNavigate("analytics") },
        { id: "coding-history", label: "Coding History", icon: IconHistory, onClick: () => onNavigate("coding-history") },
        { id: "history", label: "Exam History", icon: IconHistory, onClick: () => onNavigate("history") },
        { id: "bookmarks", label: "Bookmarks", icon: IconBookmark, count: meta?.bookmarks_count || 0, onClick: () => onNavigate("bookmarks") },
        { id: "strategy", label: "Weak Topics & Strategy", icon: IconCompass, onClick: () => onNavigate("strategy") },
        { id: "achievements", label: "Achievements", icon: IconAward, onClick: () => onNavigate("achievements") },
      ],
    },
  ];

  return (
    <>
      {open && <div className="sidebar-overlay" onClick={onClose} />}
      <aside className={`sidebar ${open ? "open" : ""} ${collapsed ? "collapsed" : ""}`} aria-label="Workspace navigation">
        <div className="sidebar-brand">
          <button className="brand-btn" type="button" title="codingLAB Dashboard" onClick={() => onNavigate("dashboard")}>
            <img src={logoSrc} alt="codingLAB" className={collapsed ? "brand-icon" : "brand-wordmark"} />
          </button>
          <button className="icon-btn mobile-only" type="button" title="Close navigation" onClick={onClose}>
            <IconX size={15} />
          </button>
        </div>

        <nav className="sidebar-scroll">
          {sections.map((sec) => {
            const isClosed = Boolean(closedGroups[sec.title]);
            return (
              <div key={sec.title} className="nav-section">
                <button
                  type="button"
                  className="nav-section-head"
                  onClick={() => toggleGroup(sec.title)}
                  aria-expanded={!isClosed}
                >
                  <span>{sec.title}</span>
                  <IconChevronDown
                    size={12}
                    style={{ transform: isClosed ? "rotate(-90deg)" : "rotate(0deg)", transition: "transform 0.12s" }}
                  />
                </button>
                {(!isClosed || collapsed) && (
                  <div className="nav-group">
                    {sec.items.map((it) => {
                      const Ic = it.icon;
                      return (
                        <button
                          key={it.id}
                          type="button"
                          className={active(it.id)}
                          title={it.label}
                          onClick={it.onClick}
                        >
                          <Ic size={15} />
                          <span className="nav-item-label">{it.label}</span>
                          {it.count !== undefined && <span className="nav-count">{it.count}</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          {user ? (
            <div className="sidebar-account">
              <button
                type="button"
                className="sidebar-acct-btn"
                title={`${user.name} (${user.email})`}
                onClick={() => onNavigate("profile")}
              >
                <span className="avatar-sm">{user.initials || "CL"}</span>
                <span className="sidebar-acct-name">{user.name}</span>
              </button>
              <button
                type="button"
                className="icon-btn sidebar-acct-logout"
                style={{ width: 26, height: 26 }}
                title="Logout"
                onClick={onLogout}
              >
                <IconLogOut size={13} />
              </button>
            </div>
          ) : (
            <button
              className="btn btn-primary btn-sm"
              style={{ width: "100%" }}
              type="button"
              onClick={() => onOpenAuth("login")}
            >
              <IconUser size={13} />
              {!collapsed && <span>Sign In / Register</span>}
            </button>
          )}
          <button
            className="btn btn-ghost btn-sm desktop-only"
            style={{ width: "100%" }}
            type="button"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={onToggleCollapse}
          >
            {collapsed ? <IconChevronRight size={14} /> : <IconChevronLeft size={14} />}
            {!collapsed && <span>Collapse</span>}
          </button>
          <div className="copyright-note">© codingLAB</div>
        </div>
      </aside>
    </>
  );
}
