/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from "react";
import { 
  Menu, 
  X, 
  UserPlus, 
  RefreshCw,
  Bell,
  CheckCircle,
  HelpCircle,
  ShieldCheck,
  AlertTriangle,
  KeyRound,
  FileCheck,
  Award,
  LogOut,
  Lock,
  User as UserIcon,
  Eye,
  EyeOff,
  Sparkles,
  GraduationCap,
  Activity,
  Check,
  BookOpen
} from "lucide-react";

import { Role, User, Faculty, Class, Semester, Evaluation, Notification, AuditLog, SystemConfig, EvaluationStatus, SemesterStatus } from "./types";
import { Sidebar } from "./components/Sidebar";
import { ThemeToggle } from "./components/ThemeToggle";
import { DashboardView } from "./components/DashboardView";
import { EvaluationForm } from "./components/EvaluationForm";
import { ImportExcel } from "./components/ImportExcel";
import { ExportPanel } from "./components/ExportPanel";
import { UserManagement } from "./components/UserManagement";
import ZaloInteractiveManager from "./components/ZaloInteractiveManager";
import { DevDocs } from "./components/DevDocs";
import { NotificationsPanel } from "./components/NotificationsPanel";
import pduLogo from "./assets/images/pdu_recreated_logo_1781531063445.jpg";

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  
  // Database datasets loaded from the APIs
  const [users, setUsers] = useState<User[]>([]);
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [systemConfig, setSystemConfig] = useState<SystemConfig | null>(null);

  // Layout states
  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(false);

  // Authentication Fields
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRolePreset, setSelectedRolePreset] = useState<string>("");

  // Force Change Password first login Fields
  const [forceChangePwd, setForceChangePwd] = useState(false);
  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmNewPwd, setConfirmNewPwd] = useState("");
  const [changePwdError, setChangePwdError] = useState("");

  // Active user-triggered Change Password Fields
  const [showActiveChangePwdModal, setShowActiveChangePwdModal] = useState(false);
  const [activeCurrentPwd, setActiveCurrentPwd] = useState("");
  const [activeNewPwd, setActiveNewPwd] = useState("");
  const [activeConfirmNewPwd, setActiveConfirmNewPwd] = useState("");
  const [activeChangePwdError, setActiveChangePwdError] = useState("");

  // Load baseline values from API on startup
  useEffect(() => {
    fetchBaselineData();
  }, []);

  const fetchBaselineData = async () => {
    try {
      const [uRes, fRes, cRes, sRes, eRes, confRes, lRes] = await Promise.all([
        fetch("/api/users").then(r => r.json()),
        fetch("/api/faculties").then(r => r.json()),
        fetch("/api/classes").then(r => r.json()),
        fetch("/api/semesters").then(r => r.json()),
        fetch("/api/evaluations").then(r => r.json()),
        fetch("/api/config").then(r => r.json()),
        fetch("/api/audit-logs").then(r => r.json())
      ]);

      setUsers(uRes);
      setFaculties(fRes);
      setClasses(cRes);
      setSemesters(sRes);
      setEvaluations(eRes);
      setSystemConfig(confRes);
      setAuditLogs(lRes);
    } catch (err) {
      console.error("Baseline fetch error", err);
    }
  };

  // Fetch notifications for the logged-in user and force student to evaluation tab
  useEffect(() => {
    if (currentUser) {
      fetch(`/api/notifications/${currentUser.id}`)
        .then(r => r.json())
        .then(data => setNotifications(data))
        .catch(err => console.error("Notifications fetch error", err));

      if (currentUser.role === Role.STUDENT) {
        setActiveTab("evaluation");
      }
    }
  }, [currentUser]);

  // Auth: standard dynamic logging with credentials matching
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");

    try {
      const resp = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: loginUsername, password: loginPassword })
      });

      if (!resp.ok) {
        const errJson = await resp.json();
        setLoginError(errJson.error || "Tài khoản hoặc Mật khẩu không chính xác");
        return;
      }

      const body = await resp.json();
      const user: User = body.user;
      
      // Check mandatory password change on first login rule
      if (!user.passwordChanged) {
        setForceChangePwd(true);
        setCurrentUser(user); // Hold for state
      } else {
        setCurrentUser(user);
        setLoginUsername("");
        setLoginPassword("");
        fetchBaselineData(); // refresh audit logs
      }
    } catch (err) {
      setLoginError("Không thể kết nối đến máy chủ API");
    }
  };

  // Handle first password rewrite
  const handleForceChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangePwdError("");

    if (newPwd !== confirmNewPwd) {
      setChangePwdError("Mật khẩu mới không trùng khớp với Xác nhận.");
      return;
    }
    if (newPwd.length < 5) {
      setChangePwdError("Mật khẩu mới an toàn phải tối thiểu 5 ký tự.");
      return;
    }

    try {
      const resp = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUser!.id,
          currentPassword: currentPwd,
          newPassword: newPwd
        })
      });

      if (!resp.ok) {
        const err = await resp.json();
        setChangePwdError(err.error || "Đã xảy ra lỗi khi ghi nhận mật khẩu");
        return;
      }

      // Success
      setForceChangePwd(false);
      setCurrentPwd("");
      setNewPwd("");
      setConfirmNewPwd("");
      alert("Đổi mật khẩu thành công! Tài khoản của bạn đã được cập nhật.");
      fetchBaselineData(); // re-fetch logs & user state
    } catch (err) {
      setChangePwdError("Lỗi đường truyền hệ thống");
    }
  };

  const handleActiveChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setActiveChangePwdError("");

    if (activeNewPwd !== activeConfirmNewPwd) {
      setActiveChangePwdError("Mật khẩu mới không trùng khớp với Xác nhận.");
      return;
    }
    if (activeNewPwd.length < 5) {
      setActiveChangePwdError("Mật khẩu mới an toàn phải tối thiểu 5 ký tự.");
      return;
    }

    try {
      const resp = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUser!.id,
          currentPassword: activeCurrentPwd,
          newPassword: activeNewPwd
        })
      });

      if (!resp.ok) {
        const err = await resp.json();
        setActiveChangePwdError(err.error || "Mật khẩu hiện tại không chính xác.");
        return;
      }

      // Success
      setShowActiveChangePwdModal(false);
      setActiveCurrentPwd("");
      setActiveNewPwd("");
      setActiveConfirmNewPwd("");
      alert("Đổi mật khẩu thành công! Mật khẩu của bạn đã được cập nhật.");
      fetchBaselineData(); // re-fetch logs & user state
    } catch (err) {
      setActiveChangePwdError("Lỗi đường truyền hệ thống");
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setForceChangePwd(false);
    setActiveTab("dashboard");
  };

  // Quick Role Swapper for developers to try features out
  const handleQuickDemoSwitch = async (roleName: string) => {
    let mockUsername = "admin";
    if (roleName === "KHOA") mockUsername = "khoa_cntt";
    else if (roleName === "CVHT") mockUsername = "gv_an";
    else if (roleName === "LOP_TRUONG") mockUsername = "051207019280";
    else if (roleName === "SINH_VIEN") mockUsername = "051307012644";

    try {
      const resp = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: mockUsername, password: mockUsername })
      });
      if (resp.ok) {
        const body = await resp.json();
        // Skip first login check for demo convenience if needed or enforce standard
        setCurrentUser(body.user);
        setForceChangePwd(false);
        setActiveTab("dashboard");
        fetchBaselineData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Callback: User Management additions
  const handleAddUser = async (userFormPayload: any) => {
    const resp = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(userFormPayload)
    });
    if (!resp.ok) {
      const e = await resp.json();
      throw new Error(e.error);
    }
    const data = await resp.json();
    fetchBaselineData();
    return data;
  };

  const handleUpdateUser = async (id: string, userFormPayload: any) => {
    const resp = await fetch(`/api/users/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(userFormPayload)
    });
    if (!resp.ok) {
      const e = await resp.json();
      throw new Error(e.error);
    }
    const data = await resp.json();
    fetchBaselineData();
    return data;
  };

  const handleDeleteUser = async (id: string) => {
    const resp = await fetch(`/api/users/${id}`, { method: "DELETE" });
    if (!resp.ok) {
      const e = await resp.json().catch(() => ({ error: "Hệ thống xảy ra lỗi khi xóa người dùng" }));
      throw new Error(e.error || "Không thể xóa tài khoản này");
    }
    fetchBaselineData();
  };

  const handleResetPassword = async (id: string) => {
    const resp = await fetch(`/api/users/${id}/reset-password`, { method: "POST" });
    if (!resp.ok) {
      const e = await resp.json().catch(() => ({ error: "Hệ thống xảy ra lỗi khi đặt lại mật khẩu" }));
      throw new Error(e.error || "Không thể đặt lại mật khẩu của người dùng");
    }
    const data = await resp.json();
    fetchBaselineData();
    return data;
  };

  const handleAddFaculty = async (name: string, code: string) => {
    const resp = await fetch("/api/faculties", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, code })
    });
    const data = await resp.json();
    fetchBaselineData();
    return data;
  };

  const handleAddClass = async (name: string, facultyId: string, advisorId: string) => {
    const resp = await fetch("/api/classes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, facultyId, advisorId })
    });
    const data = await resp.json();
    fetchBaselineData();
    return data;
  };

  const handleAddSemester = async (semPayload: any) => {
    const resp = await fetch("/api/semesters", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(semPayload)
    });
    const data = await resp.json();
    fetchBaselineData();
    return data;
  };

  const handleUpdateFaculty = async (id: string, name: string, code: string) => {
    const resp = await fetch(`/api/faculties/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, code })
    });
    if (!resp.ok) {
      const e = await resp.json().catch(() => ({ error: "Hệ thống xảy ra lỗi khi cập nhật khoa" }));
      throw new Error(e.error || "Không thể cập nhật khoa");
    }
    const data = await resp.json();
    fetchBaselineData();
    return data;
  };

  const handleDeleteFaculty = async (id: string) => {
    const resp = await fetch(`/api/faculties/${id}`, { method: "DELETE" });
    if (!resp.ok) {
      const e = await resp.json().catch(() => ({ error: "Hệ thống xảy ra lỗi khi xóa khoa" }));
      throw new Error(e.error || "Không thể xóa khoa");
    }
    const data = await resp.json();
    fetchBaselineData();
    return data;
  };

  const handleUpdateClass = async (id: string, name: string, facultyId: string, advisorId: string) => {
    const resp = await fetch(`/api/classes/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, facultyId, advisorId })
    });
    if (!resp.ok) {
      const e = await resp.json().catch(() => ({ error: "Hệ thống xảy ra lỗi khi cập nhật lớp học" }));
      throw new Error(e.error || "Không thể cập nhật lớp học");
    }
    const data = await resp.json();
    fetchBaselineData();
    return data;
  };

  const handleDeleteClass = async (id: string) => {
    const resp = await fetch(`/api/classes/${id}`, { method: "DELETE" });
    if (!resp.ok) {
      const e = await resp.json().catch(() => ({ error: "Hệ thống xảy ra lỗi khi xóa lớp học" }));
      throw new Error(e.error || "Không thể xóa lớp học");
    }
    const data = await resp.json();
    fetchBaselineData();
    return data;
  };

  const handleUpdateSemester = async (id: string, name: string, startDate: string, endDate: string, status: SemesterStatus) => {
    const resp = await fetch(`/api/semesters/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, startDate, endDate, status })
    });
    if (!resp.ok) {
      const e = await resp.json().catch(() => ({ error: "Hệ thống xảy ra lỗi khi cập nhật học kỳ" }));
      throw new Error(e.error || "Không thể cập nhật học kỳ");
    }
    const data = await resp.json();
    fetchBaselineData();
    return data;
  };

  const handleToggleSemester = async (id: string, status: SemesterStatus) => {
    const resp = await fetch(`/api/semesters/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status })
    });
    const data = await resp.json();
    fetchBaselineData();
    return data;
  };

  const handleUpdateConfig = async (configPayload: any) => {
    const resp = await fetch("/api/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(configPayload)
    });
    const data = await resp.json();
    fetchBaselineData();
    return data;
  };

  // Callback: scoring operations
  const handleUpdateScores = async (evaluationId: string, role: Role, details: any[], fieldType: string, feedback?: string) => {
    const resp = await fetch(`/api/evaluations/${evaluationId}/scores`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role, details, fieldType, advisorFeedback: feedback })
    });
    const data = await resp.json();
    fetchBaselineData(); // retrieve recomputed sums and ranks
    return data;
  };

  const handleChangeStatus = async (evaluationId: string, status: EvaluationStatus, remarks?: string) => {
    const resp = await fetch(`/api/evaluations/${evaluationId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, remarks, actorUserId: currentUser?.id })
    });
    const data = await resp.json();
    fetchBaselineData();
    
    // Refresh user's notifications
    if (currentUser) {
      const nData = await fetch(`/api/notifications/${currentUser.id}`).then(r => r.json());
      setNotifications(nData);
    }
    return data;
  };

  const handleDeleteEvaluation = async (evaluationId: string) => {
    const resp = await fetch(`/api/evaluations/${evaluationId}`, {
      method: "DELETE"
    });
    if (!resp.ok) {
      throw new Error("Lỗi khi xóa phiếu đánh giá");
    }
    const data = await resp.json();
    fetchBaselineData();
    return data;
  };

  // Callback: evidences upload with Base64 convert
  const handleUploadEvidence = async (evaluationId: string, itemId: string, file: File) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = async () => {
        const base64String = reader.result as string;
        try {
          const resp = await fetch("/api/evidences", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              evaluationId,
              itemId,
              fileName: file.name,
              fileType: file.type,
              fileSize: file.size,
              uploadedBy: currentUser!.username,
              contentBase64: base64String
            })
          });

          if (!resp.ok) {
            const err = await resp.json();
            reject(new Error(err.error));
            return;
          }

          const data = await resp.json();
          fetchBaselineData();
          resolve(data);
        } catch (e) {
          reject(e);
        }
      };
    });
  };

  // Callback: Excel Student Import
  const handleImportStudents = async (studentsList: any[], facultyId: string, classId: string) => {
    const resp = await fetch("/api/import-students", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentsList, facultyId, classId })
    });
    if (!resp.ok) {
      throw new Error("Lỗi tải lên dữ liệu");
    }
    const data = await resp.json();
    fetchBaselineData();
    return data;
  };

  // Callback: Read individual notifications
  const handleMarkAsRead = async (id: string) => {
    await fetch(`/api/notifications/${id}/read`, { method: "POST" });
    if (currentUser) {
      const nData = await fetch(`/api/notifications/${currentUser.id}`).then(r => r.json());
      setNotifications(nData);
    }
  };

  // Filter unread count
  const unreadCount = notifications.filter(n => !n.isRead).length;

  const activeEvidences = useMemo(() => {
    const list: any[] = [];
    evaluations.forEach(e => {
      e.details.forEach(d => {
        if (d.evidenceUrl) {
          list.push({
            evalId: e.id,
            studentName: e.studentName,
            className: e.className,
            itemId: d.itemId,
            title: d.title,
            fileName: d.evidenceName,
            url: d.evidenceUrl
          });
        }
      });
    });
    return list;
  }, [evaluations]);

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 dark:bg-zinc-950 dark:text-zinc-150 transition-colors duration-200">
      
      {!currentUser ? (
        // Highly polished, elegant, and dynamic educational-themed classic login card
        <div className="min-h-screen flex flex-col items-center justify-center p-4 md:p-8 bg-gradient-to-b from-slate-50 via-blue-50/20 to-slate-100 dark:from-zinc-950 dark:via-zinc-900/30 dark:to-zinc-950 transition-colors duration-200">
          
          <div className="max-w-md w-full bg-white dark:bg-zinc-900 rounded-2xl shadow-xl border border-slate-200/80 dark:border-zinc-800/80 overflow-hidden relative">
            
            {/* Top decorative blue/gold status bar with academic motif */}
            <div className="h-2 bg-gradient-to-r from-blue-700 via-amber-400 to-indigo-700 w-full" />
            
            <div className="p-6 sm:p-8 space-y-6">
              
              {/* Educational header / Logo & Title */}
              <div className="text-center space-y-3 flex flex-col items-center">
                <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center p-1 shadow-md border border-slate-100 overflow-hidden shrink-0 transition-transform hover:scale-105 duration-300">
                  <img 
                    src={pduLogo} 
                    alt="Trường Đại học Phạm Văn Đồng" 
                    className="w-full h-full object-contain scale-102"
                    referrerPolicy="no-referrer"
                  />
                </div>
                
                <div className="space-y-1">
                  <span className="text-xs font-bold tracking-widest text-blue-800 dark:text-blue-400 uppercase block font-sans">
                    TRƯỜNG ĐẠI HỌC PHẠM VĂN ĐỒNG
                  </span>
                  <p className="text-[11px] font-mono tracking-wider font-extrabold text-amber-600 dark:text-amber-500 uppercase">
                    PORTAL ĐIỂM RÈN LUYỆN SINH VIÊN
                  </p>
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-100 tracking-tight pt-2 uppercase border-t border-slate-100 dark:border-zinc-800 w-3/4 mx-auto">
                    ĐĂNG NHẬP HỆ THỐNG
                  </h2>
                </div>
              </div>

              {/* Status Alert Error */}
              {loginError && (
                <div className="p-3 bg-red-50 dark:bg-red-950/20 w-full rounded-xl text-xs font-semibold text-red-700 dark:text-red-450 flex gap-2.5 items-center border border-red-200 dark:border-red-900/30">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-red-500" />
                  <span className="text-left leading-tight">{loginError}</span>
                </div>
              )}

              {/* Main Credentials Form */}
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                
                {/* Username Input Field with integrated Icon */}
                <div className="space-y-1.5 text-left">
                  <label className="text-slate-700 dark:text-zinc-300 text-xs font-bold flex items-center gap-1.5">
                    <UserIcon className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                    Mã Sinh viên hoặc Email cán bộ
                  </label>
                  <div className="relative">
                    <input
                      id="username-field"
                      type="text"
                      required
                      value={loginUsername}
                      onChange={(e) => {
                        setLoginUsername(e.target.value);
                        setSelectedRolePreset("");
                      }}
                      placeholder="Nhập MSSV hoặc email @pdu.edu.vn"
                      className="w-full pl-3 pr-3 py-3 border border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-50 text-xs rounded-xl outline-none transition-all focus:border-blue-500 focus:bg-white dark:focus:bg-zinc-900 focus:ring-1 focus:ring-blue-500 font-medium placeholder:text-slate-400"
                    />
                  </div>
                </div>

                {/* Password Input Field with integrated Icon & Toggle */}
                <div className="space-y-1.5 text-left">
                  <div className="flex justify-between items-center">
                    <label className="text-slate-700 dark:text-zinc-300 text-xs font-bold flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                      Mật khẩu bảo mật
                    </label>
                    <span className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline cursor-pointer font-medium">
                      Quên mật khẩu?
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      id="password-field"
                      type={showPassword ? "text" : "password"}
                      required
                      value={loginPassword}
                      onChange={(e) => {
                        setLoginPassword(e.target.value);
                        setSelectedRolePreset("");
                      }}
                      placeholder="••••••••"
                      className="w-full pl-3 pr-10 py-3 border border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-50 text-xs rounded-xl outline-none transition-all focus:border-blue-500 focus:bg-white dark:focus:bg-zinc-900 focus:ring-1 focus:ring-blue-500 font-medium"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Keep Signed in details */}
                <div className="flex justify-between items-center text-[11px] text-slate-500 py-1">
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <input 
                      type="checkbox" 
                      className="rounded border-slate-300 dark:border-zinc-700 text-blue-600 focus:ring-blue-500 cursor-pointer" 
                    />
                    <span className="group-hover:text-slate-700 dark:group-hover:text-zinc-200 transition-colors">Duy trì trạng thái đăng nhập</span>
                  </label>
                </div>

                {/* Submission button styled like a modern diploma folder / premium badge */}
                <button
                  id="sign-in-btn"
                  type="submit"
                  className="w-full py-3 bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-800 hover:to-indigo-800 text-white text-xs font-bold rounded-xl transition-all shadow-md hover:shadow-lg focus:ring-2 focus:ring-blue-500 cursor-pointer active:scale-[0.99] uppercase tracking-wide flex items-center justify-center gap-2"
                >
                  <GraduationCap className="w-4 h-4 text-amber-400" />
                  Đăng nhập
                </button>
              </form>

            </div>

            {/* Bottom branding footer inside the card */}
            <div className="bg-slate-50 dark:bg-zinc-950/60 p-4 border-t border-slate-150 dark:border-zinc-800/80 text-center text-[10px] text-slate-500 dark:text-zinc-400">
              <p style={{ fontSize: "13px" }} className="font-semibold">Bản quyền thuộc pvantho.id.vn</p>
            </div>

          </div>

        </div>
      ) : forceChangePwd ? (
        // Forced Password Change Modal layout first login
        <div className="min-h-screen flex items-center justify-center p-6 bg-gray-100 dark:bg-zinc-950">
          <div className="max-w-md w-full bg-white dark:bg-zinc-900 rounded-2xl shadow-xl p-6 border border-gray-100 dark:border-zinc-800 space-y-6">
            
            <div className="text-center space-y-2">
              <KeyRound className="w-10 h-10 text-amber-500 mx-auto" />
              <h3 className="text-lg font-bold text-gray-800 dark:text-zinc-150">Yêu cầu Đổi mật khẩu lần đầu</h3>
              <p className="text-xs text-gray-400">Tài khoản sinh viên chưa đổi mật khẩu mặc định. Thầy cô quy định bắt buộc phải cập nhật mật khẩu riêng mới để bảo vệ quyền lợi tự đánh giá.</p>
            </div>

            {changePwdError && (
              <div className="p-3 bg-red-50 dark:bg-zinc-90 rounded-lg text-xs font-semibold text-red-650 tracking-tight flex gap-1.5 border border-red-200">
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-500" />
                <span>{changePwdError}</span>
              </div>
            )}

            <form onSubmit={handleForceChangePassword} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="text-gray-500 font-semibold block">Mật khẩu hiện tại (Chính là MSSV của bạn) *</label>
                <input
                  id="current-password-field"
                  type="password"
                  required
                  value={currentPwd}
                  onChange={(e) => setCurrentPwd(e.target.value)}
                  placeholder="••••••••"
                  className="w-full p-2.5 border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-gray-500 font-semibold block">Mật khẩu mới lựa chọn *</label>
                <input
                  id="new-password-field"
                  type="password"
                  required
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  placeholder="Yêu cầu tối thiểu 5 ký tự"
                  className="w-full p-2.5 border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-gray-500 font-semibold block">Xác nhận đúng mật khẩu mới *</label>
                <input
                  id="confirm-password-field"
                  type="password"
                  required
                  value={confirmNewPwd}
                  onChange={(e) => setConfirmNewPwd(e.target.value)}
                  placeholder="Nhập lại chính xác mật khẩu"
                  className="w-full p-2.5 border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <button
                id="submit-password-change-btn"
                type="submit"
                className="w-full p-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg transition-colors focus:ring-2"
              >
                Cập nhật mật khẩu cá nhân
              </button>

              <button
                id="cancel-password-change-btn"
                type="button"
                onClick={handleLogout}
                className="w-full p-2 text-center text-gray-400 hover:text-gray-500"
              >
                Trở lại Đăng nhập
              </button>
            </form>

          </div>
        </div>
      ) : (
        // Standard interactive application views with sidebar left
        <div className="flex min-h-screen">
          
          {/* Main left navigation side bar */}
          {currentUser?.role !== Role.STUDENT && (
            <Sidebar
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              currentUser={currentUser}
              onLogout={handleLogout}
              notificationsCount={unreadCount}
              openNotifications={() => setIsRightPanelOpen(true)}
            />
          )}

          {/* Top header & central canvas wrapper */}
          <div className={`flex-1 flex flex-col ${currentUser?.role !== Role.STUDENT ? "pl-64" : ""}`}>
            
            {/* Top Header bar */}
            <header className="h-16 bg-white dark:bg-zinc-900 border-b border-gray-200 dark:border-zinc-800 flex items-center justify-between px-6 sticky top-0 z-10">
              
              <div className="flex items-center gap-3">
                <Award className="w-5 h-5 text-blue-600" />
                <span className="font-bold text-gray-600 dark:text-zinc-300 text-xs font-mono">
                  HỌC KỲ ĐANG XỬ LÝ: {semesters.find(s => s.status === "EVALUATING")?.name || "None"}
                </span>
              </div>

              <div className="flex gap-4 items-center">
                {currentUser && (
                  <div className="hidden sm:flex flex-col text-right mr-3 border-r pr-4 border-gray-200 dark:border-zinc-800">
                    <span className="font-bold text-gray-800 dark:text-zinc-200">
                      {currentUser.fullName}
                    </span>
                    <span className="text-[11px] text-gray-500 font-medium">
                      MSSV/MSCB: <span className="font-mono font-bold">{currentUser.username}</span>
                      {classes.find(c => c.id === currentUser.classId) && ` • Lớp: ${classes.find(c => c.id === currentUser.classId)?.name}`}
                    </span>
                  </div>
                )}

                <ThemeToggle />

                {currentUser && (
                  <button
                    id="header-change-pwd-btn"
                    onClick={() => {
                      setActiveCurrentPwd("");
                      setActiveNewPwd("");
                      setActiveConfirmNewPwd("");
                      setActiveChangePwdError("");
                      setShowActiveChangePwdModal(true);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 hover:text-slate-900 bg-gray-50 hover:bg-gray-100 dark:text-zinc-350 dark:hover:text-zinc-100 dark:bg-zinc-800/80 dark:hover:bg-zinc-800 border border-gray-200 dark:border-zinc-700/80 rounded-lg cursor-pointer transition-colors shrink-0"
                    title="Đổi mật khẩu cá nhân"
                  >
                    <Lock className="w-3.5 h-3.5 shrink-0 text-blue-500" />
                    <span>Đổi mật khẩu</span>
                  </button>
                )}
                
                {currentUser?.role === Role.STUDENT && (
                  <button
                    id="header-logout-btn"
                    onClick={handleLogout}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-red-650 hover:bg-red-50 dark:hover:bg-red-950/20 border border-red-200 dark:border-red-900 rounded-lg cursor-pointer transition-colors shrink-0"
                  >
                    <LogOut className="w-4 h-4 shrink-0 text-red-500" />
                    <span>Đăng xuất</span>
                  </button>
                )}

                {currentUser?.role === Role.ADMIN && (
                  <button
                    id="notifications-indicator-btn"
                    onClick={() => setIsRightPanelOpen(!isRightPanelOpen)}
                    className="p-2 rounded-lg hover:bg-gray-150 text-gray-600 dark:text-zinc-400 dark:hover:bg-zinc-800 shrink-0 relative"
                  >
                    <Bell className="w-5 h-5 text-gray-500" />
                    {unreadCount > 0 && (
                      <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full animate-ping" />
                    )}
                  </button>
                )}
              </div>
            </header>

            {/* Inner canvas stage */}
            <main className="flex-1 p-6 overflow-y-auto max-w-7xl mx-auto w-full">
              
              {activeTab === "dashboard" && systemConfig && (
                <DashboardView
                  currentUser={currentUser}
                  evaluations={evaluations}
                  semesters={semesters}
                  users={users}
                  classes={classes}
                  systemConfig={systemConfig}
                />
              )}

              {activeTab === "evaluation" && systemConfig && (
                <EvaluationForm
                  currentUser={currentUser}
                  evaluations={evaluations}
                  semesters={semesters}
                  classes={classes}
                  onUpdateScores={handleUpdateScores}
                  onChangeStatus={handleChangeStatus}
                  onUploadEvidence={handleUploadEvidence}
                  onDeleteEvaluation={handleDeleteEvaluation}
                  systemConfig={systemConfig}
                  onChangePasswordClick={() => {
                    setActiveCurrentPwd("");
                    setActiveNewPwd("");
                    setActiveConfirmNewPwd("");
                    setActiveChangePwdError("");
                    setShowActiveChangePwdModal(true);
                  }}
                />
              )}

              {activeTab === "students" && (
                <ImportExcel
                  faculties={faculties}
                  classes={classes}
                  onImportStudents={handleImportStudents}
                />
              )}

              {activeTab === "zalo-group" && (
                <ZaloInteractiveManager currentUser={currentUser} />
              )}

              {activeTab === "classes" && systemConfig && (
                <UserManagement
                  currentUser={currentUser}
                  users={users}
                  faculties={faculties}
                  classes={classes}
                  semesters={semesters}
                  systemConfig={systemConfig}
                  onAddUser={handleAddUser}
                  onUpdateUser={handleUpdateUser}
                  onDeleteUser={handleDeleteUser}
                  onResetPassword={handleResetPassword}
                  onAddFaculty={handleAddFaculty}
                  onUpdateFaculty={handleUpdateFaculty}
                  onDeleteFaculty={handleDeleteFaculty}
                  onAddClass={handleAddClass}
                  onUpdateClass={handleUpdateClass}
                  onDeleteClass={handleDeleteClass}
                  onAddSemester={handleAddSemester}
                  onUpdateSemester={handleUpdateSemester}
                  onToggleSemester={handleToggleSemester}
                  onUpdateConfig={handleUpdateConfig}
                />
              )}

              {activeTab === "evidence" && (
                <div className="bg-white dark:bg-zinc-900 rounded-xl p-5 border border-gray-100 dark:border-zinc-850 shadow-sm space-y-4">
                  <h3 className="text-sm font-bold text-gray-800 dark:text-zinc-100 uppercase tracking-widest flex items-center gap-1.5">
                    <FileCheck className="w-5 h-5 text-blue-500" />
                    KHO LƯU TRỮ VĂN BẢN / MINH CHỨNG SỐ HÓA
                  </h3>
                  <p className="text-xs text-gray-400">Danh sách tổng hợp tài liệu, chứng chỉ được sinh viên tải đính kèm hồ sơ minh chứng điểm rèn luyện.</p>

                  <div className="max-h-[500px] overflow-y-auto text-xs">
                    <table className="w-full text-left">
                      <thead className="bg-gray-50 dark:bg-zinc-850 font-bold text-gray-550 uppercase">
                        <tr>
                          <th className="p-3">Học sinh</th>
                          <th className="p-3">Lớp hành chính</th>
                          <th className="p-3">Mã điều khoản</th>
                          <th className="p-3">Nội dung</th>
                          <th className="p-3">Tên tài liệu văn bản</th>
                          <th className="p-3 text-right">Tải file</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-zinc-800 text-gray-700 dark:text-zinc-300 font-mono">
                        {activeEvidences.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="p-8 text-center text-gray-400 italic">Không tìm thấy có file minh chứng nào hữu hiệu.</td>
                          </tr>
                        ) : (
                          activeEvidences.map((evi, index) => (
                            <tr key={index} className="hover:bg-gray-50/50 dark:hover:bg-zinc-800/30">
                              <td className="p-3 font-semibold font-sans">{evi.studentName}</td>
                              <td className="p-3 font-sans">{evi.className}</td>
                              <td className="p-3 font-bold text-blue-500">{evi.itemId}</td>
                              <td className="p-3 font-sans max-w-[200px] truncate">{evi.title}</td>
                              <td className="p-3 font-semibold text-gray-900 dark:text-zinc-100">{evi.fileName}</td>
                              <td className="p-3 text-right">
                                <a
                                  href={evi.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-white bg-blue-600 hover:bg-blue-750 px-2 py-1 rounded text-[10px] font-semibold transition-colors"
                                >
                                  Tải tập tin
                                </a>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === "reports" && (
                <ExportPanel
                  currentUser={currentUser}
                  evaluations={evaluations}
                  semesters={semesters}
                  faculties={faculties}
                  classes={classes}
                />
              )}

              {activeTab === "settings" && (
                <DevDocs />
              )}

            </main>
          </div>

          {/* Right sidebar for Notifications & Audit histories */}
          {isRightPanelOpen && currentUser?.role === Role.ADMIN && (
            <NotificationsPanel
              notifications={notifications}
              auditLogs={auditLogs}
              onMarkAsRead={handleMarkAsRead}
              onClose={() => setIsRightPanelOpen(false)}
            />
          )}

          {/* Active Change Password Modal Overlay */}
          {showActiveChangePwdModal && currentUser && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
              <div className="max-w-md w-full bg-white dark:bg-zinc-900 rounded-2xl shadow-xl p-6 border border-gray-100 dark:border-zinc-800 space-y-4 animate-fade-in text-xs">
                
                <div className="flex justify-between items-center pb-2 border-b border-gray-100 dark:border-zinc-800">
                  <h3 className="text-sm font-bold text-gray-800 dark:text-zinc-150 flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-blue-500" />
                    Thay đổi mật khẩu cá nhân
                  </h3>
                  <button
                    onClick={() => setShowActiveChangePwdModal(false)}
                    className="p-1 hover:bg-gray-100 dark:hover:bg-zinc-800 rounded text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {activeChangePwdError && (
                  <div className="p-3 bg-red-50 dark:bg-zinc-900/40 rounded-lg font-semibold text-red-605 dark:text-red-400 tracking-tight flex gap-1.5 border border-red-200 dark:border-red-900/50">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-red-500" />
                    <span>{activeChangePwdError}</span>
                  </div>
                )}

                <form onSubmit={handleActiveChangePassword} className="space-y-4 text-xs">
                  <div className="space-y-1 text-left">
                    <label className="text-gray-500 dark:text-zinc-400 font-semibold block">Mật khẩu hiện tại *</label>
                    <input
                      id="active-current-password-field"
                      type="password"
                      required
                      value={activeCurrentPwd}
                      onChange={(e) => setActiveCurrentPwd(e.target.value)}
                      placeholder="Nhập mật khẩu đang sử dụng"
                      className="w-full p-2.5 border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div className="space-y-1 text-left">
                    <label className="text-gray-500 dark:text-zinc-400 font-semibold block">Mật khẩu mới lựa chọn *</label>
                    <input
                      id="active-new-password-field"
                      type="password"
                      required
                      value={activeNewPwd}
                      onChange={(e) => setActiveNewPwd(e.target.value)}
                      placeholder="Mật khẩu mới (tối thiểu 5 ký tự)"
                      className="w-full p-2.5 border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div className="space-y-1 text-left">
                    <label className="text-gray-500 dark:text-zinc-400 font-semibold block">Xác nhận đúng mật khẩu mới *</label>
                    <input
                      id="active-confirm-password-field"
                      type="password"
                      required
                      value={activeConfirmNewPwd}
                      onChange={(e) => setActiveConfirmNewPwd(e.target.value)}
                      placeholder="Nhập lại chính xác mật khẩu mới"
                      className="w-full p-2.5 border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div className="flex gap-2 pt-2 border-t border-gray-100 dark:border-zinc-800">
                    <button
                      id="active-cancel-pwd-btn"
                      type="button"
                      onClick={() => setShowActiveChangePwdModal(false)}
                      className="flex-1 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-750 text-gray-700 dark:text-zinc-300 font-bold rounded-lg transition-colors cursor-pointer"
                    >
                      Hủy bỏ
                    </button>
                    <button
                      id="active-submit-password-change-btn"
                      type="submit"
                      className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg transition-colors focus:ring-2 cursor-pointer"
                    >
                      Xác nhận đổi
                    </button>
                  </div>
                </form>

              </div>
            </div>
          )}

        </div>
      )}

    </div>
  );
}
export { App };
