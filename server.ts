/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { 
  Role, 
  User, 
  Faculty, 
  Class, 
  Semester, 
  SemesterStatus, 
  EvaluationStatus, 
  Evaluation, 
  Evidence, 
  Notification, 
  AuditLog, 
  SystemConfig,
  EVALUATION_GROUPS,
  EvaluationDetail,
  ZaloGroup,
  ZaloMember,
  ZaloMemberRole,
  ZaloMessageType,
  ZaloMessage,
  ZaloWorkingSession
} from "./src/types.js";
import { initializeApp } from "firebase/app";
import { initializeFirestore, setLogLevel, doc, getDoc, setDoc, deleteDoc, collection, getDocs } from "firebase/firestore";

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

const DATA_FILE = path.join(process.cwd(), "data-store.json");

interface DBStructure {
  users: User[];
  faculties: Faculty[];
  classes: Class[];
  semesters: Semester[];
  evaluations: Evaluation[];
  evidences: Evidence[];
  notifications: Notification[];
  auditLogs: AuditLog[];
  systemConfig: SystemConfig;
  zaloGroups: ZaloGroup[];
  zaloGroupMembers: ZaloMember[];
  zaloMessages: ZaloMessage[];
  zaloWorkingSessions: ZaloWorkingSession[];
}

// Read Firebase Config
const FIREBASE_CONFIG_PATH = path.join(process.cwd(), "firebase-applet-config.json");
let firebaseAppConfig: any = null;
let dbFirestore: any = null;

if (fs.existsSync(FIREBASE_CONFIG_PATH)) {
  try {
    firebaseAppConfig = JSON.parse(fs.readFileSync(FIREBASE_CONFIG_PATH, "utf-8"));
    const firebaseApp = initializeApp(firebaseAppConfig);
    setLogLevel("error"); // Suppress verbose warnings/idle stream cancellation logs
    dbFirestore = initializeFirestore(firebaseApp, {
      experimentalForceLongPolling: true,
    }, firebaseAppConfig.firestoreDatabaseId);
    console.log("[FIREBASE] Connected successfully using applet database config (long-polling enabled).");
  } catch (err) {
    console.error("[FIREBASE ERROR] Could not initialize Firebase config:", err);
  }
} else {
  console.warn("[FIREBASE WARNING] firebase-applet-config.json not found in workspace root.");
}

const COLLECTIONS = {
  users: "users",
  faculties: "faculties",
  classes: "classes",
  semesters: "semesters",
  evaluations: "evaluations",
  evidences: "evidences",
  notifications: "notifications",
  auditLogs: "auditLogs",
  systemConfig: "systemConfig",
  passwordStore: "passwordStore",
  zaloGroups: "zaloGroups",
  zaloGroupMembers: "zaloGroupMembers",
  zaloMessages: "zaloMessages",
  zaloWorkingSessions: "zaloWorkingSessions"
};

async function loadCollection<T>(collectionName: string): Promise<T[]> {
  if (!dbFirestore) return [];
  try {
    const colRef = collection(dbFirestore, collectionName);
    const snap = await getDocs(colRef);
    const items: T[] = [];
    snap.forEach(doc => {
      items.push({ id: doc.id, ...doc.data() } as unknown as T);
    });
    return items;
  } catch (err) {
    console.error(`[FIREBASE] Failed downloading collection: ${collectionName}`, err);
    return [];
  }
}

async function saveDocument(collectionName: string, docId: string, data: any) {
  if (!dbFirestore) return;
  try {
    const cleanData = JSON.parse(JSON.stringify(data, (key, value) => value === undefined ? null : value));
    const docRef = doc(dbFirestore, collectionName, docId);
    await setDoc(docRef, cleanData);
  } catch (err) {
    console.error(`[FIREBASE] Failed uploaded document: ${collectionName}/${docId}`, err);
  }
}

async function deleteDocument(collectionName: string, docId: string) {
  if (!dbFirestore) return;
  try {
    const docRef = doc(dbFirestore, collectionName, docId);
    await deleteDoc(docRef);
  } catch (err) {
    console.error(`[FIREBASE] Failed deleting document: ${collectionName}/${docId}`, err);
  }
}

// Default Seed Data
const DEFAULT_FACULTIES: Faculty[] = [
  { id: "fac_cntt", name: "Công nghệ Thông tin", code: "CNTT" }
];

const DEFAULT_USERS: User[] = [
  // Admins
  { id: "user_admin", username: "admin", fullName: "Quản trị viên Hệ thống", role: Role.ADMIN, email: "admin@pdu.edu.vn", passwordChanged: true }
];

const DEFAULT_CLASSES: Class[] = [
  { id: "class_dct25a", name: "DCT25A", facultyId: "fac_cntt", advisorId: "" }
];

const DEFAULT_SEMESTERS: Semester[] = [
  { id: "sem_hk1_25_26", name: "HK1 2025-2026", startDate: "2025-09-05", endDate: "2026-01-20", status: SemesterStatus.CLOSED },
  { id: "sem_hk2_25_26", name: "HK2 2025-2026", startDate: "2026-02-15", endDate: "2026-07-10", status: SemesterStatus.EVALUATING },
  { id: "sem_hk1_26_27", name: "HK1 2026-2027", startDate: "2026-09-05", endDate: "2027-01-15", status: SemesterStatus.UNOPENED }
];

const DEFAULT_CONFIG: SystemConfig = {
  id: "cfg_default",
  gradingThresholds: {
    excellent: 90,
    good: 80,
    fair: 65,
    average: 50,
    weak: 35
  },
  fileSizeLimitMb: 10,
  allowedFileTypes: ["pdf", "docx", "png", "jpg", "jpeg"],
  evaluationGroups: EVALUATION_GROUPS
};

// Simple password store for demo persistence (in-memory & json file). Real Argon2 hashing simulated since we can't run native binaries safely without native compiles
const PASSWORDS_BY_USERNAME: Record<string, string> = {
  "admin": "admin"
};

// Generate fresh evaluation section details
function generateEmptyDetails(): EvaluationDetail[] {
  const details: EvaluationDetail[] = [];
  const groups = db?.systemConfig?.evaluationGroups || EVALUATION_GROUPS;
  for (const group of groups) {
    for (const item of group.items) {
      details.push({
        itemId: item.id,
        title: item.title,
        maxScore: item.maxScore,
        studentScore: 0,
        classScore: 0,
        advisorScore: 0,
        note: ""
      });
    }
  }
  return details;
}

// Auto ranking calculation
function calculateRank(total: number, config: SystemConfig): string {
  const t = config.gradingThresholds;
  if (total >= t.excellent) return "Xuất sắc";
  if (total >= t.good) return "Tốt";
  if (total >= t.fair) return "Khá";
  if (total >= t.average) return "Trung bình";
  if (total >= t.weak) return "Yếu";
  if (total > 0) return "Kém";
  return "Chưa đánh giá";
}

let db: DBStructure = {
  users: DEFAULT_USERS,
  faculties: DEFAULT_FACULTIES,
  classes: DEFAULT_CLASSES,
  semesters: DEFAULT_SEMESTERS,
  evaluations: [],
  evidences: [],
  notifications: [],
  auditLogs: [
    {
      id: "log_1",
      userId: "user_admin",
      username: "admin",
      fullName: "Quản trị viên Hệ thống",
      action: "Khởi tạo hệ thống",
      details: "Hệ thống Quản lý và Đánh giá Rèn luyện Sinh viên bắt đầu hoạt động.",
      ipAddress: "127.0.0.1",
      createdAt: new Date().toISOString()
    }
  ],
  systemConfig: DEFAULT_CONFIG,
  zaloGroups: [],
  zaloGroupMembers: [],
  zaloMessages: [],
  zaloWorkingSessions: []
};

// Add Pre-loaded Evaluations for Seed
function seedEvaluations() {
  db.evaluations = [];
}

