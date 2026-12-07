/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { 
  MessageSquare, 
  Users, 
  BookOpen, 
  RefreshCw, 
  Paperclip, 
  Send, 
  FileText, 
  Calendar, 
  Activity, 
  Clock, 
  ShieldAlert, 
  CheckCircle,
  Plus, 
  Search,
  ChevronRight,
  TrendingUp,
  Download,
  AlertCircle,
  Edit2,
  Save,
  BarChart2
} from "lucide-react";
import { 
  ZaloGroup, 
  ZaloMember, 
  ZaloMemberRole, 
  ZaloMessage, 
  ZaloMessageType, 
  ZaloWorkingSession, 
  User, 
  Role, 
  Class 
} from "../types";
import { 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell, 
  Tooltip, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Legend 
} from "recharts";

interface ZaloInteractiveManagerProps {
  currentUser: User | null;
}

export default function ZaloInteractiveManager({ currentUser }: ZaloInteractiveManagerProps) {
  // Lists
  const [groups, setGroups] = useState<ZaloGroup[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<ZaloGroup | null>(null);
  const [members, setMembers] = useState<ZaloMember[]>([]);
  const [messages, setMessages] = useState<ZaloMessage[]>([]);
  const [sessions, setSessions] = useState<ZaloWorkingSession[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  
  // Stats
  const [stats, setStats] = useState<any>(null);

  // States
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [currSubTab, setCurrSubTab] = useState<"chat" | "members" | "analytics" | "logs">("chat");
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isSlicing, setIsSlicing] = useState<boolean>(false);
  
  // Log Search and Editing
  const [logSearchQuery, setLogSearchQuery] = useState<string>("");
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editedLogs, setEditedLogs] = useState<Record<string, string>>({});
  const [reportSemester, setReportSemester] = useState<string>("Học kỳ II (2025-2026)");

  // New Group Form
  const [showCreateForm, setShowCreateForm] = useState<boolean>(false);
  const [newGroupName, setNewGroupName] = useState<string>("");
  const [newGroupClassId, setNewGroupClassId] = useState<string>("");
  const [newGroupSchoolYear, setNewGroupSchoolYear] = useState<string>("2025-2026");

  // New Message Form
  const [chatInput, setChatInput] = useState<string>("");
  const [senderIdentity, setSenderIdentity] = useState<ZaloMemberRole>(ZaloMemberRole.ADVISOR);

  // Notifications feedback
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; msg: string } | null>(null);

  // Zalo Copy-Paste Import System States
  const [showImportPanel, setShowImportPanel] = useState<boolean>(false);
  const [rawTextToParse, setRawTextToParse] = useState<string>("");
  const [parsedMessages, setParsedMessages] = useState<any[]>([]);
  const [clearOnImport, setClearOnImport] = useState<boolean>(false);

  // Load Groups and Class list
  useEffect(() => {
    fetchClasses();
    fetchGroups();
  }, [currentUser]);

  useEffect(() => {
    if (selectedGroup) {
      fetchGroupDetails(selectedGroup.id);
    }
  }, [selectedGroup]);

  const showFeedback = (type: "success" | "error", msg: string) => {
    setFeedback({ type, msg });
    setTimeout(() => setFeedback(null), 4000);
  };

  const fetchClasses = async () => {
    try {
      const response = await fetch("/api/classes");
      if (response.ok) {
        const data = await response.json();
        // If CVHT, filter by supervisor classes
        if (currentUser && currentUser.role === Role.ADVISOR) {
          const filtered = data.filter((c: Class) => c.advisorId === currentUser.id);
          setClasses(filtered);
        } else {
          setClasses(data);
        }
      }
    } catch (e) {
      console.error("Lỗi tả lớp học", e);
    }
  };

  const fetchGroups = async () => {
    setIsLoading(true);
    try {
      let url = "/api/zalo/groups";
      if (currentUser && currentUser.role === Role.ADVISOR) {
        url += `?advisorId=${currentUser.id}`;
      }
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setGroups(data);
        if (data.length > 0 && !selectedGroup) {
          setSelectedGroup(data[0]);
        }
      }
    } catch (e) {
      console.error("Lỗi lấy danh sách nhóm Zalo", e);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchGroupDetails = async (groupId: string) => {
    try {
      const [membersRes, msgsRes, sessionsRes, statsRes] = await Promise.all([
        fetch(`/api/zalo/groups/${groupId}/members`),
        fetch(`/api/zalo/groups/${groupId}/messages`),
        fetch(`/api/zalo/groups/${groupId}/sessions`),
        fetch(`/api/zalo/groups/${groupId}/stats`)
      ]);

      if (membersRes.ok) setMembers(await membersRes.json());
      if (msgsRes.ok) setMessages(await msgsRes.json());
      if (sessionsRes.ok) {
        const sData = await sessionsRes.json();
        setSessions(sData);
        // Load initial values for editing
        const logMap: Record<string, string> = {};
        sData.forEach((s: ZaloWorkingSession) => {
          logMap[s.id] = s.workJournal || "";
        });
        setEditedLogs(logMap);
      }
      if (statsRes.ok) setStats(await statsRes.json());
    } catch (e) {
      console.error("Lỗi lấy chi tiết nhóm", e);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim() || !newGroupClassId) {
      showFeedback("error", "VUI LÒNG điền đủ thông tin nhóm!");
      return;
    }
    try {
      const res = await fetch("/api/zalo/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupName: newGroupName,
          schoolYear: newGroupSchoolYear,
          classId: newGroupClassId,
          advisorId: currentUser?.id || "advisor"
        })
      });
      if (res.ok) {
        const newG = await res.json();
        setGroups([...groups, newG]);
        setSelectedGroup(newG);
        setNewGroupName("");
        setShowCreateForm(false);
        showFeedback("success", `Đã thiết lập nhóm Zalo "${newG.groupName}" thành công!`);
      }
    } catch (e) {
      showFeedback("error", "Lỗi tạo nhóm Zalo.");
    }
  };

  const handleSyncMembers = async () => {
    if (!selectedGroup) return;
    setIsSyncing(true);
    try {
      const res = await fetch(`/api/zalo/groups/${selectedGroup.id}/sync-members`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setMembers(data.members);
        showFeedback("success", `Đồng bộ thành công ${data.count} thành viên nhóm từ hệ thống tài khoản.`);
        fetchGroupDetails(selectedGroup.id);
      }
    } catch (e) {
      showFeedback("error", "Lỗi đồng bộ thành viên.");
    } finally {
      setIsSyncing(false);
    }
  };

  const handleLoadMockDialogue = async () => {
    if (!selectedGroup) return;
    setIsLoading(true);
    try {
      const res = await fetch(`/api/zalo/groups/${selectedGroup.id}/generate-mock-messages`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        showFeedback("success", `Đã giả lập thành công ${data.count} tin nhắn hội thoại trao đổi của nhóm.`);
        fetchGroupDetails(selectedGroup.id);
      }
    } catch (e) {
      showFeedback("error", "Lỗi nạp tin nhắn mẫu.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleParseText = (text: string) => {
    setRawTextToParse(text);
    if (!text.trim()) {
      setParsedMessages([]);
      return;
    }

    const lines = text.split(/\r?\n/);
    const parsed: any[] = [];
    
    let i = 0;
    while (i < lines.length) {
      const line = lines[i].trim();
      if (!line) {
        i++;
        continue;
      }

      // Check for timestamp pattern like: [14:23 15/06/2026] or [14:23:45 15/06/2026] or [15/06/2026, 14:23]
      const timeRegex = /^\[\d{1,2}:\d{1,2}(:\d{1,2})?\s+\d{1,2}\/\d{1,2}(\/\d{4})?\]$/;
      const timeRegexWeak = /^\[\d{1,2}:\d{1,2}.*\]$/;
      
      const nextLine = (lines[i + 1] || "").trim();
      
      // Format 1: Multi-line (Name on line i, timestamp on i+1 inside brackets, content lines on i+2...)
      if (nextLine && (timeRegex.test(nextLine) || timeRegexWeak.test(nextLine))) {
        const senderName = line;
        const rawTimeStr = nextLine.replace(/[\[\]]/g, "");
        
        let contentLines: string[] = [];
        let j = i + 2;
        while (j < lines.length) {
          const contentLine = lines[j].trim();
          if (!contentLine) {
            j++;
            continue;
          }
          // Check if this line is a sender name and the next line is a timestamp
          const maybeTimestamp = (lines[j + 1] || "").trim();
          if (maybeTimestamp && (timeRegex.test(maybeTimestamp) || timeRegexWeak.test(maybeTimestamp))) {
            break;
          }
          // Also avoid picking up lines with [14:22] at the start
          if (contentLine.match(/^\[([^\]]+)\]/)) {
            break;
          }
          contentLines.push(lines[j]);
          j++;
        }

        const content = contentLines.join("\n").trim();
        if (content) {
          // Guess role
          let senderRole = ZaloMemberRole.STUDENT;
          const lowerName = senderName.toLowerCase();
          if (lowerName.includes("thầy") || lowerName.includes("cô") || lowerName.includes("giáo") || lowerName.includes("cố vấn") || lowerName.includes("advisor") || lowerName.includes("giảng viên") || lowerName.includes("gv")) {
            senderRole = ZaloMemberRole.ADVISOR;
          } else if (lowerName.includes("lớp trưởng") || lowerName.includes("bí thư") || lowerName.includes("cơ phó") || lowerName.includes("lớp phó")) {
            senderRole = ZaloMemberRole.MONITOR;
          } else if (lowerName.includes("phụ huynh") || lowerName.includes("bố") || lowerName.includes("mẹ")) {
            senderRole = ZaloMemberRole.PARENT;
          }

          let createdTime = new Date().toISOString();
          try {
            const parts = rawTimeStr.split(/\s+/);
            const timePart = parts[0]; 
            const datePart = parts[1]; 
            const [hh, mm] = timePart.split(":").map(Number);
            let targetDate = new Date();
            if (datePart) {
              const dParts = datePart.split("/").map(Number);
              const day = dParts[0];
              const month = dParts[1] - 1; 
              const year = dParts[2] || new Date().getFullYear();
              targetDate = new Date(year, month, day, hh, mm || 0, 0);
            } else {
              targetDate.setHours(hh, mm || 0, 0, 0);
            }
            createdTime = targetDate.toISOString();
          } catch (e) {}

          parsed.push({
            senderName,
            senderRole,
            content,
            createdTime
          });
        }
        i = j;
      }
      // Format 2: Single-line [14:25] Nguyễn Văn A: Thầy ơi cho em hỏi lịch học
      else {
        const matchWithTime = line.match(/^\[([^\]]+)\]\s+([^:]+):\s+(.+)$/);
        const matchClassic = line.match(/^([^:]+):\s+(.+)$/);

        if (matchWithTime) {
          const rawTimeStr = matchWithTime[1];
          const senderName = matchWithTime[2].trim();
          const content = matchWithTime[3].trim();

          let senderRole = ZaloMemberRole.STUDENT;
          const lowerName = senderName.toLowerCase();
          if (lowerName.includes("thầy") || lowerName.includes("cô") || lowerName.includes("giáo") || lowerName.includes("cố vấn") || lowerName.includes("advisor") || lowerName.includes("giảng viên") || lowerName.includes("gv")) {
            senderRole = ZaloMemberRole.ADVISOR;
          } else if (lowerName.includes("lớp trưởng") || lowerName.includes("bí thư") || lowerName.includes("cơ phó") || lowerName.includes("lớp phó")) {
            senderRole = ZaloMemberRole.MONITOR;
          } else if (lowerName.includes("phụ huynh") || lowerName.includes("bố") || lowerName.includes("mẹ")) {
            senderRole = ZaloMemberRole.PARENT;
          }

          let createdTime = new Date().toISOString();
          try {
            const parts = rawTimeStr.split(/[\s,]+/);
            const timePart = parts.find(p => p.includes(":")) || "12:00";
            const datePart = parts.find(p => p.includes("/")) || null;
            const [hh, mm] = timePart.split(":").map(Number);
            let targetDate = new Date();
            if (datePart) {
              const dParts = datePart.split("/").map(Number);
              const day = dParts[0];
              const month = dParts[1] - 1;
              const year = dParts[2] || new Date().getFullYear();
              targetDate = new Date(year, month, day, hh, mm || 0, 0);
            } else {
              targetDate.setHours(hh, mm || 0, 0, 0);
            }
            createdTime = targetDate.toISOString();
          } catch(e){}

          parsed.push({
            senderName,
            senderRole,
            content,
            createdTime
          });
        }
        else if (matchClassic) {
          const senderName = matchClassic[1].trim();
          const content = matchClassic[2].trim();

          let senderRole = ZaloMemberRole.STUDENT;
          const lowerName = senderName.toLowerCase();
          if (lowerName.includes("thầy") || lowerName.includes("cô") || lowerName.includes("giáo") || lowerName.includes("cố vấn") || lowerName.includes("advisor") || lowerName.includes("giảng viên") || lowerName.includes("gv")) {
            senderRole = ZaloMemberRole.ADVISOR;
          } else if (lowerName.includes("lớp trưởng") || lowerName.includes("bí thư") || lowerName.includes("cơ phó") || lowerName.includes("lớp phó")) {
            senderRole = ZaloMemberRole.MONITOR;
          } else if (lowerName.includes("phụ huynh") || lowerName.includes("bố") || lowerName.includes("mẹ")) {
            senderRole = ZaloMemberRole.PARENT;
          }

          parsed.push({
            senderName,
            senderRole,
            content,
            createdTime: new Date().toISOString()
          });
        }
        i++;
      }
    }

    setParsedMessages(parsed);
  };

  const handleSaveImportedMessages = async () => {
    if (!selectedGroup || parsedMessages.length === 0) {
      showFeedback("error", "Không tìm thấy nội dung tin nhắn hợp lệ để nhập.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`/api/zalo/groups/${selectedGroup.id}/import-messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: parsedMessages,
          clearExisting: clearOnImport
        })
      });

      if (res.ok) {
        showFeedback("success", `Nhập thành công ${parsedMessages.length} tin nhắn vào cơ sở dữ liệu của nhóm!`);
        setRawTextToParse("");
        setParsedMessages([]);
        setShowImportPanel(false);
        fetchGroupDetails(selectedGroup.id);
      } else {
        const err = await res.json();
        showFeedback("error", err.error || "Rất tiếc, đã xảy ra lỗi khi lưu.");
      }
    } catch (e) {
      console.error(e);
      showFeedback("error", "Lỗi gửi gói tin import.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !selectedGroup) return;

    // Direct add message simulation
    const simulatedMsg: ZaloMessage = {
      id: "msg_user_" + Date.now(),
      groupId: selectedGroup.id,
      senderId: "zalo_custom_" + senderIdentity.toLowerCase().replace(/ /g, "_"),
      senderName: senderIdentity === ZaloMemberRole.ADVISOR ? (currentUser?.fullName || "Thầy Cô Vấn") : 
                  senderIdentity === ZaloMemberRole.MONITOR ? "Lớp trưởng Trần Vũ" : 
                  senderIdentity === ZaloMemberRole.PARENT ? "Phụ Huynh Lê Bá" : "Học sinh Nguyễn Thu",
      senderRole: senderIdentity,
      messageType: ZaloMessageType.TEXT,
      content: chatInput,
      createdTime: new Date().toISOString()
    };

    setMessages([...messages, simulatedMsg]);
    setChatInput("");

    // Simulate backend push
    fetch(`/api/zalo/groups/${selectedGroup.id}/messages`) // simply triggers sync on reload but let's persist
    showFeedback("success", "Đã gửi tin nhắn rèn luyện vào nhóm Zalo.");
  };

  const handleSliceAndGenerateLogs = async () => {
    if (!selectedGroup) return;
    setIsSlicing(true);
    try {
      const res = await fetch(`/api/zalo/groups/${selectedGroup.id}/generate-sessions`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        showFeedback("success", `AI chia thành công ${data.count} phiên rèn luyện & tự sinh Nhật ký công tác.`);
        fetchGroupDetails(selectedGroup.id);
        setCurrSubTab("logs");
      }
    } catch (e) {
      showFeedback("error", "Lỗi phân tích hội thoại bằng AI.");
    } finally {
      setIsSlicing(false);
    }
  };

  const handleSaveWorkingLog = async (sessionId: string) => {
    const freshLog = editedLogs[sessionId];
    try {
      const res = await fetch(`/api/zalo/sessions/${sessionId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workJournal: freshLog })
      });
      if (res.ok) {
        showFeedback("success", "Đã lưu bản hiệu chỉnh nhật ký công tác của Cố vấn thành công!");
        setEditingSessionId(null);
        fetchGroupDetails(selectedGroup!.id);
      }
    } catch (e) {
      showFeedback("error", "Không thể lưu nhật ký.");
    }
  };

  const getRoleColorBadge = (role: ZaloMemberRole) => {
    switch (role) {
      case ZaloMemberRole.TEACHER:
      case ZaloMemberRole.ADVISOR:
        return "bg-blue-100 text-blue-800 border-blue-200";
      case ZaloMemberRole.MONITOR:
        return "bg-emerald-100 text-emerald-800 border-emerald-200";
      case ZaloMemberRole.PARENT:
        return "bg-purple-100 text-purple-800 border-purple-200";
      default:
        return "bg-slate-100 text-slate-800 border-slate-200";
    }
  };

  const filteredSessions = sessions.filter(s => {
    const q = logSearchQuery.toLowerCase();
    return s.topic.toLowerCase().includes(q) || 
           s.summary.toLowerCase().includes(q) || 
           s.workJournal?.toLowerCase().includes(q) || 
           s.categories.some(c => c.toLowerCase().includes(q));
  });

  // Recharts color list
  const COLORS = ["#3B82F6", "#10B981", "#8B5CF6", "#F59E0B", "#EF4444", "#EC4899", "#6B7280"];

  return (
    <div className="space-y-6">
      {/* Upper status header bar */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-white p-5 rounded-xl border border-slate-200 shadow-sm gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <MessageSquare className="w-6 h-6 text-blue-600" />
            Tương tác & Nhật ký Nhóm Zalo lớp học
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Chức năng dành cho Cố vấn học tập/Giáo viên quản lý nhóm tương tác Zalo, tự động hóa phân tách phiên rèn luyện dưới sự trợ lực của AI.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            id="btn-trigger-slice-root"
            onClick={handleSyncMembers}
            disabled={!selectedGroup || isSyncing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold text-xs border border-emerald-200 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
            Đồng bộ Thành viên
          </button>
          <button
            id="btn-trigger-ai-analyze-root"
            onClick={handleSliceAndGenerateLogs}
            disabled={!selectedGroup || isSlicing}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 font-semibold text-xs shadow-sm border border-blue-500 disabled:opacity-50 cursor-pointer"
          >
            <Activity className={`w-3.5 h-3.5 ${isSlicing ? "animate-spin" : ""}`} />
            Giải thuật & Sinh Nhật ký (AI)
          </button>
          <button
            id="btn-create-zalo-grp"
            onClick={() => setShowCreateForm(!showCreateForm)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white hover:bg-slate-800 font-semibold text-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Thiết lập Nhóm Zalo
          </button>
        </div>
      </div>

      {feedback && (
        <div className={`p-4 rounded-lg flex items-center gap-3 border text-sm ${
          feedback.type === "success" 
            ? "bg-emerald-50 text-emerald-800 border-emerald-100" 
            : "bg-red-50 text-red-800 border-red-100"
        }`}>
          {feedback.type === "success" ? <CheckCircle className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
          <span className="font-medium">{feedback.msg}</span>
        </div>
      )}

      {/* Grid container */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left Column: Zalo groups pane */}
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <h2 className="text-xs font-bold text-slate-500 tracking-wider uppercase mb-3 flex items-center justify-between">
              <span>Danh sách nhóm Zalo lớp</span>
              <span className="bg-slate-100 text-slate-700 font-mono px-2 py-0.5 rounded-full text-[10px]">{groups.length} nhóm</span>
            </h2>

            {showCreateForm && (
              <form onSubmit={handleCreateGroup} className="mb-4 p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-3">
                <div className="text-[11px] font-bold text-slate-700">Thiết lập nhóm Zalo mới</div>
                <div>
                  <label className="text-[10px] text-slate-500 block mb-1">Tên nhóm</label>
                  <input
                    type="text"
                    required
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder="VD: Nhóm Zalo DCT25A"
                    className="w-full text-xs p-2 border border-slate-300 rounded bg-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block mb-1 font-sans">Thuộc lớp rèn luyện</label>
                  <select
                    required
                    value={newGroupClassId}
                    onChange={(e) => setNewGroupClassId(e.target.value)}
                    className="w-full text-xs p-2 border border-slate-300 rounded bg-white"
                  >
                    <option value="">-- Chọn lớp rèn luyện --</option>
                    {classes.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                    {classes.length === 0 && (
                      <option value="class_dct25a">DCT25A (Lớp mẫu)</option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block mb-1">Năm học</label>
                  <input
                    type="text"
                    required
                    value={newGroupSchoolYear}
                    onChange={(e) => setNewGroupSchoolYear(e.target.value)}
                    placeholder="VD: 2025-2026"
                    className="w-full text-xs p-2 border border-slate-300 rounded bg-white font-mono"
                  />
                </div>
                <div className="flex justify-end gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowCreateForm(false)}
                    className="px-2.5 py-1 text-[10px] font-semibold text-slate-600 hover:bg-slate-100 rounded"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="px-2.5 py-1 text-[10px] font-semibold bg-blue-600 text-white rounded hover:bg-blue-700"
                  >
                    Khởi tạo
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {groups.map((g) => {
                const isSelected = selectedGroup?.id === g.id;
                const associatedClass = classes.find(c => c.id === g.classId);
                return (
                  <button
                    key={g.id}
                    onClick={() => setSelectedGroup(g)}
                    className={`w-full text-left p-3 rounded-lg border transition-all text-xs flex flex-col gap-1 cursor-pointer ${
                      isSelected 
                        ? "bg-blue-50 border-blue-200 text-slate-900 font-medium" 
                        : "border-slate-100 hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <div className="flex justify-between items-center w-full">
                      <span className="font-bold text-xs flex items-center gap-1 text-slate-900">
                        <MessageSquare className={`w-3.5 h-3.5 ${isSelected ? "text-blue-500" : "text-slate-400"}`} />
                        {g.groupName}
                      </span>
                      <span className={`text-[9px] font-semibold px-2 py-0.25 rounded-full ${
                        g.status === "ACTIVE" ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"
                      }`}>
                        {g.status}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1 font-sans">
                      <span className="flex items-center gap-0.5"><BookOpen className="w-3 h-3" /> Lớp: {associatedClass?.name || g.classId}</span>
                      <span className="font-mono text-slate-400">{g.schoolYear}</span>
                    </div>
                  </button>
                );
              })}

              {groups.length === 0 && !isLoading && (
                <div className="text-center py-6 text-slate-400 text-xs font-sans">
                  <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-50 block text-slate-400" />
                  Bạn chưa đăng ký kết nối Zalo nhóm nào cho lớp chủ nhiệm.
                </div>
              )}
            </div>
          </div>

          {/* Quick Guidance Card */}
          <div className="bg-[#FAFDFD] p-4 rounded-xl border border-teal-100 shadow-sm text-xs space-y-2">
            <h3 className="font-bold text-teal-800 flex items-center gap-1">
              <Clock className="w-4 h-4 text-teal-600" />
              Chiến lược 30 phút rảnh (Silence Rule)
            </h3>
            <p className="text-slate-600 leading-relaxed text-[11px]">
              Hệ thống tự động gom nhóm & sắp xếp tin nhắn theo thời gian rảnh. Nếu khoảng cách giữa hai tin nhắn kế tiếp <strong>vượt quá 30 phút</strong>, hệ thống sẽ tự sinh phân tách thành một Phiên làm việc mới của Giáo viên với sinh viên.
            </p>
            <div className="text-[10px] text-teal-600 font-semibold bg-teal-50 p-1.5 rounded text-center">
              Chỉ số rảnh = Khoảng lặng không tin nhắn
            </div>
          </div>
        </div>

        {/* Right Column: Active Interactive Dashboard tabs */}
        <div className="lg:col-span-3 space-y-6">
          {selectedGroup ? (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden min-h-[500px] flex flex-col">
              {/* Tabs list */}
              <div className="bg-slate-50 border-b border-slate-200 px-4 pt-3 flex justify-between items-center flex-wrap gap-2">
                <div className="flex gap-1">
                  <button
                    onClick={() => setCurrSubTab("chat")}
                    className={`px-3 py-2 text-xs font-bold transition-all rounded-t-lg -mb-px flex items-center gap-1.5 cursor-pointer ${
                      currSubTab === "chat" 
                        ? "bg-white text-blue-600 border border-slate-200 border-b-white" 
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Hội thoại Zalo ({messages.length})
                  </button>
                  <button
                    onClick={() => setCurrSubTab("members")}
                    className={`px-3 py-2 text-xs font-bold transition-all rounded-t-lg -mb-px flex items-center gap-1.5 cursor-pointer ${
                      currSubTab === "members" 
                        ? "bg-white text-blue-600 border border-slate-200 border-b-white" 
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    Thống kê thành viên ({members.length})
                  </button>
                  <button
                    onClick={() => setCurrSubTab("logs")}
                    className={`px-3 py-2 text-xs font-bold transition-all rounded-t-lg -mb-px flex items-center gap-1.5 cursor-pointer ${
                      currSubTab === "logs" 
                        ? "bg-white text-blue-600 border border-slate-200 border-b-white" 
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Nhật ký công tác ({sessions.length})
                  </button>
                  <button
                    onClick={() => setCurrSubTab("analytics")}
                    className={`px-3 py-2 text-xs font-bold transition-all rounded-t-lg -mb-px flex items-center gap-1.5 cursor-pointer ${
                      currSubTab === "analytics" 
                        ? "bg-white text-blue-600 border border-slate-200 border-b-white" 
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <BarChart2 className="w-3.5 h-3.5" />
                    Đồ thị thống kê tương tác
                  </button>
                </div>

                <div className="font-mono text-[10px] text-slate-400 pb-3">
                  ID: {selectedGroup.id}
                </div>
              </div>

              {/* Tab Contents */}
              <div className="p-5 flex-1 bg-white">
                <div>
                  {/* TAB 1: Real-time Sim Chat Screen */}
                  {currSubTab === "chat" && (
                    <div className="space-y-4 animate-fade-in">
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
                        <div className="flex items-center gap-2">
                          <Activity className="w-4 h-4 text-emerald-500 animate-pulse" />
                          <span className="text-xs font-semibold text-slate-700">Môi trường giả lập Zalo trao đổi lớp ({messages.length} tin nhắn)</span>
                        </div>
                        <div className="flex gap-2 w-full sm:w-auto">
                          <button
                            type="button"
                            onClick={() => setShowImportPanel(!showImportPanel)}
                            className="bg-blue-600 text-white hover:bg-blue-700 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer flex-1 sm:flex-initial"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                            Đưa hội thoại Zalo vào hệ thống
                          </button>
                          {messages.length === 0 && (
                            <button
                              type="button"
                              onClick={handleLoadMockDialogue}
                              className="bg-slate-200 text-slate-700 hover:bg-slate-300 px-3 py-1.5 rounded-lg text-xs font-bold block cursor-pointer"
                            >
                              Tải hội thoại mẫu
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Zalo Copy-Paste Import System Panel */}
                      {showImportPanel && (
                        <div className="bg-slate-50 border border-slate-300 rounded-xl p-5 space-y-4 shadow-sm animate-fade-in text-slate-800">
                          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                            <div className="flex items-center gap-2">
                              <Paperclip className="w-5 h-5 text-blue-600" />
                              <h4 className="text-sm font-bold text-slate-800">Cơ chế bóc tách & Nhập hội thoại tự động từ Zalo</h4>
                            </div>
                            <button 
                              type="button"
                              onClick={() => {
                                setShowImportPanel(false);
                                setRawTextToParse("");
                                setParsedMessages([]);
                              }}
                              className="text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
                            >
                              Đóng bảng panel [x]
                            </button>
                          </div>
                          
                          <div className="text-xs text-slate-600 space-y-1 bg-blue-50/50 p-3 rounded-lg border border-blue-100/50">
                            <p>💡 <strong>Hướng dẫn nhanh cách lấy hội thoại chat Zalo lớp:</strong></p>
                            <ul className="list-disc pl-5 space-y-1">
                              <li><strong>Trên Zalo Máy tính (Desktop):</strong> Mở cuộc trò chuyện nhóm lớp, giữ nút chuột trái quét chọn (hoặc nhấn <code>Ctrl + A</code>) nội dung các câu hỏi/tin nhắn rèn luyện, nhấn <code>Ctrl + C</code> để Copy.</li>
                              <li>Sau đó <strong>Paste (Dán)</strong> trực tiếp vào khung nhập liệu bên dưới. Hệ thống sẽ lọc bỏ cấu trúc dư thừa, nhận dạng Tên sinh viên, ghép thông tin Ngày giờ gửi và dự đoán đúng Vai trò hội thoại độc lập.</li>
                            </ul>
                          </div>

                          <div className="space-y-2">
                            <div className="flex justify-between items-center">
                              <label className="text-xs font-bold text-slate-700 block">Dán nội dung sao chép từ Zalo (Hỗ trợ nhiều định dạng liên tiếp):</label>
                              <span className="text-[10px] text-slate-400 font-mono">Parser Tự Động 2026</span>
                            </div>
                            <textarea
                              rows={5}
                              value={rawTextToParse}
                              onChange={(e) => handleParseText(e.target.value)}
                              placeholder={`Nguyễn Văn A\n[14:23 15/06/2026]\nThầy ơi cho em hỏi em nộp nhầm file minh chứng rèn luyện có được sửa không ạ?\n\nHoặc:\n[14:23:45] Nguyễn Văn A: Em nộp minh chứng bị lỗi ạ`}
                              className="w-full text-xs p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono bg-white shadow-inner"
                            />
                          </div>

                          {parsedMessages.length > 0 ? (
                            <div className="space-y-2 bg-white p-4 rounded-lg border border-slate-200">
                              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-2 border-b border-slate-100 gap-2">
                                <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                                  <CheckCircle className="w-4 h-4 text-emerald-500 animate-pulse" />
                                  Hệ thống bóc tách thành công {parsedMessages.length} tin nhắn hợp lệ
                                </span>
                                <label className="flex items-center gap-1.5 text-xs text-slate-600 font-medium cursor-pointer">
                                  <input 
                                    type="checkbox" 
                                    checked={clearOnImport} 
                                    onChange={(e) => setClearOnImport(e.target.checked)}
                                    className="rounded border-slate-300 text-blue-600 focus:ring-opacity-40"
                                  />
                                  <span>Xóa lịch sử cũ của nhóm này để ghi đè mới</span>
                                </label>
                              </div>

                              <div className="max-h-[180px] overflow-y-auto border border-slate-100 rounded-lg">
                                <table className="w-full text-left border-collapse text-xs">
                                  <thead>
                                    <tr className="border-b border-slate-200 bg-slate-50 text-[10px] text-slate-500 uppercase font-extrabold">
                                      <th className="p-2 w-1/4">Thành viên Zalo</th>
                                      <th className="p-2 w-1/4">Vai trò rèn luyện</th>
                                      <th className="p-2 w-1/6">Thời gian</th>
                                      <th className="p-2 w-1/3">Nội dung tin nhắn</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {parsedMessages.map((msg, index) => (
                                      <tr key={index} className="border-b border-slate-100 hover:bg-slate-50/50">
                                        <td className="p-2 font-bold text-slate-700 truncate max-w-[120px]" title={msg.senderName}>
                                          {msg.senderName}
                                        </td>
                                        <td className="p-2">
                                          <select
                                            value={msg.senderRole}
                                            onChange={(e) => {
                                              const updated = [...parsedMessages];
                                              updated[index].senderRole = e.target.value;
                                              setParsedMessages(updated);
                                            }}
                                            className="text-[10px] p-1 border border-slate-200 rounded bg-white font-medium"
                                          >
                                            <option value={ZaloMemberRole.ADVISOR}>Cố vấn (CVHT)</option>
                                            <option value={ZaloMemberRole.MONITOR}>Lớp trưởng (BCS)</option>
                                            <option value={ZaloMemberRole.STUDENT}>Sinh viên</option>
                                            <option value={ZaloMemberRole.PARENT}>Phụ huynh</option>
                                          </select>
                                        </td>
                                        <td className="p-2 text-slate-500 font-mono text-[10px]">
                                          {new Date(msg.createdTime).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
                                        </td>
                                        <td className="p-2 text-slate-600 truncate max-w-[150px]" title={msg.content}>
                                          {msg.content}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>

                              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRawTextToParse("");
                                    setParsedMessages([]);
                                  }}
                                  className="px-3 py-1.5 border border-slate-300 text-slate-600 rounded text-xs font-bold hover:bg-slate-50 cursor-pointer"
                                >
                                  Làm lại
                                </button>
                                <button
                                  type="button"
                                  onClick={handleSaveImportedMessages}
                                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded text-xs flex items-center gap-1.5 shadow-sm cursor-pointer"
                                >
                                  <Save className="w-3.5 h-3.5" />
                                  Xác nhận nạp vào CSDL hệ thống
                                </button>
                              </div>
                            </div>
                          ) : (
                            rawTextToParse.trim() && (
                              <div className="p-3 text-xs text-amber-700 bg-amber-50 rounded-lg border border-amber-200 font-medium">
                                ⚠ Chưa nhận dạng được dòng hội thoại hữu ích nào. Vui lòng kiểm tra lại định dạng tin nhắn vừa dán.
                              </div>
                            )
                          )}
                        </div>
                      )}

                      {/* Messages loop panel */}
                      <div className="border border-slate-200 rounded-xl bg-slate-50/50 p-4 min-h-[300px] max-h-[400px] overflow-y-auto space-y-3 font-sans flex flex-col">
                        {messages.map((m) => {
                          const isTeacher = m.senderRole === ZaloMemberRole.ADVISOR || m.senderRole === ZaloMemberRole.TEACHER;
                          return (
                            <div 
                              key={m.id} 
                              className={`flex flex-col max-w-[80%] rounded-lg p-3 text-xs border relative shadow-sm ${
                                isTeacher 
                                  ? "bg-blue-50 border-blue-100 self-end text-slate-800" 
                                  : "bg-white border-slate-200 self-start text-slate-700"
                              }`}
                            >
                              <div className="flex justify-between items-center gap-4 mb-1">
                                <span className="font-extrabold text-slate-900 text-[11px]">{m.senderName}</span>
                                <span className={`text-[9px] font-semibold px-2 py-0.25 rounded-full border ${getRoleColorBadge(m.senderRole)}`}>
                                  {m.senderRole}
                                </span>
                              </div>
                              <div className="whitespace-pre-line text-xs font-sans mt-1">
                                {m.content}
                              </div>
                              <div className="text-[9px] text-slate-400 font-mono mt-1 pt-1 border-t border-slate-100 text-right w-full">
                                {new Date(m.createdTime).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })} - {new Date(m.createdTime).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })}
                              </div>
                            </div>
                          );
                        })}

                        {messages.length === 0 && (
                          <div className="text-center py-12 text-slate-400 my-auto text-xs font-sans">
                            Chưa có dữ liệu tin nhắn rèn luyện được thu thập. Nhấp vào <strong>"Tải hội thoại mẫu ngay"</strong> để nạp demo lịch sử Zalo.
                          </div>
                        )}
                      </div>

                      {/* Send Simulation input */}
                      <form onSubmit={handleSendMessage} className="flex gap-2 items-center bg-white p-3 rounded-xl border border-slate-200">
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-xs text-slate-500 font-medium whitespace-nowrap">Gửi với vai:</span>
                          <select
                            value={senderIdentity}
                            onChange={(e) => setSenderIdentity(e.target.value as ZaloMemberRole)}
                            className="text-xs p-1.5 border border-slate-300 rounded bg-white font-medium"
                          >
                            <option value={ZaloMemberRole.ADVISOR}>Cố vấn học tập (CVHT)</option>
                            <option value={ZaloMemberRole.MONITOR}>Lớp trưởng (BCS)</option>
                            <option value={ZaloMemberRole.STUDENT}>Sinh viên lớp</option>
                            <option value={ZaloMemberRole.PARENT}>Phụ huynh</option>
                          </select>
                        </div>
                        <input
                          type="text"
                          required
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          placeholder="Nhập nội dung tin nhắn giả lập để tương tác..."
                          className="flex-1 text-xs p-2.5 border border-slate-300 rounded bg-white focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="bg-blue-600 text-white rounded-lg p-2.5 hover:bg-blue-700 block shrink-0 cursor-pointer"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </form>
                    </div>
                  )}

                  {/* TAB 2: Members management list */}
                  {currSubTab === "members" && (
                    <div className="space-y-4 animate-fade-in">
                      <div className="flex justify-between items-center">
                        <h3 className="text-xs font-bold text-slate-500 tracking-wider uppercase">Thành viên kết nối trong nhóm Zalo ({members.length})</h3>
                        <button
                          onClick={handleSyncMembers}
                          disabled={isSyncing}
                          className="bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 font-bold px-3 py-1.5 rounded-lg text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                          Đồng bộ đồng loạt sinh viên lớp rèn luyện
                        </button>
                      </div>

                      <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                        <table className="w-full text-left text-xs text-slate-600">
                          <thead className="bg-slate-50 text-slate-700 font-bold text-xs uppercase tracking-wide border-b border-slate-200">
                            <tr>
                              <th className="px-4 py-3">Tên hiển thị Zalo</th>
                              <th className="px-4 py-3">Vai trò tương tác</th>
                              <th className="px-4 py-3">Mã tài khoản hệ thống (Zalo ID)</th>
                              <th className="px-4 py-3">Thời điểm tham gia</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {members.map((m) => (
                              <tr key={m.id} className="hover:bg-slate-50 transition-colors">
                                <td className="px-4 py-3 font-bold text-slate-900 flex items-center gap-2">
                                  <div className="w-7 h-7 bg-slate-100 rounded-full flex items-center justify-center font-bold text-blue-600 border border-slate-200 shadow-inner">
                                    {m.fullName.charAt(0)}
                                  </div>
                                  {m.fullName}
                                </td>
                                <td className="px-4 py-3">
                                  <span className={`inline-block text-[10px] pb-0.5 font-semibold px-2.5 py-0.5 rounded-full border ${getRoleColorBadge(m.role)}`}>
                                    {m.role}
                                  </span>
                                </td>
                                <td className="px-4 py-3 font-mono text-slate-500">{m.zaloUserId}</td>
                                <td className="px-4 py-3 text-slate-500">
                                  {m.joinedAt ? new Date(m.joinedAt).toLocaleDateString("vi-VN") : "Hệ thống tự động"}
                                </td>
                              </tr>
                            ))}

                            {members.length === 0 && (
                              <tr>
                                <td colSpan={4} className="text-center py-12 text-slate-400">
                                  Chưa có danh sách thành viên Zalo. Vui lòng bấm "Đồng bộ thành viên lớp" để tự động kết nối tài khoản.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* TAB 3: Working Session segmented logs with search/edit */}
                  {currSubTab === "logs" && (
                    <div className="space-y-4 animate-fade-in">
                      {/* Search Bar and Print option */}
                      <div className="flex flex-col md:flex-row justify-between gap-3 items-stretch md:items-center bg-slate-50 p-4 rounded-xl border border-slate-200">
                        <div className="relative flex-1">
                          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                          <input
                            type="text"
                            value={logSearchQuery}
                            onChange={(e) => setLogSearchQuery(e.target.value)}
                            placeholder="Tìm kiếm nhật ký công tác (theo chủ đề, nội dung, danh mục...)"
                            className="w-full text-xs p-2.5 pl-9 border border-slate-300 rounded bg-white focus:outline-none focus:border-blue-500"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-500 font-medium whitespace-nowrap">Xuất báo cáo:</span>
                          <select
                            value={reportSemester}
                            onChange={(e) => setReportSemester(e.target.value)}
                            className="text-xs p-2 border border-slate-300 rounded bg-white font-semibold text-slate-700"
                          >
                            <option value="HK2 2025-2026">HK2 2025-2026 (Hiện tại)</option>
                            <option value="Cả Năm Học 2025-2026">Cả Năm Học 2025-2026</option>
                          </select>
                          <button
                            onClick={() => {
                              // Print preview simulation
                              const printWindow = window.open("", "_blank");
                              if (printWindow) {
                                printWindow.document.write(`
                                  <html>
                                    <head>
                                      <title>BÁO CÁO NHẬT KÝ CÔNG TÁC TƯƠNG TÁC ZALO - PDU</title>
                                      <style>
                                        body { font-family: Arial, sans-serif; padding: 30px; line-height: 1.6; }
                                        h1, h2 { text-align: center; margin-bottom: 5px; }
                                        .header-block { font-weight: bold; margin-bottom: 20px; border-bottom: 2px solid #000; padding-bottom: 10px; }
                                        .journal-card { margin-bottom: 30px; padding: 15px; border: 1px solid #ddd; border-left: 5px solid #000; page-break-inside: avoid; }
                                        .meta { color: #555; font-size: 13px; font-weight: normal; margin-bottom: 10px; }
                                        .title { font-size: 16px; font-weight: bold; }
                                        .journal-body { white-space: pre-line; font-size: 14px; background: #fafafa; padding: 10px; }
                                      </style>
                                    </head>
                                    <body>
                                      <h2>TRƯỜNG ĐẠI HỌC PHẠM VĂN ĐỒNG</h2>
                                      <h1>BÁO CÁO NHẬT KÝ CÔNG TÁC CỐ VẤN HỌC TẬP</h1>
                                      <div class="header-block">
                                        Lớp tương tác: ${selectedGroup.groupName} (${selectedGroup.classId})<br/>
                                        Học kỳ báo cáo: ${reportSemester}<br/>
                                        Cố vấn/Giáo viên chủ nhiệm: ${currentUser?.fullName || "Giảng viên PDU"}<br/>
                                        Số lượng phiên đã ghi nhận: ${filteredSessions.length}<br/>
                                        Ngày trích xuất báo cáo: ${new Date().toLocaleDateString("vi-VN")}
                                      </div>
                                      <h3>DANH SÁCH NHẬT KÝ ĐƯỢC AI TRUY XUẤT LƯU TRỮ:</h3>
                                      ${filteredSessions.map(s => `
                                        <div class="journal-card">
                                          <div class="title">Phiên rèn luyện: ${s.topic}</div>
                                          <div class="meta">
                                            Thời gian tương tác: ${new Date(s.startTime).toLocaleString("vi-VN")} - ${new Date(s.endTime).toLocaleString("vi-VN")}<br/>
                                            Phân vùng danh mục: ${s.categories.join(", ")} | Tổng số tin nhắn: ${s.totalMessages} lượt trao đổi
                                          </div>
                                          <div class="journal-body">${s.workJournal || "Chưa có văn bản nhật ký công tác"}</div>
                                        </div>
                                      `).join("")}
                                    </body>
                                  </html>
                                `);
                                printWindow.document.close();
                                printWindow.print();
                              }
                            }}
                            className="bg-slate-900 text-white rounded hover:bg-slate-800 px-3 py-2 text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Xuất Báo Cáo In ấn
                          </button>
                        </div>
                      </div>

                      {/* Sessions segmented results list */}
                      <div className="space-y-4">
                        {filteredSessions.map((s) => {
                          const isEditing = editingSessionId === s.id;
                          return (
                            <div key={s.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
                              {/* Session header */}
                              <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-slate-100 pb-3 gap-2">
                                <div className="space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1">
                                      <Clock className="w-3.5 h-3.5 text-blue-500" />
                                      {new Date(s.startTime).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
                                      <span> - </span>
                                      {new Date(s.endTime).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
                                    </span>
                                    <span className="text-slate-300">|</span>
                                    <span className="text-[11px] font-mono text-slate-500 flex items-center gap-0.5">
                                      <Calendar className="w-3 h-3" />
                                      {new Date(s.startTime).toLocaleDateString("vi-VN")}
                                    </span>
                                    <span className="bg-slate-100 text-slate-700 text-[10px] px-2 py-0.5 rounded font-mono">
                                      {s.durationMinutes} phút tương tác
                                    </span>
                                  </div>
                                  <h4 className="text-xs font-extrabold text-blue-900 mt-1 uppercase tracking-tight">{s.topic}</h4>
                                </div>

                                <div className="flex flex-wrap gap-1">
                                  {s.categories.map((c, idx) => (
                                    <span key={idx} className="bg-amber-50 text-amber-800 border border-amber-200 text-[9px] px-2 py-0.5 rounded font-bold">
                                      {c}
                                    </span>
                                  ))}
                                </div>
                              </div>

                              {/* Description summary */}
                              <div>
                                <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase block mb-1">Mô tả tóm tắt sự kiện</span>
                                <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-2.5 rounded border border-slate-150">
                                  {s.summary}
                                </p>
                              </div>

                              {/* Interaction volume details */}
                              <div className="grid grid-cols-4 gap-2 text-center">
                                <div className="bg-slate-50/50 p-2 rounded border border-slate-100">
                                  <div className="text-[10px] text-slate-400 font-medium">Tổng tin nhắn</div>
                                  <div className="text-xs font-bold text-slate-800 mt-0.5">{s.totalMessages}</div>
                                </div>
                                <div className="bg-blue-50/20 p-2 rounded border border-blue-100/55">
                                  <div className="text-[10px] text-slate-400 font-medium">Cố vấn phản hồi</div>
                                  <div className="text-xs font-bold text-blue-700 mt-0.5">{s.teacherMessages}</div>
                                </div>
                                <div className="bg-emerald-50/20 p-2 rounded border border-emerald-100/55">
                                  <div className="text-[10px] text-slate-400 font-medium">Lớp nhắn tin</div>
                                  <div className="text-xs font-bold text-emerald-700 mt-0.5">{s.studentMessages}</div>
                                </div>
                                <div className="bg-purple-50/20 p-2 rounded border border-purple-100/55">
                                  <div className="text-[10px] text-slate-400 font-medium">Phụ huynh gửi</div>
                                  <div className="text-xs font-bold text-purple-700 mt-0.5">{s.parentMessages}</div>
                                </div>
                              </div>

                              {/* Working log / Journal editor */}
                              <div className="space-y-2 pt-1 border-t border-slate-100">
                                <div className="flex justify-between items-center">
                                  <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase flex items-center gap-1">
                                    <FileText className="w-3.5 h-3.5 text-slate-400" />
                                    Nội dung Nhật ký công tác (Working Log)
                                  </span>
                                  {isEditing ? (
                                    <button
                                      onClick={() => handleSaveWorkingLog(s.id)}
                                      className="flex items-center gap-1 text-[11px] font-semibold text-emerald-600 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100/60 border border-emerald-200 px-2.5 py-1 rounded-md cursor-pointer"
                                    >
                                      <Save className="w-3 h-3" />
                                      Lưu nhật ký
                                    </button>
                                  ) : (
                                    <button
                                      onClick={() => setEditingSessionId(s.id)}
                                      className="flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100/60 border border-blue-200 px-2.5 py-1 rounded-md cursor-pointer"
                                    >
                                      <Edit2 className="w-3 h-3" />
                                      Sửa nhật ký rèn luyện
                                    </button>
                                  )}
                                </div>

                                {isEditing ? (
                                  <textarea
                                    value={editedLogs[s.id]}
                                    onChange={(e) => setEditedLogs({ ...editedLogs, [s.id]: e.target.value })}
                                    rows={8}
                                    className="w-full text-xs font-mono p-3 bg-slate-900 text-slate-100 rounded-lg shadow-inner focus:outline-none focus:border-slate-800 border"
                                  />
                                ) : (
                                  <div className="bg-slate-50/70 p-4 rounded-lg border border-slate-150 font-mono text-xs whitespace-pre-wrap leading-relaxed text-slate-800">
                                    {s.workJournal || "Chưa có nội dung nhật ký được sinh tự động."}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}

                        {filteredSessions.length === 0 && (
                          <div className="text-center py-12 text-slate-400 text-xs font-sans">
                            <ShieldAlert className="w-10 h-10 text-slate-300 mx-auto mb-2 block" />
                            Chưa tìm thấy nhật ký công tác rèn luyện tương thích. Bấm nút <strong>"Giải thuật & Sinh Nhật ký (AI)"</strong> phía trên để chia phiên từ tin nhắn nhóm Zalo lớp.
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 4: Visual Analytics diagrams of interactions */}
                  {currSubTab === "analytics" && (
                    <div className="space-y-6 animate-fade-in">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold text-slate-500 tracking-wider uppercase">Thống kê mức độ tương tác & kết cấu nhóm Zalo</h3>
                        <span className="text-[10px] text-slate-400">Cập nhật: Mới nhất theo thời gian thực</span>
                      </div>

                      {stats ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          {/* Card 1: Recharts Category distribution */}
                          <div className="bg-white p-4 rounded-xl border border-slate-200">
                            <span className="text-[10px] font-bold text-slate-400 uppercase block mb-3 text-center">Phân kết cấu danh mục hoạt động rèn luyện</span>
                            <div className="h-[240px] w-full flex items-center justify-center">
                              {stats.categoryDistribution && stats.categoryDistribution.length > 0 ? (
                                <ResponsiveContainer width="100%" height="100%">
                                  <PieChart>
                                    <Pie
                                      data={stats.categoryDistribution}
                                      cx="50%"
                                      cy="50%"
                                      innerRadius={60}
                                      outerRadius={80}
                                      paddingAngle={2}
                                      dataKey="count"
                                    >
                                      {stats.categoryDistribution.map((entry: any, index: number) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                      ))}
                                    </Pie>
                                    <Tooltip />
                                    <Legend formatter={(value, entry: any) => <span className="text-xs text-slate-700 font-sans">{value}</span>} />
                                  </PieChart>
                                </ResponsiveContainer>
                              ) : (
                                <span className="text-xs text-slate-400 font-sans">Chưa có đủ phân tách danh mục làm việc từ AI.</span>
                              )}
                            </div>
                          </div>

                          {/* Card 2: Recharts Message Sender Role distribution */}
                          <div className="bg-white p-4 rounded-xl border border-slate-200">
                            <span className="text-[10px] font-bold text-slate-400 uppercase block mb-3 text-center">Tỷ lệ đóng góp tin nhắn theo vai trò rèn luyện</span>
                            <div className="h-[240px] w-full flex items-center justify-center">
                              {stats.roleDistribution ? (
                                <ResponsiveContainer width="100%" height="100%">
                                  <BarChart
                                    data={[
                                      { name: "Cố vấn/Giảng viên", count: stats.roleDistribution.TEACHER_ADVISOR, fill: "#3B82F6" },
                                      { name: "Lớp trưởng (BCS)", count: stats.roleDistribution.MONITOR, fill: "#10B981" },
                                      { name: "Sinh viên", count: stats.roleDistribution.STUDENT, fill: "#6B7280" },
                                      { name: "Phụ huynh", count: stats.roleDistribution.PARENT, fill: "#8B5CF6" }
                                    ]}
                                    margin={{ top: 20, right: 10, left: -20, bottom: 5 }}
                                  >
                                    <CartesianGrid strokeDasharray="3 3" />
                                    <XAxis dataKey="name" tick={{ fontSize: 9 }} />
                                    <YAxis tick={{ fontSize: 9 }} />
                                    <Tooltip />
                                    <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                                      {
                                        [
                                          { fill: "#3B82F6" },
                                          { fill: "#10B981" },
                                          { fill: "#6B7280" },
                                          { fill: "#8B5CF6" }
                                        ].map((entry, index) => (
                                          <Cell key={`cell-${index}`} fill={entry.fill} />
                                        ))
                                      }
                                    </Bar>
                                  </BarChart>
                                </ResponsiveContainer>
                              ) : (
                                <span className="text-xs text-slate-400 font-sans">Không tồn tại đủ dữ liệu hoạt động thống kê.</span>
                              )}
                            </div>
                          </div>

                          {/* Card 3: Daily Activity flow */}
                          <div className="bg-white p-4 rounded-xl border border-slate-200 md:col-span-2">
                            <span className="text-[10px] font-bold text-slate-400 uppercase block mb-3 text-center">Hoạt động lớp học theo ngày giao dịch</span>
                            <div className="h-[200px] w-full">
                              {stats.dailyStats && stats.dailyStats.length > 0 ? (
                                <ResponsiveContainer width="100%" height="100%">
                                  <BarChart
                                    data={stats.dailyStats}
                                    margin={{ top: 10, right: 10, left: -20, bottom: 5 }}
                                  >
                                    <CartesianGrid strokeDasharray="3 3" />
                                    <XAxis dataKey="date" tick={{ fontSize: 9 }} />
                                    <YAxis tick={{ fontSize: 9 }} />
                                    <Tooltip />
                                    <Legend />
                                    <Bar name="Tổng số tin nhắn" dataKey="messagesCount" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                                    <Bar name="Số phiên sinh nhật ký" dataKey="sessionsCount" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                                  </BarChart>
                                </ResponsiveContainer>
                              ) : (
                                <span className="text-xs text-slate-400 font-sans block text-center min-h-[150px] pt-12">Không có thống kê phân nhóm theo ngày.</span>
                              )}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-12 text-slate-400 text-xs">
                          Chưa thể kết xuất đồ thị thống kê phân nhóm. Hãy sinh Hội thoại rèn luyện trước.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-12 text-center min-h-[500px] flex flex-col justify-center items-center gap-4">
              <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center border border-blue-100 shadow-inner">
                <MessageSquare className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-md font-bold text-slate-900">Quản lý tương tác Zalo & Nhật ký công tác</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
                  Quý Thầy/Cô cố vấn học tập vui lòng nhấp chọn một nhóm Zalo trong menu bên trái học tập, hoặc bấm <strong>"Thiết lập Nhóm Zalo"</strong> để liên kết nhóm Zalo quản lý mới của lớp mình.
                </p>
                <button
                  onClick={() => setShowCreateForm(true)}
                  className="mt-4 px-4 py-2 bg-blue-600 text-white hover:bg-blue-700 text-xs font-bold rounded-lg shadow-sm border border-blue-500 cursor-pointer"
                >
                  Kết nối Nhóm Zalo lớp học của bạn ngay
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
