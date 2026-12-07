/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum Role {
  ADMIN = "ADMIN",
  FACULTY = "FACULTY",
  ADVISOR = "ADVISOR", // Giảng viên / Cố vấn học tập
  MONITOR = "MONITOR", // Lớp trưởng / Ban cán sự
  STUDENT = "STUDENT", // Sinh viên
}

export interface User {
  id: string;
  username: string; // MSSV or Staff Code
  fullName: string;
  role: Role;
  facultyId?: string;
  classId?: string;
  email: string;
  passwordChanged: boolean;
}

export interface Faculty {
  id: string;
  name: string;
  code: string;
}

export interface Class {
  id: string;
  name: string; // E.g., DCT25A
  facultyId: string;
  advisorId: string; // User ID of advisor
}

export enum SemesterStatus {
  UNOPENED = "UNOPENED", // Chưa mở
  EVALUATING = "EVALUATING", // Đang đánh giá
  CLOSED = "CLOSED", // Đóng / Khóa dữ liệu
}

export interface Semester {
  id: string;
  name: string; // E.g., HK1 2025-2026
  startDate: string;
  endDate: string;
  status: SemesterStatus;
}

// Criteria structure for evaluation items
export interface EvaluationItem {
  id: string;
  groupId: string; // I, II, III, IV, V
  title: string;
  maxScore: number;
}

export interface EvaluationDetail {
  itemId: string;
  title: string;
  maxScore: number;
  studentScore: number;
  classScore: number;
  advisorScore: number;
  evidenceUrl?: string;
  evidenceName?: string;
  note?: string;
}

export enum EvaluationStatus {
  NOT_STARTED = "NOT_STARTED", // Chưa đánh giá
  STUDENT_SUBMITTED = "STUDENT_SUBMITTED", // Sinh viên đã tự đánh giá
  CLASS_SUBMITTED = "CLASS_SUBMITTED", // Lớp trưởng đã đánh giá
  ADVISOR_APPROVED = "ADVISOR_APPROVED", // CVHT đã duyệt
  FACULTY_APPROVED = "FACULTY_APPROVED", // Khoa phê duyệt cuối cùng (Khóa)
}

export interface Evaluation {
  id: string;
  studentId: string;
  studentName: string;
  studentMssv: string;
  classId: string;
  className: string;
  facultyId: string;
  semesterId: string;
  status: EvaluationStatus;
  details: EvaluationDetail[];
  totalStudentScore: number;
  totalClassScore: number;
  totalAdvisorScore: number;
  ranking: string; // Xuất sắc, Tốt, etc.
  advisorFeedback?: string;
  updatedAt: string;
}

export interface Evidence {
  id: string;
  evaluationId: string;
  itemId: string;
  fileName: string;
  fileType: string; // PDF, DOCX, PNG, JPG, JPEG
  fileSize: number; // in bytes
  uploadedBy: string;
  uploadedAt: string;
  contentBase64?: string; // or simulated URL
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  content: string;
  type: "INFO" | "SUCCESS" | "WARNING" | "DANGER";
  isRead: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  username: string;
  fullName: string;
  action: string;
  details: string;
  ipAddress: string;
  createdAt: string;
}

export interface SystemConfig {
  id: string;
  gradingThresholds: {
    excellent: number; // 90
    good: number;      // 80
    fair: number;      // 65
    average: number;   // 50
    weak: number;      // 35
  };
  fileSizeLimitMb: number; // 10
  allowedFileTypes: string[]; // ["pdf", "docx", "png", "jpg", "jpeg"]
  evaluationGroups?: any[];
}