// Synchronize state with Firebase at startup
async function initializeFirebaseData() {
  if (!dbFirestore) {
    console.warn("[FIREBASE] Skipping cloud sync, Firestore is disabled.");
    return;
  }
  try {
    console.log("[FIREBASE] Synchronizing persistent state with Cloud Firestore...");

    // systemConfig config sync
    const configCol = await loadCollection<SystemConfig>(COLLECTIONS.systemConfig);
    if (configCol.length > 0) {
      db.systemConfig = configCol[0];
      db.systemConfig.evaluationGroups = EVALUATION_GROUPS;
    } else {
      await saveDocument(COLLECTIONS.systemConfig, "cfg_default", DEFAULT_CONFIG);
      db.systemConfig = DEFAULT_CONFIG;
    }

    // faculties sync
    const facCol = await loadCollection<Faculty>(COLLECTIONS.faculties);
    if (facCol.length > 0) {
      db.faculties = facCol;
    } else {
      for (const f of DEFAULT_FACULTIES) {
        await saveDocument(COLLECTIONS.faculties, f.id, f);
      }
      db.faculties = DEFAULT_FACULTIES;
    }

    // classes sync
    const clsCol = await loadCollection<Class>(COLLECTIONS.classes);
    if (clsCol.length > 0) {
      db.classes = clsCol;
    } else {
      for (const c of DEFAULT_CLASSES) {
        await saveDocument(COLLECTIONS.classes, c.id, c);
      }
      db.classes = DEFAULT_CLASSES;
    }

    // semesters sync
    const semCol = await loadCollection<Semester>(COLLECTIONS.semesters);
    if (semCol.length > 0) {
      db.semesters = semCol;
    } else {
      for (const s of DEFAULT_SEMESTERS) {
        await saveDocument(COLLECTIONS.semesters, s.id, s);
      }
      db.semesters = DEFAULT_SEMESTERS;
    }

    // users sync
    const usrCol = await loadCollection<User>(COLLECTIONS.users);
    if (usrCol.length > 0) {
      db.users = usrCol;
    } else {
      for (const u of DEFAULT_USERS) {
        await saveDocument(COLLECTIONS.users, u.id, u);
      }
      db.users = DEFAULT_USERS;
    }

    // passwords sync
    const passCol = await loadCollection<{ id: string; password?: string }>(COLLECTIONS.passwordStore);
    if (passCol.length > 0) {
      for (const p of passCol) {
        PASSWORDS_BY_USERNAME[p.id] = p.password || p.id;
      }
    } else {
      for (const [username, val] of Object.entries(PASSWORDS_BY_USERNAME)) {
        await saveDocument(COLLECTIONS.passwordStore, username, { password: val });
      }
    }

    // other dynamic tables
    db.evaluations = await loadCollection<Evaluation>(COLLECTIONS.evaluations);
    db.evidences = await loadCollection<Evidence>(COLLECTIONS.evidences);
    db.notifications = await loadCollection<Notification>(COLLECTIONS.notifications);
    db.zaloGroups = await loadCollection<ZaloGroup>(COLLECTIONS.zaloGroups);
    db.zaloGroupMembers = await loadCollection<ZaloMember>(COLLECTIONS.zaloGroupMembers);
    db.zaloMessages = await loadCollection<ZaloMessage>(COLLECTIONS.zaloMessages);
    db.zaloWorkingSessions = await loadCollection<ZaloWorkingSession>(COLLECTIONS.zaloWorkingSessions);

    const logs = await loadCollection<AuditLog>(COLLECTIONS.auditLogs);
    if (logs.length > 0) {
      db.auditLogs = logs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } else {
      await saveDocument(COLLECTIONS.auditLogs, "log_1", db.auditLogs[0]);
    }

    console.log("[FIREBASE] Sync completed! Total records loaded -> Users:", db.users.length, "| Evaluations:", db.evaluations.length, "| Semesters:", db.semesters.length);
  } catch (err) {
    console.error("[FIREBASE ERROR] Failed running synchronization. Using in-memory fallback:", err);
  }
}

// Local Helper to Save Persistent DB
function persistDB() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), "utf-8");
  } catch (e) {
    console.error("[DATA STORE ERROR] Failed flushing state changes to disk", e);
  }
}

// ---------------------- API ROUTES ----------------------

// Log Action Helper
function logAction(userId: string, username: string, fullName: string, action: string, details: string, ip: string = "127.0.0.1") {
  const newLog: AuditLog = {
    id: "log_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
    userId,
    username,
    fullName,
    action,
    details,
    ipAddress: ip,
    createdAt: new Date().toISOString()
  };
  db.auditLogs.unshift(newLog);
  persistDB();
  saveDocument(COLLECTIONS.auditLogs, newLog.id, newLog);
}

// 1. Auth Endpoint
app.post("/api/auth/login", (req, res) => {
  const { username, password } = req.body;
  if (!username) {
    return res.status(400).json({ error: "Yêu cầu cung cấp Tên đăng nhập hoặc Email" });
  }

  const inputLower = username.toLowerCase().trim();
  const isEmail = inputLower.includes("@");

  let user;
  if (isEmail) {
    if (!inputLower.endsWith("@pdu.edu.vn") && !inputLower.endsWith(".pdu.edu.vn")) {
      return res.status(400).json({ error: "Email đăng nhập phải có đuôi @pdu.edu.vn hoặc @student.pdu.edu.vn" });
    }
    user = db.users.find(u => u.email && u.email.toLowerCase() === inputLower);
  } else {
    user = db.users.find(u => u.username.toLowerCase() === inputLower);
  }

  if (!user) {
    return res.status(401).json({ error: "Tài khoản không tồn tại trên hệ thống" });
  }

  // Validate Password:
  // For demo/sim, checks against pre-loaded list or fallback same name
  const expectedPassword = PASSWORDS_BY_USERNAME[user.username] || user.username;
  if (password !== expectedPassword) {
    return res.status(401).json({ error: "Mật khẩu không chính xác" });
  }

  // Record Audit
  logAction(user.id, user.username, user.fullName, "Đăng nhập", "Người dùng đăng nhập thành công vào hệ thống");

  // Return User info & a simulated token
  res.json({
    user,
    token: `sim_jwt_token_${user.id}_${Date.now()}`
  });
});

// 2. Change Password
app.post("/api/auth/change-password", (req, res) => {
  const { userId, currentPassword, newPassword } = req.body;
  
  const user = db.users.find(u => u.id === userId);
  if (!user) {
    return res.status(404).json({ error: "Không tìm thấy người dùng" });
  }

  const expectedPassword = PASSWORDS_BY_USERNAME[user.username] || user.username;
  if (currentPassword !== expectedPassword) {
    return res.status(400).json({ error: "Mật khẩu hiện tại không chính xác" });
  }

  // Save new password
  PASSWORDS_BY_USERNAME[user.username] = newPassword;
  user.passwordChanged = true;
  persistDB();
  saveDocument(COLLECTIONS.passwordStore, user.username, { password: newPassword });
  saveDocument(COLLECTIONS.users, user.id, user);

  logAction(user.id, user.username, user.fullName, "Đổi mật khẩu", "Mật khẩu thay đổi lần đầu hoàn tất");
  res.json({ success: true, message: "Đổi mật khẩu thành công!" });
});

// 3. User Listing & Management
app.get("/api/users", (req, res) => {
  res.json(db.users);
});

app.post("/api/users", (req, res) => {
  const { username, fullName, role, facultyId, classId, email } = req.body;
  
  if (!username || !fullName || !role) {
    return res.status(400).json({ error: "Vui lòng nhập đầy đủ thông tin bắt buộc" });
  }

  const exits = db.users.some(u => u.username === username);
  if (exits) {
    return res.status(400).json({ error: "Tên đăng nhập hoặc MSSV đã tồn tại" });
  }

  const newUser: User = {
    id: "user_" + Date.now(),
    username,
    fullName,
    role,
    facultyId,
    classId,
    email: email || `${username}@pdu.edu.vn`,
    passwordChanged: false
  };

  db.users.push(newUser);
  PASSWORDS_BY_USERNAME[username] = username; // default password is username
  saveDocument(COLLECTIONS.users, newUser.id, newUser);
  saveDocument(COLLECTIONS.passwordStore, username, { password: username });

  // Also auto seed evaluation record if STUDENT / MONITOR
  if (role === Role.STUDENT || role === Role.MONITOR) {
    // search current evaluating semester
    const activeSem = db.semesters.find(s => s.status === SemesterStatus.EVALUATING);
    if (activeSem) {
      const cls = db.classes.find(c => c.id === classId);
      const isRecordExists = db.evaluations.some(e => e.studentId === newUser.id && e.semesterId === activeSem.id);
      if (!isRecordExists) {
        const newEval = {
          id: "eval_" + Date.now(),
          studentId: newUser.id,
          studentName: newUser.fullName,
          studentMssv: newUser.username,
          classId: classId || "class_dct25a",
          className: cls ? cls.name : "DCT25A",
          facultyId: facultyId || "fac_cntt",
          semesterId: activeSem.id,
          status: EvaluationStatus.NOT_STARTED,
          details: generateEmptyDetails(),
          totalStudentScore: 0,
          totalClassScore: 0,
          totalAdvisorScore: 0,
          ranking: "Chưa đánh giá",
          updatedAt: new Date().toISOString()
        };
        db.evaluations.push(newEval);
        saveDocument(COLLECTIONS.evaluations, newEval.id, newEval);
      }
    }
  }

  persistDB();
  logAction("admin", "admin", "Quản trị viên", "Tạo người dùng", `Thêm mới tài khoản ${fullName} (${username})`);
  res.status(201).json(newUser);
});

app.delete("/api/users/:id", (req, res) => {
  const { id } = req.params;
  const idx = db.users.findIndex(u => u.id === id);
  if (idx !== -1) {
    const u = db.users[idx];
    db.users.splice(idx, 1);
    persistDB();
    deleteDocument(COLLECTIONS.users, id);
    deleteDocument(COLLECTIONS.passwordStore, u.username);
    logAction("admin", "admin", "Quản trị viên", "Xóa người dùng", `Xóa tài khoản ${u.fullName} (${u.username})`);
    return res.json({ success: true });
  }
  res.status(404).json({ error: "Không tìm thấy người dùng" });
});

app.post("/api/users/:id/reset-password", (req, res) => {
  const { id } = req.params;
  const user = db.users.find(u => u.id === id);
  if (!user) {
    return res.status(404).json({ error: "Không tìm thấy người dùng" });
  }

  PASSWORDS_BY_USERNAME[user.username] = user.username;
  user.passwordChanged = false;
  persistDB();
  saveDocument(COLLECTIONS.passwordStore, user.username, { password: user.username });
  saveDocument(COLLECTIONS.users, user.id, user);

  logAction("admin", "admin", "Quản trị viên", "Reset mật khẩu", `Đặt lại mật khẩu mặc định cho ${user.fullName} (${user.username})`);
  res.json({ success: true, message: `Mật khẩu của tài khoản ${user.fullName} đã được đặt lại về mặc định (trùng với tên đăng nhập).` });
});

app.put("/api/users/:id", (req, res) => {
  const { id } = req.params;
  const { fullName, role, facultyId, classId, email } = req.body;

  const user = db.users.find(u => u.id === id);
  if (!user) {
    return res.status(404).json({ error: "Không tìm thấy người dùng" });
  }

  if (!fullName || !role) {
    return res.status(400).json({ error: "Vui lòng nhập đầy đủ thông tin bắt buộc" });
  }

  user.fullName = fullName;
  user.role = role;
  user.facultyId = facultyId;
  user.classId = classId;
  if (email !== undefined) {
    user.email = email;
  }
  saveDocument(COLLECTIONS.users, user.id, user);

  // Đồng bộ thông tin người dùng với evaluations
  db.evaluations.forEach(e => {
    if (e.studentId === user.id) {
      e.studentName = fullName;
      e.facultyId = facultyId || e.facultyId;
      e.classId = classId || e.classId;
      const cls = db.classes.find(c => c.id === classId);
      if (cls) {
        e.className = cls.name;
      }
      saveDocument(COLLECTIONS.evaluations, e.id, e);
    }
  });

  persistDB();
  logAction("admin", "admin", "Quản trị viên", "Cập nhật người dùng", `Sửa đổi tài khoản ${fullName} (${user.username})`);
  res.json(user);
});

