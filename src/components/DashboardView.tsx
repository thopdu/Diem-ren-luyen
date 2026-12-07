/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo } from "react";
import { 
  Users, 
  FileText, 
  Clock, 
  CheckCircle, 
  AlertCircle, 
  TrendingUp,
  Award,
  BookOpen
} from "lucide-react";
import { 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  LineChart, 
  Line 
} from "recharts";
import { User, Evaluation, Semester, Role, EvaluationStatus, Class } from "../types";

interface DashboardViewProps {
  currentUser: User | null;
  evaluations: Evaluation[];
  semesters: Semester[];
  users: User[];
  classes: Class[];
  systemConfig: any;
}

export default function DashboardView({
  currentUser,
  evaluations,
  semesters,
  users,
  classes,
  systemConfig
}: DashboardViewProps) {
  
  const currentSemester = useMemo(() => {
    return semesters.find(s => s.status === "EVALUATING") || semesters[0];
  }, [semesters]);

  // Compute stats based on the active semester
  const stats = useMemo(() => {
    const activeEvals = evaluations.filter(e => e.semesterId === currentSemester?.id);
    
    // Narrow down scope if non-admin roles
    let scopeEvals = activeEvals;
    let totalStudentsCount = users.filter(u => u.role === Role.STUDENT || u.role === Role.MONITOR).length;

    if (currentUser?.role === Role.ADVISOR) {
      const advisorClasses = classes.filter(c => c.advisorId === currentUser.id);
      const advisorClassIds = advisorClasses.map(c => c.id);
      scopeEvals = activeEvals.filter(e => advisorClassIds.includes(e.classId));
      totalStudentsCount = users.filter(u => 
        (u.role === Role.STUDENT || u.role === Role.MONITOR) && 
        u.classId && 
        advisorClassIds.includes(u.classId)
      ).length;
    } else if (currentUser?.role === Role.MONITOR) {
      scopeEvals = activeEvals.filter(e => e.classId === currentUser.classId);
      totalStudentsCount = users.filter(u => (u.role === Role.STUDENT || u.role === Role.MONITOR) && u.classId === currentUser.classId).length;
    } else if (currentUser?.role === Role.STUDENT) {
      scopeEvals = activeEvals.filter(e => e.studentId === currentUser.id);
      totalStudentsCount = 1;
    }

    const totalCount = scopeEvals.length;
    const evaluatedCount = scopeEvals.filter(e => e.status !== EvaluationStatus.NOT_STARTED).length;
    const unEvaluatedCount = totalCount - evaluatedCount;
    const pendingCount = scopeEvals.filter(e => e.status === EvaluationStatus.STUDENT_SUBMITTED || e.status === EvaluationStatus.CLASS_SUBMITTED).length;
    const approvedCount = scopeEvals.filter(e => e.status === EvaluationStatus.ADVISOR_APPROVED || e.status === EvaluationStatus.FACULTY_APPROVED).length;

    // Numerical stats
    const scores = scopeEvals
      .filter(e => e.status !== EvaluationStatus.NOT_STARTED)
      .map(e => {
        if (e.status === EvaluationStatus.ADVISOR_APPROVED || e.status === EvaluationStatus.FACULTY_APPROVED) {
          return e.totalAdvisorScore;
        }
        return e.status === EvaluationStatus.CLASS_SUBMITTED ? e.totalClassScore : e.totalStudentScore;
      });

    const averageScore = scores.length > 0 ? (scores.reduce((sum, score) => sum + score, 0) / scores.length) : 0;
    const maxScore = scores.length > 0 ? Math.max(...scores) : 0;
    const minScore = scores.length > 0 ? Math.min(...scores) : 0;

    return {
      totalStudentsCount,
      totalCount,
      evaluatedCount,
      unEvaluatedCount,
      approvedCount,
      pendingCount,
      averageScore,
      maxScore,
      minScore,
      scopeEvals
    };
  }, [evaluations, currentSemester, users, currentUser]);

  // Ranking data generation (Pie Chart)
  const rankingChartData = useMemo(() => {
    const dist: Record<string, number> = {
      "Xuất sắc": 0,
      "Tốt": 0,
      "Khá": 0,
      "Trung bình": 0,
      "Yếu": 0,
      "Kém": 0,
    };

    stats.scopeEvals.forEach(e => {
      if (e.status !== EvaluationStatus.NOT_STARTED) {
        dist[e.ranking] = (dist[e.ranking] || 0) + 1;
      }
    });

    return Object.entries(dist).map(([name, value]) => ({ name, value })).filter(item => item.value > 0);
  }, [stats.scopeEvals]);

  // Colors aligned with primary preferences: Primary Blue (#2563EB), Success Green (#16A34A), Warning Amber (#F59E0B), Danger Red (#DC2626)
  const RANKING_COLORS: Record<string, string> = {
    "Xuất sắc": "#2563EB", // Primary Blue
    "Tốt": "#16A34A",       // Success Green
    "Khá": "#F59E0B",       // Warning Amber
    "Trung bình": "#D97706",
    "Yếu": "#DC2626",       // Danger Red
    "Kém": "#7F1D1D",
  };

  // Score distribution frequency groupings (Bar Chart)
  const scoreDistributionData = useMemo(() => {
    const brackets = [
      { name: "35 dưới", count: 0 },
      { name: "35 - 49", count: 0 },
      { name: "50 - 64", count: 0 },
      { name: "65 - 79", count: 0 },
      { name: "80 - 89", count: 0 },
      { name: "90 - 100", count: 0 }
    ];

    stats.scopeEvals.forEach(e => {
      if (e.status === EvaluationStatus.NOT_STARTED) return;
      
      const score = e.status === EvaluationStatus.ADVISOR_APPROVED || e.status === EvaluationStatus.FACULTY_APPROVED
        ? e.totalAdvisorScore
        : (e.status === EvaluationStatus.CLASS_SUBMITTED ? e.totalClassScore : e.totalStudentScore);

      if (score < 35) brackets[0].count++;
      else if (score < 50) brackets[1].count++;
      else if (score < 65) brackets[2].count++;
      else if (score < 80) brackets[3].count++;
      else if (score < 90) brackets[4].count++;
      else brackets[5].count++;
    });

    return brackets;
  }, [stats.scopeEvals]);

  // Line Chart: Multi-semester class average score comparison
  const semesterComparisonData = useMemo(() => {
    const comparison: Record<string, { total: number, count: number }> = {};
    
    evaluations.forEach(e => {
      // Filter student scope
      if (currentUser?.role === Role.STUDENT && e.studentId !== currentUser.id) return;
      if (currentUser?.role === Role.MONITOR && e.classId !== currentUser.classId) return;

      if (e.status === EvaluationStatus.NOT_STARTED) return;

      const score = e.status === EvaluationStatus.ADVISOR_APPROVED || e.status === EvaluationStatus.FACULTY_APPROVED
        ? e.totalAdvisorScore 
        : (e.status === EvaluationStatus.CLASS_SUBMITTED ? e.totalClassScore : e.totalStudentScore);

      const semName = semesters.find(s => s.id === e.semesterId)?.name || e.semesterId;
      
      if (!comparison[semName]) {
        comparison[semName] = { total: 0, count: 0 };
      }
      comparison[semName].total += score;
      comparison[semName].count += 1;
    });

    return Object.entries(comparison).map(([sem, obj]) => ({
      semester: sem,
      avgScore: Math.round((obj.total / obj.count) * 10) / 10
    }));
  }, [evaluations, semesters, currentUser]);

  return (
    <div id="advisor-analytics-dashboard" className="space-y-6">
      
      {/* Welcome & Semester Banner */}
      <div className="bg-gradient-to-r from-blue-700 to-indigo-800 dark:from-zinc-900 dark:to-zinc-800 text-white rounded-xl p-6 shadow-md shadow-blue-500/5 relative overflow-hidden">
        <div className="relative z-10 space-y-2">
          <span className="text-xs font-mono font-bold uppercase tracking-widest text-blue-200 bg-blue-600/30 dark:bg-zinc-800 px-3 py-1 rounded-full border border-blue-400/20">
            {currentSemester?.name || "HỌC KỲ HIỆN TẠI"}
          </span>
          <h1 className="text-2xl font-bold tracking-tight">Xin chào, {currentUser?.fullName}!</h1>
          <p className="text-sm text-blue-100 max-w-2xl">
            {currentUser?.role === Role.STUDENT 
              ? "Chào mừng bạn đến với trang tự đánh giá kết quả rèn luyện. Vui lòng hoàn thành tự chấm điểm và nộp minh chứng đúng thời hạn."
              : "Hệ thống tổng hợp và phân tích dữ liệu rèn luyện sinh viên. Xem thống kê xếp loại chi tiết bên dưới."
            }
          </p>
        </div>
        <div className="absolute right-0 bottom-0 opacity-10 pointer-events-none transform translate-y-4">
          <BookOpen className="w-56 h-56" />
        </div>
      </div>

      {/* Grid of Core Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Students box */}
        <div className="bg-white dark:bg-zinc-900 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-zinc-850 flex items-center gap-4">
          <div className="p-3 bg-blue-100 text-blue-600 dark:bg-blue-950/20 dark:text-blue-400 rounded-lg">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs font-medium text-gray-500 dark:text-zinc-400">Tổng sinh viên</span>
            <div className="text-xl font-bold text-gray-800 dark:text-zinc-100 font-mono mt-0.5">{stats.totalStudentsCount}</div>
          </div>
        </div>

        {/* Evaluated count box */}
        <div className="bg-white dark:bg-zinc-900 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-zinc-850 flex items-center gap-4">
          <div className="p-3 bg-emerald-100 text-emerald-600 dark:bg-emerald-950/20 dark:text-emerald-400 rounded-lg">
            <CheckCircle className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs font-medium text-gray-500 dark:text-zinc-400">Đã chấm điểm</span>
            <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 font-mono mt-0.5">
              {stats.evaluatedCount} <span className="text-xs text-gray-400 font-normal">({stats.totalCount > 0 ? Math.round((stats.evaluatedCount / stats.totalCount) * 100) : 0}%)</span>
            </div>
          </div>
        </div>

        {/* Pending approvals block */}
        <div className="bg-white dark:bg-zinc-900 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-zinc-850 flex items-center gap-4">
          <div className="p-3 bg-amber-100 text-amber-600 dark:bg-amber-950/20 dark:text-amber-400 rounded-lg">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs font-medium text-gray-500 dark:text-zinc-400">Yêu cầu chờ duyệt</span>
            <div className="text-xl font-bold text-amber-500 dark:text-amber-400 font-mono mt-0.5">{stats.pendingCount}</div>
          </div>
        </div>

        {/* Finished lock block */}
        <div className="bg-white dark:bg-zinc-900 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-zinc-850 flex items-center gap-4">
          <div className="p-3 bg-purple-100 text-purple-600 dark:bg-purple-950/20 dark:text-purple-400 rounded-lg">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs font-medium text-gray-500 dark:text-zinc-400">Đã hoàn thành duyệt</span>
            <div className="text-xl font-bold text-purple-600 dark:text-purple-400 font-mono mt-0.5">{stats.approvedCount}</div>
          </div>
        </div>
      </div>

      {/* Class Statistics scores block */}
      {currentUser?.role !== Role.STUDENT && (
        <div className="bg-white dark:bg-zinc-900 p-6 rounded-xl shadow-sm border border-gray-100 dark:border-zinc-850">
          <h3 className="text-sm font-bold text-gray-800 dark:text-zinc-100 mb-4 uppercase tracking-wider flex items-center gap-1.5 border-b border-gray-50 dark:border-zinc-800 pb-2">
            <TrendingUp className="w-4 h-4 text-emerald-500" />
            CHỈ SỐ ĐIỂM RÈN LUYỆN LỚP HỌC
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-center">
            <div className="p-4 rounded-lg bg-gray-50/50 dark:bg-zinc-800/40">
              <span className="text-xs text-gray-400 font-medium">ĐIỂM TRUNG BÌNH CHUNG (GPA-RL)</span>
              <div className="text-3xl font-extrabold text-blue-600 dark:text-blue-400 font-mono mt-2">{stats.averageScore.toFixed(1)} <span className="text-sm font-normal text-gray-400">đ</span></div>
              <p className="text-[10px] text-gray-400 mt-1">Tính trên tất cả sinh viên đã nộp phiếu</p>
            </div>
            <div className="p-4 rounded-lg bg-gray-50/50 dark:bg-zinc-800/40">
              <span className="text-xs text-gray-400 font-medium font-semibold text-emerald-650">THÀNH TÍCH CAO NHẤT</span>
              <div className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono mt-2">{stats.maxScore} <span className="text-sm font-normal text-gray-400">đ</span></div>
              <p className="text-[10px] text-gray-400 mt-1">Ghi nhận xếp hạng Xuất sắc/Tốt</p>
            </div>
            <div className="p-4 rounded-lg bg-gray-50/50 dark:bg-zinc-800/40">
              <span className="text-xs text-gray-400 font-medium font-semibold text-red-650">KẾT QUẢ THẤP NHẤT</span>
              <div className="text-3xl font-extrabold text-red-500 dark:text-red-400 font-mono mt-2">{stats.minScore} <span className="text-sm font-normal text-gray-400">đ</span></div>
              <p className="text-[10px] text-gray-400 mt-1">Cần tăng cường hỗ trợ học sinh yếu kém</p>
            </div>
          </div>
        </div>
      )}

      {/* Analytics Charts section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Pie chart representing rating distributions */}
        <div className="bg-white dark:bg-zinc-900 p-5 rounded-xl shadow-sm border border-gray-100 dark:border-zinc-850 flex flex-col h-96">
          <div className="mb-2">
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest">Phân bố Xếp loại</h4>
            <h3 className="text-sm font-bold text-gray-800 dark:text-zinc-100 mt-0.5">Biểu đồ tỷ lệ Xếp loại rèn luyện</h3>
          </div>

          <div className="flex-1 min-h-[250px] w-full relative">
            {rankingChartData.length === 0 ? (
              <div className="absolute inset-0 flex items-center justify-center text-xs text-gray-400">Chưa có dữ liệu đánh giá học kỳ này.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                <PieChart>
                  <Pie
                    data={rankingChartData}
                    cx="50%"
                    cy="45%"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {rankingChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={RANKING_COLORS[entry.name] || "#CBD5E1"} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ fontSize: "11px", borderRadius: "8px" }} 
                    formatter={(val) => [`${val} sinh viên`, "Xếp loại"]}
                  />
                  <Legend 
                    layout="horizontal" 
                    verticalAlign="bottom" 
                    align="center"
                    iconSize={8}
                    wrapperStyle={{ fontSize: "10px", marginTop: "10px" }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Bar chart representing score histogram brackets */}
        <div className="bg-white dark:bg-zinc-900 p-5 rounded-xl shadow-sm border border-gray-100 dark:border-zinc-850 flex flex-col h-96 lg:col-span-2">
          <div>
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest">Thống kê Phân bổ điểm</h4>
            <h3 className="text-sm font-bold text-gray-800 dark:text-zinc-100 mt-0.5">Biểu đồ số lượng sinh viên theo thang điểm rèn luyện</h3>
          </div>

          <div className="flex-1 min-h-[250px] w-full mt-4 relative">
            {scoreDistributionData.every(x => x.count === 0) ? (
              <div className="h-full flex items-center justify-center text-xs text-gray-400">Chưa có thang điểm tự chấm nào được gửi.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                <BarChart data={scoreDistributionData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="name" tickStyle={{ fontSize: "10px" }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tickStyle={{ fontSize: "10px" }} axisLine={false} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ fontSize: "11px", borderRadius: "8px" }}
                    formatter={(val) => [`${val} sinh viên`, "Số lượng"]}
                  />
                  <Bar dataKey="count" fill="#2563EB" radius={[4, 4, 0, 0]} name="Sinh viên">
                    {scoreDistributionData.map((entry, index) => {
                      // Colorize bars based on average criteria
                      const colors = ["#DC2626", "#F59E0B", "#F59E0B", "#16A34A", "#2563EB", "#4F46E5"];
                      return <Cell key={`cell-${index}`} fill={colors[index]} />;
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Line Chart: Multi semester scores comparisons row */}
      <div className="bg-white dark:bg-zinc-900 p-5 rounded-xl shadow-sm border border-gray-100 dark:border-zinc-850 flex flex-col h-80">
        <div>
          <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest">So sánh học kỳ</h4>
          <h3 className="text-sm font-bold text-gray-800 dark:text-zinc-100 mt-0.5">Xu hướng biến động Điểm rèn luyện của sinh viên qua các học kỳ</h3>
        </div>

        <div className="flex-1 min-h-[200px] w-full mt-4 relative">
          {semesterComparisonData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-gray-400">Chưa có kết quả lịch sử lưu trữ.</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
              <LineChart data={semesterComparisonData} margin={{ top: 10, right: 30, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="semester" tickStyle={{ fontSize: "10px" }} axisLine={false} tickLine={false} />
                <YAxis tickStyle={{ fontSize: "10px" }} tickCount={6} axisLine={false} tickLine={false} />
                <Tooltip 
                  contentStyle={{ fontSize: "11px", borderRadius: "8px" }}
                  formatter={(val) => [`${val} điểm`, "Điểm trung bình"]}
                />
                <Legend iconSize={8} wrapperStyle={{ fontSize: "10px" }} />
                <Line 
                  type="monotone" 
                  dataKey="avgScore" 
                  stroke="#2563EB" 
                  strokeWidth={2.5} 
                  activeDot={{ r: 6 }} 
                  name="Điểm rèn luyện TB" 
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

    </div>
  );
}
export { DashboardView };
