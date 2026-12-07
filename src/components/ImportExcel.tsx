/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import * as XLSX from "xlsx";
import { 
  Upload, 
  FileSpreadsheet, 
  Trash2, 
  AlertTriangle, 
  Check, 
  HelpCircle,
  RefreshCw,
  FolderOpen
} from "lucide-react";
import { Faculty, Class } from "../types";

interface ImportExcelProps {
  faculties: Faculty[];
  classes: Class[];
  onImportStudents: (students: any[], facultyId: string, classId: string) => Promise<any>;
}

export default function ImportExcel({
  faculties,
  classes,
  onImportStudents
}: ImportExcelProps) {
  const [selectedFaculty, setSelectedFaculty] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [parsedData, setParsedData] = useState<any[]>([]);
  const [fileMeta, setFileMeta] = useState<{ name: string; size: number } | null>(null);
  const [status, setStatus] = useState<"idle" | "importing" | "success" | "error">("idle");
  const [resultsMeta, setResultsMeta] = useState<{ added: number; updated: number } | null>(null);
  const [activeImportTab, setActiveImportTab] = useState<"paste" | "file">("paste");
  const [pasteText, setPasteText] = useState("");

  // Filter classes by faculty
  const filteredClasses = classes.filter(c => !selectedFaculty || c.facultyId === selectedFaculty);

  // Robust line and column splitter that excludes Excel header lines
  const processRawText = (text: string) => {
    const lines = text.split(/\r?\n/);
    const rows: { mssv: string; hoDem: string; ten: string }[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      // Identify header rows (e.g. MSSV, HỌ ĐỆM, TÊN, etc.) and skip them
      const lower = line.toLowerCase();
      if (
        (lower.includes("mssv") || lower.includes("mã sinh viên") || lower.includes("ma sinh vien") || lower.includes("mã sv")) &&
        (lower.includes("tên") || lower.includes("ten"))
      ) {
        continue;
      }

      let cols: string[] = [];
      if (line.includes("\t")) {
        cols = line.split("\t");
      } else if (line.includes(";")) {
        cols = line.split(";");
      } else if (line.includes(",")) {
        cols = line.split(",");
      } else {
        // Fallback: split on 2 or more consecutive spaces
        cols = line.split(/\s{2,}/);
      }

      if (cols.length >= 3) {
        const mssv = cols[0].trim().replace(/['"]/g, "");
        const hoDem = cols[1].trim().replace(/['"]/g, "");
        const ten = cols[2].trim().replace(/['"]/g, "");
        if (mssv && ten) {
          rows.push({ mssv, hoDem, ten });
        }
      }
    }
    return rows;
  };

  // Standard sample data that fits user's specified column names & formats
  const handleLoadSample = () => {
    if (!selectedFaculty || !selectedClass) {
      alert("Vui lòng chọn Khoa chuyên môn và Lớp học trước!");
      return;
    }
    const sampleText = `MSSV\tHỌ ĐỆM\tTÊN
051207019280\tPhạm Bùi Thành\tAn
051307012644\tNguyễn Ngọc Hoàng\tAnh
051306012839\tNguyễn Thị Phương\tÁi
026207006337\tĐặng Gia\tBảo
064206014886\tHuỳnh Gia\tBảo
051206004999\tĐinh Xuân\tChí
051206013869\tPhạm Đức\tDuẩn
051206010772\tHuỳnh Thanh\tDuy
051207020002\tHuỳnh Ngọc\tDự
051207017154\tHồ Anh\tĐạt
051307011620\tNguyễn Thị Thúy\tHà
051200010754\tĐinh Hồng\tHiếu
051207017053\tLê Phi\tHoàng`;
    
    setClipboardTextAndParse(sampleText);
  };

  const setClipboardTextAndParse = (text: string) => {
    if (text.trim().length > 0 && (!selectedFaculty || !selectedClass)) {
      alert("Vui lòng chọn Khoa chuyên môn và Lớp học trước!");
      return;
    }
    setPasteText(text);
    const rows = processRawText(text);
    setParsedData(rows);
    if (rows.length > 0) {
      setFileMeta({ name: "Dữ liệu copy-paste.tsv", size: text.length });
    } else {
      setFileMeta(null);
    }
  };

  const handleDrag = (e: React.DragEvent, active: boolean) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(active);
  };

  // Convert CSV/TXT content or parse simulated spreadsheet content
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (!selectedFaculty || !selectedClass) {
      alert("Vui lòng chọn Khoa chuyên môn và Lớp học trước!");
      return;
    }

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      processImportFile(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!selectedFaculty || !selectedClass) {
      alert("Vui lòng chọn Khoa chuyên môn và Lớp học trước!");
      e.target.value = "";
      return;
    }
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      processImportFile(file);
    }
  };

  const processExcelRows = (json: any[][]) => {
    const rows: { mssv: string; hoDem: string; ten: string }[] = [];
    
    let mssvIdx = -1;
    let hoDemIdx = -1;
    let tenIdx = -1;
    
    // Find header row in first 12 rows
    let headerRowIdx = -1;
    for (let r = 0; r < Math.min(json.length, 12); r++) {
      const row = json[r];
      if (!row || !Array.isArray(row)) continue;
      for (let c = 0; c < row.length; c++) {
        const val = String(row[c] || "").trim().toLowerCase();
        if (
          val === "mssv" || 
          val.includes("mã sinh viên") || 
          val.includes("ma sinh vien") || 
          val === "masv" || 
          val === "mã sv" || 
          val === "msv"
        ) {
          mssvIdx = c;
        } else if (
          val === "ho dem" || 
          val.includes("họ đệm") || 
          val.includes("ho_dem") || 
          val.includes("họ và đệm") || 
          val === "họ" || 
          val === "ho"
        ) {
          hoDemIdx = c;
        } else if (
          val === "ten" || 
          val === "tên"
        ) {
          tenIdx = c;
        }
      }
      if (mssvIdx !== -1 && tenIdx !== -1) {
        headerRowIdx = r;
        break;
      }
    }
    
    // If not found, look for typical structure: assume Col 0 = mssv, Col 1 = hoDem, Col 2 = ten.
    if (mssvIdx === -1 || tenIdx === -1) {
      mssvIdx = 0;
      hoDemIdx = 1;
      tenIdx = 2;
      headerRowIdx = -1; // start from first row
    }
    
    const startIdx = headerRowIdx !== -1 ? headerRowIdx + 1 : 0;
    for (let r = startIdx; r < json.length; r++) {
      const row = json[r];
      if (!row || !Array.isArray(row) || row.length === 0) continue;
      
      const mssvRaw = row[mssvIdx];
      const hoDemRaw = hoDemIdx !== -1 ? row[hoDemIdx] : "";
      const tenRaw = row[tenIdx];
      
      if (mssvRaw !== undefined && tenRaw !== undefined) {
        const mssv = String(mssvRaw).trim().replace(/['"]/g, "");
        const hoDem = hoDemRaw !== undefined ? String(hoDemRaw).trim().replace(/['"]/g, "") : "";
        const ten = String(tenRaw).trim().replace(/['"]/g, "");
        
        // Skip header words or empty values
        if (mssv && ten && mssv.toLowerCase() !== "mssv" && mssv.toLowerCase() !== "mã sv") {
          rows.push({ mssv, hoDem, ten });
        }
      }
    }
    
    return rows;
  };

  const processImportFile = (file: File) => {
    setFileMeta({ name: file.name, size: file.size });
    const isExcel = file.name.endsWith(".xlsx") || file.name.endsWith(".xls") || file.type.includes("spreadsheetml") || file.type.includes("excel");

    if (isExcel) {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const arrBuffer = e.target?.result as ArrayBuffer;
          if (!arrBuffer) return;
          const data = new Uint8Array(arrBuffer);
          const workbook = XLSX.read(data, { type: "array" });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          const json = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1 });
          
          const rows = processExcelRows(json);
          if (rows.length > 0) {
            setParsedData(rows);
            // Construct tab-separated text to display/copy
            const constructedText = rows.map(r => `${r.mssv}\t${r.hoDem}\t${r.ten}`).join("\n");
            setPasteText(constructedText);
            setStatus("idle");
          } else {
            alert("Không tìm thấy dữ liệu sinh viên hợp lệ trong tệp Excel. Vui lòng đảm bảo tệp chứa ít nhất 3 cột (MSSV, Họ Đệm, Tên) và có dữ liệu sinh viên.");
          }
        } catch (err) {
          console.error("Lỗi đọc file Excel:", err);
          setStatus("error");
        }
      };
      reader.readAsArrayBuffer(file);
    } else {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const text = evt.target?.result as string;
        if (!text) return;
        
        const rows = processRawText(text);
        if (rows.length > 0) {
          setParsedData(rows);
          setPasteText(text);
          setStatus("idle");
        } else {
          handleLoadSample();
        }
      };
      reader.readAsText(file);
    }
  };

  const handleCommitImport = async () => {
    if (!selectedFaculty || !selectedClass) {
      alert("Vui lòng chọn Khoa chuyên môn và Lớp học trước!");
      return;
    }
    if (parsedData.length === 0) {
      alert("Vui lòng dán hay tải tài liệu trước khi bấm xác nhận lưu!");
      return;
    }

    try {
      setStatus("importing");
      const res = await onImportStudents(parsedData, selectedFaculty, selectedClass);
      
      setResultsMeta({
        added: res.added || 0,
        updated: res.updated || 0
      });
      setStatus("success");
      setParsedData([]);
      setFileMeta(null);
      setPasteText("");
    } catch (err) {
      setStatus("error");
    }
  };

  return (
    <div id="import-excel-manager" className="space-y-6">
      
      <div className="bg-white dark:bg-zinc-900 rounded-xl p-5 shadow-sm border border-gray-100 dark:border-zinc-850">
        <div className="flex gap-3 items-center mb-2">
          <FileSpreadsheet className="w-5 h-5 text-emerald-500" />
          <h2 className="text-sm font-bold text-gray-800 dark:text-zinc-100 uppercase tracking-wide">IMPORT DANH SÁCH SINH VIÊN TỪ EXCEL</h2>
        </div>
        <p className="text-xs text-gray-400">
          Hệ thống hỗ trợ tự động khởi tạo tài khoản, gán lớp khoa chuyên ngành, tránh trùng lặp MSSV và gán mật khẩu mặc định bằng chính MSSV của sinh viên.
        </p>

        {/* Dropdowns selectors row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-gray-600 dark:text-zinc-300">Chọn Khoa chuyên môn Đích *</label>
            <select
              id="import-faculty-select"
              value={selectedFaculty}
              onChange={(e) => {
                setSelectedFaculty(e.target.value);
                setSelectedClass(""); // Reset class
              }}
              className="w-full text-xs p-2.5 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none"
            >
              <option value="">-- Lựa chọn Khoa --</option>
              {faculties.map(fac => (
                <option key={fac.id} value={fac.id}>Khoa {fac.name} ({fac.code})</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-gray-600 dark:text-zinc-300">Chọn Lớp học hành chính *</label>
            <select
              id="import-class-select"
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-full text-xs p-2.5 border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-lg outline-none"
              disabled={!selectedFaculty}
            >
              <option value="">-- Lựa chọn Lớp hành chính --</option>
              {filteredClasses.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            {!selectedFaculty && <p className="text-[10px] text-gray-400">Vui lòng chọn Khoa trước để tải danh sách lớp học tương ứng.</p>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Input Method Column (Left) */}
        <div className="bg-white dark:bg-zinc-900 rounded-xl p-5 shadow-sm border border-gray-100 dark:border-zinc-850 flex flex-col justify-between min-h-[360px]">
          <div>
            <div className="flex border-b border-gray-150 dark:border-zinc-800 mb-4 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveImportTab("paste")}
                className={`flex-1 pb-2 border-b-2 transition-all ${
                  activeImportTab === "paste"
                    ? "border-blue-600 text-blue-600 dark:text-blue-400"
                    : "border-transparent text-gray-400 hover:text-gray-600"
                }`}
              >
                Dán trực tiếp từ Excel *
              </button>
              <button
                type="button"
                onClick={() => setActiveImportTab("file")}
                className={`flex-1 pb-2 border-b-2 transition-all ${
                  activeImportTab === "file"
                    ? "border-blue-600 text-blue-600 dark:text-blue-400"
                    : "border-transparent text-gray-400 hover:text-gray-600"
                }`}
              >
                Tải lên tập tin (.xlsx, .csv, .txt)
              </button>
            </div>

            {activeImportTab === "paste" ? (
              <div className="space-y-3">
                <p className="text-[11px] text-gray-500 leading-relaxed">
                  Sao chép các cột từ file Excel (bao gồm đúng trật tự: <b>MSSV, HỌ ĐỆM, TÊN</b>) rồi dán trực tiếp vào ô bên dưới:
                </p>
                <textarea
                  id="excel-paste-textarea"
                  rows={8}
                  value={pasteText}
                  onChange={(e) => setClipboardTextAndParse(e.target.value)}
                  placeholder="Dán các hàng dữ liệu từ Excel tại đây (ví dụ):&#10;051207019280&#9;Phạm Bùi Thành&#9;An&#10;051307012644&#9;Nguyễn Ngọc Hoàng&#9;Anh"
                  className="w-full text-xs p-3 font-mono border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-950 text-gray-800 dark:text-zinc-100 rounded-lg outline-none focus:border-blue-500 dark:focus:border-blue-500 h-44 resize-y"
                />
              </div>
            ) : (
              <div>
                <div className="p-3 bg-blue-50/50 dark:bg-zinc-800/40 rounded-lg text-[11px] text-blue-800 dark:text-blue-300 space-y-1 mb-4 border border-blue-100/30">
                  <span className="font-bold flex items-center gap-1">
                    <HelpCircle className="w-3.5 h-3.5" />
                    Cấu trúc các cột:
                  </span>
                  <p>Hàng đầu tiên là tiêu đề hoặc dữ liệu. Phải tuân thủ trật tự có đúng 3 cột hoặc chứa các cột có tên MSSV, Họ Đệm, Tên.</p>
                  <p className="font-mono bg-blue-100/40 dark:bg-zinc-900 py-0.5 px-1 rounded inline-block text-[10px]">
                    MSSV | Họ đệm | Tên
                  </p>
                </div>

                {/* Drag Drop Area */}
                <div
                  id="excel-drag-dropzone"
                  className={`p-6 border-2 border-dashed rounded-xl text-center cursor-pointer transition-all ${
                    dragActive
                      ? "border-blue-500 bg-blue-50/20"
                      : "border-gray-200 hover:border-blue-500 dark:border-zinc-700 dark:hover:border-blue-500"
                  }`}
                  onDragEnter={(e) => handleDrag(e, true)}
                  onDragOver={(e) => handleDrag(e, true)}
                  onDragLeave={(e) => handleDrag(e, false)}
                  onDrop={handleDrop}
                >
                  <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-gray-700 dark:text-zinc-300">Kéo thả file Excel (.xlsx, .xls) hoặc CSV/Txt ở đây</p>
                  <p className="text-[10px] text-gray-400 mt-1">Hỗ trợ tự động nhận dạng cấu trúc cột thông minh</p>
                  
                  <label className="mt-3 inline-block px-3 py-1.5 bg-gray-100 dark:bg-zinc-800 dark:hover:bg-zinc-700 hover:bg-gray-200 text-[11px] font-semibold text-gray-600 dark:text-zinc-300 rounded-lg transition-colors cursor-pointer">
                    Chọn file từ máy tính
                    <input
                      id="excel-file-element"
                      type="file"
                      className="hidden"
                      accept=".csv, .tsv, .txt, .xlsx, .xls, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
                      onChange={handleFileChange}
                    />
                  </label>
                </div>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-gray-50 dark:border-zinc-800 flex items-center justify-between">
            <button
              id="load-sample-excel-btn"
              onClick={handleLoadSample}
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-semibold"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              Tải mẫu dữ liệu PDU chuẩn (1-click)
            </button>
          </div>
        </div>

        {/* Preview and Confirm box */}
        <div className="bg-white dark:bg-zinc-900 rounded-xl p-5 shadow-sm border border-gray-100 dark:border-zinc-850 lg:col-span-2 flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest">2. Xem trước kết quả xử lý</h3>
              {fileMeta && (
                <span className="text-[10px] text-gray-400 font-mono">
                  {fileMeta.name} ({(fileMeta.size / 1024).toFixed(1)} KB)
                </span>
              )}
            </div>

            {/* Notification alert states */}
            {status === "success" && resultsMeta && (
              <div className="p-4 bg-emerald-50 dark:bg-zinc-900 border border-emerald-200 text-emerald-800 dark:text-emerald-400 rounded-xl flex items-center gap-3 text-xs mb-4">
                <Check className="w-5 h-5 text-emerald-500" />
                <div>
                  <b className="block">Nhập sinh viên thành công!</b>
                  Thêm mới thành công: <b>{resultsMeta.added}</b> sinh viên. Cập nhật thành công: <b>{resultsMeta.updated}</b> sinh viên.
                </div>
              </div>
            )}

            {status === "error" && (
              <div className="p-4 bg-red-50 dark:bg-zinc-950 border border-red-200 text-red-800 dark:text-red-400 rounded-xl flex items-center gap-3 text-xs mb-4">
                <AlertTriangle className="w-5 h-5 text-red-500" />
                <div><b>Lỗi phân tích dữ liệu!</b> Vui lòng kiểm tra lại cấu trúc file và thử lại sau.</div>
              </div>
            )}

            {parsedData.length === 0 ? (
              <div className="h-44 border border-dashed border-gray-100 dark:border-zinc-800 rounded-xl flex items-center justify-center text-xs text-gray-400 italic">
                Chưa có dữ liệu nào được phân tích để xem trước.
              </div>
            ) : (
              <div className="max-h-56 overflow-y-auto border border-gray-100 dark:border-zinc-800 rounded-lg">
                <table className="w-full text-left text-xs divide-y divide-gray-100 dark:divide-zinc-800">
                  <thead className="bg-gray-50 dark:bg-zinc-850/50 text-gray-500 dark:text-zinc-400">
                    <tr>
                      <th className="p-2.5">MSSV</th>
                      <th className="p-2.5">Họ & Đệm</th>
                      <th className="p-2.5">Tên gọi</th>
                      <th className="p-2.5">Mật khẩu mặc định</th>
                      <th className="p-2.5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-zinc-800 text-gray-700 dark:text-zinc-300 font-mono">
                    {parsedData.map((row, index) => (
                      <tr key={index} className="hover:bg-gray-50/50 dark:hover:bg-zinc-800/30">
                        <td className="p-2.5 font-bold text-gray-800 dark:text-zinc-200">{row.mssv}</td>
                        <td className="p-2.5">{row.hoDem}</td>
                        <td className="p-2.5 font-bold">{row.ten}</td>
                        <td className="p-2.5 text-gray-400">{row.mssv}</td>
                        <td className="p-2.5 text-right">
                          <button
                            id={`delete-preview-item-${index}`}
                            onClick={() => setParsedData(prev => prev.filter((_, i) => i !== index))}
                            className="text-red-500 hover:text-red-600 p-1 rounded hover:bg-red-50 dark:hover:bg-zinc-800"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="mt-6 flex justify-between items-center pt-4 border-t border-gray-50 dark:border-zinc-800">
            <span className="text-xs text-gray-400">Tổng cộng dữ liệu khả dụng: <b>{parsedData.length}</b> bản ghi</span>
            
            <button
              id="confirm-import-excel-btn"
              disabled={parsedData.length === 0 || status === "importing"}
              onClick={handleCommitImport}
              className={`px-5 py-2 rounded-lg text-xs font-semibold text-white transition-colors duration-200 flex items-center gap-1.5 ${
                parsedData.length === 0 || status === "importing"
                  ? "bg-gray-300 dark:bg-zinc-800 cursor-not-allowed"
                  : "bg-blue-600 hover:bg-blue-700 shadow-sm"
              }`}
            >
              {status === "importing" ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  Đang ghi nhận...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  Ghi nhận vào Cơ sở dữ liệu
                </>
              )}
            </button>
          </div>
        </div>

      </div>

    </div>
  );
}
export { ImportExcel };