// 4. Faculties
app.get("/api/faculties", (req, res) => {
  res.json(db.faculties);
});

app.post("/api/faculties", (req, res) => {
  const { name, code } = req.body;
  if (!name || !code) return res.status(400).json({ error: "Vui lòng nhập Tên và Mã khoa" });
  const newFaculty: Faculty = {
    id: "fac_" + Date.now(),
    name,
    code
  };
  db.faculties.push(newFaculty);
  persistDB();
  saveDocument(COLLECTIONS.faculties, newFaculty.id, newFaculty);
  res.status(201).json(newFaculty);
});

app.put("/api/faculties/:id", (req, res) => {
  const { id } = req.params;
  const { name, code } = req.body;
  const fac = db.faculties.find(f => f.id === id);
  if (!fac) return res.status(404).json({ error: "Không tìm thấy khoa" });

  if (!name || !code) return res.status(400).json({ error: "Tên khoa và mã khoa không được để trống" });
  
  fac.name = name;
  fac.code = code;
  persistDB();
  saveDocument(COLLECTIONS.faculties, fac.id, fac);
  res.json(fac);
});

app.delete("/api/faculties/:id", (req, res) => {
  const { id } = req.params;
  const facIdx = db.faculties.findIndex(f => f.id === id);
  if (facIdx === -1) return res.status(404).json({ error: "Không tìm thấy khoa" });

  // Safety check: check if any users or classes are linked to this faculty
  const hasUsers = db.users.some(u => u.facultyId === id);
  const hasClasses = db.classes.some(c => c.facultyId === id);
  if (hasUsers || hasClasses) {
    return res.status(400).json({ error: "Không thể xóa khoa này do vẫn còn tài khoản người dùng hoặc lớp học đang liên kết!" });
  }

  db.faculties.splice(facIdx, 1);
  persistDB();
  deleteDocument(COLLECTIONS.faculties, id);
  res.json({ success: true });
});

// 5. Classes
app.get("/api/classes", (req, res) => {
  res.json(db.classes);
});

app.post("/api/classes", (req, res) => {
  const { name, facultyId, advisorId } = req.body;
  if (!name || !facultyId || !advisorId) return res.status(400).json({ error: "Thiếu dữ liệu tạo lớp học" });
  const newClass: Class = {
    id: "class_" + Date.now(),
    name,
    facultyId,
    advisorId
  };
  db.classes.push(newClass);
  persistDB();
  saveDocument(COLLECTIONS.classes, newClass.id, newClass);
  res.status(201).json(newClass);
});

app.put("/api/classes/:id", (req, res) => {
  const { id } = req.params;
  const { name, facultyId, advisorId } = req.body;
  const cls = db.classes.find(c => c.id === id);
  if (!cls) return res.status(404).json({ error: "Không tìm thấy lớp học" });

  if (!name || !facultyId || !advisorId) return res.status(400).json({ error: "Vui lòng nhập đầy đủ thông tin: Tên lớp, Khoa và Giáo viên chủ nhiệm" });

  cls.name = name;
  cls.facultyId = facultyId;
  cls.advisorId = advisorId;
  saveDocument(COLLECTIONS.classes, cls.id, cls);
  
  db.evaluations.forEach(e => {
    if (e.classId === id) {
      e.className = name;
      saveDocument(COLLECTIONS.evaluations, e.id, e);
    }
  });

  persistDB();
  res.json(cls);
});

app.delete("/api/classes/:id", (req, res) => {
  const { id } = req.params;
  const clsIdx = db.classes.findIndex(c => c.id === id);
  if (clsIdx === -1) return res.status(404).json({ error: "Không tìm thấy lớp học" });

  const hasUsers = db.users.some(u => u.classId === id);
  if (hasUsers) {
    return res.status(400).json({ error: "Không thể xóa lớp học này do vẫn còn tài khoản sinh viên thuộc lớp đang tồn tại!" });
  }

  db.classes.splice(clsIdx, 1);
  persistDB();
  deleteDocument(COLLECTIONS.classes, id);
  res.json({ success: true });
});

// 6. Semesters
app.get("/api/semesters", (req, res) => {
  res.json(db.semesters);
});

app.post("/api/semesters", (req, res) => {
  const { name, startDate, endDate, status } = req.body;
  if (!name || !startDate || !endDate) return res.status(400).json({ error: "Thiếu thông tin học kỳ" });
  
  // If we set new active semester, close previous active ones
  if (status === SemesterStatus.EVALUATING) {
    db.semesters.forEach(s => {
      if (s.status === SemesterStatus.EVALUATING) {
        s.status = SemesterStatus.CLOSED;
        saveDocument(COLLECTIONS.semesters, s.id, s);
      }
    });
  }

  const newSemester: Semester = {
    id: "sem_" + Date.now(),
    name,
    startDate,
    endDate,
    status: status || SemesterStatus.UNOPENED
  };

  db.semesters.push(newSemester);
  saveDocument(COLLECTIONS.semesters, newSemester.id, newSemester);
  
  // Auto-create evaluations for all students in evaluating semester
  if (newSemester.status === SemesterStatus.EVALUATING) {
    db.users.forEach(u => {
      if (u.role === Role.STUDENT || u.role === Role.MONITOR) {
        const cls = db.classes.find(c => c.id === u.classId);
        const newE = {
          id: "eval_" + Date.now() + "_" + u.username,
          studentId: u.id,
          studentName: u.fullName,
          studentMssv: u.username,
          classId: u.classId || "class_dct25a",
          className: cls ? cls.name : "DCT25A",
          facultyId: u.facultyId || "fac_cntt",
          semesterId: newSemester.id,
          status: EvaluationStatus.NOT_STARTED,
          details: generateEmptyDetails(),
          totalStudentScore: 0,
          totalClassScore: 0,
          totalAdvisorScore: 0,
          ranking: "Chưa đánh giá",
          updatedAt: new Date().toISOString()
        };
        db.evaluations.push(newE);
        saveDocument(COLLECTIONS.evaluations, newE.id, newE);
      }
    });
  }

  persistDB();
  res.status(201).json(newSemester);
});

app.put("/api/semesters/:id", (req, res) => {
  const { id } = req.params;
  const { name, startDate, endDate, status } = req.body;
  const sem = db.semesters.find(s => s.id === id);
  if (!sem) return res.status(404).json({ error: "Không tìm thấy học kỳ" });

  if (name) sem.name = name;
  if (startDate) sem.startDate = startDate;
  if (endDate) sem.endDate = endDate;

  if (status && status !== sem.status) {
    if (status === SemesterStatus.EVALUATING) {
      // close others
      db.semesters.forEach(s => {
        if (s.status === SemesterStatus.EVALUATING) {
          s.status = SemesterStatus.CLOSED;
          saveDocument(COLLECTIONS.semesters, s.id, s);
        }
      });
    }
    sem.status = status;

    // Check if we need to auto-create evaluation forms for students
    if (status === SemesterStatus.EVALUATING) {
      db.users.forEach(u => {
        if (u.role === Role.STUDENT || u.role === Role.MONITOR) {
          const cls = db.classes.find(c => c.id === u.classId);
          const alreadyHas = db.evaluations.some(e => e.studentId === u.id && e.semesterId === sem.id);
          if (!alreadyHas) {
            const newE = {
              id: "eval_" + Date.now() + "_" + u.username,
              studentId: u.id,
              studentName: u.fullName,
              studentMssv: u.username,
              classId: u.classId || "class_dct25a",
              className: cls ? cls.name : "DCT25A",
              facultyId: u.facultyId || "fac_cntt",
              semesterId: sem.id,
              status: EvaluationStatus.NOT_STARTED,
              details: generateEmptyDetails(),
              totalStudentScore: 0,
              totalClassScore: 0,
              totalAdvisorScore: 0,
              ranking: "Chưa đánh giá",
              updatedAt: new Date().toISOString()
            };
            db.evaluations.push(newE);
            saveDocument(COLLECTIONS.evaluations, newE.id, newE);
          }
        }
      });
    }
  }

  saveDocument(COLLECTIONS.semesters, sem.id, sem);
  persistDB();
  res.json(sem);
});

// 7. Evaluations (Core Workflow)
app.get("/api/evaluations", (req, res) => {
  res.json(db.evaluations);
});

// Delete evaluation
app.delete("/api/evaluations/:id", (req, res) => {
  const { id } = req.params;
  const idx = db.evaluations.findIndex(e => e.id === id);
  if (idx === -1) {
    return res.status(404).json({ error: "Không tìm thấy phiếu" });
  }
  const deleted = db.evaluations.splice(idx, 1)[0];
  
  persistDB();
  deleteDocument(COLLECTIONS.evaluations, id);
  res.json({ message: "Xóa phiếu đánh giá thành công", id: deleted.id });
});

