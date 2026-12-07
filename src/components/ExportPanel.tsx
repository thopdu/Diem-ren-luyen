/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo } from "react";
import { 
  FileSpreadsheet, 
  FileText, 
  Filter, 
  Download, 
  Search, 
  Printer, 
  CheckSquare 
} from "lucide-react";
import { Evaluation, Semester, Faculty, Class, User, Role } from "../types";

interface ExportPanelProps {
  currentUser: User | null;
  evaluations: Evaluation[];
  semesters: Semester[];
  faculties: Faculty[];
  classes: Class[];
}

export default function ExportPanel({
  currentUser,
  evaluations,
  semesters,
  faculties,
  classes
}: ExportPanelProps) {
  const [selectedSemesterId, setSelectedSemesterId] = useState<string>("");
  const [selectedFacultyId, setSelectedFacultyId] = useState<string>("");
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [selectedRank, setSelectedRank] = useState<string>("");
  
  const [searchQuery, setSearchQuery] = useState("");

  // Default select current semester
  useMemo(() => {
    if (semesters.length > 0 && !selectedSemesterId) {
      const active = semesters.find(s => s.status === "EVALUATING") || semesters[0];
      setSelectedSemesterId(active.id);
    }
  }, [semesters]);

  const activeSemester = semesters.find(s => s.id === selectedSemesterId);
  const activeClass = classes.find(c => c.id === selectedClassId);

  // Filter lists based on relations
  const visibleClasses = classes.filter(c => {
    const matchesFaculty = !selectedFacultyId || c.facultyId === selectedFacultyId;
    if (currentUser?.role === Role.ADVISOR) {
      return matchesFaculty && c.advisorId === currentUser.id;
    }
    return matchesFaculty;
  });

  // Compute final table content
  const filteredData = useMemo(() => {
    return evaluations.filter(e => {
      if (e.semesterId !== selectedSemesterId) return false;
      if (selectedFacultyId && e.facultyId !== selectedFacultyId) return false;
      if (selectedClassId && e.classId !== selectedClassId) return false;
      if (selectedRank && e.ranking !== selectedRank) return false;

      if (currentUser?.role === Role.ADVISOR) {
        const advisorClasses = classes.filter(c => c.advisorId === currentUser.id);
        const advisorClassIds = advisorClasses.map(c => c.id);
        if (!advisorClassIds.includes(e.classId)) return false;
      }

      const matchesSearch = e.studentName.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            e.studentMssv.includes(searchQuery);
                            
      return matchesSearch;
    });
  }, [evaluations, selectedSemesterId, selectedFacultyId, selectedClassId, selectedRank, searchQuery, currentUser, classes]);

  // Download EXCEL/CSV function
  const handleExportCSV = () => {
    let csvContent = "\ufeff"; // BOM for UTF-8 Vietnamese character correctness
    
    // Title
    csvContent += `BÁO CÁO TỔNG HỢP ĐIỂM RÈN LUYỆN SINH VIÊN - ${activeSemester?.name || ""}\n`;
    csvContent += `Lớp chuyên ngành: ${activeClass?.name || "Tất cả các lớp"}\n\n`;
    
    // Headers
    csvContent += "STT,MSSV,HỌ ĐỆM,TÊN,ĐIỂM RÈN LUYỆN,XẾP LOẠI,TRẠNG THÁI\n";

    filteredData.forEach((e, idx) => {
      // Split full name to ho dem and ten
      const nameParts = e.studentName.trim().split(" ");
      const ten = nameParts.pop() || "";
      const hoDem = nameParts.join(" ");

      const score = e.totalAdvisorScore || e.totalClassScore || e.totalStudentScore || 0;
      csvContent += `${idx + 1},'${e.studentMssv},${hoDem},${ten},${score},${e.ranking},${e.status}\n`;
    });

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `Diem_Ren_Luyen_${activeSemester?.name || "Bao_Cao"}_${activeClass?.name || "All"}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Printable PDF view simulator
  const handlePrintPDF = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    const htmlRows = filteredData.map((e, idx) => {
      const nameParts = e.studentName.trim().split(" ");
      const ten = nameParts.pop() || "";
      const hoDem = nameParts.join(" ");
      const score = e.totalAdvisorScore || e.totalClassScore || e.totalStudentScore || 0;

      return `
        <tr>
          <td style="padding: 8px; border: 1px solid #ddd; text-align: center;">${idx + 1}</td>
          <td style="padding: 8px; border: 1px solid #ddd; font-family: monospace;">${e.studentMssv}</td>
          <td style="padding: 8px; border: 1px solid #ddd;">${hoDem}</td>
          <td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">${ten}</td>
          <td style="padding: 8px; border: 1px solid #ddd; text-align: center; font-weight: bold; color: #2563eb;">${score}</td>
          <td style="padding: 8px; border: 1px solid #ddd; text-align: center; font-weight: bold;">${e.ranking}</td>
        </tr>
      `;
    }).join("");

    printWindow.document.write(`
      <html>
        <head>
          <title>DIỂM RÈN LUYỆN HỌC KỲ - ${activeSemester?.name || ""}</title>
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 40px; color: #333; }
            h2 { text-align: center; text-transform: uppercase; margin-bottom: 5px; }
            h4 { text-align: center; margin-top: 0; color: #666; }
            table { width: 100%; border-collapse: collapse; margin-top: 30px; }
            th { background-color: #f3f4f6; padding: 10px; border: 1px solid #ddd; }
            .sign-box { margin-top: 50px; display: flex; justify-content: space-between; }
            .sign-col { text-align: center; width: 45%; }
          </style>
        </head>
        <body>
          <h2>BẢNG TỔNG HỢP KẾT QUẢ ĐIỂM RÈN LUYỆN SINH VIÊN</h2>
          <h4>HỌC KỲ: ${activeSemester?.name || ""}</h4>
          <p><b>Khoa:</b> Tất cả các khoa • <b>Lớp hành chính:</b> ${activeClass?.name || "Tất cả các lớp"}</p>
          
          <table>
            <thead>
              <tr>
                <th>STT</th>
                <th>MSSV</th>
                <th>HỌ ĐỆM</th>
                <th>TÊN PHÂN LỰC</th>
                <th>ĐIỂM RL</th>
                <th>XẾP LOẠI</th>
              </tr>
            </thead>
            <tbody>
              ${htmlRows || '<tr><td colspan="6" style="text-align: center; padding: 20px;">Không có dữ liệu thỏa mãn bộ lọc.</td></tr>'}
            </tbody>
          </table>

          <div class="sign-box">
            <div class="sign-col">
              <p>LẬP BẢNG</p>
              <br/><br/><br/>
              <b>L lớp trưởng</b>
            </div>
            <div class="sign-col">
              <p>Hà Nội, Ngày .... Tháng .... Năm 2026</p>
              <p>CỐ VẤN HỌC TẬP XÁC NHẬN</p>
              <br/><br/><br/>
              <b>Ban giám hiệu khoa duyệt</b>
            </div>
          </div>
          <script>window.print();</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div id="export-reports-manager" className="space-y-6">
      
      {/* Filtering configuration card */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl p-5 border border-gray-100 dark:border-zinc-850 shadow-sm space-y-4">
        <div className="flex gap-2 items-center">
          <Filter className="w-5 h-5 text-blue-500" />
          <h2 className="text-sm font-bold text-gray-800 dark:text-zinc-100 uppercase tracking-wide">BỘ LỌC BÁO CÁO TỔNG HỢP</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="space-y-1.5">
            <label className="text-gray-500 dark:text-zinc-400 font-semibold">Chọn Học kỳ *</label>
            <select
              id="export-semester-select"
              value={selectedSemesterId}
              onChange={(e) => setSelectedSemesterId(e.target.value)}
              className="w-full p-2 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg"
            >
              {semesters.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-gray-500 dark:text-zinc-400 font-semibold">Bộ lọc Khoa</label>
            <select
              id="export-faculty-select"
              value={selectedFacultyId}
              onChange={(e) => {
                setSelectedFacultyId(e.target.value);
                setSelectedClassId(""); // Reset class
              }}
              className="w-full p-2 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg"
            >
              <option value="">-- Tất cả Khoa --</option>
              {faculties.map(f => <option key={f.id} value={f.id}>Khoa {f.name}</option>)}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-gray-500 dark:text-zinc-400 font-semibold">Bộ lọc Lớp hành chính</label>
            <select
              id="export-class-select"
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full p-2 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg"
            >
              <option value="">-- Tất cả Lớp --</option>
              {visibleClasses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-gray-500 dark:text-zinc-400 font-semibold">Thang xếp loại</label>
            <select
              id="export-rank-select"
              value={selectedRank}
              onChange={(e) => setSelectedRank(e.target.value)}
              className="w-full p-2 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg"
            >
              <option value="">-- Tất cả Xếp loại --</option>
              <option value="Xuất sắc">Xuất sắc</option>
              <option value="Tốt">Tốt</option>
              <option value="Khá">Khá</option>
              <option value="Trung bình">Trung bình</option>
              <option value="Yếu">Yếu</option>
              <option value="Kém">Kém</option>
            </select>
          </div>
        </div>

        {/* Search row inside report */}
        <div className="flex gap-3 pt-2">
          <input
            id="export-search-input"
            type="text"
            placeholder="Gõ tìm kiếm nhanh Mã số sinh viên, tên gọi..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 text-xs px-3 py-2 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Grid listing reports & action downloaders */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl shadow-sm border border-gray-100 dark:border-zinc-850 overflow-hidden">
        
        {/* Actions panel row */}
        <div className="p-4 bg-gray-50 dark:bg-zinc-800/50 border-b border-gray-100 dark:border-zinc-800 flex flex-wrap gap-3 items-center justify-between">
          <span className="text-xs font-bold text-gray-700 dark:text-zinc-300">
            Dữ liệu kết quả tổng hợp ({filteredData.length} sinh viên)
          </span>

          <div className="flex gap-2">
            <button
              id="download-excel-report-btn"
              onClick={handleExportCSV}
              className="px-3.5 py-1.5 text-xs text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg font-semibold flex items-center gap-1.5 shadow-sm transition-all"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Tải tệp Excel
            </button>

            <button
              id="download-pdf-report-btn"
              onClick={handlePrintPDF}
              className="px-3.5 py-1.5 text-xs text-white bg-blue-600 hover:bg-blue-700 rounded-lg font-semibold flex items-center gap-1.5 shadow-sm transition-all"
            >
              <Printer className="w-3.5 h-3.5" />
              In danh sách / PDF
            </button>
          </div>
        </div>

        {/* Live table records preview container */}
        <div className="overflow-x-auto text-[11px]">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-gray-100/50 dark:bg-zinc-850 text-gray-500 dark:text-zinc-400 font-semibold uppercase">
                <th className="p-3 border-b border-gray-200 dark:border-zinc-800">STT</th>
                <th className="p-3 border-b border-gray-200 dark:border-zinc-800">Mã sinh viên</th>
                <th className="p-3 border-b border-gray-200 dark:border-zinc-800">Họ và Đệm</th>
                <th className="p-3 border-b border-gray-200 dark:border-zinc-800">Tên</th>
                <th className="p-3 border-b border-gray-200 dark:border-zinc-800 text-center">Điểm rèn luyện</th>
                <th className="p-3 border-b border-gray-200 dark:border-zinc-800 text-center">Xếp loại</th>
                <th className="p-3 border-b border-gray-200 dark:border-zinc-800 text-right">Bước phê duyệt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-zinc-800 text-gray-700 dark:text-zinc-300 font-mono">
              {filteredData.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-gray-400 italic">Không tìm thấy bản ghi rèn luyện nào thỏa mãn.</td>
                </tr>
              ) : (
                filteredData.map((e, idx) => {
                  const nameParts = e.studentName.trim().split(" ");
                  const ten = nameParts.pop() || "";
                  const hoDem = nameParts.join(" ");
                  const score = e.totalAdvisorScore || e.totalClassScore || e.totalStudentScore || 0;

                  return (
                    <tr key={e.id} className="hover:bg-gray-50/40 dark:hover:bg-zinc-800/30">
                      <td className="p-3 font-semibold text-gray-500">{idx + 1}</td>
                      <td className="p-3 font-bold text-gray-850 dark:text-zinc-155">{e.studentMssv}</td>
                      <td className="p-3 font-sans truncate">{hoDem}</td>
                      <td className="p-3 font-sans font-bold text-gray-900 dark:text-zinc-100">{ten}</td>
                      <td className="p-3 text-center font-bold text-blue-600 dark:text-blue-400">{score} điểm</td>
                      <td className="p-3 text-center font-bold">{e.ranking}</td>
                      <td className="p-3 text-right">
                        <span className="inline-block px-2 py-0.5 rounded text-[9px] font-semibold bg-gray-50 dark:bg-zinc-800 border border-gray-150 dark:border-zinc-750">
                          {e.status}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

      </div>

    </div>
  );
}
export { ExportPanel };
