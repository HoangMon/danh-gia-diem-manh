// Lớp kết nối Firebase Firestore (hỗ trợ lưu bài đánh giá & đồng bộ lịch sử realtime cho Admin)

(function (global) {
  const OVERRIDE_KEY = "laban_nangluc_firebase_override_v1";
  const REQUIRED_KEYS = ["apiKey", "projectId", "appId"];

  let appInstance = null;
  let dbInstance = null;
  let activeConfig = null;
  let activeSource = "none"; // "file" | "local" | "none"
  let initError = "";

  function sanitizeConfig(raw) {
    if (!raw || typeof raw !== "object") return null;
    const cfg = {
      apiKey: String(raw.apiKey || "").trim(),
      authDomain: String(raw.authDomain || "").trim(),
      projectId: String(raw.projectId || "").trim(),
      storageBucket: String(raw.storageBucket || "").trim(),
      messagingSenderId: String(raw.messagingSenderId || "").trim(),
      appId: String(raw.appId || "").trim()
    };
    const isValid = REQUIRED_KEYS.every((k) => cfg[k].length > 0);
    return isValid ? cfg : null;
  }

  function getFileConfig() {
    if (typeof FIREBASE_CONFIG === "object" && FIREBASE_CONFIG) {
      return sanitizeConfig(FIREBASE_CONFIG);
    }
    return null;
  }

  function getLocalOverrideConfig() {
    try {
      const raw = localStorage.getItem(OVERRIDE_KEY);
      if (!raw) return null;
      return sanitizeConfig(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  function getCollectionName() {
    if (typeof FIREBASE_COLLECTION === "string" && FIREBASE_COLLECTION.trim()) {
      return FIREBASE_COLLECTION.trim();
    }
    return "assessments";
  }

  function init() {
    initError = "";
    const fileCfg = getFileConfig();
    const localCfg = getLocalOverrideConfig();

    if (fileCfg) {
      activeConfig = fileCfg;
      activeSource = "file";
    } else if (localCfg) {
      activeConfig = localCfg;
      activeSource = "local";
    } else {
      activeConfig = null;
      activeSource = "none";
      dbInstance = null;
      return false;
    }

    if (typeof firebase === "undefined" || !firebase.initializeApp || !firebase.firestore) {
      initError = "Không tải được thư viện Firebase SDK (kiểm tra kết nối mạng).";
      dbInstance = null;
      return false;
    }

    try {
      const appName = `laban-${activeConfig.projectId}`;
      const existing = firebase.apps.find((a) => a.name === appName);
      appInstance = existing || firebase.initializeApp(activeConfig, appName);
      dbInstance = firebase.firestore(appInstance);
      return true;
    } catch (err) {
      initError = err && err.message ? err.message : String(err);
      dbInstance = null;
      return false;
    }
  }

  function saveLocalOverride(cfgObj) {
    const clean = sanitizeConfig(cfgObj);
    if (!clean) {
      throw new Error("Thiếu trường bắt buộc (apiKey, projectId, appId).");
    }
    try {
      localStorage.setItem(OVERRIDE_KEY, JSON.stringify(clean));
    } catch {
      // Bỏ qua nếu trình duyệt chặn storage
    }
    return init();
  }

  function clearLocalOverride() {
    try {
      localStorage.removeItem(OVERRIDE_KEY);
    } catch {
      // Bỏ qua
    }
    return init();
  }

  function isReady() {
    return Boolean(dbInstance);
  }

  function getStatus() {
    return {
      ready: Boolean(dbInstance),
      source: activeSource,
      isFileConfigured: Boolean(getFileConfig()),
      config: activeConfig,
      collection: getCollectionName(),
      error: initError
    };
  }

  async function saveAssessment(entry) {
    if (!dbInstance) {
      throw new Error(initError || "Firebase chưa được cấu hình.");
    }
    const payload = {
      clientId: String(entry.id || ""),
      name: String(entry.name || "Ẩn danh").trim(),
      questionCount: Number(entry.questionCount || 24),
      scores: {
        report: Number(entry.scores?.report || 0),
        code: Number(entry.scores?.code || 0),
        sim: Number(entry.scores?.sim || 0)
      },
      percents: {
        report: Number(entry.percents?.report || 0),
        code: Number(entry.percents?.code || 0),
        sim: Number(entry.percents?.sim || 0)
      },
      primaryRole: String(entry.primaryRole || "report"),
      secondaryRole: String(entry.secondaryRole || "code"),
      ranked: Array.isArray(entry.ranked) ? entry.ranked : ["report", "code", "sim"],
      timestamp: Number(entry.timestamp || Date.now()),
      timeText: String(entry.timeText || ""),
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    const docRef = await dbInstance.collection(getCollectionName()).add(payload);
    return docRef.id;
  }

  function mapDocToEntry(doc) {
    const d = doc.data() || {};
    let ts = Number(d.timestamp || 0);
    if (!ts && d.createdAt && typeof d.createdAt.toMillis === "function") {
      ts = d.createdAt.toMillis();
    }
    if (!ts) ts = Date.now();

    const percents = {
      report: Number(d.percents?.report || 0),
      code: Number(d.percents?.code || 0),
      sim: Number(d.percents?.sim || 0)
    };
    const scores = {
      report: Number(d.scores?.report ?? percents.report),
      code: Number(d.scores?.code ?? percents.code),
      sim: Number(d.scores?.sim ?? percents.sim)
    };
    const ranked =
      Array.isArray(d.ranked) && d.ranked.length === 3
        ? d.ranked
        : ["report", "code", "sim"].sort((a, b) => percents[b] - percents[a]);

    return {
      id: d.clientId || `fb-${doc.id}`,
      cloudId: doc.id,
      name: String(d.name || "Ẩn danh"),
      questionCount: Number(d.questionCount || 24),
      scores,
      percents,
      primaryRole: d.primaryRole || ranked[0],
      secondaryRole: d.secondaryRole || ranked[1],
      ranked,
      timestamp: ts,
      timeText: String(d.timeText || ""),
      syncedToCloud: true
    };
  }

  async function fetchAssessments() {
    if (!dbInstance) {
      throw new Error(initError || "Firebase chưa được cấu hình.");
    }
    const snap = await dbInstance
      .collection(getCollectionName())
      .orderBy("timestamp", "desc")
      .get();
    return snap.docs.map(mapDocToEntry);
  }

  function subscribeAssessments(onUpdate, onError) {
    if (!dbInstance) {
      if (typeof onError === "function") {
        onError(new Error(initError || "Firebase chưa được cấu hình."));
      }
      return () => {};
    }

    return dbInstance
      .collection(getCollectionName())
      .orderBy("timestamp", "desc")
      .onSnapshot(
        (snap) => {
          const items = snap.docs.map(mapDocToEntry);
          if (typeof onUpdate === "function") onUpdate(items);
        },
        (err) => {
          if (typeof onError === "function") onError(err);
        }
      );
  }

  async function deleteAssessment(cloudId) {
    if (!dbInstance || !cloudId) return;
    await dbInstance.collection(getCollectionName()).doc(cloudId).delete();
  }

  async function clearAllAssessments() {
    if (!dbInstance) return;
    const snap = await dbInstance.collection(getCollectionName()).get();
    if (snap.empty) return;

    // Firestore batch giới hạn 500 thao tác mỗi lượt
    const docs = snap.docs;
    for (let i = 0; i < docs.length; i += 400) {
      const batch = dbInstance.batch();
      docs.slice(i, i + 400).forEach((doc) => batch.delete(doc.ref));
      await batch.commit();
    }
  }

  function parseFirebaseConfigInput(text) {
    const raw = String(text || "").trim();
    if (!raw) throw new Error("Vui lòng dán đoạn cấu hình Firebase.");

    // Thử parse JSON trực tiếp trước
    try {
      const parsed = JSON.parse(raw);
      const clean = sanitizeConfig(parsed);
      if (clean) return clean;
    } catch {
      // Tiếp tục parse dạng JS object literal dán từ Firebase Console
    }

    const extract = (key) => {
      const re = new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`);
      const m = raw.match(re);
      return m ? m[1].trim() : "";
    };

    const extracted = {
      apiKey: extract("apiKey"),
      authDomain: extract("authDomain"),
      projectId: extract("projectId"),
      storageBucket: extract("storageBucket"),
      messagingSenderId: extract("messagingSenderId"),
      appId: extract("appId")
    };

    const clean = sanitizeConfig(extracted);
    if (!clean) {
      throw new Error(
        "Không đọc được đủ thông tin (cần tối thiểu apiKey, projectId, appId). Hãy dán nguyên khối firebaseConfig từ Firebase Console."
      );
    }
    return clean;
  }

  global.FirebaseDB = {
    init,
    isReady,
    getStatus,
    saveLocalOverride,
    clearLocalOverride,
    parseFirebaseConfigInput,
    saveAssessment,
    fetchAssessments,
    subscribeAssessments,
    deleteAssessment,
    clearAllAssessments
  };
})(window);