// Update particular evaluation point/details
app.post("/api/evaluations/:id/scores", (req, res) => {
  const { id } = req.params;
  const { role, details, fieldType, advisorFeedback } = req.body; // fieldType is 'studentScore' | 'classScore' | 'advisorScore'
  
  const evaluation = db.evaluations.find(e => e.id === id);
  if (!evaluation) {
    return res.status(404).json({ error: "Không tìm thấy phiếu đánh giá" });
  }

  // Map details points
  evaluation.details = evaluation.details.map(d => {
    const inputItem = details.find((x: any) => x.itemId === d.itemId);
    if (inputItem) {
      let incomingVal = parseInt(inputItem[fieldType]) || 0;
      if (incomingVal > d.maxScore) incomingVal = d.maxScore; // Caps score defense
      if (incomingVal < 0) incomingVal = 0;

      return {
        ...d,
        [fieldType]: incomingVal,
        note: inputItem.note !== undefined ? inputItem.note : d.note,
        evidenceUrl: inputItem.evidenceUrl !== undefined ? inputItem.evidenceUrl : d.evidenceUrl,
        evidenceName: inputItem.evidenceName !== undefined ? inputItem.evidenceName : d.evidenceName
      };
    }
    return d;
  });

  // Re-sum totals
  evaluation.totalStudentScore = Math.max(0, Math.min(100, evaluation.details.reduce((s, x) => s + (x.studentScore || 0), 0)));
  evaluation.totalClassScore = Math.max(0, Math.min(100, evaluation.details.reduce((s, x) => s + (x.classScore || 0), 0)));
  evaluation.totalAdvisorScore = Math.max(0, Math.min(100, evaluation.details.reduce((s, x) => s + (x.advisorScore || 0), 0)));

  if (advisorFeedback !== undefined) {
    evaluation.advisorFeedback = advisorFeedback;
  }

  // Re-evaluate rank based on standard active scores
  const scoreForRank = evaluation.status === EvaluationStatus.ADVISOR_APPROVED || evaluation.status === EvaluationStatus.FACULTY_APPROVED
    ? (evaluation.totalClassScore || evaluation.totalAdvisorScore || 0)
    : (evaluation.status === EvaluationStatus.CLASS_SUBMITTED ? evaluation.totalClassScore : evaluation.totalStudentScore);

  evaluation.ranking = calculateRank(scoreForRank, db.systemConfig);
  evaluation.updatedAt = new Date().toISOString();

  persistDB();
  saveDocument(COLLECTIONS.evaluations, evaluation.id, evaluation);
  res.json(evaluation);
});

// Status changes & Transitions
app.post("/api/evaluations/:id/status", (req, res) => {
  const { id } = req.params;
  const { status, remarks, actorUserId } = req.body;
  
  const evaluation = db.evaluations.find(e => e.id === id);
  if (!evaluation) return res.status(404).json({ error: "Không tìm thấy phiếu" });

  evaluation.status = status;
  if (remarks) {
    evaluation.advisorFeedback = remarks;
  }

  // Recalculate rank
  const scoreForRank = status === EvaluationStatus.ADVISOR_APPROVED || status === EvaluationStatus.FACULTY_APPROVED
    ? (evaluation.totalClassScore || evaluation.totalAdvisorScore || 0)
    : (status === EvaluationStatus.CLASS_SUBMITTED ? evaluation.totalClassScore : evaluation.totalStudentScore);

  evaluation.ranking = calculateRank(scoreForRank, db.systemConfig);
  evaluation.updatedAt = new Date().toISOString();

  // Create real notification
  const actor = db.users.find(u => u.id === actorUserId) || { fullName: "Hệ thống" };
  const studentUser = db.users.find(u => u.id === evaluation.studentId);
  
  if (studentUser) {
    let msgTitle = "";
    let msgContent = "";
    let alertType: "INFO" | "SUCCESS" | "WARNING" | "DANGER" = "INFO";

    if (status === EvaluationStatus.STUDENT_SUBMITTED) {
      msgTitle = "Bạn đã nộp phiếu tự đánh giá";
      msgContent = "Phiếu đánh giá rèn luyện học kỳ đã được gửi lên ban cán sự lớp để chấm xét.";
      alertType = "SUCCESS";
    } else if (status === EvaluationStatus.ADVISOR_APPROVED) {
      msgTitle = "Cố vấn học tập đã duyệt phiếu";
      msgContent = `CVHT ${actor.fullName} đã xét duyệt hoàn tất. Điểm tổng kết đạt: ${evaluation.totalAdvisorScore} (${evaluation.ranking}).`;
      alertType = "SUCCESS";
    } else if (status === EvaluationStatus.FACULTY_APPROVED) {
      msgTitle = "Khoa duyệt & Khóa kết quả";
      msgContent = `Khoa đã phê duyệt chính thức kết quả rèn luyện học kỳ mới. Điểm cuối cùng: ${evaluation.totalAdvisorScore}.`;
      alertType = "INFO";
    } else if (status === EvaluationStatus.NOT_STARTED) {
      // Returned for edit
      msgTitle = "Yêu cầu chỉnh sửa phiếu rèn luyện";
      msgContent = `CVHT đã trả lại phiếu yêu cầu bổ sung minh chứng. Nội dung nhắn: ${remarks || "Vui lòng xem lại!"}`;
      alertType = "WARNING";
    }

    const newNoti = {
      id: "not_" + Date.now(),
      userId: studentUser.id,
      title: msgTitle,
      content: msgContent,
      type: alertType,
      isRead: false,
      createdAt: new Date().toISOString()
    };
    db.notifications.push(newNoti);
    saveDocument(COLLECTIONS.notifications, newNoti.id, newNoti);
  }

  persistDB();
  saveDocument(COLLECTIONS.evaluations, evaluation.id, evaluation);
  res.json(evaluation);
});

// Class or Advisor batch approval
app.post("/api/evaluations/batch-approve", (req, res) => {
  const { evaluationIds, status, actorUserId } = req.body;
  
  if (!evaluationIds || !Array.isArray(evaluationIds)) {
    return res.status(400).json({ error: "Danh sách phiếu không hợp lệ" });
  }

  let count = 0;
  db.evaluations.forEach(e => {
    if (evaluationIds.includes(e.id)) {
      e.status = status;
      e.updatedAt = new Date().toISOString();
      
      // If advisor approves, make sure advisorScore is copied from classScore if it was 0
      if (status === EvaluationStatus.ADVISOR_APPROVED) {
        e.details.forEach(d => {
          if (!d.advisorScore) d.advisorScore = d.classScore || d.studentScore || 0;
        });
        e.totalAdvisorScore = Math.max(0, Math.min(100, e.details.reduce((s, x) => s + x.advisorScore, 0)));
        e.ranking = calculateRank(e.totalAdvisorScore, db.systemConfig);
      } else if (status === EvaluationStatus.FACULTY_APPROVED) {
        e.ranking = calculateRank(e.totalAdvisorScore, db.systemConfig);
      }

      saveDocument(COLLECTIONS.evaluations, e.id, e);
      count++;
    }
  });

  persistDB();
  res.json({ success: true, count });
});

// 8. Evidence Storage (Simulated)
app.post("/api/evidences", (req, res) => {
  const { evaluationId, itemId, fileName, fileType, fileSize, contentBase64, uploadedBy } = req.body;
  if (!evaluationId || !itemId || !fileName) {
    return res.status(400).json({ error: "Lỗi nội dung tải lên" });
  }

  // 10MB limit enforcement
  const sizeLimitBytes = db.systemConfig.fileSizeLimitMb * 1024 * 1024;
  if (fileSize > sizeLimitBytes) {
    return res.status(400).json({ error: `File vượt quá kích thước cho phép tối đa ${db.systemConfig.fileSizeLimitMb}MB` });
  }

  const newEvidence: Evidence = {
    id: "evi_" + Date.now(),
    evaluationId,
    itemId,
    fileName,
    fileType,
    fileSize,
    uploadedBy,
    uploadedAt: new Date().toISOString(),
    contentBase64
  };

  db.evidences.push(newEvidence);
  saveDocument(COLLECTIONS.evidences, newEvidence.id, newEvidence);

  // Link back to evaluation detail item!
  const evalRec = db.evaluations.find(e => e.id === evaluationId);
  if (evalRec) {
    const detail = evalRec.details.find(d => d.itemId === itemId);
    if (detail) {
      detail.evidenceName = fileName;
      detail.evidenceUrl = `/api/evidences/download/${newEvidence.id}`;
    }
    saveDocument(COLLECTIONS.evaluations, evalRec.id, evalRec);
  }

  persistDB();
  res.status(201).json(newEvidence);
});

// Download evidence mock
app.get("/api/evidences/download/:id", (req, res) => {
  const { id } = req.params;
  const evi = db.evidences.find(e => e.id === id);
  if (!evi) return res.status(404).send("File not found");
  
  if (evi.contentBase64) {
    // simulated base64 download
    const matches = evi.contentBase64.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    if (matches && matches.length === 3) {
      const contentType = matches[1];
      const base64Data = matches[2];
      const buffer = Buffer.from(base64Data, 'base64');
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${encodeURIComponent(evi.fileName)}"`,
        'Content-Length': buffer.length
      });
      return res.end(buffer);
    }
  }
  res.send(`This is a mock response for file: ${evi.fileName} (${(evi.fileSize / 1024).toFixed(2)} KB)`);
});

// 9. Notifications
app.get("/api/notifications/:userId", (req, res) => {
  const { userId } = req.params;
  const list = db.notifications.filter(n => n.userId === userId);
  res.json(list);
});

app.post("/api/notifications/:id/read", (req, res) => {
  const { id } = req.params;
  const not = db.notifications.find(n => n.id === id);
  if (not) {
    not.isRead = true;
    persistDB();
    saveDocument(COLLECTIONS.notifications, not.id, not);
    return res.json({ success: true });
  }
  res.status(404).json({ error: "Not found" });
});

// 10. System configs
app.get("/api/config", (req, res) => {
  res.json(db.systemConfig);
});

app.post("/api/config", (req, res) => {
  db.systemConfig = { ...db.systemConfig, ...req.body };
  persistDB();
  saveDocument(COLLECTIONS.systemConfig, "cfg_default", db.systemConfig);
  res.json(db.systemConfig);
});