// Rubric template definitions
export const EVALUATION_GROUPS = [
  {
    id: "I",
    title: "I. ĐÁNH GIÁ VỀ Ý THỨC THAM GIA HỌC TẬP",
    description: "Học tập chuyên cần, thái độ nghiêm túc, tham gia các câu lạc bộ học thuật, hoạt động ngoại khóa, nghiên cứu khoa học, tinh thần vượt khó và kết quả học tập",
    maxScore: 20,
    items: [
      { id: "I.1", title: "1. Ý thức và thái độ học tập (Đi học đầy đủ, đúng giờ, nghiêm túc trong giờ học. Trừ 0.5đ/lần đi trễ; Trừ 1đ/lần bỏ giờ, vắng không phép; Trừ 1đ/lần không nghiêm túc vi phạm)", maxScore: 4 },
      { id: "I.2.1", title: "2.1. Tham dự đầy đủ tất cả các chương trình về học tập được tổ chức trong nhà trường như: các cuộc thi học thuật, hội thảo, diễn đàn… (Không tham gia không được tính điểm)", maxScore: 2 },
      { id: "I.2.2", title: "2.2. Tham gia đề tài Nghiên cứu khoa học các cấp; có bài viết được đăng tạp chí, báo, kỷ yếu hội thảo, hội nghị trong và ngoài trường; viết Khóa luận tốt nghiệp (Không tham gia không được tính điểm)", maxScore: 2 },
      { id: "I.3.1", title: "3.1. Tham gia đầy đủ các môn thi của kỳ thi kết thúc học phần", maxScore: 2 },
      { id: "I.3.2", title: "3.2. Tham gia kỳ thi chuyên môn nghiệp vụ, các cuộc thi học thuật, cuộc thi NCKH do các cấp trong và ngoài trường tổ chức (Tham gia ≥2 hđ: 3đ; 1 hđ: 1đ; không tham gia: 0đ)", maxScore: 3 },
      { id: "I.3.3", title: "3.3. Vi phạm trong các kỳ thi, cuộc thi (Phê bình, nhắc nhở không lập biên bản/lần: trừ 2đ; Khiển trách trở lên có lập biên bản/lần: trừ 3đ)", maxScore: -3 },
      { id: "I.4.1", title: "4.1. Có ý thức phấn đấu vươn lên trong học tập, xếp loại học tập từ Khá trở lên đồng thời kết quả học kỳ sau cao hơn học kỳ trước (không xét HK1 SV năm nhất); SV nghèo, khuyết tật, mồ côi, dân tộc thiểu số xếp loại từ TB trở lên", maxScore: 3 },
      { id: "I.4.2", title: "4.2. Có học phần bị điểm F trong kỳ xét (Có 1 học phần bị điểm F: trừ 1đ; Có từ 2 học phần bị điểm F trở lên: trừ 3đ)", maxScore: -3 },
      { id: "I.5.1", title: "5.1. Kết quả học tập xếp loại Xuất sắc", maxScore: 4 },
      { id: "I.5.2", title: "5.2. Kết quả học tập xếp loại Giỏi", maxScore: 3 },
      { id: "I.5.3", title: "5.3. Kết quả học tập xếp loại Khá", maxScore: 2 },
      { id: "I.5.4", title: "5.4. Kết quả học tập xếp loại Trung bình", maxScore: 1 }
    ]
  },
  {
    id: "II",
    title: "II. ĐÁNH GIÁ VỀ Ý THỨC CHẤP HÀNH NỘI QUY, QUY CHẾ, QUY ĐỊNH TRONG NHÀ TRƯỜNG",
    description: "Sinh hoạt công dân học sinh sinh viên, chấp hành quy chế đào tạo, quy chế nội trú ngoại trú, nội quy sử dụng tài sản, phòng chống cháy nổ và nộp học phí đầy đủ",
    maxScore: 25,
    items: [
      { id: "II.1.1", title: "1.1. Chấp hành các quy định của Bộ GD&ĐT và của cơ quan quản lý các cấp (Không chấp hành các văn bản chỉ đạo của Bộ GD&ĐT và cơ quan quản lý các cấp: không được tính điểm)", maxScore: 5 },
      { id: "II.1.2", title: "1.2. Tham gia đầy đủ Tuần sinh hoạt công dân và viết thu hoạch đạt yêu cầu; tham gia sinh hoạt chính trị theo chủ trương của Nhà trường (Vắng từ 1 buổi, không nộp bài, chép bài hoặc bài viết không đạt...: không được tính điểm)", maxScore: 5 },
      { id: "II.2.1", title: "2.1. Thực hiện các quy định theo quy chế đào tạo (Có vi phạm quy chế đào tạo, tùy mức độ vi phạm bị trừ từ 1 đến 5 điểm)", maxScore: 5 },
      { id: "II.2.2", title: "2.2. Có báo cáo đăng ký chỗ ở ngoại trú đúng hạn hoặc kỳ học theo quy định; có thái độ nghiêm túc và tự giác chấp hành các quy chế nội trú, ngoại trú, công tác sinh viên (Không báo cáo/hoặc làm hư hỏng, mất mát tài sản bị trừ từ 1 đến 5 điểm)", maxScore: 5 },
      { id: "II.2.3", title: "2.3. Chấp hành tốt các nội quy, quy định của nhà trường về sử dụng tài sản; đóng học phí và các khoản thu đúng hạn; tuân thủ nội quy giảng đường, thư viện, phòng thực hành... (Không sử dụng tốt tài sản: trừ tối đa 3đ; Vi phạm giảng đường/thư viện/phòng máy: trừ tối đa 4đ; Không đóng/chậm đóng học phí: trừ tối đa 5đ. Tổng điểm trừ không quá 5 điểm)", maxScore: 5 }
    ]
  },
  {
    id: "III",
    title: "III. ĐÁNH GIÁ VỀ Ý THỨC THAM GIA HOẠT ĐỘNG KHẢO SÁT; THAM GIA CÁC HOẠT ĐỘNG CHÍNH TRỊ - XÃ HỘI, VĂN HOÁ, VĂN NGHỆ, THỂ DỤC THỂ THAO; PHÒNG CHỐNG TỘI PHẠM VÀ CÁC TỆ NẠN XÃ HỘI",
    description: "Tham gia đầy đủ khảo sát trực tuyến; tham gia hoạt động rèn luyện chính trị, văn hóa, văn nghệ, thể thao do trường tổ chức; tích cực tham gia các ngày công ích, hiến máu; tuyên truyền phòng chống tội phạm tai tệ nạn",
    maxScore: 20,
    items: [
      { id: "III.1", title: "1. Tham gia đầy đủ hoạt động khảo sát do Nhà trường triển khai (Không tham gia đầy đủ hoạt động khảo sát không được tính điểm)", maxScore: 5 },
      { id: "III.2.1", title: "2.1. Thực hiện đầy đủ các hoạt động rèn luyện về chính trị, xã hội do Đảng ủy, BGH, Đoàn Hội tổ chức; chia sẻ, lan tỏa hình ảnh tích cực của trường (Không tham gia đầy đủ hoặc nói xấu bôi nhọ ảnh hưởng uy tín tập thể trên mạng xã hội: trừ từ 1 đến 3 điểm)", maxScore: 3 },
      { id: "III.2.2", title: "2.2. Tham gia các hoạt động văn hóa, văn nghệ, thể dục thể thao do các cấp tổ chức (Tham gia biểu diễn/dự thi + cổ vũ: 3đ; Biểu diễn/dự thi: 2đ; Cổ vũ: 1đ; Không tham gia: 0đ)", maxScore: 3 },
      { id: "III.3", title: "3. Tích cực tham gia các hoạt động công ích, tình nguyện, ngày công tác xã hội, hiến máu nhân đạo (1 ngày/hđ: 1đ; 2 ngày: 2đ; 3 ngày: 3đ; 4 ngày: 4đ; ≥5 ngày hoặc hiến máu: 5đ; Một lần hiến máu tính bằng 5 ngày tình nguyện; Không tham gia: 0đ)", maxScore: 5 },
      { id: "III.4", title: "4. Tuyên truyền, phòng chống tội phạm và các tệ nạn xã hội, mại dâm, ma túy; có ý thức ngăn ngừa văn hóa phẩm đồi trụy, phản động, không cá độ, đánh bạc (Vi phạm luật tùy mức độ trừ từ 1 đến 4 điểm)", maxScore: 4 }
    ]
  },
  {
    id: "IV",
    title: "IV. ĐÁNH GIÁ VỀ Ý THỨC CÔNG DÂN TRONG QUAN HỆ CỘNG ĐỒNG",
    description: "Đóng bảo hiểm y tế đầy đủ, chấp hành đường lối chủ trương của Đảng và chính sách pháp luật, giữ gìn an ninh trật tự, tham gia hoạt động xã hội đạt thành tích có khen thưởng, tương thân tương ái giúp đỡ khó khăn",
    maxScore: 25,
    items: [
      { id: "IV.1.1", title: "1.1. Có ý thức tương trợ và tham gia đóng Bảo hiểm y tế đầy đủ, đúng thời hạn (bắt buộc; Không tham gia đóng Bảo hiểm y tế không được tính điểm)", maxScore: 9 },
      { id: "IV.1.2", title: "1.2. Tham gia dự thi các cuộc thi tìm hiểu về lịch sử dân tộc, lịch sử Đảng, Nhà nước và của địa phương; tìm hiểu về Chủ nghĩa Mác - Lênin và tư tưởng Hồ Chí Minh; tìm hiểu pháp luật... (Không tham gia không được tính điểm)", maxScore: 3 },
      { id: "IV.1.3", title: "1.3. Tham gia tuyên truyền, học tập, triển khai và chấp hành đường lối, chủ trương của Đảng, chính sách, pháp luật của Nhà nước; giữ gìn an ninh trật tự, an toàn giao thông, đội mũ bảo hiểm (Tùy mức độ vi phạm trừ từ 1 đến 3 điểm; Tổng trừ không quá 3 điểm)", maxScore: 3 },
      { id: "IV.1.4", title: "1.4. Có hành động gây mất đoàn kết trong tập thể; vi phạm an ninh trật tự, an toàn xã hội, vi phạm luật giao thông bị xử lý hoặc có hành vi thiếu tích cực, vi phạm quy định chung", maxScore: -2 },
      { id: "IV.2", title: "2. Có thành tích rèn luyện, hoạt động xã hội xuất sắc có khen thưởng (Khen thưởng cấp Liên chi, xã/phường: 3đ; Khen thưởng cấp Khoa, Đoàn trường, Hội SV trường, Quận/Huyện: 4đ; Khen thưởng cấp Trường, Tỉnh, Trung ương: 5đ)", maxScore: 5 },
      { id: "IV.3.1", title: "3.1. Có tinh thần chia sẻ, giúp đỡ người thân học cùng lớp hoặc người có hoàn cảnh khó khăn hoạn nạn", maxScore: 2 },
      { id: "IV.3.2", title: "3.2. Trực tiếp tham gia các hoạt động vì người nghèo, trẻ em tàn tật; cứu trợ đồng bào thiên tai, bão lũ; quyên góp ủng hộ thiện nguyện do Đoàn Hội phát động (Không tham gia không được tính điểm)", maxScore: 3 }
    ]
  },
  {
    id: "V",
    title: "V. ĐÁNH GIÁ VỀ Ý THỨC VÀ KẾT QUẢ KHI THAM GIA CÔNG TÁC CÁN BỘ LỚP, CÁC ĐOÀN THỂ, TỔ CHỨC TRONG TRƯỜNG HOẶC SINH VIÊN ĐẠT ĐƯỢC THÀNH TÍCH ĐẶC BIỆT TRONG HỌC TẬP, RÈN LUYỆN",
    description: "Phụ trách lớp, BCH Đoàn trường, BCH Hội SV trường, BCH Liên chi, Ban điều hành CLB đội nhóm, hiệu quả quản lý lớp học và người học có thành tích rèn luyện học tập đặc biệt xuất sắc",
    maxScore: 10,
    items: [
      { id: "V.1", title: "1. Làm cán bộ quản lý, phụ trách lớp, tổ chức Đoàn thanh niên, Hội sinh viên và các tổ chức khác trong trường (BCH cấp Trường: 4đ; BCH Liên chi: 3đ; Ban chủ nhiệm CLB trường: 2đ; cán bộ Đại diện Lớp/Chi đoàn/Chi hội tổ chức tốt: tối đa 2.5đ)", maxScore: 4 },
      { id: "V.2", title: "2. Kỹ năng và hiệu quả quản lý cán bộ cán sự lớp, BCH Chi đoàn, BCH Chi hội (Khi tỉ lệ lớp đồng thuận ≥80% và tỉ lệ sinh viên được thi ≥90%, không kỷ luật. Trưởng: 3đ; Phó: 2đ; Ủy viên: 1đ)", maxScore: 3 },
      { id: "V.3", title: "3. Hỗ trợ và tham gia tích cực hoạt động chung của lớp, khoa, trường; thành viên các đội tuyển học thuật/thể thao/văn nghệ đạt giải; có đóng góp được tập thể ghi nhận", maxScore: 1.5 },
      { id: "V.4", title: "4. Người học đạt được các thành tích học tập và rèn luyện đặc biệt khác trong học kỳ", maxScore: 1.5 }
    ]
  }
];

