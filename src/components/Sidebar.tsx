/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { 
  LayoutDashboard, 
  Users, 
  BookOpen, 
  FileCheck, 
  ExternalLink, 
  FileText, 
  Settings, 
  LogOut,
  Bell,
  MessageSquare
} from "lucide-react";
import { Role, User } from "../types";
import pduLogo from "../assets/images/pdu_recreated_logo_1781531063445.jpg";

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  currentUser: User | null;
  onLogout: () => void;
  notificationsCount: number;
  openNotifications: () => void;
}

export default function Sidebar({
  activeTab,
  setActiveTab,
  currentUser,
  onLogout,
  notificationsCount,
  openNotifications
}: SidebarProps) {
  if (!currentUser) return null;

  const menuItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, roles: [Role.ADMIN, Role.FACULTY, Role.ADVISOR, Role.MONITOR] },
    { id: "students", label: "Sinh viên & Import", icon: Users, roles: [Role.ADMIN, Role.FACULTY, Role.ADVISOR] },
    { id: "classes", label: "Khoa & Lớp học", icon: BookOpen, roles: [Role.ADMIN, Role.FACULTY] },
    { id: "zalo-group", label: "Tương tác Nhóm Zalo", icon: MessageSquare, roles: [Role.ADVISOR, Role.ADMIN] },
    { id: "evaluation", label: "Phiếu Đánh giá", icon: FileCheck, roles: [Role.ADMIN, Role.FACULTY, Role.ADVISOR, Role.MONITOR, Role.STUDENT] },
    { id: "evidence", label: "Minh chứng", icon: ExternalLink, roles: [Role.ADMIN, Role.FACULTY] },
    { id: "reports", label: "Báo cáo & Thống kê", icon: FileText, roles: [Role.ADMIN, Role.FACULTY, Role.ADVISOR, Role.MONITOR] },
    { id: "settings", label: "Hệ thống & Tài liệu", icon: Settings, roles: [Role.ADMIN] },
  ];

  const allowedItems = menuItems.filter(item => item.roles.includes(currentUser.role));

  const getRoleBadgeColor = (role: Role) => {
    switch (role) {
      case Role.ADMIN:
        return "bg-indigo-500/20 text-indigo-300 border-indigo-500/30";
      case Role.FACULTY:
        return "bg-purple-500/20 text-purple-300 border-purple-500/30";
      case Role.ADVISOR:
        return "bg-blue-500/20 text-blue-300 border-blue-500/30";
      case Role.MONITOR:
        return "bg-emerald-500/20 text-emerald-300 border-emerald-500/30";
      default:
        return "bg-slate-500/20 text-slate-300 border-slate-500/30";
    }
  };

  const getRoleLabel = (role: Role) => {
    switch (role) {
      case Role.ADMIN: return "Admin Hệ thống";
      case Role.FACULTY: return "Ban lãnh đạo Khoa";
      case Role.ADVISOR: return "CVHT / Giảng viên";
      case Role.MONITOR: return "Lớp trưởng / BCS";
      case Role.STUDENT: return "Sinh viên";
    }
  };

  return (
    <aside id="main-sidebar" className="w-64 bg-[#0F172A] text-slate-300 border-r border-slate-800 flex flex-col h-screen fixed top-0 left-0 z-20">
      {/* Brand logo banner */}
      <div className="p-5 flex items-center gap-3 bg-blue-700 text-white border-b border-blue-900 shrink-0">
        <div className="w-9 h-9 bg-white rounded-full flex items-center justify-center shadow-inner border border-white/20 overflow-hidden shrink-0">
          <img 
            src={pduLogo} 
            alt="PDU Education Logo" 
            className="w-full h-full object-cover scale-105"
            referrerPolicy="no-referrer"
          />
        </div>
        <div className="flex flex-col">
          <span className="font-bold tracking-tight text-xs leading-tight uppercase font-sans">ĐH Phạm Văn Đồng</span>
          <span className="text-[9px] text-blue-200/80 font-mono tracking-widest uppercase">TRAINING SCORE</span>
        </div>
      </div>

      {/* User profile brief card */}
      <div className="p-4 mx-4 my-3 rounded-lg bg-white/5 border border-white/10 flex flex-col items-center text-center gap-2">
        <div className="w-12 h-12 bg-blue-600 text-white font-bold rounded flex items-center justify-center text-lg shadow-md border border-blue-500">
          {currentUser.fullName.charAt(0)}
        </div>
        <div className="flex flex-col min-w-0 w-full">
          <span className="text-sm font-semibold text-white truncate" title={currentUser.fullName}>
            {currentUser.fullName}
          </span>
          <span className="text-xs text-slate-400 font-mono mt-0.5 truncate">{currentUser.username}</span>
          <span className={`inline-block mx-auto mt-2 text-[10px] font-semibold px-2.5 py-0.5 rounded border ${getRoleBadgeColor(currentUser.role)}`}>
            {getRoleLabel(currentUser.role)}
          </span>
        </div>
      </div>

      {/* Navigation menu list */}
      <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
        {allowedItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              id={`nav-item-${item.id}`}
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center justify-between px-3.5 py-2 rounded-lg text-xs font-semibold tracking-wide transition-all duration-150 group relative cursor-pointer ${
                isActive
                  ? "bg-white/10 text-white border border-white/15"
                  : "text-slate-400 hover:text-white hover:bg-white/5 border border-transparent"
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-105 ${isActive ? "text-blue-400" : "text-slate-400 group-hover:text-white"}`} />
                <span>{item.label}</span>
              </div>
              {isActive && (
                <span className="w-1.5 h-3.5 bg-blue-500 rounded-full" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Quick notice block & actions */}
      <div className="p-4 border-t border-slate-800 space-y-3 shrink-0">
        {currentUser.role === Role.ADMIN && (
          <button
            id="sidebar-notification-btn"
            onClick={openNotifications}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-300 hover:text-white border border-white/5 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-amber-500" />
              <span>Thông báo</span>
            </div>
            {notificationsCount > 0 && (
              <span className="bg-red-500 text-white font-mono text-[10px] px-1.5 py-0.5 rounded-full animate-bounce">
                {notificationsCount}
              </span>
            )}
          </button>
        )}

        <button
          id="logout-btn"
          onClick={onLogout}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-red-400 hover:bg-red-500/10 hover:text-red-350 border border-transparent transition-colors duration-200 cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </aside>
  );
}
export { Sidebar };