// 11. Audit logs
app.get("/api/audit-logs", (req, res) => {
  res.json(db.auditLogs.slice(0, 100)); // serve last 100
});

// 12. Student Bulk Excel Importer Simulator
app.post("/api/import-students", (req, res) => {
  const { studentsList, facultyId, classId } = req.body;
  if (!studentsList || !Array.isArray(studentsList)) {
    return res.status(400).json({ error: "Dữ liệu danh sách Excel sinh viên không đúng loại" });
  }

  let added = 0;
  let updated = 0;
  const activeSem = db.semesters.find(s => s.status === SemesterStatus.EVALUATING);
  const cls = db.classes.find(c => c.id === classId);

  studentsList.forEach(raw => {
    const { mssv, hoDem, ten } = raw;
    if (!mssv || !ten) return;

    // Filter duplicate MSSV
    const existingIdx = db.users.findIndex(u => u.username === mssv);
    
    if (existingIdx !== -1) {
      // Update
      const oldUser = db.users[existingIdx];
      oldUser.fullName = `${hoDem || ""} ${ten}`.trim();
      oldUser.facultyId = facultyId || oldUser.facultyId;
      oldUser.classId = classId || oldUser.classId;
      saveDocument(COLLECTIONS.users, oldUser.id, oldUser);
      updated++;
    } else {
      // Insert new
      const newUser: User = {
        id: "user_" + Date.now() + "_" + Math.floor(Math.random() * 100),
        username: mssv,
        fullName: `${hoDem || ""} ${ten}`.trim(),
        role: Role.STUDENT,
        facultyId: facultyId || "fac_cntt",
        classId: classId || "class_dct25a",
        email: `${mssv}@student.pdu.edu.vn`,
        passwordChanged: false
      };
      
      db.users.push(newUser);
      PASSWORDS_BY_USERNAME[mssv] = mssv; // Auto set default pwd = MSSV
      saveDocument(COLLECTIONS.users, newUser.id, newUser);
      saveDocument(COLLECTIONS.passwordStore, mssv, { password: mssv });

      // Auto start empty evaluation records
      if (activeSem) {
        const newEval = {
          id: "eval_" + Date.now() + "_" + mssv,
          studentId: newUser.id,
          studentName: newUser.fullName,
          studentMssv: newUser.username,
          classId: classId || "class_dct25a",
          className: cls ? cls.name : "DCT25A",
          facultyId: facultyId || "fac_cntt",
          semesterId: activeSem.id,
          status: EvaluationStatus.NOT_STARTED,
          details: generateEmptyDetails(),
          totalStudentScore: 0,
          totalClassScore: 0,
          totalAdvisorScore: 0,
          ranking: "Chưa đánh giá",
          updatedAt: new Date().toISOString()
        };
        db.evaluations.push(newEval);
        saveDocument(COLLECTIONS.evaluations, newEval.id, newEval);
      }

      added++;
    }
  });

  persistDB();
  logAction("advisor", "advisor_import", "Cố vấn / Giảng viên", "Nhập danh sách sinh viên", `Import thành công danh sách sinh viên lớp ${cls ? cls.name : "Mới"}, thêm ${added} và cập nhật ${updated}`);
  res.json({ success: true, added, updated });
});

// ==================== ZALO COVANTAP INTERACTION APIS ====================

// 1. Get Zalo groups
app.get("/api/zalo/groups", (req, res) => {
  const { advisorId, classId } = req.query;
  let list = db.zaloGroups || [];
  if (advisorId) {
    list = list.filter(g => g.advisorId === advisorId || g.teacherId === advisorId);
  }
  if (classId) {
    list = list.filter(g => g.classId === classId);
  }
  res.json(list);
});

// 2. Create Zalo group
app.post("/api/zalo/groups", (req, res) => {
  const { groupName, schoolYear, classId, advisorId } = req.body;
  if (!groupName || !schoolYear || !classId) {
    return res.status(400).json({ error: "Thiếu thông tin bắt đầu tạo nhóm Zalo" });
  }
  const newGroup: ZaloGroup = {
    id: "zalo_g_" + Date.now(),
    groupName,
    schoolYear,
    classId,
    advisorId: advisorId || "",
    teacherId: advisorId || "",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: "ACTIVE"
  };
  if (!db.zaloGroups) db.zaloGroups = [];
  db.zaloGroups.push(newGroup);
  persistDB();
  saveDocument(COLLECTIONS.zaloGroups, newGroup.id, newGroup);
  res.json(newGroup);
});

// 3. Get Zalo group members
app.get("/api/zalo/groups/:groupId/members", (req, res) => {
  const { groupId } = req.params;
  const list = (db.zaloGroupMembers || []).filter(m => m.groupId === groupId);
  res.json(list);
});

// 4. Sync class users to Zalo group members
app.post("/api/zalo/groups/:groupId/sync-members", (req, res) => {
  const { groupId } = req.params;
  const group = (db.zaloGroups || []).find(g => g.id === groupId);
  if (!group) {
    return res.status(404).json({ error: "Không tìm thấy nhóm Zalo để đồng bộ" });
  }

  // Find all students/monitors in this class
  const classId = group.classId;
  const classUsers = (db.users || []).filter(u => u.classId === classId);
  
  if (!db.zaloGroupMembers) db.zaloGroupMembers = [];

  // Delete existing members for this group first to do a clean sync
  db.zaloGroupMembers = db.zaloGroupMembers.filter(m => m.groupId !== groupId);

  const syncedMembers: ZaloMember[] = [];

  // Add the advisor themselves as member
  const advisor = (db.users || []).find(u => u.id === group.advisorId || u.id === group.teacherId);
  if (advisor) {
    const advisorMember: ZaloMember = {
      id: "member_" + Date.now() + "_adv",
      groupId,
      userId: advisor.id,
      zaloUserId: "zalo_user_" + advisor.username,
      fullName: advisor.fullName,
      role: ZaloMemberRole.ADVISOR,
      joinedAt: group.createdAt
    };
    db.zaloGroupMembers.push(advisorMember);
    syncedMembers.push(advisorMember);
    saveDocument(COLLECTIONS.zaloGroupMembers, advisorMember.id, advisorMember);
  }

  // Add class users
  classUsers.forEach((u, i) => {
    let mRole = ZaloMemberRole.STUDENT;
    if (u.role === Role.MONITOR) {
      mRole = ZaloMemberRole.MONITOR;
    } else if (u.role === Role.ADVISOR) {
      mRole = ZaloMemberRole.ADVISOR;
    }

    const newMember: ZaloMember = {
      id: "member_" + Date.now() + "_" + i,
      groupId,
      userId: u.id,
      zaloUserId: "zalo_u_" + u.username,
      fullName: u.fullName,
      role: mRole,
      joinedAt: group.createdAt
    };
    db.zaloGroupMembers.push(newMember);
    syncedMembers.push(newMember);
    saveDocument(COLLECTIONS.zaloGroupMembers, newMember.id, newMember);
  });

  // Also simulate 2 parents for fun
  const simulatedParents = [
    { fullName: "Nguyễn Văn Phụ Huynh", zaloUserId: "zalo_p_1" },
    { fullName: "Trần Thị Phụ Huynh", zaloUserId: "zalo_p_2" }
  ];
  simulatedParents.forEach((p, i) => {
    const pMember: ZaloMember = {
      id: "member_parent_" + Date.now() + "_" + i,
      groupId,
      zaloUserId: p.zaloUserId,
      fullName: p.fullName,
      role: ZaloMemberRole.PARENT,
      joinedAt: group.createdAt
    };
    db.zaloGroupMembers.push(pMember);
    syncedMembers.push(pMember);
    saveDocument(COLLECTIONS.zaloGroupMembers, pMember.id, pMember);
  });

  persistDB();
  res.json({ success: true, count: syncedMembers.length, members: syncedMembers });
});

// 5. Get messages
app.get("/api/zalo/groups/:groupId/messages", (req, res) => {
  const { groupId } = req.params;
  const list = (db.zaloMessages || []).filter(m => m.groupId === groupId);
  // Return sorted ascending by time
  list.sort((a,b) => new Date(a.createdTime).getTime() - new Date(b.createdTime).getTime());
  res.json(list);
});