// Zalo Interactive Management structures
export interface ZaloGroup {
  id: string; // group_id E.g., zalo_g1
  groupName: string;
  schoolYear: string;
  classId: string;
  teacherId?: string; // or advisorId
  advisorId?: string;
  createdAt: string;
  updatedAt: string;
  status: "ACTIVE" | "INACTIVE";
}

export enum ZaloMemberRole {
  TEACHER = "Giáo viên chủ nhiệm",
  ADVISOR = "Cố vấn học tập",
  MONITOR = "Ban cán sự lớp",
  STUDENT = "Học sinh",
  PARENT = "Phụ huynh",
}

export interface ZaloMember {
  id: string;
  groupId: string;
  userId?: string; // Optional links to System User
  zaloUserId: string;
  fullName: string;
  role: ZaloMemberRole;
  joinedAt?: string;
  leftAt?: string;
}

export enum ZaloMessageType {
  TEXT = "text",
  IMAGE = "image",
  FILE = "file",
  STICKER = "sticker",
  LINK = "link",
}

export interface ZaloMessage {
  id: string; // message_id
  groupId: string;
  senderId: string; // zaloUserId
  senderName: string;
  senderRole: ZaloMemberRole;
  messageType: ZaloMessageType;
  content: string;
  createdTime: string; // ISO 8601 string or format
  attachmentUrl?: string;
  replyMessageId?: string;
}

export interface ZaloWorkingSession {
  id: string; // session_id
  groupId: string;
  teacherId: string; // advisorId/teacherId
  startTime: string;
  endTime: string;
  durationMinutes: number;
  totalMessages: number;
  teacherMessages: number;
  studentMessages: number;
  parentMessages: number;
  topic: string;
  summary: string;
  categories: string[]; // List of categories E.g., Điểm danh, Nhắc bài tập...
  workJournal?: string; // Auto-generated work log formatted text
}

