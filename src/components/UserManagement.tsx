/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { 
  Users, 
  Plus, 
  Trash2, 
  Pencil,
  RotateCcw,
  BookOpen, 
  Award, 
  Calendar,
  X,
  Sliders,
  AlertCircle,
  CheckSquare,
  Search
} from "lucide-react";
import { User, Faculty, Class, Semester, Role, SemesterStatus } from "../types";

interface UserManagementProps {
  currentUser: User | null;
  users: User[];
  faculties: Faculty[];
  classes: Class[];
  semesters: Semester[];
  systemConfig: any;
  onAddUser: (user: any) => Promise<any>;
  onUpdateUser: (id: string, user: any) => Promise<any>;
  onDeleteUser: (id: string) => Promise<any>;
  onResetPassword: (id: string) => Promise<any>;
  onAddFaculty: (name: string, code: string) => Promise<any>;
  onUpdateFaculty: (id: string, name: string, code: string) => Promise<any>;
  onDeleteFaculty: (id: string) => Promise<any>;
  onAddClass: (name: string, facultyId: string, advisorId: string) => Promise<any>;
  onUpdateClass: (id: string, name: string, facultyId: string, advisorId: string) => Promise<any>;
  onDeleteClass: (id: string) => Promise<any>;
  onAddSemester: (sem: { name: string; startDate: string; endDate: string; status: SemesterStatus }) => Promise<any>;
  onUpdateSemester: (id: string, name: string, startDate: string, endDate: string, status: SemesterStatus) => Promise<any>;
  onToggleSemester: (id: string, status: SemesterStatus) => Promise<any>;
  onUpdateConfig: (cfg: any) => Promise<any>;
}