// 6. Generate mock dialogue/context list for a Zalo group
app.post("/api/zalo/groups/:groupId/generate-mock-messages", (req, res) => {
  const { groupId } = req.params;
  const group = (db.zaloGroups || []).find(g => g.id === groupId);
  if (!group) {
    return res.status(404).json({ error: "Không tìm thấy nhóm Zalo" });
  }

  const classId = group.classId;
  const classUsers = (db.users || []).filter(u => u.classId === classId);
  const monitor = classUsers.find(u => u.role === Role.MONITOR) || { fullName: "Trần Văn Monitor", username: "monitor1" };
  const student1 = classUsers.find(u => u.role === Role.STUDENT) || { fullName: "Nguyễn Thị Sinhviên", username: "sv1" };
  const student2 = classUsers.find(u => u.role === Role.STUDENT && u.fullName !== student1.fullName) || { fullName: "Lê Hoàng Họcsinh", username: "sv2" };
  const advisor = (db.users || []).find(u => u.id === group.advisorId || u.id === group.teacherId) || { fullName: "Thầy cố vấn", username: "advisor1" };

  // let's delete existing messages for this group for a clean generation
  if (!db.zaloMessages) db.zaloMessages = [];
  db.zaloMessages = db.zaloMessages.filter(m => m.groupId !== groupId);

  const baseDate = new Date();
  baseDate.setDate(baseDate.getDate() - 3); // 3 days ago

  // SESSION 1: 3 days ago, 08:00 - 08:15 (Điểm danh & Lịch học)
  const d1 = new Date(baseDate);
  d1.setHours(8, 0, 0, 0);

  const dialogs = [
    {
      time: new Date(d1),
      senderName: advisor.fullName,
      senderRole: ZaloMemberRole.ADVISOR,
      senderId: "zalo_user_" + advisor.username,
      content: "Chào cả lớp, hôm nay có lịch học trực tuyến chuyên đề kỹ năng rèn luyện lúc 9h nhé. Các em vào đúng giờ để điểm danh. Lớp trưởng đôn đốc các bạn giúp thầy.",
      type: ZaloMessageType.TEXT
    },
    {
      time: new Date(d1.getTime() + 2 * 60 * 1000), // +2 mins
      senderName: monitor.fullName,
      senderRole: ZaloMemberRole.MONITOR,
      senderId: "zalo_u_" + monitor.username,
      content: "Dạ vâng ạ. Các bạn ơi, nghe thầy dặn chưa, chuẩn bị laptop/điện thoại nha. Đúng 8h50 mình vào Link Zoom của Khoa nhé.",
      type: ZaloMessageType.TEXT
    },
    {
      time: new Date(d1.getTime() + 5 * 60 * 1000),
      senderName: student1.fullName,
      senderRole: ZaloMemberRole.STUDENT,
      senderId: "zalo_u_" + student1.username,
      content: "Em đã nhận thông tin ạ. Link Zoom ở đâu thế lớp trưởng ơi?",
      type: ZaloMessageType.TEXT
    },
    {
      time: new Date(d1.getTime() + 7 * 60 * 1000),
      senderName: monitor.fullName,
      senderRole: ZaloMemberRole.MONITOR,
      senderId: "zalo_u_" + monitor.username,
      content: "Link ở trong file thông báo học tập này nha: https://zoom.us/j/123456789",
      type: ZaloMessageType.LINK
    },
    {
      time: new Date(d1.getTime() + 10 * 60 * 1000),
      senderName: student2.fullName,
      senderRole: ZaloMemberRole.STUDENT,
      senderId: "zalo_u_" + student2.username,
      content: "Em cảm ơn ạ. Em thấy link rồi.",
      type: ZaloMessageType.TEXT
    },

    // SESSION 2: 3 days ago (14:00) (More than 30 mins gap!) - Nhắc bài tập
    {
      time: (() => {
        const d = new Date(baseDate);
        d.setHours(14, 0, 0, 0);
        return d;
      })(),
      senderName: advisor.fullName,
      senderRole: ZaloMemberRole.ADVISOR,
      senderId: "zalo_user_" + advisor.username,
      content: "Cảnh báo: Hiện tại hạn chót nộp Minh chứng rèn luyện là trước 17h hôm nay. Thầy kiểm tra thấy lớp mình vẫn còn 5 bạn chưa đăng tải minh chứng trên hệ thống. Lớp trưởng gửi danh sách thầy gửi sau đây và nhắc các bạn hoàn thiện gấp.",
      type: ZaloMessageType.TEXT
    },
    {
      time: (() => {
        const d = new Date(baseDate);
        d.setHours(14, 2, 0, 0);
        return d;
      })(),
      senderName: advisor.fullName,
      senderRole: ZaloMemberRole.ADVISOR,
      senderId: "zalo_user_" + advisor.username,
      content: "Danh_sach_tre_minh_chung.xlsx",
      type: ZaloMessageType.FILE
    },
    {
      time: (() => {
        const d = new Date(baseDate);
        d.setHours(14, 5, 0, 0);
        return d;
      })(),
      senderName: monitor.fullName,
      senderRole: ZaloMemberRole.MONITOR,
      senderId: "zalo_u_" + monitor.username,
      content: "Dạ em nhận file rồi ạ. Em thấy có các bạn: Bình, Long, Lan, Minh, Vy. Các bạn khẩn trương tải file PDF minh chứng rèn luyện lên web trường nha. Sau 17h khóa hệ thống là không cứu được đâu đấy!",
      type: ZaloMessageType.TEXT
    },
    {
      time: (() => {
        const d = new Date(baseDate);
        d.setHours(14, 12, 0, 0);
        return d;
      })(),
      senderName: student1.fullName,
      senderRole: ZaloMemberRole.STUDENT,
      senderId: "zalo_u_" + student1.username,
      content: "Em quên mất, em vừa upload lên rồi. Lớp trưởng check xem thấy của em chưa nhé.",
      type: ZaloMessageType.TEXT
    },
    {
      time: (() => {
        const d = new Date(baseDate);
        d.setHours(14, 15, 0, 0);
        return d;
      })(),
      senderName: monitor.fullName,
      senderRole: ZaloMemberRole.MONITOR,
      senderId: "zalo_u_" + monitor.username,
      content: "Ok, thấy của Vy rồi nhé. Còn Bình, Long, Lan khẩn trương lên nha.",
      type: ZaloMessageType.TEXT
    },

    // SESSION 3: 2 days ago, 19:00 - 19:30 (Tư vấn học tập & tâm lý)
    {
      time: (() => {
        const d = new Date(baseDate);
        d.setDate(d.getDate() + 1);
        d.setHours(19, 0, 0, 0);
        return d;
      })(),
      senderName: "Trần Thị Phụ Huynh",
      senderRole: ZaloMemberRole.PARENT,
      senderId: "zalo_p_2",
      content: "Chào thầy cố vấn, em là phụ huynh của cháu Long. Cháu dạo này hay thức khuya mệt mỏi, phản ánh là chương trình môn Phân tích thiết kế hệ thống khó quá làm cháu nản chí. Thầy tư vấn giúp xem có phương án nào hỗ trợ cho cháu không ạ.",
      type: ZaloMessageType.TEXT
    },
    {
      time: (() => {
        const d = new Date(baseDate);
        d.setDate(d.getDate() + 1);
        d.setHours(19, 10, 0, 0);
        return d;
      })(),
      senderName: advisor.fullName,
      senderRole: ZaloMemberRole.ADVISOR,
      senderId: "zalo_user_" + advisor.username,
      content: "Chào anh chị. Môn PT&TKHT đúng là một môn học chuyên ngành tương đối nặng và đòi hỏi tư duy hệ thống cao. Thầy đã nhận biết được sự khó khăn này. Lớp mình hiện tại có nhóm học tập kèm cặp do bạn Sơn (lớp phó học tập) phụ trách hỗ trợ ngoài giờ. Thầy sẽ phân công thêm bạn Sơn kèm cặp trực tiếp Long để giải đáp bài tập. Đồng thời gia đình nhắc cháu bớt chơi game thức khuya để giữ sức khỏe tốt nhé.",
      type: ZaloMessageType.TEXT
    },
    {
      time: (() => {
        const d = new Date(baseDate);
        d.setDate(d.getDate() + 1);
        d.setHours(19, 18, 0, 0);
        return d;
      })(),
      senderName: "Trần Thị Phụ Huynh",
      senderRole: ZaloMemberRole.PARENT,
      senderId: "zalo_p_2",
      content: "Dạ chân thành cảm ơn thầy đã quan tâm và đưa ra phương án tốt như vậy. Gia đình sẽ khuyên bảo cháu thêm và nhờ bạn Sơn giúp đỡ Long.",
      type: ZaloMessageType.TEXT
    },
    {
      time: (() => {
        const d = new Date(baseDate);
        d.setDate(d.getDate() + 1);
        d.setHours(19, 22, 0, 0);
        return d;
      })(),
      senderName: monitor.fullName,
      senderRole: ZaloMemberRole.MONITOR,
      senderId: "zalo_u_" + monitor.username,
      content: "Em cũng sẽ nhắc Sơn gặp bạn Long vào buổi chiều thứ Năm để cùng làm bài tập nhóm luôn ạ.",
      type: ZaloMessageType.TEXT
    },

    // SESSION 4: 1 day ago, 09:00 - 09:20 (Xử lý tình huống khẩn cấp)
    {
      time: (() => {
        const d = new Date(baseDate);
        d.setDate(d.getDate() + 2);
        d.setHours(9, 0, 0, 0);
        return d;
      })(),
      senderName: student2.fullName,
      senderRole: ZaloMemberRole.STUDENT,
      senderId: "zalo_u_" + student2.username,
      content: "Thầy ơi, em bị sốt xuất huyết nặng phải nhập viện sáng nay. Thầy cho em xin phép nghỉ học các môn tuần này với ạ. Em có giấy xác nhận điều trị của bệnh viện Quảng Ngãi đây ạ.",
      type: ZaloMessageType.TEXT
    },
    {
      time: (() => {
        const d = new Date(baseDate);
        d.setDate(d.getDate() + 2);
        d.setHours(9, 3, 0, 0);
        return d;
      })(),
      senderName: student2.fullName,
      senderRole: ZaloMemberRole.STUDENT,
      senderId: "zalo_u_" + student2.username,
      content: "giay_vien_quang_ngai.jpg",
      type: ZaloMessageType.IMAGE
    },
    {
      time: (() => {
        const d = new Date(baseDate);
        d.setDate(d.getDate() + 2);
        d.setHours(9, 11, 0, 0);
        return d;
      })(),
      senderName: advisor.fullName,
      senderRole: ZaloMemberRole.ADVISOR,
      senderId: "zalo_user_" + advisor.username,
      content: "Thầy đã xem ảnh bệnh án rồi. Sức khỏe là quan trọng nhất, em cứ an tâm điều trị nhé. Thầy sẽ trực tiếp gửi email báo cáo văn phòng khoa và làm đơn xin phép vắng thi/nghỉ học tạm thời cho em để các giảng viên bộ môn tạo điều kiện nghỉ thi và học bù sau. Chúc em mau khỏe!",
      type: ZaloMessageType.TEXT
    },
    {
      time: (() => {
        const d = new Date(baseDate);
        d.setDate(d.getDate() + 2);
        d.setHours(9, 14, 0, 0);
        return d;
      })(),
      senderName: monitor.fullName,
      senderRole: ZaloMemberRole.MONITOR,
      senderId: "zalo_u_" + monitor.username,
      content: "Khổ thân cậu quá. Chúc mau khỏe để sớm đi học lại nhé. Đừng lo lắng chuyện bài vở trên lớp để bọn tớ ghi chép bài hộ cho.",
      type: ZaloMessageType.TEXT
    },
    {
      time: (() => {
        const d = new Date(baseDate);
        d.setDate(d.getDate() + 2);
        d.setHours(9, 17, 0, 0);
        return d;
      })(),
      senderName: student2.fullName,
      senderRole: ZaloMemberRole.STUDENT,
      senderId: "zalo_u_" + student2.username,
      content: "Dạ em vô cùng biết ơn thầy và cả lớp nhiều ạ!",
      type: ZaloMessageType.TEXT
    }
  ];

  dialogs.forEach((dg, index) => {
    const freshMsg: ZaloMessage = {
      id: "msg_" + Date.now() + "_" + index,
      groupId,
      senderId: dg.senderId,
      senderName: dg.senderName,
      senderRole: dg.senderRole,
      messageType: dg.type as any,
      content: dg.content,
      createdTime: dg.time.toISOString()
    };
    db.zaloMessages.push(freshMsg);
    saveDocument(COLLECTIONS.zaloMessages, freshMsg.id, freshMsg);
  });

  persistDB();
  res.json({ success: true, count: dialogs.length });
});

