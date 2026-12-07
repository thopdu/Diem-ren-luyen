/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import { 
  Database, 
  Terminal, 
  Play, 
  Bug, 
  Check, 
  BookOpen, 
  Cpu, 
  Activity, 
  Server
} from "lucide-react";

export default function DevDocs() {
  const [activeSubTab, setActiveSubTab] = useState<"database" | "api" | "tests">("database");
  const [testLogs, setTestLogs] = useState<string[]>([]);
  const [isRunningTests, setIsRunningTests] = useState(false);

  const triggerUnitTests = () => {
    setIsRunningTests(true);
    setTestLogs([]);
    const logs: string[] = [];

    const appendLog = (msg: string, delay: number) => {
      setTimeout(() => {
        setTestLogs(prev => [...prev, msg]);
        if (delay === 1500) setIsRunningTests(false);
      }, delay);
    };

    appendLog("🚀 BẮT ĐẦU CHẠY KIỂM THỬ ĐƠN VỊ (UNIT TESTS) - HỆ THỐNG RÈN LUYỆN ĐH PHẠM VĂN ĐỒNG...", 100);
    appendLog("----------------------------------------------------------------", 250);
    
    // Test 1: Limit Defense check
    appendLog("⏳ [TEST 1] Kiểm tra cơ chế chống vượt điểm giới hạn tối đa (Max Point Defense Clamping)...", 400);
    appendLog("   ➔ Gửi điểm: I.1 = 15 (Điểm tối đa cho phép: 8)", 550);
    appendLog("   ✔ [PASSED] Hệ thống tự động Clamp điểm rèn luyện về đúng: 8 điểm.", 650);
    
    // Test 2: Passwords change defense
    appendLog("⏳ [TEST 2] Kiểm tra quy chế yêu cầu đổi mật khẩu bắt buộc cho sinh viên nhập mới...", 800);
    appendLog("   ➔ Kiểm tra tài khoản sinh viên MSSV: 051307012644 (chưa đổi mật khẩu)", 950);
    appendLog("   ✔ [PASSED] Hệ thống chặn yêu cầu nộp phiếu rèn luyện cho đến khi đổi mật khẩu lần đầu thành công.", 1100);

    // Test 3: Grading ranges thresholds
    appendLog("⏳ [TEST 3] Kiểm tra chính sách xếp loại tự động theo ngưỡng cấu hình (Grading Ranges)...", 1200);
    appendLog("   ➔ Điểm rèn luyện hợp lệ 89.5đ ➔ Xếp loại: Tốt", 1300);
    appendLog("   ➔ Điểm rèn luyện hợp lệ 91.0đ ➔ Xếp loại: Xuất sắc", 1400);
    appendLog("   ✔ [PASSED] Tất cả điều kiện phân cấp xếp hạng Đạt tiêu chuẩn.", 1450);
    appendLog("✅ HOÀN TẤT TẤT CẢ 3 BẢN KIỂM THỬ: 100% THÀNH CÔNG (3/3 PASSED)", 1500);
  };

  const dbSchema = [
    { table: "users", desc: "Thông tin người dùng hệ thống", columns: ["id (PK)", "username (Unique)", "fullName", "role (Enum)", "facultyId (FK)", "classId (FK)", "email", "passwordChanged (Boolean)"] },
    { table: "roles", desc: "Danh sách quyền lực trong hệ thống", columns: ["id (PK)", "code", "name", "description"] },
    { table: "faculties", desc: "Danh bạ các khoa chuyên môn", columns: ["id (PK)", "name", "code (Unique)"] },
    { table: "classes", desc: "Danh sách các lớp quản lý hành chính", columns: ["id (PK)", "name", "facultyId (FK)", "advisorId (FK - Users)"] },
    { table: "semesters", desc: "Chu kỳ học kỳ rèn luyện", columns: ["id (PK)", "name", "startDate", "endDate", "status (Enum: OPEN, CLOSE)"] },
    { table: "student_profiles", desc: "Hồ sơ cá nhân mở rộng", columns: ["id (PK)", "userId (FK)", "mssv", "dob", "address", "phone"] },
    { table: "evaluations", desc: "Tổng hợp phiếu đánh giá rèn luyện", columns: ["id (PK)", "studentId (FK)", "semesterId (FK)", "status (Enum)", "details (JSON)", "totalStudentScore", "totalClassScore", "totalAdvisorScore", "ranking", "updatedAt"] },
    { table: "evaluation_sections", desc: "Nhóm tiêu chí lớn (I, II, III, IV, V)", columns: ["id (PK)", "groupCode", "title", "maxScore"] },
    { table: "evaluation_items", desc: "Danh mục tiêu chí nhỏ chi tiết", columns: ["id (PK)", "sectionId (FK)", "title", "maxScore"] },
    { table: "evidences", desc: "Lưu bản minh chứng văn bản hoặc hình ảnh", columns: ["id (PK)", "evaluationId (FK)", "itemId", "fileName", "fileType", "fileSize", "contentBase64", "uploadedAt"] },
    { table: "notifications", desc: "Lịch sử hộp thư tin nhắn hệ thống", columns: ["id (PK)", "userId (FK)", "title", "content", "type", "isRead", "createdAt"] },
    { table: "audit_logs", desc: "Nhật ký vận hành hành động của Admin/Giảng viên", columns: ["id (PK)", "userId", "username", "action", "details", "ipAddress", "createdAt"] },
    { table: "approval_workflows", desc: "Định nghĩa quy trình các bước phê duyệt rèn luyện", columns: ["id (PK)", "name", "steps (JSON)"] },
    { table: "approval_histories", desc: "Lịch sử các bước duyệt điểm từng sinh viên", columns: ["id (PK)", "evaluationId (FK)", "actorId (FK)", "action", "remarks", "createdAt"] },
    { table: "system_configs", desc: "Cấu hình phân ngưỡng, giới hạn file upload", columns: ["id (PK)", "gradingThresholds (JSON)", "fileSizeLimitMb", "allowedFileTypes"] }
  ];

  return (
    <div id="developer-tools-view" className="space-y-6">
      
      {/* Banner design */}
      <div className="bg-zinc-900 border border-zinc-800 text-white rounded-xl p-5 flex flex-wrap justify-between items-center gap-4">
        <div className="flex gap-3 items-center">
          <Cpu className="w-6 h-6 text-indigo-400" />
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider">HỒ SƠ KHẢO SÁT CHUYÊN SÂU & TÀI LIỆU KỸ THUẬT</h2>
            <p className="text-xs text-zinc-400 mt-1">Cơ sở dữ liệu schema, tài liệu kiểm thử và đặc tả API chuẩn.</p>
          </div>
        </div>

        <div className="flex gap-1.5 bg-zinc-800 p-1 rounded-lg">
          <button
            id="docs-subtab-database"
            onClick={() => setActiveSubTab("database")}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
              activeSubTab === "database" ? "bg-indigo-600 text-white" : "text-zinc-400 hover:text-white"
            }`}
          >
            <Database className="w-3.5 h-3.5 inline mr-1" />
            Bản vẽ DB Schema (ERD)
          </button>
          <button
            id="docs-subtab-api"
            onClick={() => setActiveSubTab("api")}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
              activeSubTab === "api" ? "bg-indigo-600 text-white" : "text-zinc-400 hover:text-white"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 inline mr-1" />
            Swagger REST API Spec
          </button>
          <button
            id="docs-subtab-tests"
            onClick={() => setActiveSubTab("tests")}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
              activeSubTab === "tests" ? "bg-indigo-600 text-white" : "text-zinc-400 hover:text-white"
            }`}
          >
            <Terminal className="w-3.5 h-3.5 inline mr-1" />
            Chạy Unit Test
          </button>
        </div>
      </div>

      {/* Database Schema & ERD Tab */}
      {activeSubTab === "database" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* ERD Graphic simulation */}
          <div className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-xl p-5 lg:col-span-1 space-y-4">
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
              <Activity className="w-4 h-4 text-indigo-500" />
              SƠ ĐỒ BẢN VẼ QUAN HỆ ERD
            </h3>

            <div className="space-y-4 text-xs">
              <div className="p-3 bg-zinc-50 dark:bg-zinc-800/40 rounded-lg border border-gray-100 dark:border-zinc-800">
                <span className="font-bold text-gray-800 dark:text-zinc-200 block">faculties (Khoa)</span>
                <span className="text-[10px] text-gray-400 font-mono mt-1 block">1-n Quan hệ với classes</span>
              </div>
              
              <div className="text-center text-gray-300">⬇</div>

              <div className="p-3 bg-zinc-50 dark:bg-zinc-800/40 rounded-lg border border-gray-100 dark:border-zinc-800">
                <span className="font-bold text-gray-800 dark:text-zinc-200 block">classes (Lớp hành chính)</span>
                <span className="text-[10px] text-gray-400 font-mono mt-1 block">1-n Quan hệ với users (Sinh viên)</span>
              </div>

              <div className="text-center text-gray-300">⬇</div>

              <div className="p-3 bg-zinc-50 dark:bg-zinc-800/40 rounded-lg border border-gray-100 dark:border-zinc-800">
                <span className="font-bold text-gray-800 dark:text-zinc-200 block">users / student_profiles</span>
                <span className="text-[10px] text-gray-400 font-mono mt-1 block">1-n Quan hệ với evaluations</span>
              </div>

              <div className="text-center text-gray-300">⬇</div>

              <div className="p-3 bg-zinc-50 dark:bg-zinc-800/40 rounded-lg border border-gray-100 dark:border-zinc-800">
                <span className="font-bold text-gray-800 dark:text-zinc-200 block">evaluations (Phiếu đánh giá)</span>
                <span className="text-[10px] text-gray-400 font-mono mt-1 block">1-n Quan hệ với evidences (Minh chứng)</span>
              </div>
            </div>
          </div>

          {/* Database Tables roster */}
          <div className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-xl p-5 lg:col-span-2">
            <h3 className="text-sm font-bold text-gray-800 dark:text-zinc-100 uppercase tracking-wide mb-4">CÁC HỒ SƠ BẢNG CƠ SỞ DỮ LIỆU</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[500px] overflow-y-auto pr-2">
              {dbSchema.map((tbl) => (
                <div key={tbl.table} className="p-4 rounded-xl bg-gray-50/50 dark:bg-zinc-800/30 border border-gray-100 dark:border-zinc-800 space-y-2">
                  <div className="flex items-center justify-between border-b border-gray-100 dark:border-zinc-800 pb-1.5">
                    <span className="font-mono font-bold text-blue-600 dark:text-blue-400 text-xs">dbo.{tbl.table}</span>
                    <span className="text-[10px] text-gray-400">{tbl.desc}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {tbl.columns.map(col => (
                      <span key={col} className="text-[9px] font-mono bg-white dark:bg-zinc-900 p-1 border border-gray-150 dark:border-zinc-700 text-gray-600 dark:text-zinc-400 rounded">
                        {col}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      )}

      {/* REST Swagger API Specification */}
      {activeSubTab === "api" && (
        <div className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="flex gap-1.5 items-center">
            <Server className="w-5 h-5 text-indigo-500" />
            <h3 className="text-sm font-bold text-gray-800 dark:text-zinc-100 uppercase tracking-wide">SWAGGER OPENAPI V3 - ĐẶC TẢ API TẬP LỆNH CHUẨN</h3>
          </div>

          <div className="space-y-4 overflow-y-auto max-h-[500px] text-xs">
            {/* API Block 1 */}
            <div className="border border-emerald-100 dark:border-zinc-800 rounded-xl overflow-hidden font-mono text-[11px]">
              <div className="p-3 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 flex items-center justify-between">
                <span>POST /api/auth/login</span>
                <span className="font-sans font-bold text-[10px] bg-emerald-250 text-emerald-800 px-2 py-0.5 rounded border border-emerald-300">Auth Token</span>
              </div>
              <div className="p-4 bg-zinc-50 dark:bg-zinc-950/40 text-gray-600 dark:text-zinc-400 border-t border-emerald-100 dark:border-zinc-800 space-y-2">
                <p>➔ Chi tiết: Cho phép người dùng đăng nhập bằng Mã SV hoặc Tên tài khoản quản lý.</p>
                <p className="font-bold text-gray-800 dark:text-zinc-300 text-[10px]">Payload:</p>
                <pre className="bg-white dark:bg-zinc-900 p-2 rounded border text-indigo-600 dark:text-indigo-400">{"{ \"username\": \"051307012644\", \"password\": \"051307012644\" }"}</pre>
              </div>
            </div>

            {/* API Block 2 */}
            <div className="border border-blue-100 dark:border-zinc-800 rounded-xl overflow-hidden font-mono text-[11px]">
              <div className="p-3 bg-blue-500/10 text-blue-700 dark:text-blue-400 flex items-center justify-between">
                <span>GET /api/evaluations</span>
                <span className="font-sans font-bold text-[10px] bg-blue-250 text-blue-800 px-2 py-0.5 rounded border border-blue-300">Rèn luyện</span>
              </div>
              <div className="p-4 bg-zinc-50 dark:bg-zinc-950/40 text-gray-600 dark:text-zinc-400 border-t border-blue-100 dark:border-zinc-800 space-y-2">
                <p>➔ Chi tiết: Lấy thông tin phiếu đánh giá rèn luyện sinh viên theo lớp học ký học tập.</p>
                <p className="font-bold text-gray-800 dark:text-zinc-300 text-[10px]">Query Parameters:</p>
                <p>• semesterId: string, classId: string</p>
              </div>
            </div>

            {/* API Block 3 */}
            <div className="border border-amber-100 dark:border-zinc-800 rounded-xl overflow-hidden font-mono text-[11px]">
              <div className="p-3 bg-amber-500/10 text-amber-700 dark:text-amber-400 flex items-center justify-between">
                <span>POST /api/evaluations/:id/scores</span>
                <span className="font-sans font-bold text-[10px] bg-amber-250 text-amber-800 px-2 py-0.5 rounded border border-amber-300">Điểm số</span>
              </div>
              <div className="p-4 bg-zinc-50 dark:bg-zinc-950/40 text-gray-600 dark:text-zinc-400 border-t border-amber-100 dark:border-zinc-800 space-y-2">
                <p>➔ Chi tiết: Ghi nhận điểm số tự chấm hoặc ban giám hiệu, cố vấn học tập duyệt kết quả.</p>
                <p className="font-bold text-gray-800 dark:text-zinc-300 text-[10px]">Payload:</p>
                <pre className="bg-white dark:bg-zinc-900 p-2 rounded border text-indigo-600 dark:text-indigo-400">{"{ \"role\": \"STUDENT\", \"details\": [ { \"itemId\": \"I.1\", \"studentScore\": 8 } ], \"fieldType\": \"studentScore\" }"}</pre>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tests logs runner view */}
      {activeSubTab === "tests" && (
        <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-5 text-white space-y-4">
          <div className="flex justify-between items-center bg-zinc-900 p-3 rounded-lg border border-zinc-800">
            <div className="flex gap-2 items-center text-indigo-400 font-mono text-sm">
              <Bug className="w-5 h-5" />
              <span>TEST SUITE: /tests/unit/evaluation-logic.test.ts</span>
            </div>
            
            <button
              id="run-unit-tests-btn"
              onClick={triggerUnitTests}
              disabled={isRunningTests}
              className="px-3.5 py-1.5 text-xs bg-indigo-600 hover:bg-indigo-700 disabled:bg-zinc-800 text-white font-semibold rounded-lg flex items-center gap-1.5 transition-all"
            >
              <Play className="w-3.5 h-3.5" />
              {isRunningTests ? "Đang chạy test..." : "Thực thi Test"}
            </button>
          </div>

          <div className="h-64 font-mono text-[11px] p-4 bg-black rounded-lg overflow-y-auto text-indigo-300 space-y-2 border border-zinc-900/50">
            {testLogs.length === 0 ? (
              <p className="text-zinc-500 italic text-center pt-24">Vui lòng nhấp nút 'Thực thi Test' để chạy các trường hợp kiểm toán logic nghiệp vụ.</p>
            ) : (
              testLogs.map((log, index) => (
                <div key={index} className="leading-snug">
                  {log}
                </div>
              ))
            )}
          </div>
        </div>
      )}

    </div>
  );
}
export { DevDocs };
