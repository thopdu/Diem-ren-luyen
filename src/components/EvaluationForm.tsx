/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  FileCheck, 
  Save, 
  Check, 
  AlertTriangle, 
  Upload, 
  Paperclip, 
  ChevronDown, 
  ChevronUp, 
  MessageSquare,
  ArrowLeft,
  X,
  Plus,
  Trash2
} from "lucide-react";
import { 
  Role, 
  User, 
  Evaluation, 
  EvaluationStatus, 
  EVALUATION_GROUPS, 
  EvaluationDetail,
  Semester,
  Class
} from "../types";

interface EvaluationFormProps {
  currentUser: User | null;
  evaluations: Evaluation[];
  semesters: Semester[];
  classes: Class[];
  onUpdateScores: (evaluationId: string, role: Role, details: any[], fieldType: string, feedback?: string) => Promise<any>;
  onChangeStatus: (evaluationId: string, status: EvaluationStatus, remarks?: string) => Promise<any>;
  onUploadEvidence: (evaluationId: string, itemId: string, file: File) => Promise<any>;
  onDeleteEvaluation?: (evaluationId: string) => Promise<any>;
  systemConfig: any;
  onChangePasswordClick?: () => void;
}

export default function EvaluationForm({
  currentUser,
  evaluations,
  semesters,
  classes,
  onUpdateScores,
  onChangeStatus,
  onUploadEvidence,
  onDeleteEvaluation,
  systemConfig,
  onChangePasswordClick
}: EvaluationFormProps) {
  const [selectedEvaluation, setSelectedEvaluation] = useState<Evaluation | null>(null);
  const [activeTabSemesterId, setActiveTabSemesterId] = useState<string>("");
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    "I": true, "II": false, "III": false, "IV": false, "V": false
  });
  
  // Local copies of scores being edited
  const [localDetails, setLocalDetails] = useState<EvaluationDetail[]>([]);
  const [advisorFeedbackMsg, setAdvisorFeedbackMsg] = useState("");
  const [rejectionRemark, setRejectionRemark] = useState("");
  const [isRejecting, setIsRejecting] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "success" | "error">("idle");
  const [dragActive, setDragActive] = useState<Record<string, boolean>>({});
  const [wizardStep, setWizardStep] = useState(0);

  // Query states for search list
  const [searchQuery, setSearchQuery] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Select first open semester as default
  useEffect(() => {
    if (semesters.length > 0 && !activeTabSemesterId) {
      const active = semesters.find(s => s.status === "EVALUATING");
      if (active) {
        setActiveTabSemesterId(active.id);
      } else {
        setActiveTabSemesterId(semesters[0].id);
      }
    }
  }, [semesters]);

  // Handle auto selecting the logged-in student's evaluation (on initial load or semester change)
  useEffect(() => {
    if (currentUser && evaluations.length > 0 && activeTabSemesterId) {
      if (currentUser.role === Role.STUDENT) {
        // If student, find their self evaluation for current semester
        const sEval = evaluations.find(
          e => e.studentId === currentUser.id && e.semesterId === activeTabSemesterId
        );
        if (sEval) {
          if (!selectedEvaluation || selectedEvaluation.id !== sEval.id) {
            setSelectedEvaluation(sEval);
          }
        } else {
          if (selectedEvaluation) {
            setSelectedEvaluation(null);
          }
        }
      }
    }
  }, [currentUser, evaluations, activeTabSemesterId]);

  // Keep selectedEvaluation object in sync with parent evaluations list updates (to get updated ranks/totals/status)
  useEffect(() => {
    if (selectedEvaluation) {
      const updated = evaluations.find(e => e.id === selectedEvaluation.id);
      if (updated && updated !== selectedEvaluation) {
        setSelectedEvaluation(updated);
      }
    }
  }, [evaluations, selectedEvaluation?.id]);

  // Track the previously selected evaluation ID to only reset wizard step and reload details on actual ID change
  const [prevSelectedId, setPrevSelectedId] = useState<string>("");

  useEffect(() => {
    if (selectedEvaluation) {
      if (selectedEvaluation.id !== prevSelectedId) {
        setLocalDetails(selectedEvaluation.details);
        setAdvisorFeedbackMsg(selectedEvaluation.advisorFeedback || "");
        setWizardStep(0);
        setPrevSelectedId(selectedEvaluation.id);
      }
    } else {
      if (prevSelectedId !== "") {
        setLocalDetails([]);
        setAdvisorFeedbackMsg("");
        setPrevSelectedId("");
      }
    }
  }, [selectedEvaluation, prevSelectedId]);

  // Active filters list
  const classesList = useMemo(() => {
    const rawList = Array.from(new Set(evaluations.map(e => e.className))).filter(Boolean);
    if (currentUser?.role === Role.ADVISOR) {
      const advisorClasses = classes.filter(c => c.advisorId === currentUser.id);
      const advisorClassNames = advisorClasses.map(c => c.name);
      return rawList.filter(name => advisorClassNames.includes(name));
    }
    return rawList;
  }, [evaluations, currentUser, classes]);

  const filteredEvaluations = evaluations.filter(e => {
    if (e.semesterId !== activeTabSemesterId) return false;
    
    // Role based visible scope check
    if (currentUser?.role === Role.ADVISOR) {
      const advisorClasses = classes.filter(c => c.advisorId === currentUser.id);
      const advisorClassIds = advisorClasses.map(c => c.id);
      if (!advisorClassIds.includes(e.classId)) return false;
    } else if (currentUser?.role === Role.MONITOR) {
      // Monitor can see their classmate evaluations
      if (e.classId !== currentUser.classId) return false;
    } else if (currentUser?.role === Role.STUDENT) {
      // Student only sees themselves
      if (e.studentId !== currentUser.id) return false;
    }

    const matchesSearch = e.studentName.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          e.studentMssv.includes(searchQuery);
    const matchesClass = classFilter ? e.className === classFilter : true;
    const matchesStatus = statusFilter ? e.status === statusFilter : true;

    return matchesSearch && matchesClass && matchesStatus;
  });

  const toggleGroup = (id: string) => {
    setExpandedGroups(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // Determine what score field the current user is writing to
  const getEditingField = (): "studentScore" | "classScore" | "advisorScore" | null => {
    if (!currentUser || !selectedEvaluation) return null;
    const status = selectedEvaluation.status;
    const isOwnEvaluation = selectedEvaluation.studentId === currentUser.id;

    if (currentUser.role === Role.STUDENT) {
      if (status === EvaluationStatus.NOT_STARTED) return "studentScore";
    } else if (currentUser.role === Role.MONITOR) {
      if (isOwnEvaluation) {
        if (status === EvaluationStatus.NOT_STARTED) {
          return "studentScore";
        } else if (status === EvaluationStatus.STUDENT_SUBMITTED) {
          return "classScore";
        }
      } else {
        if (status === EvaluationStatus.STUDENT_SUBMITTED) {
          return "classScore";
        }
      }
    } else if (currentUser.role === Role.ADVISOR || currentUser.role === Role.ADMIN || currentUser.role === Role.FACULTY) {
      if (status === EvaluationStatus.CLASS_SUBMITTED || status === EvaluationStatus.STUDENT_SUBMITTED) {
        return "classScore";
      }
    }
    return null;
  };

  const editingField = getEditingField();

  // Instant score updating validation
  const handleScoreChange = (itemId: string, value: number) => {
    if (!editingField) return;
    
    setLocalDetails(prev => 
      prev.map(d => {
        if (d.itemId === itemId) {
          let score = isNaN(value) ? 0 : value;
          if (d.maxScore < 0) {
            if (score < d.maxScore) score = d.maxScore;
            if (score > 0) score = 0;
          } else {
            if (score > d.maxScore) score = d.maxScore;
            if (score < 0) score = 0;
          }
          
          return {
            ...d,
            [editingField]: score
          };
        }
        return d;
      })
    );
  };

  // Calculate sum based on roles
  const getSubTotal = (groupId: string, block: "student" | "class" | "advisor") => {
    const activeGroups = systemConfig?.evaluationGroups || EVALUATION_GROUPS;
    const group = activeGroups.find(g => g.id === groupId);
    if (!group) return 0;
    const itemIds = group.items.map(item => item.id);
    const itemsOfGroup = localDetails.filter(d => itemIds.includes(d.itemId));
    return itemsOfGroup.reduce((sum, d) => {
      const val = block === "student" ? d.studentScore : (block === "class" ? d.classScore : d.advisorScore);
      return sum + (val || 0);
    }, 0);
  };

  const getGrandTotal = (block: "student" | "class" | "advisor") => {
    return localDetails.reduce((sum, d) => {
      const val = block === "student" ? d.studentScore : (block === "class" ? d.classScore : d.advisorScore);
      return sum + (val || 0);
    }, 0);
  };

  // Drag & Drop event handlers
  const handleDrag = (e: React.DragEvent, itemId: string, isActive: boolean) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(prev => ({ ...prev, [itemId]: isActive }));
  };

  const handleDrop = async (e: React.DragEvent, itemId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(prev => ({ ...prev, [itemId]: false }));

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      await uploadFileHelper(itemId, file);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>, itemId: string) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      await uploadFileHelper(itemId, file);
    }
  };

  const uploadFileHelper = async (itemId: string, file: File) => {
    if (!selectedEvaluation) return;
    
    // File limits check
    const mbs = file.size / (1024 * 1024);
    if (mbs > systemConfig.fileSizeLimitMb) {
      alert(`File size ${mbs.toFixed(1)}MB exceeds maximum allowed limits of ${systemConfig.fileSizeLimitMb}MB`);
      return;
    }

    try {
      setSaveStatus("saving");
      const resp = await onUploadEvidence(selectedEvaluation.id, itemId, file);
      // reload evaluation in current form
      if (resp) {
        setLocalDetails(prev => prev.map(d => {
          if (d.itemId === itemId) {
            return {
              ...d,
              evidenceName: file.name,
              evidenceUrl: `/api/evidences/download/${resp.id}`
            };
          }
          return d;
        }));
        // Update selected eval
        setSelectedEvaluation(prev => {
          if (!prev) return null;
          return {
            ...prev,
            details: prev.details.map(d => d.itemId === itemId ? { ...d, evidenceName: file.name, evidenceUrl: `/api/evidences/download/${resp.id}` } : d)
          };
        });
      }
      setSaveStatus("success");
      setTimeout(() => setSaveStatus("idle"), 2000);
    } catch (err) {
      console.error(err);
      setSaveStatus("error");
    }
  };

  // Submit edits
  const handleSaveDraft = async () => {
    if (!selectedEvaluation || !editingField) return;
    
    try {
      setSaveStatus("saving");
      await onUpdateScores(
        selectedEvaluation.id,
        currentUser!.role,
        localDetails,
        editingField,
        advisorFeedbackMsg
      );
      setSaveStatus("success");
      setTimeout(() => setSaveStatus("idle"), 2000);
    } catch (err) {
      setSaveStatus("error");
    }
  };

  const handleDelete = async (evaluationId: string, studentName: string) => {
    if (!onDeleteEvaluation) return;
    const confirmDelete = window.confirm(`Bạn có chắc chắn muốn xóa phiếu đánh giá của sinh viên ${studentName}? Hành động này không thể hoàn tác.`);
    if (!confirmDelete) return;
    try {
      setSaveStatus("saving");
      await onDeleteEvaluation(evaluationId);
      alert("Đã xóa phiếu đánh giá thành công.");
      setSelectedEvaluation(null);
    } catch (err) {
      alert("Lỗi khi xóa phiếu đánh giá.");
    } finally {
      setSaveStatus("idle");
    }
  };

  // Complete action & Send up the chain
  const handleSubmitEvaluation = async () => {
    if (!selectedEvaluation) return;
    if (!confirm("Xác nhận nộp phiếu điểm rèn luyện? Điểm số sẽ không thể sửa đổi sau khi hoàn tất nộp.")) return;

    try {
      setSaveStatus("saving");
      
      // 1. Save scores draft first
      if (editingField) {
        await onUpdateScores(
          selectedEvaluation.id,
          currentUser!.role,
          localDetails,
          editingField,
          advisorFeedbackMsg
        );
      }

      // 2. Drive transition
      let nextStatus = selectedEvaluation.status;
      if (currentUser?.role === Role.STUDENT) {
        nextStatus = EvaluationStatus.STUDENT_SUBMITTED;
      } else if (currentUser?.role === Role.MONITOR) {
        const isOwnEvaluation = selectedEvaluation.studentId === currentUser.id;
        if (isOwnEvaluation && selectedEvaluation.status === EvaluationStatus.NOT_STARTED) {
          nextStatus = EvaluationStatus.STUDENT_SUBMITTED;
        } else {
          nextStatus = EvaluationStatus.CLASS_SUBMITTED;
        }
      } else if (currentUser?.role === Role.ADVISOR || currentUser?.role === Role.ADMIN) {
        nextStatus = EvaluationStatus.ADVISOR_APPROVED;
      }

      await onChangeStatus(selectedEvaluation.id, nextStatus, advisorFeedbackMsg);
      setSaveStatus("success");
      
      // select none to return
      setSelectedEvaluation(null);
      setTimeout(() => setSaveStatus("idle"), 2000);
    } catch (err) {
      setSaveStatus("error");
    }
  };

  // Advisor rejects / Sends back for student review
  const handleReject = async () => {
    if (!selectedEvaluation || !rejectionRemark) {
      alert("Vui lòng ghi lý do trả lại để sinh viên khắc phục!");
      return;
    }

    try {
      setSaveStatus("saving");
      await onChangeStatus(selectedEvaluation.id, EvaluationStatus.NOT_STARTED, rejectionRemark);
      setSaveStatus("success");
      setIsRejecting(false);
      setRejectionRemark("");
      setSelectedEvaluation(null);
      setTimeout(() => setSaveStatus("idle"), 2000);
    } catch (err) {
      setSaveStatus("error");
    }
  };

  const getStatusBadge = (status: EvaluationStatus) => {
    switch (status) {
      case EvaluationStatus.NOT_STARTED:
        return <span className="bg-red-100 text-red-800 dark:bg-red-950/20 dark:text-red-300 text-xs font-semibold px-2.5 py-1 rounded-full">Chưa đánh giá</span>;
      case EvaluationStatus.STUDENT_SUBMITTED:
        return <span className="bg-yellow-100 text-yellow-800 dark:bg-yellow-950/20 dark:text-yellow-300 text-xs font-semibold px-2.5 py-1 rounded-full">SV đã nộp</span>;
      case EvaluationStatus.CLASS_SUBMITTED:
        return <span className="bg-blue-100 text-blue-800 dark:bg-blue-950/20 dark:text-blue-300 text-xs font-semibold px-2.5 py-1 rounded-full">Lớp đã chấm</span>;
      case EvaluationStatus.ADVISOR_APPROVED:
        return <span className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950/20 dark:text-emerald-300 text-xs font-semibold px-2.5 py-1 rounded-full">CVHT đã duyệt</span>;
      case EvaluationStatus.FACULTY_APPROVED:
        return <span className="bg-purple-100 text-purple-800 dark:bg-purple-950/20 dark:text-purple-300 text-xs font-semibold px-2.5 py-1 rounded-full">Khoa đã khóa</span>;
    }
  };

  const activeGroups = systemConfig?.evaluationGroups || EVALUATION_GROUPS;

  const handleNextStep = async () => {
    if (editingField) {
      try {
        await onUpdateScores(
          selectedEvaluation!.id,
          currentUser.role,
          localDetails,
          editingField,
          advisorFeedbackMsg
        );
      } catch (err) {
        console.error("Auto-saving draft step failed", err);
      }
    }
    setWizardStep((prev) => Math.min(5, prev + 1));
  };

  return (
    <div id="evaluation-workspace" className="space-y-6">
      {/* Semester Header filters */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-zinc-800 flex flex-wrap gap-3 items-center justify-between">
        <div className="flex gap-2 items-center">
          <FileCheck className="w-6 h-6 text-blue-500" />
          <h2 className="text-lg font-bold text-gray-800 dark:text-zinc-100">QUY TRÌNH ĐÁNH GIÁ ĐIỂM RÈN LUYỆN</h2>
        </div>
        <div className="flex gap-2">
          {semesters.map((sem) => (
            <button
              id={`sem-tab-${sem.id}`}
              key={sem.id}
              onClick={() => {
                setActiveTabSemesterId(sem.id);
                setSelectedEvaluation(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
                activeTabSemesterId === sem.id
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-gray-50 text-gray-600 hover:bg-gray-100 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
              }`}
            >
              {sem.name}
              {sem.status === "EVALUATING" && (
                <span className="ml-1.5 text-[8px] bg-emerald-500 text-white px-1.5 py-0.5 rounded-full uppercase">Đang mở</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {!selectedEvaluation ? (
        // Roster Student list (Advisor, Class President view) or error message for student
        <div className="bg-white dark:bg-zinc-900 rounded-xl shadow-sm border border-gray-100 dark:border-zinc-800 overflow-hidden">
          {currentUser?.role === Role.STUDENT ? (
            <div className="p-8 text-center flex flex-col items-center gap-3">
              <AlertTriangle className="w-12 h-12 text-amber-500" />
              <p className="text-gray-600 dark:text-zinc-300 font-medium">Bạn chưa thực hiện đợt đánh giá rèn luyện nào cho kỳ này.</p>
              <div className="flex flex-wrap justify-center gap-2 mt-2">
                <button
                  id="btn-create-evaluation"
                  onClick={() => {
                    const myEval = evaluations.find(e => e.studentId === currentUser.id && e.semesterId === activeTabSemesterId);
                    if (myEval) {
                      setSelectedEvaluation(myEval);
                    } else {
                      alert("Hiện tại chưa gán phiếu cho học kỳ này. Vui lòng thử lại sau!");
                    }
                  }}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-4 py-2 rounded-lg font-medium shadow-sm transition-colors cursor-pointer"
                >
                  Nhấp để Bắt đầu tự đánh giá của tôi
                </button>
                {onChangePasswordClick && (
                  <button
                    id="btn-student-self-pwd-change-welcome"
                    type="button"
                    onClick={onChangePasswordClick}
                    className="border border-gray-300 dark:border-zinc-700 hover:bg-gray-50 dark:hover:bg-zinc-800 text-gray-700 dark:text-zinc-300 text-xs px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    🔑 Đổi mật khẩu cá nhân
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div>
              {/* Search filter panels */}
              <div className="p-4 bg-gray-50/50 dark:bg-zinc-800/20 border-b border-gray-100 dark:border-zinc-800 flex flex-wrap gap-3">
                <input
                  id="search-eval-input"
                  type="text"
                  placeholder="Tìm kiếm MSSV, họ tên..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 rounded-lg max-w-xs focus:ring-1 focus:ring-blue-500 outline-none text-gray-800 dark:text-zinc-100"
                />

                <select
                  id="class-filter-select"
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 rounded-lg focus:ring-1 focus:ring-blue-500 outline-none text-gray-800 dark:text-zinc-100"
                >
                  <option value="">-- Tất cả Lớp học --</option>
                  {classesList.map(cName => <option key={cName} value={cName}>{cName}</option>)}
                </select>

                <select
                  id="status-filter-select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 rounded-lg focus:ring-1 focus:ring-blue-500 outline-none text-gray-800 dark:text-zinc-100"
                >
                  <option value="">-- Tất cả Trạng thái --</option>
                  <option value={EvaluationStatus.NOT_STARTED}>Chưa đánh giá</option>
                  <option value={EvaluationStatus.STUDENT_SUBMITTED}>Sinh viên đã nộp</option>
                  <option value={EvaluationStatus.CLASS_SUBMITTED}>Lớp trưởng đã chấm</option>
                  <option value={EvaluationStatus.ADVISOR_APPROVED}>CVHT đã duyệt</option>
                  <option value={EvaluationStatus.FACULTY_APPROVED}>Khoa đã khóa</option>
                </select>

                <div className="ml-auto text-xs text-gray-400 font-mono flex items-center">
                  Tổng tìm thấy: {filteredEvaluations.length} phiếu rèn luyện
                </div>
              </div>

              {/* Grid or Table of evaluations */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-zinc-800/40 text-gray-500 dark:text-zinc-400 text-xs font-semibold border-b border-gray-100 dark:border-zinc-850">
                      <th className="p-4">STT</th>
                      <th className="p-4">MSSV</th>
                      <th className="p-4">Họ và Tên</th>
                      <th className="p-4">Lớp học</th>
                      <th className="p-4 text-center">Tự chấm</th>
                      <th className="p-4 text-center">Lớp chấm</th>
                      <th className="p-4">Xếp loại</th>
                      <th className="p-4 text-right">Trạng thái</th>
                      <th className="p-4 text-center">Hành động</th>
                    </tr>
                  </thead>
                  <tbody className="text-xs divide-y divide-gray-100 dark:divide-zinc-850 text-gray-700 dark:text-zinc-300">
                    {filteredEvaluations.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="p-8 text-center text-gray-400">Không tìm thấy phiếu rèn luyện phù hợp bộ lọc.</td>
                      </tr>
                    ) : (
                      filteredEvaluations.map((e, index) => (
                        <tr key={e.id} className="hover:bg-gray-50/50 dark:hover:bg-zinc-800/30 transition-colors">
                          <td className="p-4 font-mono font-semibold">{index + 1}</td>
                          <td className="p-4 font-mono">{e.studentMssv}</td>
                          <td className="p-4 font-semibold text-gray-800 dark:text-zinc-200">{e.studentName}</td>
                          <td className="p-4">{e.className}</td>
                          <td className="p-4 text-center font-mono">{e.totalStudentScore}đ</td>
                          <td className="p-4 text-center font-mono">{e.totalClassScore || "-"}đ</td>
                          <td className="p-4">
                            <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-zinc-800 text-[10px] font-semibold text-gray-700 dark:text-zinc-300">
                              {e.ranking || "Chưa đánh giá"}
                            </span>
                          </td>
                          <td className="p-4 text-right">{getStatusBadge(e.status)}</td>
                          <td className="p-4 text-center">
                            <div className="inline-flex gap-1.5 justify-center items-center">
                              {currentUser?.role === Role.MONITOR ? (
                                e.studentId === currentUser.id ? (
                                  e.status === EvaluationStatus.NOT_STARTED ? (
                                    <button
                                      id={`evaluate-student-btn-${e.id}`}
                                      onClick={() => setSelectedEvaluation(e)}
                                      className="px-2.5 py-1 text-white bg-indigo-600 hover:bg-indigo-700 font-bold rounded transition-colors text-[10px] inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      📝 Tự chấm của mình
                                    </button>
                                  ) : (
                                    <button
                                      id={`evaluate-student-btn-${e.id}`}
                                      onClick={() => setSelectedEvaluation(e)}
                                      className="px-2.5 py-1 text-white bg-emerald-600 hover:bg-emerald-700 rounded transition-colors text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      👁 Xem / Chấm điểm lớp
                                    </button>
                                  )
                                ) : (
                                  <button
                                    id={`evaluate-student-btn-${e.id}`}
                                    onClick={() => setSelectedEvaluation(e)}
                                    className="px-2.5 py-1 text-white bg-blue-600 hover:bg-blue-700 rounded transition-colors text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    Chấm phiếu bạn
                                  </button>
                                )
                              ) : (
                                <button
                                  id={`evaluate-student-btn-${e.id}`}
                                  onClick={() => setSelectedEvaluation(e)}
                                  className="px-2.5 py-1 text-white bg-emerald-600 hover:bg-emerald-700 rounded transition-colors text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer"
                                >
                                  Xem chi tiết
                                </button>
                              )}
                              {(currentUser?.role === Role.ADMIN || currentUser?.role === Role.FACULTY || currentUser?.role === Role.ADVISOR) && (
                                <button
                                  type="button"
                                  onClick={() => handleDelete(e.id, e.studentName)}
                                  className="p-1 text-red-600 hover:text-white hover:bg-red-600 rounded border border-red-200 transition-colors cursor-pointer"
                                  title="Xóa phiếu đánh giá"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : (
        (currentUser?.role === Role.STUDENT || (currentUser?.role === Role.MONITOR && selectedEvaluation.studentId === currentUser.id && selectedEvaluation.status === EvaluationStatus.NOT_STARTED)) ? (
          // STUDENT WIZARD STEP INTERFACE!
          <div className="bg-white dark:bg-zinc-900 rounded-xl shadow-sm border border-gray-100 dark:border-zinc-800 overflow-hidden">
            {/* Student Header */}
            <div className="p-4 bg-blue-600 text-white flex flex-wrap gap-4 items-center justify-between">
              <div>
                <h3 className="font-extrabold text-sm tracking-wide uppercase">
                  Tự Đánh Giá Kết Quả Rèn Luyện Sinh Viên
                </h3>
                <p className="text-[11px] text-blue-100 mt-1 font-mono">
                  Sinh viên: {selectedEvaluation.studentName} ({selectedEvaluation.studentMssv}) • Lớp: {selectedEvaluation.className}
                </p>
              </div>
              <div className="flex gap-2 items-center">
                {onChangePasswordClick && (
                  <button
                    id="btn-student-self-pwd-change-wizard"
                    type="button"
                    onClick={onChangePasswordClick}
                    className="px-2.5 py-1 bg-white/20 hover:bg-white/30 text-white font-bold rounded text-[11px] transition-colors flex items-center gap-1 cursor-pointer"
                    title="Đổi mật khẩu cá nhân"
                  >
                    🔑 Đổi mật khẩu
                  </button>
                )}
                {getStatusBadge(selectedEvaluation.status)}
              </div>
            </div>

            {/* Wizard Progress Bar */}
            <div className="p-6 border-b border-gray-100 dark:border-zinc-800 bg-gray-50/50">
              <div className="flex justify-between items-center text-xs text-gray-500 font-bold mb-3 tracking-wider uppercase">
                <span>TIẾN ĐỘ THỰC HIỆN CỦA BẠN</span>
                <span className="text-blue-600">BƯỚC {wizardStep + 1} / 6</span>
              </div>
              
              <div className="grid grid-cols-6 gap-2">
                {Array.from({ length: 6 }).map((_, sIdx) => {
                  const isCompleted = sIdx < wizardStep;
                  const isActive = sIdx === wizardStep;
                  
                  const groupSymbol = sIdx === 5 ? "NỘP" : activeGroups[sIdx]?.id;

                  return (
                    <button
                      key={sIdx}
                      type="button"
                      onClick={() => setWizardStep(sIdx)}
                      className="flex flex-col gap-1 text-left group"
                    >
                      <div
                        className={`h-2 rounded transition-all duration-300 w-full ${
                          isActive 
                            ? "bg-blue-600 shadow-sm" 
                            : isCompleted 
                              ? "bg-emerald-500" 
                              : "bg-gray-200 dark:bg-zinc-700 hover:bg-gray-300"
                        }`}
                      />
                      <span 
                        className={`text-[10px] font-bold block truncate w-full ${
                          isActive 
                            ? "text-blue-600 dark:text-blue-400" 
                            : isCompleted 
                              ? "text-emerald-600 font-semibold" 
                              : "text-gray-400 group-hover:text-gray-600"
                        }`}
                      >
                        {sIdx === 5 ? "Nộp Phiếu" : `Nhóm ${groupSymbol}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Main Wizard Content body */}
            <div className="p-6">
              {wizardStep < 5 ? (
                // Active Group Step
                (() => {
                  const group = activeGroups[wizardStep];
                  const groupTotalStudent = getSubTotal(group.id, "student");
                  return (
                    <div className="space-y-6">
                      {/* Active Group Banner info */}
                      <div className="p-5 bg-blue-50/40 dark:bg-zinc-800/20 border border-blue-100 dark:border-zinc-800 rounded-xl">
                        <div className="flex items-center justify-between">
                          <span className="text-xs bg-blue-600 text-white font-extrabold px-3 py-1 rounded-full uppercase tracking-wider">
                            ĐÁNH GIÁ TIÊU CHÍ NHÓM {group.id}
                          </span>
                          <span className="text-xs font-bold text-blue-700 dark:text-blue-400">
                            Điểm tối đa của Nhóm này: {group.maxScore}đ
                          </span>
                        </div>
                        <h4 className="text-base font-extrabold text-gray-900 mt-3 leading-snug">
                          {group.title}
                        </h4>
                        <p className="text-xs text-gray-500 mt-2 font-medium leading-relaxed">
                          {group.description}
                        </p>
                      </div>

                      {/* Criteria Item list in this group */}
                      <div className="border border-gray-100 dark:border-zinc-800 rounded-xl overflow-hidden divide-y divide-gray-100 dark:divide-zinc-850">
                        {group.items.map((item, idx) => {
                          const detail = localDetails.find(d => d.itemId === item.id) || {
                            itemId: item.id,
                            title: item.title,
                            maxScore: item.maxScore,
                            studentScore: 0,
                            classScore: 0,
                            advisorScore: 0,
                          };
                          const isDragActive = dragActive[item.id] || false;

                          return (
                            <div 
                              key={item.id} 
                              className={`p-5 transition-colors ${
                                idx % 2 === 0 
                                  ? "bg-white dark:bg-zinc-900" 
                                  : "bg-slate-50/70 dark:bg-zinc-800/20"
                              } hover:bg-blue-50/40 dark:hover:bg-zinc-800/40`}
                            >
                              <div className="grid grid-cols-12 gap-5 items-start">
                                {/* Left column: Criterion Identity & Title */}
                                <div className="col-span-12 md:col-span-7 space-y-2">
                                  <span className="font-mono font-bold block" style={{ fontSize: "14px", color: "#02173b" }}>
                                    Tiêu chí {item.id}
                                  </span>
                                  <p className="font-semibold leading-relaxed" style={{ fontSize: "16px", color: "#000000" }}>
                                    {item.title}
                                  </p>
                                  <span className="inline-block" style={{ fontSize: "12px", color: "#3d62a2" }}>
                                    Điểm tối đa: <b className="font-extrabold">{item.maxScore} điểm</b>
                                  </span>
                                </div>

                                {/* Middle: score entry input */}
                                <div className="col-span-12 sm:col-span-6 md:col-span-3 flex flex-col items-center">
                                  <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-2">
                                    Điểm tự đánh giá
                                  </label>
                                  {editingField === "studentScore" ? (
                                    <div className="flex items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const cur = detail.studentScore || 0;
                                          handleScoreChange(item.id, cur - 1);
                                        }}
                                        className="w-8 h-8 flex items-center justify-center border border-gray-200 hover:bg-gray-100 rounded-lg text-gray-600 font-bold"
                                      >
                                        -
                                      </button>
                                      <input
                                        id={`input-student-${item.id}`}
                                        type="number"
                                        min={item.maxScore < 0 ? item.maxScore : 0}
                                        max={item.maxScore < 0 ? 0 : item.maxScore}
                                        value={detail.studentScore === undefined || detail.studentScore === null ? "" : detail.studentScore}
                                        onChange={(e) => handleScoreChange(item.id, parseInt(e.target.value))}
                                        className="w-16 h-8 text-center font-mono font-extrabold text-sm border-2 border-blue-200 rounded-lg focus:ring-1 focus:ring-blue-500 outline-none"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const cur = detail.studentScore || 0;
                                          handleScoreChange(item.id, cur + 1);
                                        }}
                                        className="w-8 h-8 flex items-center justify-center border border-gray-200 hover:bg-gray-100 rounded-lg text-gray-600 font-bold"
                                      >
                                        +
                                      </button>
                                    </div>
                                  ) : (
                                    <span className="inline-block px-3 py-1.5 font-mono text-sm font-bold text-gray-700 bg-gray-100 border border-gray-250 rounded-lg min-w-[50px] text-center">
                                      {detail.studentScore || 0}đ
                                    </span>
                                  )}
                                </div>

                                {/* Right column: Evidence zone */}
                                <div className="col-span-12 sm:col-span-6 md:col-span-2">
                                  <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block text-center mb-2">
                                    Minh chứng
                                  </label>
                                  {detail.evidenceUrl ? (
                                    <div className="text-xs space-y-2 text-center">
                                      <div className="inline-flex items-center gap-1 text-blue-600 font-semibold max-w-full justify-center">
                                        <Paperclip className="w-3.5 h-3.5 shrink-0" />
                                        <a
                                          href={detail.evidenceUrl}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="underline truncate block max-w-[100px]"
                                          title={detail.evidenceName}
                                        >
                                          {detail.evidenceName}
                                        </a>
                                      </div>
                                      {editingField === "studentScore" && (
                                        <label className="text-[10px] text-gray-400 hover:text-blue-600 cursor-pointer block underline text-center">
                                          Thay đổi file
                                          <input
                                            id={`reupload-evidence-${detail.itemId}`}
                                            type="file"
                                            className="hidden"
                                            accept=".pdf,.docx,.png,.jpg,.jpeg"
                                            onChange={(e) => handleFileChange(e, item.id)}
                                          />
                                        </label>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="text-center">
                                      {editingField === "studentScore" ? (
                                        <div
                                          id={`dropzone-${item.id}`}
                                          className={`p-2 border-2 border-dashed rounded-lg text-center transition-all cursor-pointer ${
                                            isDragActive 
                                              ? "border-blue-400 bg-blue-50/30" 
                                              : "border-gray-200 hover:border-blue-300 dark:border-zinc-700"
                                          }`}
                                          onDragEnter={(e) => handleDrag(e, item.id, true)}
                                          onDragOver={(e) => handleDrag(e, item.id, true)}
                                          onDragLeave={(e) => handleDrag(e, item.id, false)}
                                          onDrop={(e) => handleDrop(e, item.id)}
                                        >
                                          <label className="cursor-pointer block text-[10px] text-gray-400 font-semibold">
                                            <Upload className="w-4 h-4 mx-auto text-gray-400 mb-1" />
                                            Đính kèm
                                            <input
                                              id={`upload-evidence-${item.id}`}
                                              type="file"
                                              className="hidden"
                                              accept=".pdf,.docx,.png,.jpg,.jpeg"
                                              onChange={(e) => handleFileChange(e, item.id)}
                                            />
                                          </label>
                                        </div>
                                      ) : (
                                        <span className="text-xs text-gray-400 italic">Không có</span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Step Subtotal status details */}
                      <div className="flex items-center justify-between p-4 bg-emerald-50/30 border border-emerald-100 rounded-xl">
                        <span className="text-sm font-bold text-emerald-800">
                          Tổng điểm tạm tính Nhóm {group.id}:
                        </span>
                        <span className="text-lg font-extrabold text-emerald-600 font-mono">
                          {groupTotalStudent} / {group.maxScore}đ
                        </span>
                      </div>

                      {/* Next control bar */}
                      <div className="flex justify-between items-center pt-4 border-t border-gray-100 dark:border-zinc-800">
                        <button
                          type="button"
                          onClick={() => setWizardStep((prev) => Math.max(0, prev - 1))}
                          disabled={wizardStep === 0}
                          className={`px-4 py-2 text-xs font-semibold rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors ${wizardStep === 0 ? "opacity-50 cursor-not-allowed" : ""}`}
                        >
                          Quay lại
                        </button>

                        <div className="flex gap-2">
                          {editingField === "studentScore" && (
                            <button
                              type="button"
                              onClick={async () => {
                                if (editingField) {
                                  try {
                                    await onUpdateScores(
                                      selectedEvaluation!.id,
                                      currentUser.role,
                                      localDetails,
                                      editingField,
                                      advisorFeedbackMsg
                                    );
                                  } catch (err) {
                                    console.error("Auto-saving draft step failed", err);
                                  }
                                }
                                setWizardStep(5);
                              }}
                              style={{ backgroundColor: '#1174b5' }}
                              className="px-4 py-2 text-xs font-bold text-white rounded-lg shadow-sm hover:opacity-95 transition-all inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Xem Tổng Hợp & Nộp Phiếu
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={handleNextStep}
                            className="px-5 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
                          >
                            Lưu & Tiếp theo
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()
              ) : (
                // Step 5: Summary Review & Final Submission page
                (() => {
                  const total = getGrandTotal("student");
                  
                  let predictedRank = "Yếu";
                  if (total >= (systemConfig?.gradingThresholds?.excellent || 90)) predictedRank = "Xuất sắc";
                  else if (total >= (systemConfig?.gradingThresholds?.good || 80)) predictedRank = "Tốt";
                  else if (total >= (systemConfig?.gradingThresholds?.fair || 65)) predictedRank = "Khá";
                  else if (total >= (systemConfig?.gradingThresholds?.average || 50)) predictedRank = "Trung bình";
                  else predictedRank = "Yếu/Kém";

                  return (
                    <div className="space-y-6">
                      <div className="text-center space-y-2">
                        <h4 className="text-lg font-bold text-gray-800">BẢNG TỔNG HỢP KẾT QUẢ ĐỒNG KIỂM</h4>
                        <p className="text-xs text-gray-400">Vui lòng rà soát lại điểm số tự chấm của từng Nhóm chuyên đề trước khi Gửi phiếu chính thức lên Ban cán sự lớp.</p>
                      </div>

                      {/* List summary scores */}
                      <div className="border border-gray-100 rounded-xl overflow-hidden divide-y divide-gray-100 bg-white">
                        {activeGroups.map((g) => {
                          const subVal = getSubTotal(g.id, "student");
                          return (
                            <div key={g.id} className="p-4 flex items-center justify-between hover:bg-gray-50/50 transition-colors">
                              <div className="space-y-1">
                                <span className="font-extrabold text-[12px] text-gray-800 tracking-wider block uppercase">
                                  NHÓM {g.id}: {g.title?.split(". ")?.[1] || g.title}
                                </span>
                                <span className="text-[10px] text-gray-400 block font-medium">Khung điểm quy định: <b>Tối đa {g.maxScore}đ</b></span>
                              </div>
                              <div className="text-right">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const idx = activeGroups.findIndex(ag => ag.id === g.id);
                                    if (idx !== -1) setWizardStep(idx);
                                  }}
                                  className="text-[10px] text-blue-600 hover:underline font-semibold block mb-0.5"
                                >
                                  Sửa điểm nhóm này
                                </button>
                                <span className="text-base font-extrabold text-blue-600 font-mono">{subVal} / {g.maxScore}đ</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Overall Results stats card */}
                      <div className="p-5 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-2xl grid grid-cols-2 gap-4 text-center items-center">
                        <div>
                          <div className="text-[11px] font-bold uppercase tracking-wider text-blue-800">TỔNG ĐIỂM TỰ ĐÁNH GIÁ</div>
                          <div className="text-3xl font-black text-blue-600 font-mono mt-1">{total}đ</div>
                        </div>
                        <div className="border-l border-blue-200">
                          <div className="text-[11px] font-bold uppercase tracking-wider text-blue-800">XẾP LOẠI DỰ BÁO CHUNG</div>
                          <div className="text-2xl font-black text-indigo-700 font-sans mt-1">{predictedRank}</div>
                        </div>
                      </div>

                      {/* Feedback from teacher/advisor previously if any */}
                      {selectedEvaluation.advisorFeedback && (
                        <div className="p-4 bg-red-50 border border-red-150 rounded-xl space-y-1">
                          <span className="text-[10px] font-extrabold text-red-800 uppercase block tracking-wider">
                            ⚠️ YÊU CẦU ĐIỀU CHỈNH TỪ THẦY/CÔ CVHT:
                          </span>
                          <p className="text-xs text-red-700 italic font-semibold">"{selectedEvaluation.advisorFeedback}"</p>
                        </div>
                      )}

                      {/* Warnings or submission note */}
                      {editingField === "studentScore" ? (
                        <div className="p-4 bg-amber-50/50 border border-amber-100 rounded-xl text-xs space-y-1 font-medium">
                          <div className="font-extrabold text-amber-800 uppercase shrink-0">⚠️ KHUYẾN NGHỊ AN TOÀN:</div>
                          <p className="text-gray-600 leading-relaxed font-semibold">Bằng việc gửi phiếu, bạn xác nhận rằng mọi số liệu, điểm số tự kê khai và các file đính kèm minh chứng là hoàn toàn trung thực, chính xác và chịu mọi trách nhiệm quy chế kèm theo.</p>
                        </div>
                      ) : (
                        <div className="p-4 bg-blue-50/50 border border-blue-100 rounded-xl text-xs text-blue-800 leading-relaxed font-semibold">
                          Phiếu này đã được ghi nhận trực tuyến và đang trong quy trình xử lý, xét duyệt của Ban cán sự lớp, Giảng viên chủ nhiệm & Ban lãnh đạo khoa. Bạn không cần thực hiện thêm thao tác gì.
                        </div>
                      )}

                      {/* Action buttons footer inside Step 5 */}
                      <div className="flex justify-between items-center pt-4 border-t border-gray-100">
                        <button
                          type="button"
                          onClick={() => setWizardStep(4)}
                          className="px-4 py-2 text-xs font-semibold rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors"
                        >
                          Quay lại Nhóm V
                        </button>

                        <div className="flex gap-2">
                          {editingField === "studentScore" && (
                            <button
                              id="wizard-submit-eval-btn-final"
                              type="button"
                              onClick={handleSubmitEvaluation}
                              style={{ backgroundColor: '#1174b5' }}
                              className="px-6 py-2.5 text-xs font-bold text-white rounded-lg shadow-lg hover:scale-[1.02] active:scale-98 transition-all duration-150 inline-flex items-center gap-2 tracking-wide uppercase cursor-pointer"
                            >
                              <Check className="w-4 h-4" />
                              Nộp phiếu tự chấm chính thức
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()
              )}
            </div>
          </div>
        ) : (
          // Detailed Active Scoring Rubric interface
        <div className="bg-white dark:bg-zinc-900 rounded-xl shadow-sm border border-gray-100 dark:border-zinc-800 overflow-hidden">
          {/* Detailed Header bar */}
          <div className="p-4 bg-gray-50 dark:bg-zinc-800/50 border-b border-gray-100 dark:border-zinc-800 flex flex-wrap gap-4 items-center justify-between">
            <div className="flex gap-3 items-center">
              <button
                id="back-to-list-btn"
                onClick={() => setSelectedEvaluation(null)}
                className="p-1.5 hover:bg-gray-200 dark:hover:bg-zinc-700 rounded-lg text-gray-650 dark:text-zinc-300"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <h3 className="font-bold text-gray-800 dark:text-zinc-100">
                  {selectedEvaluation.studentName} <span className="font-normal font-mono text-gray-400">({selectedEvaluation.studentMssv})</span>
                </h3>
                <p className="text-[10px] text-gray-400 mt-0.5">Lớp: {selectedEvaluation.className} • Trạng thái: {selectedEvaluation.status}</p>
              </div>
            </div>

            <div className="flex gap-3 items-center">
              {(currentUser?.role === Role.ADMIN || currentUser?.role === Role.FACULTY || currentUser?.role === Role.ADVISOR) && (
                <button
                  type="button"
                  onClick={() => handleDelete(selectedEvaluation.id, selectedEvaluation.studentName)}
                  className="px-2.5 py-1 text-xs font-semibold text-red-600 hover:text-white bg-red-50 hover:bg-red-600 border border-red-200 rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer"
                  title="Xóa phiếu đánh giá"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Xóa phiếu
                </button>
              )}
              {getStatusBadge(selectedEvaluation.status)}
              {saveStatus === "saving" && <span className="text-xs text-gray-400 animate-pulse">Đang cập nhật...</span>}
              {saveStatus === "success" && <span className="text-xs text-emerald-500 font-semibold">Thành công!</span>}
            </div>
          </div>

          {/* Quick Stats overview panel */}
          <div className="p-4 bg-blue-50/20 dark:bg-zinc-800/20 border-b border-gray-100 dark:border-zinc-800 grid grid-cols-3 gap-4 text-center">
            <div className="p-2 border-r border-gray-100 dark:border-zinc-800">
              <div className="text-[10px] uppercase text-gray-400 font-semibold">Tự đánh giá</div>
              <div className="text-lg font-bold text-gray-700 dark:text-zinc-300 font-mono mt-1">{getGrandTotal("student")}đ</div>
            </div>
            <div className="p-2 border-r border-gray-100 dark:border-zinc-800">
              <div className="text-[10px] uppercase text-gray-400 font-semibold">Kết quả lớp chấm (Cuối)</div>
              <div className="text-lg font-bold text-gray-700 dark:text-zinc-300 font-mono mt-1">
                {selectedEvaluation.status === EvaluationStatus.NOT_STARTED ? "-" : `${getGrandTotal("class")}đ`}
              </div>
            </div>
            <div className="p-2">
              <div className="text-[10px] uppercase text-gray-400 font-semibold">Xếp loại dự báo</div>
              <div className="text-lg font-bold text-blue-600 dark:text-blue-400 font-mono mt-1">
                {selectedEvaluation.status === EvaluationStatus.NOT_STARTED ? "Chưa chấm" : (selectedEvaluation.ranking || "Chưa rõ")}
              </div>
            </div>
          </div>

          {/* 5-Group Accordion Rubric */}
          <div className="p-6 space-y-4">
            {(systemConfig?.evaluationGroups || EVALUATION_GROUPS).map((group) => {
              const isExpanded = expandedGroups[group.id];
              const studentSub = getSubTotal(group.id, "student");
              const classSub = getSubTotal(group.id, "class");
              const advisorSub = getSubTotal(group.id, "advisor");

              return (
                <div key={group.id} className="border border-gray-100 dark:border-zinc-850 rounded-xl overflow-hidden shadow-sm">
                  {/* Group header section */}
                  <button
                    id={`accordion-toggle-${group.id}`}
                    onClick={() => toggleGroup(group.id)}
                    className="w-full p-4 bg-gray-50/50 dark:bg-zinc-800/40 hover:bg-gray-50 dark:hover:bg-zinc-800/60 flex items-center justify-between text-left transition-colors"
                  >
                    <div className="flex-1 mr-4">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-gray-800 dark:text-zinc-200 text-sm">{group.title}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 font-semibold">Tối đa {group.maxScore}đ</span>
                      </div>
                      <p className="text-xs text-gray-400 mt-1">{group.description}</p>
                    </div>

                    <div className="flex gap-4 items-center mr-4 shrink-0 text-xs font-mono text-gray-500 dark:text-zinc-400">
                      <div>Sinh viên: <b className="text-gray-700 dark:text-zinc-300">{studentSub}đ</b></div>
                      <div>Lớp chấm: <b className="text-gray-700 dark:text-zinc-300">{classSub}đ</b></div>
                    </div>

                    {isExpanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                  </button>

                  {/* Criteria Items List */}
                  {isExpanded && (
                    <div className="divide-y divide-gray-100 dark:divide-zinc-850 bg-white dark:bg-zinc-900">
                      {group.items.map((item) => {
                        const detail = localDetails.find(d => d.itemId === item.id) || {
                          itemId: item.id,
                          title: item.title,
                          maxScore: item.maxScore,
                          studentScore: 0,
                          classScore: 0,
                          advisorScore: 0,
                        };

                        const isDragActive = dragActive[item.id] || false;

                        return (
                          <div key={item.id} className="p-4 grid grid-cols-12 gap-4 items-center">
                            {/* Criterion title */}
                            <div className="col-span-12 md:col-span-6 space-y-1.5">
                              <span className="font-mono font-semibold block" style={{ fontSize: "14px", color: "#02173b" }}>{item.id}</span>
                              <p className="font-semibold leading-relaxed" style={{ fontSize: "16px", color: "#000000" }}>{item.title}</p>
                              <span className="inline-block" style={{ fontSize: "12px", color: "#3d62a2" }}>Điểm tối đa của phần này: <b className="font-bold">{item.maxScore} điểm</b></span>
                            </div>

                            {/* Scoring inputs */}
                            <div className="col-span-12 md:col-span-4 grid grid-cols-2 gap-4">
                              {/* Student row */}
                              <div className="text-center">
                                <label className="text-[9px] text-gray-400 font-medium block mb-1">Sinh viên</label>
                                {editingField === "studentScore" ? (
                                  <input
                                    id={`input-student-${item.id}`}
                                    type="number"
                                    min={item.maxScore < 0 ? item.maxScore : 0}
                                    max={item.maxScore < 0 ? 0 : item.maxScore}
                                    value={detail.studentScore === undefined || detail.studentScore === null ? "" : detail.studentScore}
                                    onChange={(e) => handleScoreChange(item.id, parseInt(e.target.value))}
                                    className="w-16 px-2 py-1 text-center font-mono font-semibold text-xs border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded focus:ring-1 focus:ring-blue-500 outline-none"
                                  />
                                ) : (
                                  <span className="inline-block px-2 py-1 font-mono text-xs text-gray-600 dark:text-zinc-400 bg-gray-50 dark:bg-zinc-805 border border-gray-100 dark:border-zinc-80 border-dashed rounded min-w-[36px]">
                                    {detail.studentScore || 0}
                                  </span>
                                )}
                              </div>

                              {/* Class Row */}
                              <div className="text-center">
                                <label className="text-[9px] text-gray-400 font-medium block mb-1">Lớp trưởng</label>
                                {editingField === "classScore" ? (
                                  <input
                                    id={`input-class-${item.id}`}
                                    type="number"
                                    min={item.maxScore < 0 ? item.maxScore : 0}
                                    max={item.maxScore < 0 ? 0 : item.maxScore}
                                    value={detail.classScore === undefined || detail.classScore === null ? "" : detail.classScore}
                                    onChange={(e) => handleScoreChange(item.id, parseInt(e.target.value))}
                                    className="w-16 px-2 py-1 text-center font-mono font-semibold text-xs border-amber-300 dark:border-amber-600 border bg-amber-50/20 text-gray-800 dark:text-zinc-100 rounded focus:ring-1 focus:ring-amber-500 outline-none"
                                  />
                                ) : (
                                  <span className="inline-block px-2 py-1 font-mono text-xs text-gray-600 dark:text-zinc-400 bg-gray-50 dark:bg-zinc-805 border border-gray-100 dark:border-zinc-80 border-dashed rounded min-w-[36px]">
                                    {detail.classScore || 0}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Evidences column (PDF, PNG, JPG, JPEG) */}
                            <div className="col-span-12 md:col-span-2">
                              {detail.evidenceUrl ? (
                                <div className="text-[10px] space-y-1">
                                  <div className="flex items-center gap-1 text-blue-600 dark:text-blue-400 font-medium font-semibold">
                                    <Paperclip className="w-3.5 h-3.5" />
                                    <a
                                      href={detail.evidenceUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="underline truncate max-w-[80px]"
                                      title={detail.evidenceName}
                                    >
                                      {detail.evidenceName}
                                    </a>
                                  </div>
                                  
                                  {editingField === "studentScore" && (
                                    <label className="text-[8px] text-gray-400 hover:text-blue-600 cursor-pointer block underline">
                                      Thay đổi minh chứng
                                      <input
                                        id={`reupload-evidence-${detail.itemId}`}
                                        type="file"
                                        className="hidden"
                                        accept=".pdf,.docx,.png,.jpg,.jpeg"
                                        onChange={(e) => handleFileChange(e, item.id)}
                                      />
                                    </label>
                                  )}
                                </div>
                              ) : (
                                <div>
                                  {editingField === "studentScore" ? (
                                    <div
                                      id={`dropzone-${item.id}`}
                                      className={`p-2 border-2 border-dashed rounded-lg text-center transition-all ${
                                        isDragActive 
                                          ? "border-blue-400 bg-blue-50/30" 
                                          : "border-gray-200 hover:border-gray-300 dark:border-zinc-700"
                                      }`}
                                      onDragEnter={(e) => handleDrag(e, item.id, true)}
                                      onDragOver={(e) => handleDrag(e, item.id, true)}
                                      onDragLeave={(e) => handleDrag(e, item.id, false)}
                                      onDrop={(e) => handleDrop(e, item.id)}
                                    >
                                      <label className="cursor-pointer block text-[9px] text-gray-400 hover:text-blue-500">
                                        <Upload className="w-3.5 h-3.5 mx-auto text-gray-400 mb-0.5" />
                                        Thả file/Click
                                        <input
                                          id={`upload-evidence-${item.id}`}
                                          type="file"
                                          className="hidden"
                                          accept=".pdf,.docx,.png,.jpg,.jpeg"
                                          onChange={(e) => handleFileChange(e, item.id)}
                                        />
                                      </label>
                                    </div>
                                  ) : (
                                    <span className="text-[10px] text-gray-400 italic">Không có</span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Feedback & Core Operation Workflows buttons */}
          <div className="p-6 bg-gray-50/50 dark:bg-zinc-800/20 border-t border-gray-100 dark:border-zinc-800 space-y-4">
            {/* Feedback fields */}
            {(currentUser.role === Role.ADVISOR || currentUser.role === Role.ADMIN) ? (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-gray-700 dark:text-zinc-300 flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-blue-500" />
                  Ý kiến nhận xét của Cố vấn học tập (CVHT):
                </label>
                <textarea
                  id="advisor-feedback-textarea"
                  value={advisorFeedbackMsg}
                  onChange={(e) => setAdvisorFeedbackMsg(e.target.value)}
                  placeholder="Nhập ghi chú ý kiến nhận xét của thầy/cô về ý thức rèn luyện của sinh viên..."
                  className="w-full text-xs p-3 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none focus:ring-1 focus:ring-blue-500"
                  rows={3}
                />
              </div>
            ) : (
              selectedEvaluation.advisorFeedback && (
                <div className="p-3 bg-amber-50 dark:bg-zinc-800/80 border border-amber-100 dark:border-zinc-700 rounded-lg space-y-1.5">
                  <span className="text-[10px] uppercase font-bold text-amber-800 dark:text-amber-400 flex items-center gap-1">
                    <MessageSquare className="w-3.5 h-3.5" />
                    Bút phê của CVHT / Thầy cô phụ trách:
                  </span>
                  <p className="text-xs text-gray-700 dark:text-zinc-300 italic">"{selectedEvaluation.advisorFeedback}"</p>
                </div>
              )
            )}

            {/* Action buttons list */}
            <div className="flex flex-wrap gap-3 items-center justify-between">
              <div>
                <button
                  id="discard-eval-btn"
                  onClick={() => setSelectedEvaluation(null)}
                  className="px-4 py-2 text-xs font-semibold border border-gray-200 dark:border-zinc-700 text-gray-600 dark:text-zinc-300 rounded-lg hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  Quay lại
                </button>
              </div>

              {isRejecting ? (
                <div className="flex gap-2 items-center flex-1 max-w-md ml-auto">
                  <input
                    id="rejection-remark-input"
                    type="text"
                    value={rejectionRemark}
                    onChange={(e) => setRejectionRemark(e.target.value)}
                    placeholder="Ghi rõ lý do trả hồ sơ hoặc yêu cầu sinh viên điều chỉnh..."
                    className="flex-1 text-xs px-3 py-2 border border-red-300 rounded-lg text-gray-800 outline-none"
                  />
                  <button
                    id="confirm-reject-btn"
                    onClick={handleReject}
                    className="px-3 py-2 text-xs bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold"
                  >
                    Gửi yêu cầu
                  </button>
                  <button
                    id="cancel-reject-btn"
                    onClick={() => setIsRejecting(false)}
                    className="p-2 hover:bg-gray-200 text-gray-400 rounded-lg"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex gap-3">
                  {/* CVHT Reject option */}
                  {(currentUser.role === Role.ADVISOR || currentUser.role === Role.ADMIN) && selectedEvaluation.status === EvaluationStatus.STUDENT_SUBMITTED && (
                    <button
                      id="reject-eval-btn"
                      onClick={() => setIsRejecting(true)}
                      className="px-4 py-2 text-xs font-semibold bg-red-50 text-red-700 hover:bg-red-100 border border-red-100 rounded-lg transition-colors"
                    >
                      Trả lại yêu cầu chỉnh sửa
                    </button>
                  )}

                  {/* Submit evaluation */}
                  {editingField && (
                    <button
                      id="submit-eval-btn"
                      onClick={handleSubmitEvaluation}
                      className="px-5 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold shadow-sm shadow-blue-500/10 transition-colors inline-flex items-center gap-1.5"
                    >
                      <Check className="w-4 h-4" />
                      Duyệt Điểm và Xếp loại
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
export { EvaluationForm };