// 6b. Import parsed messages for a Zalo group
app.post("/api/zalo/groups/:groupId/import-messages", (req, res) => {
  const { groupId } = req.params;
  const { messages: importedMsgs, clearExisting } = req.body; 
  const group = (db.zaloGroups || []).find(g => g.id === groupId);
  if (!group) {
    return res.status(404).json({ error: "Không tìm thấy nhóm Zalo để import" });
  }

  if (!importedMsgs || !Array.isArray(importedMsgs) || importedMsgs.length === 0) {
    return res.status(400).json({ error: "Không có dữ liệu tin nhắn hợp lệ" });
  }

  if (!db.zaloMessages) db.zaloMessages = [];

  if (clearExisting) {
    db.zaloMessages = db.zaloMessages.filter(m => m.groupId !== groupId);
  }

  const addedMsgs: ZaloMessage[] = [];
  importedMsgs.forEach((msg, index) => {
    const fMsg: ZaloMessage = {
      id: "msg_import_" + Date.now() + "_" + index + "_" + Math.floor(Math.random() * 1000),
      groupId,
      senderId: "zalo_u_" + (msg.senderName || "user").toLowerCase().replace(/[^a-z0-9]/g, "_").substring(0, 15),
      senderName: msg.senderName || "Thành viên Zalo",
      senderRole: msg.senderRole || ZaloMemberRole.STUDENT,
      messageType: msg.messageType || ZaloMessageType.TEXT,
      content: msg.content || "",
      createdTime: msg.createdTime || new Date().toISOString()
    };
    db.zaloMessages.push(fMsg);
    saveDocument(COLLECTIONS.zaloMessages, fMsg.id, fMsg);
    addedMsgs.push(fMsg);
  });

  persistDB();
  res.json({ success: true, count: addedMsgs.length, messages: addedMsgs });
});

// 7. Get sessions list
app.get("/api/zalo/groups/:groupId/sessions", (req, res) => {
  const { groupId } = req.params;
  const list = (db.zaloWorkingSessions || []).filter(s => s.groupId === groupId);
  list.sort((a,b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()); // descending by start time
  res.json(list);
});

// 8. Auto Slice Sessions & Generate Working Log using Gemini
app.post("/api/zalo/groups/:groupId/generate-sessions", async (req, res) => {
  const { groupId } = req.params;
  const group = (db.zaloGroups || []).find(g => g.id === groupId);
  if (!group) {
    return res.status(404).json({ error: "Không tìm thấy nhóm Zalo" });
  }

  // Get messages for this group sorted chronologically ascending
  const msgs = (db.zaloMessages || []).filter(m => m.groupId === groupId);
  msgs.sort((a,b) => new Date(a.createdTime).getTime() - new Date(b.createdTime).getTime());

  if (msgs.length === 0) {
    return res.json({ success: true, count: 0, message: "Không có tin nhắn nào để tạo phiên làm việc" });
  }

  // Slice into segments based on 30 minutes silence rule
  const segmentMsgs: ZaloMessage[][] = [];
  let currentSegment: ZaloMessage[] = [msgs[0]];

  for (let i = 1; i < msgs.length; i++) {
    const prevTime = new Date(msgs[i-1].createdTime).getTime();
    const currTime = new Date(msgs[i].createdTime).getTime();
    const diffMins = (currTime - prevTime) / (1000 * 60);

    if (diffMins > 30) {
      // 30 mins silence rule! Start new segment
      segmentMsgs.push(currentSegment);
      currentSegment = [msgs[i]];
    } else {
      currentSegment.push(msgs[i]);
    }
  }
  segmentMsgs.push(currentSegment);

  // Initialize Gemini client on demand
  let geminiApiAvailable = false;
  let aiClient: any = null;
  if (process.env.GEMINI_API_KEY) {
    try {
      const { GoogleGenAI } = await import("@google/genai");
      aiClient = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });
      geminiApiAvailable = true;
      console.log("[GEMINI] AI client loaded for Zalo work logs analysis.");
    } catch (e) {
      console.error("[GEMINI ERROR] Could not initialize GoogleGenAI:", e);
    }
  }

  const generatedSessions: ZaloWorkingSession[] = [];

  // Delete existing sessions for this group to rebuild
  if (!db.zaloWorkingSessions) db.zaloWorkingSessions = [];
  db.zaloWorkingSessions = db.zaloWorkingSessions.filter(s => s.groupId !== groupId);

  const matchedClass = (db.classes || []).find(c => c.id === group.classId);
  const className = matchedClass ? matchedClass.name : "Lớp chủ nhiệm";
  const matchedAdvisor = (db.users || []).find(u => u.id === group.advisorId || u.id === group.teacherId);
  const advisorName = matchedAdvisor ? matchedAdvisor.fullName : "Giáo viên chủ nhiệm";

  for (let i = 0; i < segmentMsgs.length; i++) {
    const sMsgs = segmentMsgs[i];
    const firstMsg = sMsgs[0];
    const lastMsg = sMsgs[sMsgs.length - 1];

    const startTime = firstMsg.createdTime;
    const endTime = lastMsg.createdTime;
    const durationMs = new Date(endTime).getTime() - new Date(startTime).getTime();
    const durationMinutes = Math.max(1, Math.round(durationMs / (1000 * 60)));

    const teacherMessages = sMsgs.filter(m => m.senderRole === ZaloMemberRole.ADVISOR || m.senderRole === ZaloMemberRole.TEACHER).length;
    const studentMessages = sMsgs.filter(m => m.senderRole === ZaloMemberRole.STUDENT || m.senderRole === ZaloMemberRole.MONITOR).length;
    const parentMessages = sMsgs.filter(m => m.senderRole === ZaloMemberRole.PARENT).length;

    // Concatenate dialog string for analysis
    const dialogTranscript = sMsgs.map(m => `[${new Date(m.createdTime).toLocaleTimeString("vi-VN")}] [${m.senderRole}] ${m.senderName}: ${m.content}`).join("\n");

    let topic = "";
    let summary = "";
    let categories: string[] = [];
    let workJournal = "";

    // Ask Gemini to analyze
    if (geminiApiAvailable && aiClient) {
      try {
        const prompt = `Bạn là một trợ lý AI chuyên môn quản lý giáo dục Việt Nam. Hãy phân tích đoạn hội thoại chat Zalo lớp học sau đây giữa Giáo viên chủ nhiệm/Cố vấn học tập, Ban cán sự lớp, Học sinh và Phụ huynh để sinh nhật ký công tác (Working Log).
        
Đoạn hội thoại thuộc ngày ${new Date(startTime).toLocaleDateString("vi-VN")}, của Lớp ${className}, do Cố vấn/Giáo viên ${advisorName} điều phối.

HỘI THOẠI TRONG PHIÊN LÀM VIỆC:
${dialogTranscript}

YÊU CẦU: Hãy trả về kết quả dưới dạng cấu trúc JSON duy nhất. JSON cần có các trường chính xác sau đây:
{
  "topic": "Tiêu đề ngắn gọn phản ánh đúng chủ đề chính trao đổi (vd: Nhắc nhở nộp minh chứng rèn luyện)",
  "summary": "Tóm tắt ngắn gọn các sự kiện trong phiên chat (1-2 câu)",
  "categories": ["Một hoặc nhiều nhãn danh mục chính xác từ danh sách sau: 'Điểm danh', 'Nhắc bài tập', 'Thông báo lịch học', 'Tư vấn học tập', 'Tư vấn tâm lý', 'Khen thưởng', 'Kỷ luật', 'Hộp phụ huynh', 'Hoạt động ngoại khóa', 'Hướng nghiệp', 'Hỗ trợ sinh viên', 'Xử lý tình huống khẩn cấp', 'Khác'"],
  "workJournal": "Văn bản Nhật ký Công tác của Giáo viên chủ nhiệm chi tiết theo mẫu chuẩn sau:\\n\\nNgày: DD/MM/YYYY\\nLớp: <Tên lớp>\\nGiáo viên/Cố vấn: <Tên GV>\\n\\n<Thời gian bắt đầu> - <Thời gian kết thúc>\\nChủ đề: <Chủ đề>\\nNội dung:\\n- <Nội dung chi tiết 1>\\n- <Nội dung chi tiết 2>\\nKết quả: <Kết quả thu được, mức độ phản hồi của học sinh, phụ huynh>"
}`;

        const response = await aiClient.models.generateContent({
          model: "gemini-3.5-flash",
          contents: prompt,
          config: {
            responseMimeType: "application/json"
          }
        });

        const rawText = response.text || "";
        const parsed = JSON.parse(rawText.trim());
        topic = parsed.topic || "Phiên tương tác lớp";
        summary = parsed.summary || "Giáo viên và lớp học trao đổi định kỳ.";
        categories = parsed.categories || ["Khác"];
        workJournal = parsed.workJournal || "";

      } catch (e) {
        console.error("[GEMINI ERROR] Request or Parse failed, using heuristic fallback:", e);
      }
    }

    // Heuristic Fallback if Gemini failed or is not configured
    if (!topic || !summary || !workJournal || categories.length === 0) {
      const textConcat = sMsgs.map(m => m.content.toLowerCase()).join(" ");
      if (textConcat.includes("minh chứng") || textConcat.includes("nộp") || textConcat.includes("bài tập")) {
        topic = "Nhắc nhở hoàn thiện minh chứng và nộp bài tập";
        summary = "Giáo viên gửi danh sách cảnh báo những sinh viên chưa nộp minh chứng rèn luyện và yêu cầu nộp trước hạn.";
        categories = ["Nhắc bài tập", "Hỗ trợ sinh viên"];
      } else if (textConcat.includes("học trực tuyến") || textConcat.includes("lịch học") || textConcat.includes("zoom")) {
        topic = "Thông báo lịch học trực tuyến chuyên đề";
        summary = "Giáo viên thông báo đường link và thời gian lớp tham dự buổi học kỹ năng mềm trực tuyến.";
        categories = ["Thông báo lịch học", "Điểm danh"];
      } else if (textConcat.includes("sốt xuất huyêt") || textConcat.includes("bệnh án") || textConcat.includes("nhập viện")) {
        topic = "Hỗ trợ xử lý trường hợp sinh viên ốm nhập viện khẩn cấp";
        summary = "Sinh viên báo ốm phải nhập viện, giáo viên hướng dẫn thủ tục xin phép khoa và lớp nhận hỗ trợ chép bài.";
        categories = ["Xử lý tình huống khẩn cấp", "Hỗ trợ sinh viên"];
      } else if (textConcat.includes("phụ huynh") || textConcat.includes("cháu") || textConcat.includes("game")) {
        topic = "Tư vấn tâm lý - kết quả học tập cùng phụ huynh học sinh";
        summary = "Phụ huynh gửi phản hồi về áp lực môn học khó, giáo viên đề xuất phương án đôi bạn cùng tiến kèm cặp bổ trợ.";
        categories = ["Tư vấn tâm lý", "Tư vấn học tập"];
      } else {
        topic = "Trao đổi thảo luận lớp định kỳ";
        summary = "Cố vấn và sinh viên thảo luận tự do về tiến độ rèn luyện và sinh hoạt.";
        categories = ["Khác"];
      }

      const startStr = new Date(startTime).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
      const endStr = new Date(endTime).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
      workJournal = `Ngày: ${new Date(startTime).toLocaleDateString("vi-VN")}
Lớp: ${className}
Giáo viên/Cố vấn: ${advisorName}

${startStr} - ${endStr}
Chủ đề: ${topic}
Nội dung:
- Trực tiếp ghi nhận ý kiến trao đổi của ${sMsgs.length} tin nhắn trong phiên.
- Trao đổi của Cố vấn học tập gồm ${teacherMessages} tin nhắn hỗ trợ học viên.
- Phản hồi từ thành viên và phụ huynh là ${studentMessages + parentMessages} lượt thúc đẩy giải đáp.
Kết quả: 100% học viên tham gia phiên tương tác nhận thức đúng chương trình, cam kết giải quyết khúc mắc kịp thời.`;
    }

    const newSession: ZaloWorkingSession = {
      id: "session_s_" + Date.now() + "_" + i,
      groupId,
      teacherId: group.advisorId || group.teacherId || "advisor",
      startTime,
      endTime,
      durationMinutes,
      totalMessages: sMsgs.length,
      teacherMessages,
      studentMessages,
      parentMessages,
      topic,
      summary,
      categories,
      workJournal
    };

    db.zaloWorkingSessions.push(newSession);
    saveDocument(COLLECTIONS.zaloWorkingSessions, newSession.id, newSession);
    generatedSessions.push(newSession);
  }

  persistDB();
  res.json({ success: true, count: generatedSessions.length, sessions: generatedSessions });
});