export default function UserManagement({
  currentUser,
  users,
  faculties,
  classes,
  semesters,
  systemConfig,
  onAddUser,
  onUpdateUser,
  onDeleteUser,
  onResetPassword,
  onAddFaculty,
  onUpdateFaculty,
  onDeleteFaculty,
  onAddClass,
  onUpdateClass,
  onDeleteClass,
  onAddSemester,
  onUpdateSemester,
  onToggleSemester,
  onUpdateConfig
}: UserManagementProps) {

  // Current sub tab inside settings view
  const [activeSubTab, setActiveSubTab] = useState<"users" | "faculties_classes" | "semesters" | "config" | "rubric">(() => {
    return currentUser?.role === Role.FACULTY ? "faculties_classes" : "users";
  });

  // State forms
  const [userForm, setUserForm] = useState({ username: "", fullName: "", role: Role.STUDENT, facultyId: "fac_cntt", classId: "class_dct25a", email: "" });
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [userSearchQuery, setUserSearchQuery] = useState("");
  
  const [facultyForm, setFacultyForm] = useState({ name: "", code: "" });
  const [editingFaculty, setEditingFaculty] = useState<Faculty | null>(null);
  const [deleteConfirmFaculty, setDeleteConfirmFaculty] = useState<Faculty | null>(null);

  const [classForm, setClassForm] = useState({ name: "", facultyId: "fac_cntt", advisorId: "user_gv_an" });
  const [editingClass, setEditingClass] = useState<Class | null>(null);
  const [deleteConfirmClass, setDeleteConfirmClass] = useState<Class | null>(null);

  const [semesterForm, setSemesterForm] = useState({ name: "", startDate: "", endDate: "", status: SemesterStatus.UNOPENED });
  const [editingSemester, setEditingSemester] = useState<Semester | null>(null);
  
  // Local Config states
  const [thresholds, setThresholds] = useState(systemConfig.gradingThresholds);
  const [sizeLimit, setSizeLimit] = useState(systemConfig.fileSizeLimitMb);

  // Dynamic rubric question editor states
  const [selectedGroupId, setSelectedGroupId] = useState<string>("I");
  const [localRubric, setLocalRubric] = useState<any[]>(() => {
    return systemConfig?.evaluationGroups || [];
  });

  React.useEffect(() => {
    if (systemConfig?.evaluationGroups) {
      setLocalRubric(systemConfig.evaluationGroups);
    }
  }, [systemConfig]);

  const handleGroupTitleChange = (groupId: string, newTitle: string) => {
    setLocalRubric(prev => prev.map(g => g.id === groupId ? { ...g, title: newTitle } : g));
  };

  const handleGroupDescChange = (groupId: string, newDesc: string) => {
    setLocalRubric(prev => prev.map(g => g.id === groupId ? { ...g, description: newDesc } : g));
  };

  const handleGroupMaxScoreChange = (groupId: string, newMax: number) => {
    setLocalRubric(prev => prev.map(g => g.id === groupId ? { ...g, maxScore: isNaN(newMax) ? 0 : newMax } : g));
  };

  const handleItemFieldChange = (groupId: string, itemId: string, field: "id" | "title" | "maxScore", value: any) => {
    setLocalRubric(prev => prev.map(g => {
      if (g.id !== groupId) return g;
      return {
        ...g,
        items: g.items.map((item: any) => {
          if (item.id !== itemId) return item;
          let val = value;
          if (field === "maxScore") {
            val = isNaN(parseFloat(value)) ? 0 : parseFloat(value);
          }
          return { ...item, [field]: val };
        })
      };
    }));
  };

  const handleAddItem = (groupId: string) => {
    setLocalRubric(prev => prev.map(g => {
      if (g.id !== groupId) return g;
      const newId = `${groupId}.${g.items.length + 1}`;
      return {
        ...g,
        items: [
          ...g.items,
          { id: newId, title: "Nội dung tiêu chí đánh giá rèn luyện mới", maxScore: 2 }
        ]
      };
    }));
  };

  const handleDeleteItem = (groupId: string, itemId: string) => {
    setLocalRubric(prev => prev.map(g => {
      if (g.id !== groupId) return g;
      return {
        ...g,
        items: g.items.filter((item: any) => item.id !== itemId)
      };
    }));
  };

  const handleSaveRubric = async () => {
    try {
      const allIds: string[] = [];
      let isDuplicate = false;
      localRubric.forEach(g => {
        g.items.forEach((item: any) => {
          if (allIds.includes(item.id)) {
            isDuplicate = true;
          }
          allIds.push(item.id);
        });
      });

      if (isDuplicate) {
        setUserAlertMsg("Lỗi: Phát hiện mã tiêu chí (ID) bị trùng lặp. Vui lòng kiểm tra lại!");
        return;
      }

      await onUpdateConfig({
        ...systemConfig,
        evaluationGroups: localRubric
      });
      setActionLog("Cập nhật cấu trúc phiếu rèn luyện thành công!");
      clearLog();
    } catch (err: any) {
      setUserAlertMsg("Có lỗi xảy ra khi lưu nội dung phiếu đánh giá.");
    }
  };

  // Status logs
  const [actionLog, setActionLog] = useState("");
  const [deleteConfirmUser, setDeleteConfirmUser] = useState<User | null>(null);
  const [resetConfirmUser, setResetConfirmUser] = useState<User | null>(null);
  const [userAlertMsg, setUserAlertMsg] = useState<string | null>(null);

  const clearLog = () => setTimeout(() => setActionLog(""), 3000);

  const handleUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userForm.username || !userForm.fullName) return;
    try {
      if (editingUserId) {
        await onUpdateUser(editingUserId, userForm);
        setEditingUserId(null);
        setUserForm({ username: "", fullName: "", role: Role.STUDENT, facultyId: "fac_cntt", classId: "class_dct25a", email: "" });
        setActionLog("Cập nhật thông tin tài khoản thành công!");
      } else {
        await onAddUser(userForm);
        setUserForm({ username: "", fullName: "", role: Role.STUDENT, facultyId: "fac_cntt", classId: "class_dct25a", email: "" });
        setActionLog("Thêm người dùng thành công!");
      }
      clearLog();
    } catch (err: any) {
      setUserAlertMsg(err.message || "Đã xảy ra lỗi khi lưu thông tin người dùng");
    }
  };

  const handleCancelEdit = () => {
    setEditingUserId(null);
    setUserForm({ username: "", fullName: "", role: Role.STUDENT, facultyId: "fac_cntt", classId: "class_dct25a", email: "" });
  };

  const handleFacultySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!facultyForm.name || !facultyForm.code) return;
    try {
      if (editingFaculty) {
        await onUpdateFaculty(editingFaculty.id, facultyForm.name, facultyForm.code);
        setEditingFaculty(null);
        setActionLog("Cập nhật khoa chuyên môn thành công!");
      } else {
        await onAddFaculty(facultyForm.name, facultyForm.code);
        setActionLog("Thêm khoa chuyên môn mới thành công!");
      }
      setFacultyForm({ name: "", code: "" });
      clearLog();
    } catch (err: any) {
      setUserAlertMsg(err.message || "Đã xảy ra lỗi khi lưu thông tin khoa");
    }
  };

  const handleClassSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classForm.name) return;
    try {
      if (editingClass) {
        await onUpdateClass(editingClass.id, classForm.name, classForm.facultyId, classForm.advisorId);
        setEditingClass(null);
        setActionLog("Cập nhật lớp quản lý hành chính thành công!");
      } else {
        await onAddClass(classForm.name, classForm.facultyId, classForm.advisorId);
        setActionLog("Thêm lớp quản lý hành chính mới thành công!");
      }
      setClassForm({ name: "", facultyId: "fac_cntt", advisorId: "user_gv_an" });
      clearLog();
    } catch (err: any) {
      setUserAlertMsg(err.message || "Đã xảy ra lỗi khi lưu thông tin lớp học");
    }
  };

  const handleSemesterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!semesterForm.name) return;
    try {
      if (editingSemester) {
        await onUpdateSemester(editingSemester.id, semesterForm.name, semesterForm.startDate, semesterForm.endDate, semesterForm.status);
        setEditingSemester(null);
        setActionLog("Cập nhật học kỳ thành công!");
      } else {
        await onAddSemester(semesterForm);
        setActionLog("Thêm học kỳ mới thành công!");
      }
      setSemesterForm({ name: "", startDate: "", endDate: "", status: SemesterStatus.UNOPENED });
      clearLog();
    } catch (err: any) {
      setUserAlertMsg(err.message || "Đã xảy ra lỗi khi lưu thông tin học kỳ");
    }
  };

  const handleUpdateConfig = async () => {
    try {
      await onUpdateConfig({
        gradingThresholds: thresholds,
        fileSizeLimitMb: sizeLimit
      });
      setActionLog("Cấu hình rèn luyện hệ thống đã được áp dụng thành công!");
      clearLog();
    } catch (err) {}
  };

  return (
    <div id="school-configuration-panel" className="space-y-6">
      
      {/* Action alerts log */}
      {actionLog && (
        <div className="p-3 bg-emerald-50 dark:bg-zinc-800 text-emerald-800 dark:text-emerald-400 rounded-lg flex items-center gap-2 text-xs border border-emerald-200">
          <CheckSquare className="w-4 h-4 text-emerald-500" />
          <span>{actionLog}</span>
        </div>
      )}

      {/* Internal configuration navigation tabs bar */}
      <div className="flex border-b border-gray-100 dark:border-zinc-800 gap-4 text-xs font-semibold">
        {currentUser?.role === Role.ADMIN && (
          <button
            id="config-tab-users"
            onClick={() => setActiveSubTab("users")}
            className={`pb-3.5 px-1 border-b-2 transition-all cursor-pointer ${
              activeSubTab === "users" ? "border-blue-600 text-blue-600" : "border-transparent text-gray-400 hover:text-gray-600"
            }`}
            style={{ cursor: "pointer" }}
          >
            <Users className="w-4 h-4 inline mr-1.5" />
            Tài khoản & Phân quyền
          </button>
        )}

        <button
          id="config-tab-classes"
          onClick={() => setActiveSubTab("faculties_classes")}
          className={`pb-3.5 px-1 border-b-2 transition-all cursor-pointer ${
            activeSubTab === "faculties_classes" ? "border-b-2 border-blue-600 text-blue-600" : "border-transparent text-gray-400 hover:text-gray-600"
          }`}
          style={{ cursor: "pointer" }}
        >
          <BookOpen className="w-4 h-4 inline mr-1.5" />
          Khoa & Lớp học
        </button>

        {currentUser?.role === Role.ADMIN && (
          <>
            <button
              id="config-tab-semesters"
              onClick={() => setActiveSubTab("semesters")}
              className={`pb-3.5 px-1 border-b-2 transition-all cursor-pointer ${
                activeSubTab === "semesters" ? "border-b-2 border-blue-600 text-blue-600" : "border-transparent text-gray-400 hover:text-gray-600"
              }`}
              style={{ cursor: "pointer" }}
            >
              <Calendar className="w-4 h-4 inline mr-1.5" />
              Quản lý Học kỳ
            </button>

            <button
              id="config-tab-customs"
              onClick={() => setActiveSubTab("config")}
              className={`pb-3.5 px-1 border-b-2 transition-all cursor-pointer ${
                activeSubTab === "config" ? "border-b-2 border-blue-600 text-blue-600" : "border-transparent text-gray-400 hover:text-gray-600"
              }`}
              style={{ cursor: "pointer" }}
            >
              <Sliders className="w-4 h-4 inline mr-1.5" />
              Ngưỡng Điểm rèn luyện
            </button>

            <button
              id="config-tab-rubric"
              onClick={() => setActiveSubTab("rubric")}
              className={`pb-3.5 px-1 border-b-2 transition-all cursor-pointer ${
                activeSubTab === "rubric" ? "border-b-2 border-blue-600 text-blue-600" : "border-transparent text-gray-400 hover:text-gray-600"
              }`}
              style={{ cursor: "pointer" }}
            >
              <CheckSquare className="w-4 h-4 inline mr-1.5" />
              Nội dung Phiếu đánh giá
            </button>
          </>
        )}
      </div>

      {/* Users & Authentication settings panel */}
      {activeSubTab === "users" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Create new user / Edit existing user */}
          <div className="bg-white dark:bg-zinc-900 rounded-xl p-5 border border-gray-100 dark:border-zinc-850 shadow-sm">
            <h3 className="text-sm font-bold text-gray-850 dark:text-zinc-100 uppercase tracking-wide mb-4">
              {editingUserId ? "CẬP NHẬT TÀI KHOẢN" : "THÊM TÀI KHOẢN MỚI"}
            </h3>
            <form onSubmit={handleUserSubmit} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="text-gray-500 font-semibold block">Tên đăng nhập (MSSV/Staff Code) *</label>
                <input
                  id="user-add-username"
                  type="text"
                  required
                  disabled={!!editingUserId}
                  value={userForm.username}
                  onChange={(e) => setUserForm({ ...userForm, username: e.target.value })}
                  placeholder="E.g., 051307012644"
                  className="w-full p-2 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-gray-50 dark:disabled:bg-zinc-800"
                />
              </div>

              <div className="space-y-1">
                <label className="text-gray-500 font-semibold block">Họ và Tên đầy đủ *</label>
                <input
                  id="user-add-fullName"
                  type="text"
                  required
                  value={userForm.fullName}
                  onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })}
                  placeholder="E.g., Nguyễn Ngọc Hoàng Anh"
                  className="w-full p-2 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-gray-500 font-semibold block">Hộp thư điện tử (Email)</label>
                <input
                  id="user-add-email"
                  type="email"
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  placeholder="E.g., nnhanh@student.pdu.edu.vn"
                  className="w-full p-2 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-gray-500 font-semibold block">Chức danh / Phái quyền *</label>
                <select
                  id="user-add-role"
                  value={userForm.role}
                  onChange={(e) => {
                    const newRole = e.target.value as Role;
                    let updatedFields: Partial<typeof userForm> = { role: newRole };
                    
                    if (newRole === Role.FACULTY) {
                      updatedFields.facultyId = userForm.facultyId || faculties[0]?.id || "fac_cntt";
                      updatedFields.classId = ""; 
                    } else if (newRole === Role.ADVISOR || newRole === Role.STUDENT || newRole === Role.MONITOR) {
                      const selClassId = userForm.classId || classes[0]?.id || "class_dct25a";
                      const selClass = classes.find(c => c.id === selClassId);
                      updatedFields.classId = selClassId;
                      updatedFields.facultyId = selClass ? selClass.facultyId : (userForm.facultyId || "fac_cntt");
                    } else if (newRole === Role.ADMIN) {
                      updatedFields.classId = "";
                      updatedFields.facultyId = "";
                    }
                    
                    setUserForm(prev => ({
                      ...prev,
                      ...updatedFields
                    }));
                  }}
                  className="w-full p-2 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none"
                >
                  <option value={Role.STUDENT}>Sinh viên</option>
                  <option value={Role.MONITOR}>Lớp trưởng / Ban cán sự</option>
                  <option value={Role.ADVISOR}>CVHT / Giảng viên</option>
                  <option value={Role.FACULTY}>Khoa chuyên môn duyệt</option>
                  <option value={Role.ADMIN}>Quản trị hệ thống (Admin)</option>
                </select>
              </div>

              {/* Conditional scope assignment based on role */}
              {userForm.role === Role.FACULTY && (
                <div className="space-y-1 animate-fade-in">
                  <label className="text-gray-500 font-semibold block">Chọn khoa quản lý *</label>
                  <select
                    id="user-add-faculty"
                    value={userForm.facultyId}
                    onChange={(e) => setUserForm({ ...userForm, facultyId: e.target.value })}
                    className="w-full p-2 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none"
                  >
                    {faculties.map(f => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {userForm.role === Role.ADVISOR && (
                <div className="space-y-1 animate-fade-in">
                  <label className="text-gray-500 font-semibold block">Chọn lớp quản lý hành chính *</label>
                  <select
                    id="user-add-class"
                    value={userForm.classId}
                    onChange={(e) => {
                      const selClass = classes.find(c => c.id === e.target.value);
                      setUserForm({
                        ...userForm,
                        classId: e.target.value,
                        facultyId: selClass ? selClass.facultyId : userForm.facultyId
                      });
                    }}
                    className="w-full p-2 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none"
                  >
                    {classes.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {(userForm.role === Role.STUDENT || userForm.role === Role.MONITOR) && (
                <div className="space-y-1 animate-fade-in">
                  <label className="text-gray-500 font-semibold block">Gán lớp học (Đối với Sinh viên) *</label>
                  <select
                    id="user-add-class"
                    value={userForm.classId}
                    onChange={(e) => {
                      const selClass = classes.find(c => c.id === e.target.value);
                      setUserForm({
                        ...userForm,
                        classId: e.target.value,
                        facultyId: selClass ? selClass.facultyId : userForm.facultyId
                      });
                    }}
                    className="w-full p-2 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none"
                  >
                    {classes.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {userForm.role === Role.ADMIN && (
                <div className="space-y-1 animate-fade-in">
                  <label className="text-gray-400 font-semibold block">Gán lớp/khoa quản lý (Đối với Admin)</label>
                  <div className="p-2.5 bg-gray-50 dark:bg-zinc-800/50 text-gray-500 dark:text-zinc-400 rounded-lg text-xs italic border border-gray-200 dark:border-zinc-700 select-none">
                    Tài khoản Admin quản lý toàn bộ hệ thống (không cần chọn khoa hay lớp).
                  </div>
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  id="submit-user-form-btn"
                  type="submit"
                  className="flex-1 p-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg block transition-colors"
                >
                  {editingUserId ? "Lưu thay đổi" : "Thêm tài khoản"}
                </button>
                {editingUserId && (
                  <button
                    id="cancel-user-edit-btn"
                    type="button"
                    onClick={handleCancelEdit}
                    className="p-2 px-3 bg-gray-150 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 text-gray-600 dark:text-zinc-300 font-medium rounded-lg transition-colors"
                  >
                    Hủy
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* User accounts list */}
          <div className="bg-white dark:bg-zinc-900 rounded-xl p-5 border border-gray-100 dark:border-zinc-850 shadow-sm lg:col-span-2">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
              <h3 className="text-sm font-bold text-gray-800 dark:text-zinc-100 uppercase tracking-wide">DANH SÁCH TÀI KHOẢN NGƯỜI DÙNG</h3>
              <div className="relative w-full sm:w-64">
                <input
                  type="text"
                  placeholder="Tìm kiếm MSSV, họ tên, lớp..."
                  value={userSearchQuery}
                  onChange={(e) => setUserSearchQuery(e.target.value)}
                  className="w-full text-xs pl-8 pr-8 py-2 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none focus:ring-1 focus:ring-blue-500"
                />
                <div className="absolute left-2.5 top-2.5 text-gray-400">
                  <Search className="w-3.5 h-3.5" />
                </div>
                {userSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setUserSearchQuery("")}
                    className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-250 focus:outline-none cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
            <div className="overflow-y-auto max-h-[440px] text-xs">
              <table className="w-full text-left col-span-3">
                <thead className="bg-gray-50 dark:bg-zinc-850 text-gray-500 dark:text-zinc-400 font-bold uppercase text-[10px]">
                  <tr>
                    <th className="p-2.5">MSSV/Staff</th>
                    <th className="p-2.5">Họ và Tên</th>
                    <th className="p-2.5">Chức vụ</th>
                    <th className="p-2.5">Lớp/Môn</th>
                    <th className="p-2.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-zinc-800 text-gray-700 dark:text-zinc-300 font-mono">
                  {users
                    .filter((u) => {
                      const query = userSearchQuery.toLowerCase().trim();
                      if (!query) return true;
                      
                      const roleLabel = u.role.toLowerCase();
                      const classNameVal = u.classId ? (classes.find(c => c.id === u.classId)?.name || "").toLowerCase() : "";
                      
                      return (
                        u.username.toLowerCase().includes(query) ||
                        u.fullName.toLowerCase().includes(query) ||
                        (u.email || "").toLowerCase().includes(query) ||
                        roleLabel.includes(query) ||
                        classNameVal.includes(query)
                      );
                    })
                    .map((u) => (
                      <tr key={u.id} className="hover:bg-gray-50/50 dark:hover:bg-zinc-800/30">
                      <td className="p-2.5 font-bold">{u.username}</td>
                      <td className="p-2.5 font-sans font-semibold text-gray-900 dark:text-zinc-100">{u.fullName}</td>
                      <td className="p-2.5">
                        <span className="text-[9px] px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700">
                          {u.role}
                        </span>
                      </td>
                      <td className="p-2.5 font-sans">
                        {u.classId ? classes.find(c => c.id === u.classId)?.name : "-"}
                      </td>
                      <td className="p-2.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            id={`edit-user-btn-${u.id}`}
                            onClick={() => {
                              setEditingUserId(u.id);
                              setUserForm({
                                username: u.username,
                                fullName: u.fullName,
                                role: u.role,
                                facultyId: u.facultyId || "fac_cntt",
                                classId: u.classId || "class_dct25a",
                                email: u.email || ""
                              });
                            }}
                            className="text-blue-600 hover:text-blue-700 p-1.5 rounded hover:bg-blue-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                            title="Chỉnh sửa thông tin"
                          >
                            <Pencil className="w-3.5 h-3.5 bg-transparent" />
                          </button>
                          <button
                            id={`reset-pwd-user-btn-${u.id}`}
                            onClick={() => {
                              setResetConfirmUser(u);
                            }}
                            className="text-amber-600 hover:text-amber-700 p-1.5 rounded hover:bg-amber-50 dark:hover:bg-amber-950/20 transition-colors cursor-pointer"
                            title="Đặt lại mật khẩu ban đầu (mã học sinh)"
                          >
                            <RotateCcw className="w-3.5 h-3.5 bg-transparent" />
                          </button>
                          <button
                            id={`delete-user-btn-${u.id}`}
                            onClick={() => {
                              if (u.id === currentUser?.id) {
                                setUserAlertMsg("Bạn không thể tự xóa tài khoản của chính mình!");
                                return;
                              }
                              setDeleteConfirmUser(u);
                            }}
                            className="text-red-500 hover:text-red-700 p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors cursor-pointer"
                            title="Xóa tài khoản"
                          >
                            <Trash2 className="w-3.5 h-3.5 bg-transparent" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Specialty Departments / Course Classes configuration panel */}
      {activeSubTab === "faculties_classes" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          {/* Managing Faculties */}
          <div className="bg-white dark:bg-zinc-900 rounded-xl p-5 border border-gray-100 dark:border-zinc-850 shadow-sm space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-gray-800 dark:text-zinc-100 uppercase tracking-widest">
                {editingFaculty ? "CHỈNH SỬA KHOA CHUYÊN MÔN" : `QUẢN LÝ KHOA CHUYÊN MÔN (${faculties.length})`}
              </h3>
            </div>

            <form onSubmit={facultySubmitHelper} className="grid grid-cols-3 gap-2">
              <input
                id="faculty-add-name"
                type="text"
                required
                placeholder="Tên khoa, e.g., Công nghệ thông tin"
                value={facultyForm.name}
                onChange={(e) => setFacultyForm({ ...facultyForm, name: e.target.value })}
                className="col-span-2 p-2 border border-gray-200 dark:border-zinc-750 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none"
              />
              <input
                id="faculty-add-code"
                type="text"
                required
                placeholder="Mã khoa, e.g., CNTT"
                value={facultyForm.code}
                onChange={(e) => setFacultyForm({ ...facultyForm, code: e.target.value })}
                className="p-2 border border-gray-200 dark:border-zinc-750 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none"
              />
              <div className="col-span-3 flex gap-2">
                <button
                  id="submit-faculty-btn"
                  type="submit"
                  className="flex-1 p-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  {editingFaculty ? (
                    <>
                      <Pencil className="w-4 h-4 bg-transparent" /> Cập nhật Khoa
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" /> Thêm Khoa mới
                    </>
                  )}
                </button>
                {editingFaculty && (
                  <button
                    id="cancel-faculty-edit"
                    type="button"
                    onClick={() => {
                      setEditingFaculty(null);
                      setFacultyForm({ name: "", code: "" });
                    }}
                    className="p-2 bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-gray-700 dark:text-zinc-200 font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    Hủy
                  </button>
                )}
              </div>
            </form>

            <div className="divide-y divide-gray-100 dark:divide-zinc-850 max-h-56 overflow-y-auto space-y-1">
              {faculties.map((f) => (
                <div key={f.id} className="py-2 flex justify-between items-center text-xs hover:bg-gray-50/50 dark:hover:bg-zinc-800/10 px-1 rounded transition-colors">
                  <div className="flex flex-col text-left">
                    <span className="font-semibold text-gray-800 dark:text-zinc-250">Khoa {f.name}</span>
                    <span className="text-[10px] text-gray-400">Mã: <code className="font-mono bg-zinc-100 dark:bg-zinc-850 px-1 rounded">{f.code}</code></span>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      id={`edit-faculty-btn-${f.id}`}
                      type="button"
                      onClick={() => {
                        setEditingFaculty(f);
                        setFacultyForm({ name: f.name, code: f.code });
                      }}
                      className="text-blue-600 hover:text-blue-700 p-1 rounded hover:bg-blue-50 dark:hover:bg-zinc-850 transition-colors cursor-pointer"
                      title="Sửa khoa"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      id={`delete-faculty-btn-${f.id}`}
                      type="button"
                      onClick={() => {
                        setDeleteConfirmFaculty(f);
                      }}
                      className="text-red-500 hover:text-red-700 p-1 rounded hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors cursor-pointer"
                      title="Xóa khoa"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Managing academic classes */}
          <div className="bg-white dark:bg-zinc-900 rounded-xl p-5 border border-gray-100 dark:border-zinc-850 shadow-sm space-y-4">
            <h3 className="font-bold text-gray-800 dark:text-zinc-100 uppercase tracking-widest">
              {editingClass ? "CHỈNH SỬA LỚP CHUYÊN NGÀNH" : `QUẢN LÝ LỚP CHUYÊN NGÀNH (${classes.length})`}
            </h3>

            <form onSubmit={classSubmitHelper} className="grid grid-cols-2 gap-2">
              <input
                id="class-add-name"
                type="text"
                required
                placeholder="Tên lớp, e.g., DCT25A"
                value={classForm.name}
                onChange={(e) => setClassForm({ ...classForm, name: e.target.value })}
                className="col-span-2 p-2 border border-gray-200 dark:border-zinc-750 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none"
              />
              
              <div className="space-y-1">
                <label className="text-gray-400 text-[10px]">Chọn Khoa chuyên môn</label>
                <select
                  id="class-add-faculty"
                  value={classForm.facultyId}
                  onChange={(e) => setClassForm({ ...classForm, facultyId: e.target.value })}
                  className="w-full p-2 border border-gray-200 dark:border-zinc-750 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg"
                >
                  {faculties.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-gray-400 text-[10px]">Phân công CVHT Thầy cô</label>
                <select
                  id="class-add-advisor"
                  value={classForm.advisorId}
                  onChange={(e) => setClassForm({ ...classForm, advisorId: e.target.value })}
                  className="w-full p-2 border border-gray-200 dark:border-zinc-750 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg"
                >
                  {users.filter(u => u.role === Role.ADVISOR).map(a => (
                    <option key={a.id} value={a.id}>{a.fullName}</option>
                  ))}
                </select>
              </div>

              <div className="col-span-2 flex gap-2 pt-1">
                <button
                  id="submit-class-btn"
                  type="submit"
                  className="flex-1 p-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  {editingClass ? (
                    <>
                      <Pencil className="w-4 h-4 bg-transparent" /> Cập nhật Lớp
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" /> Thêm Lớp mới
                    </>
                  )}
                </button>
                {editingClass && (
                  <button
                    id="cancel-class-edit"
                    type="button"
                    onClick={() => {
                      setEditingClass(null);
                      setClassForm({ name: "", facultyId: "fac_cntt", advisorId: "user_gv_an" });
                    }}
                    className="p-2 bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-gray-700 dark:text-zinc-200 font-semibold rounded-lg transition-colors cursor-pointer text-center"
                  >
                    Hủy
                  </button>
                )}
              </div>
            </form>

            <div className="divide-y divide-gray-100 dark:divide-zinc-850 max-h-44 overflow-y-auto space-y-1">
              {classes.map((c) => (
                <div key={c.id} className="py-2 flex justify-between items-center text-xs hover:bg-gray-50/50 dark:hover:bg-zinc-800/10 px-1 rounded transition-colors">
                  <div className="space-y-0.5 text-left">
                    <span className="font-bold text-gray-800 dark:text-zinc-200">{c.name}</span>
                    <div className="flex gap-2">
                      <span className="text-[10px] bg-indigo-50 dark:bg-zinc-800 text-indigo-750 dark:text-indigo-400 px-2 py-0.5 rounded">
                        Khoa: {faculties.find(f => f.id === c.facultyId)?.code || "Chưa rõ"}
                      </span>
                      <span className="text-[10px] bg-zinc-100 dark:bg-zinc-800 text-zinc-650 px-2 py-0.5 rounded italic">
                        CVHT: {users.find(u => u.id === c.advisorId)?.fullName || "Chưa rõ"}
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button
                      id={`edit-class-btn-${c.id}`}
                      type="button"
                      onClick={() => {
                        setEditingClass(c);
                        setClassForm({ name: c.name, facultyId: c.facultyId, advisorId: c.advisorId });
                      }}
                      className="text-blue-600 hover:text-blue-700 p-1.5 rounded hover:bg-blue-50 dark:hover:bg-zinc-850 transition-colors cursor-pointer"
                      title="Sửa lớp"
                    >
                      <Pencil className="w-3.5 h-3.5 bg-transparent" />
                    </button>
                    <button
                      id={`delete-class-btn-${c.id}`}
                      type="button"
                      onClick={() => {
                        setDeleteConfirmClass(c);
                      }}
                      className="text-red-500 hover:text-red-700 p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors cursor-pointer"
                      title="Xóa lớp"
                    >
                      <Trash2 className="w-3.5 h-3.5 bg-transparent" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Managing evaluating semesters panel */}
      {activeSubTab === "semesters" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
          {/* Create new semester */}
          <div className="bg-white dark:bg-zinc-900 rounded-xl p-5 border border-gray-100 dark:border-zinc-850 shadow-sm">
            <h3 className="text-sm font-bold text-gray-800 dark:text-zinc-100 uppercase tracking-wide mb-4">
              {editingSemester ? "CHỈNH SỬA HỌC KỲ" : "THÊM HỌC KỲ MỚI"}
            </h3>
            <form onSubmit={semesterSubmitHelper} className="space-y-4">
              <div className="space-y-1">
                <label className="text-gray-500 font-semibold block text-left">Tên Gọi Học kỳ *</label>
                <input
                  id="semester-add-name"
                  type="text"
                  required
                  placeholder="E.g., HK1 2026-2027"
                  value={semesterForm.name}
                  onChange={(e) => setSemesterForm({ ...semesterForm, name: e.target.value })}
                  className="w-full p-2.5 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-gray-500 font-semibold block text-left">Bắt đầu ngày *</label>
                  <input
                    id="semester-add-startDate"
                    type="date"
                    required
                    value={semesterForm.startDate}
                    onChange={(e) => setSemesterForm({ ...semesterForm, startDate: e.target.value })}
                    className="w-full p-2 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-gray-500 font-semibold block text-left">Kết thúc ngày *</label>
                  <input
                    id="semester-add-endDate"
                    type="date"
                    required
                    value={semesterForm.endDate}
                    onChange={(e) => setSemesterForm({ ...semesterForm, endDate: e.target.value })}
                    className="w-full p-2 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-gray-500 font-semibold block text-left">Trạng thái rèn luyện lý thuyết *</label>
                <select
                  id="semester-add-status"
                  value={semesterForm.status}
                  onChange={(e) => setSemesterForm({ ...semesterForm, status: e.target.value as SemesterStatus })}
                  className="w-full p-2 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none"
                >
                  <option value={SemesterStatus.UNOPENED}>Chưa mở</option>
                  <option value={SemesterStatus.EVALUATING}>Mở đợt chấm (Đang đánh giá)</option>
                  <option value={SemesterStatus.CLOSED}>Khóa / Đóng đợt chấm</option>
                </select>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <button
                  id="submit-semester-form-btn"
                  type="submit"
                  className="w-full p-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg block transition-colors cursor-pointer text-center"
                >
                  {editingSemester ? "Cập nhật Học kỳ" : "Tạo Đợt Rèn luyện Mới"}
                </button>
                {editingSemester && (
                  <button
                    id="cancel-semester-edit"
                    type="button"
                    onClick={() => {
                      setEditingSemester(null);
                      setSemesterForm({ name: "", startDate: "", endDate: "", status: SemesterStatus.UNOPENED });
                    }}
                    className="w-full p-2.5 bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-gray-700 dark:text-zinc-200 font-semibold rounded-lg block transition-colors cursor-pointer text-center"
                  >
                    Hủy chỉnh sửa
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Semesters list */}
          <div className="bg-white dark:bg-zinc-900 rounded-xl p-5 border border-gray-100 dark:border-zinc-850 shadow-sm lg:col-span-2">
            <h3 className="text-sm font-bold text-gray-800 dark:text-zinc-100 uppercase tracking-wide mb-4">LỊCH SỬ KỲ THI / ĐỢT CHẤM RÈN LUYỆN</h3>
            
            <div className="space-y-3 max-h-[300px] overflow-y-auto">
              {semesters.map((sem) => (
                <div
                  id={`semester-item-${sem.id}`}
                  key={sem.id}
                  className="p-3.5 rounded-lg border border-gray-100 dark:border-zinc-850 flex items-center justify-between hover:bg-gray-50/50 dark:hover:bg-zinc-800/20 transition-colors"
                >
                  <div className="text-left">
                    <span className="font-bold text-gray-800 dark:text-zinc-200 font-sans block text-sm">{sem.name}</span>
                    <span className="text-[10px] text-gray-400 font-mono mt-1 block">Từ: {sem.startDate} • Đến: {sem.endDate}</span>
                  </div>

                  <div className="flex gap-2 items-center">
                    {sem.status === SemesterStatus.EVALUATING ? (
                      <span className="text-[9px] bg-emerald-100 text-emerald-800 dark:bg-emerald-950/20 dark:text-emerald-300 px-2 py-0.5 rounded-full uppercase font-bold tracking-wider">Đang hoạt động</span>
                    ) : (
                      sem.status === SemesterStatus.CLOSED ? (
                        <span className="text-[9px] bg-gray-100 text-gray-600 dark:bg-zinc-800 dark:text-zinc-400 px-2 py-0.5 rounded-full uppercase font-bold tracking-wider">Đã đóng / Khóa</span>
                      ) : (
                        <span className="text-[9px] bg-amber-100 text-amber-800 dark:bg-amber-950/20 dark:text-amber-300 px-2 py-0.5 rounded-full uppercase font-bold tracking-wider">Chưa bắt đầu</span>
                      )
                    )}

                    <select
                      id={`semester-toggle-status-${sem.id}`}
                      value={sem.status}
                      onChange={(e) => onToggleSemester(sem.id, e.target.value as SemesterStatus)}
                      className="text-[10px] p-1 bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 text-gray-800 dark:text-zinc-100 rounded"
                    >
                      <option value={SemesterStatus.UNOPENED}>Chưa mở</option>
                      <option value={SemesterStatus.EVALUATING}>Đang chấm</option>
                      <option value={SemesterStatus.CLOSED}>Đóng/Khóa</option>
                    </select>

                    <button
                      id={`edit-semester-btn-${sem.id}`}
                      type="button"
                      onClick={() => {
                        setEditingSemester(sem);
                        setSemesterForm({
                          name: sem.name,
                          startDate: sem.startDate,
                          endDate: sem.endDate,
                          status: sem.status
                        });
                      }}
                      className="text-blue-600 hover:text-blue-700 p-1.5 rounded hover:bg-blue-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                      title="Chỉnh sửa thông tin học kỳ"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Dynamic Classification score boundaries configuration */}
      {activeSubTab === "config" && (
        <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 border border-gray-100 dark:border-zinc-850 shadow-sm space-y-6">
          <div className="flex gap-2 items-center">
            <Award className="w-5 h-5 text-indigo-500" />
            <h3 className="text-sm font-bold text-gray-800 dark:text-zinc-100 uppercase tracking-wide">CẤU HÌNH NGƯỠNG ĐÁNH GIÁ VÀ PHÂN LOẠI TRÊN CẢ NƯỚC</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-gray-700 dark:text-zinc-300">
            {/* Classification Boundaries sliders */}
            <div className="space-y-4">
              <span className="font-bold text-gray-500">1. Ngưỡng phân cấp Xếp loại (Tổng điểm 100)</span>
              
              <div className="space-y-4 font-mono pr-2">
                <div className="space-y-1">
                  <div className="flex justify-between font-sans">
                    <span className="font-semibold">Xuất sắc *</span>
                    <span className="font-bold text-blue-600 dark:text-blue-400">Từ {thresholds.excellent}đ đến 100đ</span>
                  </div>
                  <input
                    id="slider-excellent"
                    type="range" min="85" max="95"
                    value={thresholds.excellent}
                    onChange={(e) => setThresholds({ ...thresholds, excellent: parseInt(e.target.value) })}
                    className="w-full accent-blue-600"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between font-sans">
                    <span className="font-semibold">Tốt *</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">Từ {thresholds.good}đ đến {thresholds.excellent - 1}đ</span>
                  </div>
                  <input
                    id="slider-good"
                    type="range" min="75" max="85"
                    value={thresholds.good}
                    onChange={(e) => setThresholds({ ...thresholds, good: parseInt(e.target.value) })}
                    className="w-full accent-emerald-650"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between font-sans">
                    <span className="font-semibold">Khá *</span>
                    <span className="font-bold text-amber-500 dark:text-amber-400">Từ {thresholds.fair}đ đến {thresholds.good - 1}đ</span>
                  </div>
                  <input
                    id="slider-fair"
                    type="range" min="60" max="70"
                    value={thresholds.fair}
                    onChange={(e) => setThresholds({ ...thresholds, fair: parseInt(e.target.value) })}
                    className="w-full accent-amber-500"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between font-sans">
                    <span className="font-semibold">Trung bình *</span>
                    <span className="font-bold text-amber-650">Từ {thresholds.average}đ đến {thresholds.fair - 1}đ</span>
                  </div>
                  <input
                    id="slider-average"
                    type="range" min="45" max="55"
                    value={thresholds.average}
                    onChange={(e) => setThresholds({ ...thresholds, average: parseInt(e.target.value) })}
                    className="w-full accent-amber-600"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between font-sans">
                    <span className="font-semibold">Yếu *</span>
                    <span className="font-bold text-red-500 dark:text-red-400">Từ {thresholds.weak}đ đến {thresholds.average - 1}đ</span>
                  </div>
                  <input
                    id="slider-weak"
                    type="range" min="30" max="40"
                    value={thresholds.weak}
                    onChange={(e) => setThresholds({ ...thresholds, weak: parseInt(e.target.value) })}
                    className="w-full accent-red-500"
                  />
                </div>
              </div>
            </div>

            {/* Document size limits info */}
            <div className="space-y-4">
              <span className="font-bold text-gray-500">2. Giới hạn minh chứng (Evidence limits)</span>
              
              <div className="p-4 bg-gray-50/50 dark:bg-zinc-800/40 rounded-xl space-y-4 border border-gray-150 dark:border-zinc-800">
                <div className="space-y-1.5">
                  <label className="font-sans font-semibold text-gray-600 dark:text-zinc-300">Kích thước file tối đa (MB)</label>
                  <input
                    id="config-size-limit"
                    type="number"
                    value={sizeLimit}
                    onChange={(e) => setSizeLimit(parseInt(e.target.value))}
                    className="w-24 p-1.5 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded focus:ring-1 focus:ring-blue-500 outline-none"
                  />
                  <p className="text-[10px] text-gray-400">Hỗ trợ các dạng tệp tin: *.pdf, *.png, *.jpeg, *.jpg, *.docx</p>
                </div>
                
                <div className="p-3 bg-blue-50/30 dark:bg-zinc-900 rounded-lg text-[10px] text-blue-700 dark:text-blue-300 flex gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-blue-500" />
                  <span>Việc thay đổi giới hạn file upload sẽ áp dụng toàn hệ thống cho toàn bộ sinh viên khi gửi đính kèm minh chứng.</span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-gray-150 dark:border-zinc-800 flex justify-end">
              <button
                id="save-general-config-btn"
                type="button"
                onClick={handleUpdateConfig}
                className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors duration-200 cursor-pointer"
              >
                Cập nhật cấu hình hệ thống
              </button>
            </div>
          </div>
        </div>
      )}

      {activeSubTab === "rubric" && (
        <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 border border-gray-100 dark:border-zinc-850 shadow-sm space-y-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-4 border-b border-gray-100 dark:border-zinc-800">
            <div>
              <h3 className="text-sm font-bold text-gray-800 dark:text-zinc-100 uppercase tracking-wide flex items-center gap-2">
                <CheckSquare className="w-5 h-5 text-blue-500" />
                CẤU HÌNH TIÊU CHÍ VÀ CÂU HỎI TRÊN PHIẾU ĐÁNH GIÁ RÈN LUYỆN
              </h3>
              <p className="text-xs text-gray-400 mt-1">Xem, chỉnh sửa nội dung, điểm tối đa, hoặc thêm bớt các câu hỏi đánh giá rèn luyện sinh viên.</p>
            </div>
            <button
              id="save-rubric-config-btn"
              type="button"
              onClick={handleSaveRubric}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm hover:shadow transition-all duration-200 cursor-pointer flex items-center gap-1.5 shrink-0"
            >
              Chấp nhận & Lưu cấu trúc Phiếu
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Left Column: Group Selectors */}
            <div className="lg:col-span-1 space-y-3">
              <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">Danh sách Nhóm đánh giá</span>
              <div className="flex flex-col gap-2">
                {localRubric.map((g) => {
                  const isSelected = selectedGroupId === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setSelectedGroupId(g.id)}
                      className={`w-full p-3.5 text-left rounded-xl border text-xs font-sans transition-all duration-150 relative cursor-pointer flex flex-col gap-1 relative ${
                        isSelected
                          ? "bg-blue-50/50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-900/50 text-blue-700 dark:text-blue-300 shadow-sm"
                          : "bg-white dark:bg-zinc-900 border-gray-100 dark:border-zinc-850 text-gray-700 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-800/40"
                      }`}
                    >
                      {isSelected && (
                        <div className="absolute left-0 top-3 bottom-3 w-1 bg-blue-500 rounded-r" />
                      )}
                      <div className="flex justify-between items-center w-full">
                        <span className="font-bold text-[11px] font-mono shrink-0 uppercase">Mã nhóm: {g.id}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-zinc-800 font-semibold font-mono text-gray-500">Max: {g.maxScore}đ</span>
                      </div>
                      <span className="font-semibold text-xs line-clamp-2 mt-1 leading-relaxed text-gray-800 dark:text-zinc-200">
                        {g.title}
                      </span>
                      <span className="text-[10px] text-gray-400 font-mono mt-1">
                        👉 Có {g.items?.length || 0} tiêu chí con
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Column: Active Group Detail Editor */}
            <div className="lg:col-span-3 space-y-6">
              {localRubric.map((g) => {
                if (g.id !== selectedGroupId) return null;
                return (
                  <div key={g.id} className="space-y-6 animate-fade-in text-xs font-sans">
                    {/* Active Group info input cards */}
                    <div className="p-5 bg-gray-50/40 dark:bg-zinc-800/20 border border-gray-100 dark:border-zinc-800 rounded-xl space-y-4">
                      <div className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">Thông tin Nhóm Đánh giá ({g.id})</div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="md:col-span-3 space-y-1">
                          <label className="text-gray-500 font-semibold block">Tiêu đề nhóm</label>
                          <input
                            type="text"
                            value={g.title}
                            onChange={(e) => handleGroupTitleChange(g.id, e.target.value)}
                            className="w-full p-2 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded focus:ring-1 focus:ring-blue-500 outline-none"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-gray-500 font-semibold block">Điểm tối đa tổng nhóm</label>
                          <input
                            type="number"
                            value={g.maxScore}
                            onChange={(e) => handleGroupMaxScoreChange(g.id, parseInt(e.target.value))}
                            className="w-full p-2 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded focus:ring-1 focus:ring-blue-500 outline-none font-mono"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-gray-500 font-semibold block">Mô tả tóm tắt</label>
                        <textarea
                          rows={2}
                          value={g.description}
                          onChange={(e) => handleGroupDescChange(g.id, e.target.value)}
                          className="w-full p-2 border border-gray-250 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-855 dark:text-zinc-100 rounded focus:ring-1 focus:ring-blue-500 outline-none resize-none leading-relaxed"
                        />
                      </div>
                    </div>

                    {/* Criteria Item Editor list */}
                    <div className="space-y-4">
                      <div className="flex justify-between items-center text-[10px] uppercase font-bold text-gray-400 tracking-widest">
                        <span>Danh sách tiêu chí con ({g.items?.length || 0})</span>
                        <button
                          type="button"
                          onClick={() => handleAddItem(g.id)}
                          className="text-blue-600 hover:text-blue-700 dark:text-blue-400 flex items-center gap-1 font-semibold normal-case text-xs cursor-pointer bg-blue-50 dark:bg-blue-900/20 px-2 py-1 rounded"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Thêm tiêu chí con mới
                        </button>
                      </div>

                      <div className="divide-y divide-gray-150 dark:divide-zinc-800 border border-gray-150 dark:border-zinc-805 rounded-xl overflow-hidden bg-white dark:bg-zinc-900 shadow-sm">
                        {g.items && g.items.length > 0 ? (
                          g.items.map((item: any, idx: number) => {
                            return (
                              <div key={`${item.id}-${idx}`} className="p-4 hover:bg-gray-50/35 dark:hover:bg-zinc-850/10 flex flex-col md:flex-row items-start md:items-center gap-4 transition-colors">
                                {/* Criterion ID Input */}
                                <div className="w-24 shrink-0 space-y-1">
                                  <label className="text-[10px] text-gray-400 font-medium block md:hidden">Mã ID</label>
                                  <input
                                    type="text"
                                    value={item.id}
                                    placeholder="e.g. I.1"
                                    onChange={(e) => handleItemFieldChange(g.id, item.id, "id", e.target.value)}
                                    className="w-full px-2 py-1.5 border border-gray-200 dark:border-zinc-700 text-gray-800 dark:text-zinc-100 rounded focus:ring-1 focus:ring-blue-500 outline-none text-center font-mono text-xs font-semibold"
                                  />
                                </div>

                                {/* Criterion title / content Textarea */}
                                <div className="flex-1 min-w-0 space-y-1 w-full">
                                  <label className="text-[10px] text-gray-400 font-medium block md:hidden">Nội dung đánh giá</label>
                                  <textarea
                                    rows={2}
                                    value={item.title}
                                    onChange={(e) => handleItemFieldChange(g.id, item.id, "title", e.target.value)}
                                    className="w-full px-3 py-1.5 border border-gray-200 dark:border-zinc-700 text-gray-800 dark:text-zinc-200 rounded focus:ring-1 focus:ring-blue-500 outline-none text-xs leading-relaxed resize-none"
                                    placeholder="Nội dung tiêu chí..."
                                  />
                                </div>

                                {/* Criterion Max Score Input */}
                                <div className="w-20 shrink-0 space-y-1">
                                  <label className="text-[10px] text-gray-400 font-medium block md:hidden">Max điểm</label>
                                  <input
                                    type="number"
                                    step="0.5"
                                    value={item.maxScore}
                                    onChange={(e) => handleItemFieldChange(g.id, item.id, "maxScore", e.target.value)}
                                    className="w-full px-2 py-1.5 border border-gray-200 dark:border-zinc-700 text-gray-800 dark:text-zinc-150 rounded focus:ring-1 focus:ring-blue-500 outline-none text-center font-mono text-xs font-semibold"
                                  />
                                </div>

                                {/* Trash / Delete button */}
                                <div className="shrink-0 self-end md:self-auto space-y-1">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteItem(g.id, item.id)}
                                    className="p-2 border border-red-100 dark:border-red-900/30 text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/10 rounded transition-colors"
                                    title="Xóa tiêu chí này"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })
                        ) : (
                          <div className="p-8 text-center text-gray-400">
                            Không có tiêu chí con nào trong nhóm này. Hãy thêm tiêu chí mới.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Custom delete user confirmation modal */}
      {deleteConfirmUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-zinc-900 rounded-xl max-w-sm w-full p-6 shadow-xl border border-gray-100 dark:border-zinc-800 flex flex-col gap-4 text-xs font-sans">
            <div className="flex items-center gap-3 text-red-600">
              <div className="p-2 bg-red-50 dark:bg-red-500/10 rounded-full">
                <AlertCircle className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-zinc-100 uppercase tracking-wider">Xác nhận xóa tài khoản</h3>
            </div>
            
            <p className="text-gray-600 dark:text-zinc-300 leading-relaxed font-sans mt-1 text-left">
              Bạn có chắc chắn muốn xóa vĩnh viễn tài khoản của <strong>{deleteConfirmUser.fullName}</strong> ({deleteConfirmUser.username}) khỏi hệ thống? Hành động này sẽ không thể hoàn tác.
            </p>

            <div className="flex gap-2.5 mt-2 justify-end">
              <button
                id="cancel-delete-modal-btn"
                type="button"
                onClick={() => setDeleteConfirmUser(null)}
                className="px-4 py-2 font-semibold text-gray-600 dark:text-zinc-350 hover:text-gray-900 bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 rounded-lg transition-colors cursor-pointer text-xs"
              >
                Hủy bỏ
              </button>
              <button
                id="confirm-delete-modal-btn"
                type="button"
                onClick={async () => {
                  const targetUser = deleteConfirmUser;
                  setDeleteConfirmUser(null);
                  try {
                    await onDeleteUser(targetUser.id);
                    setActionLog(`Xóa tài khoản ${targetUser.fullName} thành công!`);
                    clearLog();
                  } catch (err: any) {
                    setUserAlertMsg(err.message || "Không thể xóa người dùng này.");
                  }
                }}
                className="px-4 py-2 font-bold text-white bg-red-600 hover:bg-red-700 rounded-lg shadow-sm transition-colors cursor-pointer text-xs"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom reset password confirmation modal */}
      {resetConfirmUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-zinc-900 rounded-xl max-w-sm w-full p-6 shadow-xl border border-gray-100 dark:border-zinc-800 flex flex-col gap-4 text-xs font-sans">
            <div className="flex items-center gap-3 text-amber-600">
              <div className="p-2 bg-amber-50 dark:bg-amber-500/10 rounded-full">
                <RotateCcw className="w-5 h-5 text-amber-600 dark:text-amber-500" />
              </div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-zinc-100 uppercase tracking-wider">Đặt lại mật khẩu</h3>
            </div>
            
            <p className="text-gray-600 dark:text-zinc-300 leading-relaxed font-sans mt-1 text-left">
              Bạn có chắc chắn muốn đặt lại mật khẩu cho tài khoản của <strong>{resetConfirmUser.fullName}</strong> ({resetConfirmUser.username}) về mặc định?
              <br />
              <span className="text-amber-600 dark:text-amber-400 font-semibold mt-1 block">Mật khẩu mới trùng với tên đăng nhập (Mã học sinh/Staff): {resetConfirmUser.username}</span>
            </p>

            <div className="flex gap-2.5 mt-2 justify-end">
              <button
                id="cancel-reset-pwd-modal-btn"
                type="button"
                onClick={() => setResetConfirmUser(null)}
                className="px-4 py-2 font-semibold text-gray-600 dark:text-zinc-350 hover:text-gray-900 bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 rounded-lg transition-colors cursor-pointer text-xs"
              >
                Hủy bỏ
              </button>
              <button
                id="confirm-reset-pwd-modal-btn"
                type="button"
                onClick={async () => {
                  const targetUser = resetConfirmUser;
                  setResetConfirmUser(null);
                  try {
                    await onResetPassword(targetUser.id);
                    setUserAlertMsg(`Đặt lại mật khẩu mặc định thành công cho tài khoản ${targetUser.fullName}. Mật khẩu hiện tại là "${targetUser.username}".`);
                  } catch (err: any) {
                    setUserAlertMsg(err.message || "Không thể đặt lại mật khẩu người dùng này.");
                  }
                }}
                className="px-4 py-2 font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-sm transition-colors cursor-pointer text-xs"
              >
                Xác nhận Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom delete faculty confirmation modal */}
      {deleteConfirmFaculty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in text-[11px]">
          <div className="bg-white dark:bg-zinc-900 rounded-xl max-w-sm w-full p-6 shadow-xl border border-gray-100 dark:border-zinc-800 flex flex-col gap-4 text-xs font-sans">
            <div className="flex items-center gap-3 text-red-600">
              <div className="p-2 bg-red-50 dark:bg-red-500/10 rounded-full">
                <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-500" />
              </div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-zinc-100 uppercase tracking-wider">Xác nhận xóa khoa</h3>
            </div>
            
            <p className="text-gray-600 dark:text-zinc-300 leading-relaxed font-sans mt-1 text-left text-xs">
              Bạn có chắc chắn muốn xóa khoa <strong>{deleteConfirmFaculty.name}</strong> ({deleteConfirmFaculty.code})? Hành động này sẽ không thể khôi phục.
            </p>

            <div className="flex gap-2.5 mt-2 justify-end">
              <button
                id="cancel-delete-faculty-btn"
                type="button"
                onClick={() => setDeleteConfirmFaculty(null)}
                className="px-4 py-2 font-semibold text-gray-600 dark:text-zinc-350 hover:text-gray-900 bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 rounded-lg transition-colors cursor-pointer text-xs"
              >
                Hủy bỏ
              </button>
              <button
                id="confirm-delete-faculty-btn"
                type="button"
                onClick={async () => {
                  const targetFaculty = deleteConfirmFaculty;
                  setDeleteConfirmFaculty(null);
                  try {
                    await onDeleteFaculty(targetFaculty.id);
                    setActionLog(`Xóa khoa ${targetFaculty.name} thành công!`);
                    clearLog();
                  } catch (err: any) {
                    setUserAlertMsg(err.message || "Không thể xóa khoa này.");
                  }
                }}
                className="px-4 py-2 font-bold text-white bg-red-600 hover:bg-red-700 rounded-lg shadow-sm transition-colors cursor-pointer text-xs"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom delete class confirmation modal */}
      {deleteConfirmClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in text-[11px]">
          <div className="bg-white dark:bg-zinc-900 rounded-xl max-w-sm w-full p-6 shadow-xl border border-gray-100 dark:border-zinc-800 flex flex-col gap-4 text-xs font-sans">
            <div className="flex items-center gap-3 text-red-600">
              <div className="p-2 bg-red-50 dark:bg-red-500/10 rounded-full">
                <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-500" />
              </div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-zinc-100 uppercase tracking-wider">Xác nhận xóa lớp học</h3>
            </div>
            
            <p className="text-gray-600 dark:text-zinc-300 leading-relaxed font-sans mt-1 text-left text-xs">
              Bạn có chắc chắn muốn xóa lớp học <strong>{deleteConfirmClass.name}</strong>? Hành động này sẽ không thể khôi phục.
            </p>

            <div className="flex gap-2.5 mt-2 justify-end">
              <button
                id="cancel-delete-class-btn"
                type="button"
                onClick={() => setDeleteConfirmClass(null)}
                className="px-4 py-2 font-semibold text-gray-600 dark:text-zinc-350 hover:text-gray-900 bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 rounded-lg transition-colors cursor-pointer text-xs"
              >
                Hủy bỏ
              </button>
              <button
                id="confirm-delete-class-btn"
                type="button"
                onClick={async () => {
                  const targetClass = deleteConfirmClass;
                  setDeleteConfirmClass(null);
                  try {
                    await onDeleteClass(targetClass.id);
                    setActionLog(`Xóa lớp ${targetClass.name} thành công!`);
                    clearLog();
                  } catch (err: any) {
                    setUserAlertMsg(err.message || "Không thể xóa lớp học này.");
                  }
                }}
                className="px-4 py-2 font-bold text-white bg-red-600 hover:bg-red-700 rounded-lg shadow-sm transition-colors cursor-pointer text-xs"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom alert notification modal */}
      {userAlertMsg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-zinc-900 rounded-xl max-w-sm w-full p-6 shadow-xl border border-gray-100 dark:border-zinc-800 flex flex-col gap-4 text-xs font-sans">
            <div className="flex items-center gap-3 text-blue-600">
              <div className="p-2 bg-blue-50 dark:bg-blue-500/10 rounded-full">
                <AlertCircle className="w-5 h-5 text-blue-600 dark:text-blue-500" />
              </div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-zinc-100 uppercase tracking-wider">Thông báo hệ thống</h3>
            </div>
            
            <p className="text-gray-600 dark:text-zinc-300 leading-relaxed font-sans mt-1 text-left">
              {userAlertMsg}
            </p>

            <div className="flex mt-2 justify-end">
              <button
                id="close-alert-modal-btn"
                type="button"
                onClick={() => setUserAlertMsg(null)}
                className="px-5 py-2 font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer text-xs"
              >
                Đồng ý
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );

  // Forms helpers
  function facultySubmitHelper(e: React.FormEvent) {
    handleFacultySubmit(e);
  }
  function classSubmitHelper(e: React.FormEvent) {
    handleClassSubmit(e);
  }
  function semesterSubmitHelper(e: React.FormEvent) {
    handleSemesterSubmit(e);
  }
}
export { UserManagement };