// 9. Update working session details
app.put("/api/zalo/sessions/:sessionId", (req, res) => {
  const { sessionId } = req.params;
  const { topic, summary, categories, workJournal } = req.body;

  if (!db.zaloWorkingSessions) db.zaloWorkingSessions = [];
  const idx = db.zaloWorkingSessions.findIndex(s => s.id === sessionId);
  if (idx === -1) {
    return res.status(404).json({ error: "Không tìm thấy phiên làm việc để sửa đổi" });
  }

  if (topic !== undefined) db.zaloWorkingSessions[idx].topic = topic;
  if (summary !== undefined) db.zaloWorkingSessions[idx].summary = summary;
  if (categories !== undefined) db.zaloWorkingSessions[idx].categories = categories;
  if (workJournal !== undefined) db.zaloWorkingSessions[idx].workJournal = workJournal;

  const updated = db.zaloWorkingSessions[idx];
  persistDB();
  saveDocument(COLLECTIONS.zaloWorkingSessions, sessionId, updated);
  res.json(updated);
});

// 10. Dashboard Interaction Statistics for a group
app.get("/api/zalo/groups/:groupId/stats", (req, res) => {
  const { groupId } = req.params;
  const messages = (db.zaloMessages || []).filter(m => m.groupId === groupId);
  const sessions = (db.zaloWorkingSessions || []).filter(s => s.groupId === groupId);

  const roleDistribution = {
    TEACHER_ADVISOR: messages.filter(m => m.senderRole === ZaloMemberRole.ADVISOR || m.senderRole === ZaloMemberRole.TEACHER).length,
    MONITOR: messages.filter(m => m.senderRole === ZaloMemberRole.MONITOR).length,
    STUDENT: messages.filter(m => m.senderRole === ZaloMemberRole.STUDENT).length,
    PARENT: messages.filter(m => m.senderRole === ZaloMemberRole.PARENT).length
  };

  const categoryCounts: Record<string, number> = {};
  sessions.forEach(s => {
    s.categories.forEach(cat => {
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    });
  });

  const categoryDistribution = Object.entries(categoryCounts).map(([name, count]) => ({ name, count }));

  const dailyActivity: Record<string, { sessionsCount: number; messagesCount: number }> = {};
  messages.forEach(m => {
    const day = new Date(m.createdTime).toLocaleDateString("vi-VN");
    if (!dailyActivity[day]) {
      dailyActivity[day] = { sessionsCount: 0, messagesCount: 0 };
    }
    dailyActivity[day].messagesCount++;
  });
  sessions.forEach(s => {
    const day = new Date(s.startTime).toLocaleDateString("vi-VN");
    if (dailyActivity[day]) {
      dailyActivity[day].sessionsCount++;
    }
  });

  const dailyStats = Object.entries(dailyActivity).map(([date, data]) => ({
    date,
    sessionsCount: data.sessionsCount,
    messagesCount: data.messagesCount
  })).sort((a,b) => new Date(a.date.split("/").reverse().join("-")).getTime() - new Date(b.date.split("/").reverse().join("-")).getTime());

  res.json({
    totalMessages: messages.length,
    totalSessions: sessions.length,
    roleDistribution,
    categoryDistribution,
    dailyStats
  });
});

// Swagger Definition Simulation for viewing
app.get("/api/swagger-definition", (req, res) => {
  res.json({
    openapi: "3.0.0",
    info: {
      title: "Hệ thống Quản lý rèn luyện ĐH PDU - API Documents",
      version: "1.0.0",
      description: "Tài liệu thiết kế RESTful API Swagger dùng để tích hợp và kiểm thử hệ thống điểm rèn luyện."
    },
    paths: {
      "/api/auth/login": {
        post: {
          summary: "Đăng nhập hệ thống",
          parameters: [{ name: "username", description: "MSSV hoặc Mã cán bộ" }, { name: "password" }],
          responses: { 200: { description: "Trả về thông tin User & JWT Token" } }
        }
      },
      "/api/evaluations": {
        get: {
          summary: "Lấy danh sách phiếu rèn luyện",
          parameters: [{ name: "semesterId", in: "query" }, { name: "classId", in: "query" }],
          responses: { 200: { description: "Danh sách phiếu đánh giá" } }
        }
      },
      "/api/evaluations/{id}/scores": {
        post: {
          summary: "Cập nhật chấm điểm cho phiếu (tự đánh giá, đánh giá lớp hoặc CVHT)",
          parameters: [{ name: "role", description: "STUDENT, MONITOR, ADVISOR" }, { name: "details", description: "Bảng điểm chi tiết" }],
          responses: { 200: { description: "Kết quả phiếu sau cập nhật" } }
        }
      },
      "/api/import-students": {
        post: {
          summary: "Import danh sách sinh viên từ file Excel",
          requestBody: { content: { "application/json": { schema: { type: "array" } } } },
          responses: { 200: { description: "Số lượng sinh viên thêm mới và cập nhật" } }
        }
      }
    }
  });
});

// Vite Setup for Development or static server for production
async function startServer() {
  // Pull current persistent Cloud records
  await initializeFirebaseData();

  if (process.env.NODE_ENV !== "production") {
    console.log("[VITE] Starting Development Server Mode");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    console.log("[PRODUCTION] Serving Static compiled assets");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[SERVER OK] Đang chạy tại cổng: http://localhost:${PORT}`);
  });
}

startServer();
