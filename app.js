// Logic chính cho website La Bàn Năng Lực

(function () {
  const STORAGE_KEY = "laban_nangluc_team_v1";
  const THEME_KEY = "laban_nangluc_theme";
  const USER_STORAGE_KEY = "laban_nangluc_current_user_v1";
  const ADMIN_SESSION_KEY = "laban_nangluc_admin_auth_v1";
  const ADMIN_CREDENTIALS = { username: "admin", password: "admin123" };
  const ROLE_IDS = ["report", "code", "sim"];

  const FIRESTORE_RULES_SNIPPET = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /assessments/{docId} {
      allow read, create, delete: if true;
    }
  }
}`;

  let currentUser = loadCurrentUser();
  let isAdmin = loadAdminSession();

  // Trạng thái Firebase Cloud & lịch sử đánh giá
  let localAssessments = loadLocalAssessments();
  let cloudAssessments = [];
  let unsubscribeCloud = null;
  let cloudLiveState = "disconnected"; // "disconnected" | "connecting" | "live" | "error"
  let cloudLastError = "";
  let historySearchQuery = "";

  // Trạng thái Mini-game
  let selectedQuestionCount = 24;
  let quizState = {
    playerName: "Bạn",
    currentIndex: 0,
    activeQuestions: [],
    // Lưu thứ tự option đã xáo trộn cho từng câu để tránh thiên lệch vị trí A/B/C/D
    shuffledOptions: [],
    // Lưu chỉ số option (trong mảng shuffledOptions[qIdx]) mà người dùng đã chọn
    answers: []
  };

  let selfCheckValues = {
    s1: 7,
    s2: 7,
    s3: 7,
    s4: 7,
    s5: 7,
    s6: 7
  };

  let lastResult = null;

  // ===== Helpers =====
  function $(id) {
    return document.getElementById(id);
  }

  function showToast(message) {
    const toast = $("toast");
    toast.textContent = message;
    toast.classList.remove("hidden");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      toast.classList.add("hidden");
    }, 2600);
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function loadAdminSession() {
    try {
      return sessionStorage.getItem(ADMIN_SESSION_KEY) === "1";
    } catch {
      return false;
    }
  }

  function saveAdminSession(flag) {
    isAdmin = Boolean(flag);
    try {
      if (isAdmin) sessionStorage.setItem(ADMIN_SESSION_KEY, "1");
      else sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // Bỏ qua nếu trình duyệt chặn storage
    }
    applyAdminUI();
  }

  function loadCurrentUser() {
    try {
      return (localStorage.getItem(USER_STORAGE_KEY) || "").trim();
    } catch {
      return "";
    }
  }

  function saveCurrentUser(name) {
    currentUser = name.trim();
    try {
      localStorage.setItem(USER_STORAGE_KEY, currentUser);
    } catch {
      // Bỏ qua nếu trình duyệt chặn storage
    }
    $("active-user-name").textContent = currentUser || "Chưa nhập tên";
    if ($("player-name") && currentUser) {
      $("player-name").value = currentUser;
    }
  }

  function formatDateTime(ts) {
    const d = new Date(ts || Date.now());
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  function normalizeEntry(entry) {
    if (!entry || typeof entry !== "object") return null;
    const percents = {
      report: Number(entry.percents?.report || 0),
      code: Number(entry.percents?.code || 0),
      sim: Number(entry.percents?.sim || 0)
    };
    const scores = {
      report: Number(entry.scores?.report ?? percents.report),
      code: Number(entry.scores?.code ?? percents.code),
      sim: Number(entry.scores?.sim ?? percents.sim)
    };
    const ranked =
      Array.isArray(entry.ranked) && entry.ranked.length === 3
        ? entry.ranked
        : ROLE_IDS.slice().sort((a, b) => percents[b] - percents[a]);
    const ts = Number(entry.timestamp || Date.now());
    return {
      ...entry,
      id: entry.id || `m-${ts}-${Math.random().toString(36).slice(2, 6)}`,
      name: String(entry.name || "Ẩn danh").trim(),
      questionCount: Number(entry.questionCount || 24),
      scores,
      percents,
      primaryRole: entry.primaryRole || ranked[0],
      secondaryRole: entry.secondaryRole || ranked[1],
      ranked,
      timestamp: ts,
      timeText: entry.timeText || formatDateTime(ts),
      syncedToCloud: Boolean(entry.syncedToCloud),
      isDemo: Boolean(entry.isDemo)
    };
  }

  function loadLocalAssessments() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(normalizeEntry).filter(Boolean) : [];
    } catch {
      return [];
    }
  }

  function saveLocalAssessments() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(localAssessments));
    } catch {
      // Bỏ qua nếu trình duyệt chặn storage
    }
    updateTeamBadge();
  }

  function getAllAssessments() {
    const merged = [];
    const seen = new Set();

    if (cloudLiveState === "live" || cloudAssessments.length > 0) {
      cloudAssessments.forEach((item) => {
        const norm = normalizeEntry(item);
        if (!norm) return;
        merged.push(norm);
        seen.add(norm.id);
        if (norm.cloudId) seen.add(norm.cloudId);
      });
    }

    localAssessments.forEach((item) => {
      const norm = normalizeEntry(item);
      if (!norm) return;
      if (seen.has(norm.id) || (norm.cloudId && seen.has(norm.cloudId))) return;
      // Khi Firebase đang live, bỏ qua bản cache cũ từng đồng bộ nhưng đã bị xóa trên Cloud
      if (cloudLiveState === "live" && norm.syncedToCloud && !norm.isDemo) return;
      merged.push(norm);
      seen.add(norm.id);
    });

    return merged.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  }

  // Lấy lần làm gần nhất của từng thành viên (không phân biệt hoa/thường) để phân công nhóm không bị trùng người
  function getLatestUniqueMembers(entries) {
    const map = new Map();
    entries.forEach((item) => {
      const key = item.name.toLowerCase();
      if (!map.has(key)) {
        map.set(key, item);
      }
    });
    return Array.from(map.values());
  }

  function updateTeamBadge() {
    $("team-count-badge").textContent = String(getAllAssessments().length);
  }

  // ===== Mandatory Name Gate =====
  function showNameGate(prefill = "") {
    document.body.classList.add("gate-locked");
    $("name-gate-overlay").classList.remove("hidden");
    $("gate-error-msg").classList.add("hidden");
    const input = $("gate-name-input");
    input.value = prefill;
    setTimeout(() => input.focus(), 50);
  }

  function unlockNameGate() {
    document.body.classList.remove("gate-locked");
    $("name-gate-overlay").classList.add("hidden");
  }

  function initNameGate() {
    const form = $("name-gate-form");
    const input = $("gate-name-input");
    const errEl = $("gate-error-msg");

    if (currentUser.length >= 2) {
      saveCurrentUser(currentUser);
      unlockNameGate();
    } else {
      showNameGate("");
    }

    input.addEventListener("input", () => {
      if (input.value.trim().length >= 2) {
        errEl.classList.add("hidden");
      }
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = input.value.trim();
      if (name.length < 2) {
        errEl.textContent = "Vui lòng nhập họ tên hợp lệ (ít nhất 2 ký tự) để tiếp tục vào website.";
        errEl.classList.remove("hidden");
        input.focus();
        return;
      }
      errEl.classList.add("hidden");
      saveCurrentUser(name);
      unlockNameGate();
      showToast(`Xin chào ${name}! Chào mừng bạn đến với La Bàn Năng Lực.`);
    });

    $("active-user-pill").addEventListener("click", () => {
      showNameGate(currentUser);
    });
  }

  // ===== Admin Authentication & Authorization =====
  function openAdminModal() {
    $("admin-username-input").value = "";
    $("admin-password-input").value = "";
    $("admin-error-msg").classList.add("hidden");
    $("admin-modal-overlay").classList.remove("hidden");
    setTimeout(() => $("admin-username-input").focus(), 40);
  }

  function closeAdminModal() {
    $("admin-modal-overlay").classList.add("hidden");
  }

  function applyAdminUI() {
    const authBtn = $("admin-auth-btn");
    const authIcon = $("admin-auth-icon");
    const authLabel = $("admin-auth-label");

    authBtn.classList.toggle("is-admin", isAdmin);
    authIcon.textContent = isAdmin ? "🔓" : "🔒";
    authLabel.textContent = isAdmin ? "Admin · Thoát" : "Admin";

    // Ẩn/hiện nút Firebase Cloud, khóa tab Phân công nhóm và bộ đếm lịch sử
    $("firebase-config-btn").classList.toggle("hidden", !isAdmin);
    $("team-nav-lock").classList.toggle("hidden", isAdmin);
    $("team-count-badge").classList.toggle("hidden", !isAdmin);

    // Khóa/mở khóa khu vực Lịch sử & Phân công nhóm
    $("team-admin-lock").classList.toggle("hidden", isAdmin);
    $("team-admin-area").classList.toggle("hidden", !isAdmin);
    if (isAdmin) {
      startAdminCloudSync();
      updateCloudStatusIndicators();
      renderTeamTab();
    } else {
      stopAdminCloudSync();
      $("team-assignment-grid").innerHTML = "";
      $("team-table-body").innerHTML = "";
    }

    // Khóa/mở khóa chi tiết Kết quả đánh giá nếu đang đứng ở màn hình kết quả
    if (lastResult && !$("quiz-result-view").classList.contains("hidden")) {
      updateResultVisibility(lastResult);
    }
  }

  function initAdminAuth() {
    $("admin-auth-btn").addEventListener("click", () => {
      if (isAdmin) {
        saveAdminSession(false);
        closeFirebaseModal();
        showToast("Đã đăng xuất khỏi quyền Admin.");
      } else {
        openAdminModal();
      }
    });

    $("admin-modal-close").addEventListener("click", closeAdminModal);
    $("admin-modal-cancel").addEventListener("click", closeAdminModal);
    $("admin-modal-overlay").addEventListener("click", (e) => {
      if (e.target === $("admin-modal-overlay")) closeAdminModal();
    });

    $("admin-login-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const user = $("admin-username-input").value.trim();
      const pass = $("admin-password-input").value;
      const errEl = $("admin-error-msg");

      if (user === ADMIN_CREDENTIALS.username && pass === ADMIN_CREDENTIALS.password) {
        errEl.classList.add("hidden");
        closeAdminModal();
        saveAdminSession(true);
        showToast("Đăng nhập quyền Admin thành công! Đã mở khóa Kết quả & Phân công nhóm.");
      } else {
        errEl.textContent = "Sai tài khoản hoặc mật khẩu Admin. Vui lòng kiểm tra lại.";
        errEl.classList.remove("hidden");
        $("admin-password-input").select();
      }
    });

    $("btn-team-admin-login").addEventListener("click", openAdminModal);
    $("btn-team-back-quiz").addEventListener("click", () => {
      switchTab("quiz");
      showQuizIntro();
    });

    $("btn-locked-admin-login").addEventListener("click", openAdminModal);
    $("btn-locked-next-person").addEventListener("click", () => {
      showNameGate("");
      switchTab("quiz");
      showQuizIntro();
    });

    applyAdminUI();
  }

  // ===== Firebase Firestore Cloud Integration =====
  function getCloudStatus() {
    if (typeof FirebaseDB === "object" && FirebaseDB) {
      return FirebaseDB.getStatus();
    }
    return { ready: false, source: "none", isFileConfigured: false, config: null, error: "Thiếu firebase-db.js" };
  }

  function formatConfigJsSnippet(cfg) {
    const c = cfg || {
      apiKey: "",
      authDomain: "",
      projectId: "",
      storageBucket: "",
      messagingSenderId: "",
      appId: ""
    };
    return `const FIREBASE_CONFIG = {\n  apiKey: "${c.apiKey || ""}",\n  authDomain: "${c.authDomain || ""}",\n  projectId: "${c.projectId || ""}",\n  storageBucket: "${c.storageBucket || ""}",\n  messagingSenderId: "${c.messagingSenderId || ""}",\n  appId: "${c.appId || ""}"\n};\n\nconst FIREBASE_COLLECTION = "assessments";\n`;
  }

  function updateCloudStatusIndicators() {
    const st = getCloudStatus();
    const topDot = $("cloud-status-dot");
    const teamDot = $("team-cloud-dot");
    const teamLabel = $("team-cloud-label");
    const modalStatus = $("firebase-modal-status");
    const warningBanner = $("team-cloud-warning");
    const warningText = $("team-cloud-warning-text");
    const footerNote = $("footer-storage-note");

    [topDot, teamDot].forEach((d) => {
      if (d) d.classList.remove("connected", "partial", "error");
    });

    if (cloudLiveState === "error") {
      if (topDot) topDot.classList.add("error");
      if (teamDot) teamDot.classList.add("error");
      if (teamLabel) teamLabel.textContent = "Lỗi kết nối Firebase";
      if (modalStatus) {
        modalStatus.innerHTML = `<strong style="color:#ef4444">✕ Lỗi Firestore:</strong> ${escapeHtml(cloudLastError || st.error || "Kiểm tra lại Rules hoặc firebaseConfig.")}`;
      }
      if (warningBanner) {
        warningBanner.classList.remove("hidden");
        warningBanner.querySelector("strong").textContent = "⚠️ Không thể đồng bộ với Firebase Firestore";
        if (warningText) {
          warningText.innerHTML = `Chi tiết lỗi: <code>${escapeHtml(cloudLastError || "Permission denied")}</code>. Hãy kiểm tra lại <strong>Firestore Security Rules</strong> trong Firebase Console.`;
        }
      }
      return;
    }

    if (st.ready) {
      const stateClass = st.isFileConfigured ? "connected" : "partial";
      if (topDot) topDot.classList.add(stateClass);
      if (teamDot) teamDot.classList.add(stateClass);

      if (teamLabel) {
        teamLabel.textContent =
          cloudLiveState === "live"
            ? `Realtime · ${st.config.projectId}`
            : cloudLiveState === "connecting"
              ? "Đang kết nối Firebase..."
              : `Firebase · ${st.config.projectId}`;
      }

      if (modalStatus) {
        if (st.isFileConfigured) {
          modalStatus.innerHTML = `<strong style="color:var(--accent-sim)">✓ Đã kết nối Firebase Firestore (${escapeHtml(st.config.projectId)}) từ config.js:</strong> Mọi người làm bài trên bất kỳ thiết bị nào đều tự động lưu và hiện realtime cho Admin.`;
        } else {
          modalStatus.innerHTML = `<strong style="color:var(--accent-report)">● Đang chạy cấu hình thử nghiệm cục bộ (${escapeHtml(st.config.projectId)}):</strong> Máy bạn đã kết nối được, nhưng để <strong>người khác trên web</strong> cũng tự gửi bài lên Firebase, hãy bấm <strong>"Copy cho config.js"</strong>, dán vào file <code>config.js</code> rồi deploy lại.`;
        }
      }

      if (warningBanner) {
        if (!st.isFileConfigured) {
          warningBanner.classList.remove("hidden");
          warningBanner.querySelector("strong").innerHTML = "⚠️ Đang dùng cấu hình Firebase thử nghiệm (chưa dán vào <code>config.js</code>)";
          if (warningText) {
            warningText.innerHTML = "Trình duyệt Admin này đã nối tới Firebase, nhưng người khác truy cập link web sẽ chưa có cấu hình này. Hãy bấm <strong>Xem hướng dẫn cấu hình</strong> → <strong>Copy cho config.js</strong> rồi dán vào file <code>config.js</code> và deploy lại.";
          }
        } else {
          warningBanner.classList.add("hidden");
        }
      }

      if (footerNote) {
        footerNote.textContent = `Đang đồng bộ realtime qua Firebase Firestore (${st.config.projectId})`;
      }
    } else {
      if (topDot) topDot.classList.add("partial");
      if (teamDot) teamDot.classList.add("partial");
      if (teamLabel) teamLabel.textContent = "Chưa cấu hình Firebase";
      if (modalStatus) {
        modalStatus.innerHTML = st.error
          ? `<strong style="color:#ef4444">✕ Lỗi khởi tạo:</strong> ${escapeHtml(st.error)}`
          : `Chưa có cấu hình Firebase. Hiện tại bài làm chỉ lưu cục bộ trên trình duyệt của người làm. Hãy làm theo 4 bước bên dưới để bật đồng bộ đa thiết bị.`;
      }
      if (warningBanner) {
        warningBanner.classList.remove("hidden");
        warningBanner.querySelector("strong").innerHTML = "⚠️ Chưa cấu hình Firebase chung trong <code>config.js</code>";
        if (warningText) {
          warningText.innerHTML = "Hiện tại bạn chỉ xem được bài làm trên chính trình duyệt này. Để thấy lịch sử làm bài của người khác khi deploy lên web, hãy điền <code>FIREBASE_CONFIG</code> vào file <code>config.js</code> và deploy lại.";
        }
      }
      if (footerNote) {
        footerNote.textContent = "Chế độ cục bộ (chưa cấu hình Firebase trong config.js)";
      }
    }
  }

  function openFirebaseModal() {
    if (!isAdmin) {
      openAdminModal();
      showToast("Chỉ tài khoản Admin mới được xem và cấu hình Firebase Cloud.");
      return;
    }
    const st = getCloudStatus();
    if (st.config) {
      $("firebase-config-input").value = JSON.stringify(st.config, null, 2);
    } else {
      $("firebase-config-input").value = "";
    }
    updateCloudStatusIndicators();
    $("firebase-modal-overlay").classList.remove("hidden");
  }

  function closeFirebaseModal() {
    $("firebase-modal-overlay").classList.add("hidden");
  }

  function updateResultCloudBar(result, state = "idle", detail = "") {
    const dot = $("result-cloud-dot");
    const text = $("result-cloud-text");
    const retryBtn = $("btn-retry-cloud-sync");
    if (!dot || !text || !retryBtn) return;

    dot.classList.remove("connected", "partial", "error");
    const st = getCloudStatus();

    if (state === "sending") {
      dot.classList.add("partial");
      text.innerHTML = `Đang lưu bài đánh giá của <strong>${escapeHtml(result.name)}</strong> lên Firebase Cloud...`;
      retryBtn.disabled = true;
      retryBtn.classList.remove("hidden");
      return;
    }

    retryBtn.disabled = false;

    if (state === "synced" || result.syncedToCloud) {
      dot.classList.add("connected");
      text.innerHTML = `<strong>✓ Đã lưu trên Firebase Cloud</strong> cho <strong>${escapeHtml(result.name)}</strong> (${escapeHtml(result.timeText || formatDateTime(result.timestamp))}).`;
      retryBtn.classList.add("hidden");
    } else if (result.isDemo) {
      dot.classList.add("partial");
      text.innerHTML = `Đây là dữ liệu mẫu minh họa (chỉ lưu cục bộ, không ghi lên Firebase).`;
      retryBtn.classList.add("hidden");
    } else if (state === "error") {
      dot.classList.add("error");
      text.innerHTML = `Không thể lưu lên Firebase (${escapeHtml(detail || "lỗi kết nối / Rules")}). Kết quả vẫn được giữ an toàn trên máy này.`;
      retryBtn.textContent = "Thử gửi lại";
      retryBtn.classList.remove("hidden");
    } else if (st.ready) {
      dot.classList.add("partial");
      text.innerHTML = `Bài đánh giá của <strong>${escapeHtml(result.name)}</strong> chưa đồng bộ lên Firebase Cloud.`;
      retryBtn.textContent = "Gửi lên Firebase";
      retryBtn.classList.remove("hidden");
    } else {
      dot.classList.add("partial");
      text.innerHTML = `Chưa cấu hình Firebase Cloud trong <code>config.js</code> — bài làm hiện chỉ lưu cục bộ trên trình duyệt này.`;
      retryBtn.classList.add("hidden");
    }
  }

  async function syncResultToFirebase(result) {
    if (!FirebaseDB || !FirebaseDB.isReady() || result.isDemo) {
      updateResultCloudBar(result, "idle");
      return false;
    }

    updateResultCloudBar(result, "sending");
    if (lastResult && lastResult.id === result.id) updateLockedSyncNote(result, "sending");

    try {
      const cloudId = await FirebaseDB.saveAssessment(result);
      result.syncedToCloud = true;
      result.cloudId = cloudId;
      saveLocalAssessments();
      updateResultCloudBar(result, "synced");
      if (lastResult && lastResult.id === result.id) updateLockedSyncNote(result, "synced");
      showToast(isAdmin ? "Đã lưu kết quả lên Firebase Cloud!" : "Bài đánh giá đã được gửi lên hệ thống thành công!");
      return true;
    } catch (err) {
      const msg = err && err.message ? err.message : "Không kết nối được Firebase";
      updateResultCloudBar(result, "error", msg);
      if (lastResult && lastResult.id === result.id) updateLockedSyncNote(result, "error", msg);
      showToast(`Chưa gửi được lên Firebase: ${msg}`);
      return false;
    }
  }

  function stopAdminCloudSync() {
    if (typeof unsubscribeCloud === "function") {
      unsubscribeCloud();
      unsubscribeCloud = null;
    }
    cloudLiveState = "disconnected";
  }

  function startAdminCloudSync() {
    if (!isAdmin) return;
    if (!FirebaseDB || !FirebaseDB.isReady()) {
      stopAdminCloudSync();
      updateCloudStatusIndicators();
      return;
    }
    if (typeof unsubscribeCloud === "function") return;

    cloudLiveState = "connecting";
    cloudLastError = "";
    updateCloudStatusIndicators();

    let isFirstSnapshot = true;
    let prevCloudIds = new Set();

    unsubscribeCloud = FirebaseDB.subscribeAssessments(
      (items) => {
        const incomingIds = new Set(items.map((x) => x.cloudId));
        if (!isFirstSnapshot) {
          const added = items.filter((x) => !prevCloudIds.has(x.cloudId));
          if (added.length > 0) {
            showToast(`Có bài đánh giá mới từ ${added[0].name}!`);
          }
        }
        isFirstSnapshot = false;
        prevCloudIds = incomingIds;

        cloudAssessments = items;
        cloudLiveState = "live";
        cloudLastError = "";
        updateCloudStatusIndicators();
        updateTeamBadge();
        renderTeamTab();
      },
      (err) => {
        cloudLiveState = "error";
        cloudLastError = err && err.message ? err.message : String(err);
        updateCloudStatusIndicators();
        showToast(`Lỗi đồng bộ Firebase: ${cloudLastError}`);
      }
    );
  }

  async function refreshFromCloud() {
    if (!FirebaseDB || !FirebaseDB.isReady()) {
      openFirebaseModal();
      showToast("Hãy cấu hình Firebase Firestore trước khi đồng bộ.");
      return;
    }

    const btn = $("team-sync-from-cloud");
    const origText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Đang tải...";

    try {
      const items = await FirebaseDB.fetchAssessments();
      cloudAssessments = items;
      cloudLiveState = "live";
      cloudLastError = "";
      updateCloudStatusIndicators();
      updateTeamBadge();
      renderTeamTab();
      showToast(`Đã tải ${items.length} lượt làm bài từ Firebase Cloud!`);
    } catch (err) {
      cloudLiveState = "error";
      cloudLastError = err && err.message ? err.message : String(err);
      updateCloudStatusIndicators();
      showToast(`Không tải được từ Firebase: ${cloudLastError}`);
    } finally {
      btn.disabled = false;
      btn.textContent = origText;
    }
  }

  function exportTeamCSV() {
    const entries = getAllAssessments();
    if (entries.length === 0) {
      showToast("Chưa có dữ liệu lịch sử để xuất CSV.");
      return;
    }
    const headers = [
      "Thời gian",
      "Họ và tên",
      "Số câu",
      "Viết báo cáo (%)",
      "Code & Thuật toán (%)",
      "Giả lập & Kiểm thử (%)",
      "Điểm Báo cáo",
      "Điểm Code",
      "Điểm Giả lập",
      "Vai trò phù hợp nhất",
      "Hình mẫu",
      "Nguồn lưu trữ"
    ];
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [headers.map(esc).join(",")];
    entries.forEach((m) => {
      const pr = ROLES[m.primaryRole] || ROLES.report;
      const sourceText = m.isDemo ? "Mẫu" : m.syncedToCloud ? "Firebase Cloud" : "Cục bộ";
      lines.push(
        [
          m.timeText || formatDateTime(m.timestamp),
          m.name,
          m.questionCount || 24,
          m.percents.report,
          m.percents.code,
          m.percents.sim,
          m.scores.report,
          m.scores.code,
          m.scores.sim,
          pr.name,
          pr.archetype,
          sourceText
        ]
          .map(esc)
          .join(",")
      );
    });

    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
      type: "text/csv;charset=utf-8;"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lich-su-la-ban-nang-luc.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Đã tải file CSV lịch sử đánh giá!");
  }

  function initFirebaseIntegration() {
    if (typeof FirebaseDB === "object" && FirebaseDB) {
      FirebaseDB.init();
    }
    $("firestore-rules-preview").textContent = FIRESTORE_RULES_SNIPPET;
    updateCloudStatusIndicators();

    $("firebase-config-btn").addEventListener("click", openFirebaseModal);
    $("firebase-modal-close").addEventListener("click", closeFirebaseModal);
    $("firebase-modal-overlay").addEventListener("click", (e) => {
      if (e.target === $("firebase-modal-overlay")) closeFirebaseModal();
    });

    $("btn-open-cloud-from-warning").addEventListener("click", openFirebaseModal);
    $("btn-open-cloud-config-from-result").addEventListener("click", openFirebaseModal);

    $("firebase-config-form").addEventListener("submit", (e) => {
      e.preventDefault();
      try {
        const parsed = FirebaseDB.parseFirebaseConfigInput($("firebase-config-input").value);
        stopAdminCloudSync();
        FirebaseDB.saveLocalOverride(parsed);
        updateCloudStatusIndicators();
        if (isAdmin) startAdminCloudSync();
        closeFirebaseModal();
        showToast(`Đã kết nối thử Firebase (${parsed.projectId})! Nhớ copy vào config.js để dùng chung cho mọi người.`);
      } catch (err) {
        showToast(err.message || "Cấu hình Firebase không hợp lệ.");
      }
    });

    $("firebase-clear-btn").addEventListener("click", () => {
      stopAdminCloudSync();
      cloudAssessments = [];
      FirebaseDB.clearLocalOverride();
      $("firebase-config-input").value = "";
      updateCloudStatusIndicators();
      if (isAdmin) {
        startAdminCloudSync();
        renderTeamTab();
      }
      showToast("Đã xóa cấu hình Firebase thử nghiệm trên trình duyệt này.");
    });

    $("btn-copy-firestore-rules").addEventListener("click", () => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(FIRESTORE_RULES_SNIPPET).then(
          () => showToast("Đã sao chép Firestore Rules!"),
          () => showToast("Không thể sao chép tự động, hãy bôi đen và copy thủ công.")
        );
      }
    });

    $("btn-copy-config-js").addEventListener("click", () => {
      let cfg = getCloudStatus().config;
      const raw = $("firebase-config-input").value.trim();
      if (raw) {
        try {
          cfg = FirebaseDB.parseFirebaseConfigInput(raw);
        } catch (err) {
          showToast(err.message || "Đoạn firebaseConfig chưa đúng định dạng.");
          return;
        }
      }
      if (!cfg) {
        showToast("Hãy dán firebaseConfig vào ô phía trên trước khi copy.");
        $("firebase-config-input").focus();
        return;
      }
      const snippet = formatConfigJsSnippet(cfg);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(snippet).then(
          () => showToast("Đã copy nội dung cho config.js! Dán vào config.js rồi push deploy lại."),
          () => showToast("Không thể truy cập clipboard tự động.")
        );
      }
    });

    $("btn-retry-cloud-sync").addEventListener("click", () => {
      if (lastResult) syncResultToFirebase(lastResult);
    });

    $("team-sync-from-cloud").addEventListener("click", refreshFromCloud);
    $("team-export-csv").addEventListener("click", exportTeamCSV);
  }

  // ===== Theme =====
  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    const prefersDark =
      window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const theme = saved || (prefersDark ? "dark" : "light");
    applyTheme(theme);

    $("theme-toggle").addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme") || "light";
      const next = current === "dark" ? "light" : "dark";
      applyTheme(next);
      localStorage.setItem(THEME_KEY, next);
    });
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    $("theme-icon-sun").classList.toggle("hidden", theme === "dark");
    $("theme-icon-moon").classList.toggle("hidden", theme !== "dark");
  }

  // ===== Navigation =====
  function switchTab(tabId) {
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabId);
    });
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === `tab-${tabId}`);
    });
    if (tabId === "team") {
      renderTeamTab();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function initNavigation() {
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    document.querySelector(".brand").addEventListener("click", (e) => {
      e.preventDefault();
      switchTab("overview");
    });

    $("hero-start-quiz").addEventListener("click", () => {
      switchTab("quiz");
      showQuizIntro();
    });

    $("hero-open-selfcheck").addEventListener("click", () => switchTab("selfcheck"));
    $("selfcheck-go-quiz").addEventListener("click", () => {
      switchTab("quiz");
      showQuizIntro();
    });
  }

  // ===== Render Overview Role Cards =====
  function renderRolesOverview() {
    const container = $("roles-overview-grid");
    container.innerHTML = ROLE_IDS.map((id) => {
      const r = ROLES[id];
      return `
        <article class="role-card" style="--role-color:${r.colorVar}; --role-soft:${r.softVar}; --role-border:${r.borderVar};">
          <div class="role-card-head">
            <div class="role-icon-box" aria-hidden="true">${r.icon}</div>
            <div>
              <h3>${r.name}</h3>
              <span class="role-subtitle">${r.archetype}</span>
            </div>
          </div>
          <p class="role-desc">${r.tagline}</p>
          <ul class="role-traits">
            ${r.traits.map((t) => `<li>${t}</li>`).join("")}
          </ul>
          <div class="role-chips">
            ${r.chips.map((c) => `<span class="role-chip">${c}</span>`).join("")}
          </div>
        </article>
      `;
    }).join("");
  }

  // ===== SVG 3-Axis Radar Chart =====
  function buildRadarSVG(percents, size = 280) {
    // 3 đỉnh tam giác đều: Trên (report), Phải dưới (code), Trái dưới (sim)
    const cx = size / 2;
    const cy = size / 2 + 12;
    const radius = size * 0.34;
    const angles = {
      report: -Math.PI / 2,
      code: Math.PI / 6,
      sim: (5 * Math.PI) / 6
    };

    function pt(angle, ratio) {
      return [cx + Math.cos(angle) * radius * ratio, cy + Math.sin(angle) * radius * ratio];
    }

    function polyStr(ratios) {
      return ROLE_IDS.map((id) => {
        const [x, y] = pt(angles[id], ratios[id]);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      }).join(" ");
    }

    // Chuẩn hóa bán kính hiển thị (tối đa 70% = full cạnh để tam giác đẹp, cân đối)
    const maxVal = Math.max(percents.report, percents.code, percents.sim, 50);
    const scaleFactor = maxVal > 65 ? 100 / maxVal : 1.45;
    const displayRatios = {};
    ROLE_IDS.forEach((id) => {
      displayRatios[id] = Math.max(0.16, Math.min(1, (percents[id] * scaleFactor) / 100));
    });

    const rings = [1, 0.68, 0.36]
      .map(
        (r) =>
          `<polygon points="${polyStr({ report: r, code: r, sim: r })}" fill="none" stroke="var(--border-strong)" stroke-width="${
            r === 1 ? 1.4 : 1
          }" stroke-dasharray="${r === 1 ? "none" : "4 4"}" opacity="0.7" />`
      )
      .join("");

    const axes = ROLE_IDS.map((id) => {
      const [x, y] = pt(angles[id], 1);
      return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--border-strong)" stroke-width="1" opacity="0.7" />`;
    }).join("");

    const dataPts = ROLE_IDS.map((id) => {
      const [x, y] = pt(angles[id], displayRatios[id]);
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5.5" fill="${ROLES[id].colorVar}" stroke="var(--surface)" stroke-width="2" />`;
    }).join("");

    const topLabel = pt(angles.report, 1.24);
    const rightLabel = pt(angles.code, 1.26);
    const leftLabel = pt(angles.sim, 1.26);

    return `
      <svg viewBox="-20 0 ${size + 40} ${size}" width="${size}" height="${size}" role="img" aria-label="Biểu đồ tam giác điểm mạnh 3 vai trò">
        ${rings}
        ${axes}
        <polygon
          points="${polyStr(displayRatios)}"
          fill="var(--accent-code)"
          fill-opacity="0.22"
          stroke="var(--accent-code)"
          stroke-width="2.4"
          stroke-linejoin="round"
        />
        ${dataPts}
        <text x="${topLabel[0].toFixed(1)}" y="${(topLabel[1] - 2).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--accent-report)">
          Báo cáo (${percents.report}%)
        </text>
        <text x="${(rightLabel[0] - 8).toFixed(1)}" y="${(rightLabel[1] + 10).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--accent-code)">
          Code (${percents.code}%)
        </text>
        <text x="${(leftLabel[0] + 8).toFixed(1)}" y="${(leftLabel[1] + 10).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--accent-sim)">
          Giả lập (${percents.sim}%)
        </text>
      </svg>
    `;
  }

  function renderScoreBarsHTML(percents, rawScores = null) {
    const sorted = ROLE_IDS.slice().sort((a, b) => percents[b] - percents[a]);
    return sorted
      .map((id) => {
        const r = ROLES[id];
        const rawText = rawScores ? ` · ${rawScores[id]} đ` : "";
        return `
          <div class="score-bar-item">
            <div class="score-bar-head">
              <span>${r.icon} ${r.name}</span>
              <span style="color:${r.colorVar}">${percents[id]}%${rawText}</span>
            </div>
            <div class="score-bar-track">
              <div class="score-bar-fill" style="width:${percents[id]}%; background:${r.colorVar};"></div>
            </div>
          </div>
        `;
      })
      .join("");
  }

  // ===== Quiz Mini-Game Engine =====
  function showQuizIntro() {
    $("quiz-start-view").classList.remove("hidden");
    $("quiz-play-view").classList.add("hidden");
    $("quiz-result-view").classList.add("hidden");
    if (currentUser && !$("player-name").value.trim()) {
      $("player-name").value = currentUser;
    }
    $("player-name").focus();
  }

  // Chọn bộ câu hỏi cân bằng trọng số giữa 3 vai trò cho các chế độ 10 / 15 / 24 câu
  function pickBalancedQuestions(count) {
    const total = QUIZ_QUESTIONS.length;
    if (count >= total) {
      return QUIZ_QUESTIONS.slice();
    }

    // Phân nhóm câu hỏi theo hướng điểm của lựa chọn thứ 4 để tập con luôn cân bằng tuyệt đối
    const buckets = { report: [], code: [], sim: [], neutral: [] };
    QUIZ_QUESTIONS.forEach((q) => {
      const h = q.options[3] && q.options[3].weights;
      if (!h) {
        buckets.neutral.push(q);
      } else if (h.report > h.code && h.report > h.sim) {
        buckets.report.push(q);
      } else if (h.code > h.report && h.code > h.sim) {
        buckets.code.push(q);
      } else if (h.sim > h.report && h.sim > h.code) {
        buckets.sim.push(q);
      } else {
        buckets.neutral.push(q);
      }
    });

    Object.keys(buckets).forEach((k) => {
      buckets[k] = shuffleArray(buckets[k]);
    });

    const chosen = [];
    // Lấy số lượng đều nhau từ 3 nhóm lệch (+R, +C, +S) trước
    const perBiased = Math.min(
      Math.floor(count / 4),
      buckets.report.length,
      buckets.code.length,
      buckets.sim.length
    );
    for (let i = 0; i < perBiased; i++) {
      chosen.push(buckets.report.pop(), buckets.code.pop(), buckets.sim.pop());
    }

    // Bù phần còn lại từ nhóm neutral trước, nếu vẫn thiếu thì lấy thêm bộ 3 cân bằng
    while (chosen.length < count && buckets.neutral.length > 0) {
      chosen.push(buckets.neutral.pop());
    }
    while (
      chosen.length + 3 <= count &&
      buckets.report.length > 0 &&
      buckets.code.length > 0 &&
      buckets.sim.length > 0
    ) {
      chosen.push(buckets.report.pop(), buckets.code.pop(), buckets.sim.pop());
    }

    const leftovers = shuffleArray([
      ...buckets.report,
      ...buckets.code,
      ...buckets.sim,
      ...buckets.neutral
    ]);
    while (chosen.length < count && leftovers.length > 0) {
      chosen.push(leftovers.pop());
    }

    return chosen.sort((a, b) => a.id - b.id);
  }

  function updateQuizModeUI() {
    document.querySelectorAll("#quiz-mode-selector .mode-card").forEach((card) => {
      card.classList.toggle("active", Number(card.dataset.count) === selectedQuestionCount);
    });
    $("rule-count-badge").textContent = String(selectedQuestionCount);
    $("rule-count-title").textContent = `${selectedQuestionCount} câu tình huống`;
    $("quiz-start-submit-btn").textContent = `Bắt đầu thử thách ${selectedQuestionCount} câu`;
  }

  function startQuiz(name) {
    const resolvedName = (name || "").trim() || currentUser;
    if (!resolvedName || resolvedName.length < 2) {
      showNameGate("");
      return;
    }
    const activeQuestions = pickBalancedQuestions(selectedQuestionCount);
    quizState = {
      playerName: resolvedName,
      currentIndex: 0,
      activeQuestions,
      shuffledOptions: activeQuestions.map((q) => shuffleArray(q.options)),
      answers: new Array(activeQuestions.length).fill(null)
    };

    $("quiz-start-view").classList.add("hidden");
    $("quiz-result-view").classList.add("hidden");
    $("quiz-play-view").classList.remove("hidden");
    if (document.activeElement && typeof document.activeElement.blur === "function") {
      document.activeElement.blur();
    }

    $("hud-player-name").textContent = `Người chơi: ${quizState.playerName}`;
    renderCurrentQuestion();
  }

  function renderCurrentQuestion() {
    const idx = quizState.currentIndex;
    const q = quizState.activeQuestions[idx];
    const opts = quizState.shuffledOptions[idx];
    const chosen = quizState.answers[idx];
    const total = quizState.activeQuestions.length;

    $("hud-question-counter").textContent = `CÂU ${String(idx + 1).padStart(2, "0")} / ${total}`;
    $("hud-phase-tag").textContent = q.phase;

    const progressPct = Math.round(((idx + 1) / total) * 100);
    $("quiz-progress-bar").style.width = `${progressPct}%`;
    document.querySelector(".progress-track").setAttribute("aria-valuenow", String(progressPct));

    $("question-category").textContent = `Tình huống #${idx + 1} · ${q.category}`;
    $("question-text").textContent = q.question;
    $("question-context").textContent = q.context;

    const optionsList = $("options-list");
    optionsList.innerHTML = opts
      .map(
        (opt, i) => `
        <button type="button" class="option-btn ${chosen === i ? "selected" : ""}" data-opt-index="${i}">
          <span class="option-key">${i + 1}</span>
          <span class="option-text">${escapeHtml(opt.text)}</span>
        </button>
      `
      )
      .join("");

    optionsList.querySelectorAll(".option-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectOption(Number(btn.dataset.optIndex));
      });
    });

    $("quiz-prev-btn").disabled = idx === 0;
    const nextBtn = $("quiz-next-btn");
    nextBtn.disabled = chosen === null;
    nextBtn.textContent = idx === total - 1 ? "Xem kết quả đánh giá →" : "Câu tiếp theo →";
  }

  function selectOption(optIndex) {
    quizState.answers[quizState.currentIndex] = optIndex;
    document.querySelectorAll("#options-list .option-btn").forEach((btn) => {
      btn.classList.toggle("selected", Number(btn.dataset.optIndex) === optIndex);
    });
    $("quiz-next-btn").disabled = false;
  }

  function nextQuestion() {
    if (quizState.answers[quizState.currentIndex] === null) return;
    if (quizState.currentIndex < quizState.activeQuestions.length - 1) {
      quizState.currentIndex += 1;
      renderCurrentQuestion();
    } else {
      finishQuiz();
    }
  }

  function prevQuestion() {
    if (quizState.currentIndex > 0) {
      quizState.currentIndex -= 1;
      renderCurrentQuestion();
    }
  }

  // Tính phần trăm làm tròn tổng = 100% không thiên lệch vị trí (khi bằng nhau đều hiển thị 33%)
  function computeBalancedPercents(scores) {
    const total = scores.report + scores.code + scores.sim;
    if (total <= 0) return { report: 33, code: 33, sim: 33 };
    if (scores.report === scores.code && scores.code === scores.sim) {
      return { report: 33, code: 33, sim: 33 };
    }
    const exact = {};
    const floored = {};
    let sumFloor = 0;
    ROLE_IDS.forEach((id) => {
      exact[id] = (scores[id] / total) * 100;
      floored[id] = Math.floor(exact[id]);
      sumFloor += floored[id];
    });
    const remainder = 100 - sumFloor;
    const byFrac = ROLE_IDS.slice().sort(
      (a, b) => exact[b] - floored[b] - (exact[a] - floored[a]) || scores[b] - scores[a]
    );
    for (let i = 0; i < remainder; i++) {
      floored[byFrac[i]] += 1;
    }
    return floored;
  }

  function computeQuizResult() {
    const scores = { report: 0, code: 0, sim: 0 };
    quizState.activeQuestions.forEach((_, qIdx) => {
      const chosenIdx = quizState.answers[qIdx];
      if (chosenIdx !== null) {
        const opt = quizState.shuffledOptions[qIdx][chosenIdx];
        ROLE_IDS.forEach((r) => {
          scores[r] += opt.weights[r] || 0;
        });
      }
    });

    const percents = computeBalancedPercents(scores);
    const ranked = ROLE_IDS.slice().sort((a, b) => scores[b] - scores[a]);

    const now = Date.now();
    return {
      id: `m-${now}-${Math.random().toString(36).slice(2, 6)}`,
      name: quizState.playerName,
      questionCount: quizState.activeQuestions.length,
      scores,
      percents,
      primaryRole: ranked[0],
      secondaryRole: ranked[1],
      ranked,
      syncedToCloud: false,
      cloudId: "",
      timestamp: now,
      timeText: formatDateTime(now)
    };
  }

  function finishQuiz() {
    const result = computeQuizResult();
    lastResult = result;

    // Giữ đầy đủ lịch sử từng lượt làm (không ghi đè lượt trước)
    localAssessments.unshift(result);
    saveLocalAssessments();

    renderQuizResult(result);
    if (typeof FirebaseDB === "object" && FirebaseDB && FirebaseDB.isReady()) {
      syncResultToFirebase(result);
    } else {
      updateResultCloudBar(result, "idle");
      showToast(
        isAdmin
          ? `Đã lưu kết quả của "${result.name}" vào lịch sử cục bộ!`
          : `Đã ghi nhận bài đánh giá của "${result.name}"!`
      );
    }
  }

  function updateLockedSyncNote(result, state = "idle", detail = "") {
    const noteEl = $("result-locked-sync-note");
    if (!noteEl) return;
    const qCount = result.questionCount ? `${result.questionCount} câu` : "đầy đủ";
    if (state === "synced" || result.syncedToCloud) {
      noteEl.innerHTML = `Người thực hiện: <strong>${escapeHtml(result.name)}</strong> (${qCount}) · <span style="color:var(--accent-sim); font-weight:700;">Đã đồng bộ lên Firebase Cloud ✓</span>`;
    } else if (state === "sending") {
      noteEl.innerHTML = `Người thực hiện: <strong>${escapeHtml(result.name)}</strong> (${qCount}) · Đang gửi dữ liệu lên hệ thống...`;
    } else if (state === "error") {
      noteEl.innerHTML = `Người thực hiện: <strong>${escapeHtml(result.name)}</strong> (${qCount}) · <span style="color:#ef4444; font-weight:700;">Chưa gửi được lên Cloud (${escapeHtml(detail || "lỗi mạng")}), đã lưu tạm trên máy.</span>`;
    } else if (typeof FirebaseDB === "object" && FirebaseDB && FirebaseDB.isReady()) {
      noteEl.innerHTML = `Người thực hiện: <strong>${escapeHtml(result.name)}</strong> (${qCount}) · Đang đồng bộ lên hệ thống...`;
    } else {
      noteEl.innerHTML = `Người thực hiện: <strong>${escapeHtml(result.name)}</strong> (${qCount}) · Đã lưu cục bộ trên máy này (Admin chưa cấu hình Firebase trong config.js).`;
    }
  }

  function populateAdminResultDetails(result) {
    const primary = ROLES[result.primaryRole];
    const secondary = ROLES[result.secondaryRole];

    const banner = $("result-banner");
    banner.style.borderTopColor = primary.colorVar;

    const qCountText = result.questionCount ? ` · ${result.questionCount} câu` : "";
    $("result-player-label").textContent = `Kết quả phân tích của ${result.name}${qCountText}`;
    $("result-icon").textContent = primary.icon;
    $("result-icon").style.background = primary.softVar;
    $("result-icon").style.borderColor = primary.borderVar;
    $("result-role-title").textContent = primary.name;
    $("result-role-title").style.color = primary.colorVar;
    $("result-archetype").textContent = primary.archetype;
    $("result-summary").textContent = primary.tagline;

    $("result-tags").innerHTML = primary.chips
      .map(
        (c) =>
          `<span class="role-chip" style="background:${primary.softVar}; color:${primary.colorVar};">${c}</span>`
      )
      .join("");

    $("result-radar-container").innerHTML = buildRadarSVG(result.percents, 260);
    $("result-score-bars").innerHTML = renderScoreBarsHTML(result.percents, result.scores);

    const gap = result.percents[result.primaryRole] - result.percents[result.secondaryRole];
    let secondaryMsg = "";
    if (gap <= 8) {
      secondaryMsg = `<strong>Đa năng nổi bật:</strong> Điểm của bạn khá cân bằng giữa <strong>${primary.name}</strong> và <strong>${secondary.name}</strong> (chênh ${gap}%). Bạn có thể linh hoạt hỗ trợ hoặc làm cầu nối giữa hai mảng này.`;
    } else {
      secondaryMsg = `<strong>Vai trò hỗ trợ tốt thứ hai:</strong> <strong>${secondary.name}</strong> (${result.percents[result.secondaryRole]}%). Bạn có thiên hướng rất rõ rệt cho vị trí <strong>${primary.name}</strong>.`;
    }
    $("result-secondary-note").innerHTML = secondaryMsg;

    $("result-strengths").innerHTML = primary.strengths.map((s) => `<li>${s}</li>`).join("");
    $("result-tasks").innerHTML = primary.tasks.map((t) => `<li>${t}</li>`).join("");
    $("result-watchout").textContent = primary.watchout;
    updateResultCloudBar(result, result.syncedToCloud ? "synced" : "idle");
  }

  function clearAdminResultDetails() {
    $("result-radar-container").innerHTML = "";
    $("result-score-bars").innerHTML = "";
    $("result-strengths").innerHTML = "";
    $("result-tasks").innerHTML = "";
  }

  function updateResultVisibility(result) {
    const lockedView = $("result-locked-view");
    const adminDetails = $("result-admin-details");

    if (isAdmin) {
      populateAdminResultDetails(result);
      lockedView.classList.add("hidden");
      adminDetails.classList.remove("hidden");
    } else {
      clearAdminResultDetails();
      adminDetails.classList.add("hidden");
      lockedView.classList.remove("hidden");
      $("result-locked-title").textContent = `Cảm ơn ${result.name} đã hoàn thành bài đánh giá!`;
      updateLockedSyncNote(result);
    }
  }

  function renderQuizResult(result) {
    $("quiz-play-view").classList.add("hidden");
    $("quiz-start-view").classList.add("hidden");
    $("quiz-result-view").classList.remove("hidden");
    updateResultVisibility(result);
  }

  function initQuizEvents() {
    document.querySelectorAll("#quiz-mode-selector .mode-card").forEach((card) => {
      card.addEventListener("click", () => {
        selectedQuestionCount = Number(card.dataset.count) || 24;
        updateQuizModeUI();
      });
    });
    updateQuizModeUI();

    $("quiz-start-form").addEventListener("submit", (e) => {
      e.preventDefault();
      startQuiz($("player-name").value);
    });

    $("quiz-prev-btn").addEventListener("click", prevQuestion);
    $("quiz-next-btn").addEventListener("click", nextQuestion);

    $("btn-test-another").addEventListener("click", () => {
      showNameGate("");
      switchTab("quiz");
      showQuizIntro();
    });

    $("btn-goto-team").addEventListener("click", () => switchTab("team"));

    $("btn-copy-result").addEventListener("click", () => {
      if (!lastResult) return;
      const r = ROLES[lastResult.primaryRole];
      const text = [
        `[La Bàn Năng Lực] Kết quả của ${lastResult.name}:`,
        `• Vai trò phù hợp nhất: ${r.name} (${r.archetype})`,
        `• Viết báo cáo: ${lastResult.percents.report}% | Code & Thuật toán: ${lastResult.percents.code}% | Giả lập & Kiểm thử: ${lastResult.percents.sim}%`
      ].join("\n");
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          () => showToast("Đã sao chép kết quả vào clipboard!"),
          () => showToast("Không thể truy cập clipboard tự động.")
        );
      } else {
        showToast("Trình duyệt không hỗ trợ sao chép nhanh.");
      }
    });

    // Phím tắt 1-4 và Enter khi đang chơi quiz
    document.addEventListener("keydown", (e) => {
      const playVisible =
        $("tab-quiz").classList.contains("active") &&
        !$("quiz-play-view").classList.contains("hidden");
      if (!playVisible) return;
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;

      if (["1", "2", "3", "4"].includes(e.key)) {
        selectOption(Number(e.key) - 1);
      } else if (e.key === "Enter" && !$("quiz-next-btn").disabled) {
        nextQuestion();
      }
    });
  }

  // ===== Self-Check Sandbox =====
  function renderSelfCheckSliders() {
    const container = $("selfcheck-sliders");
    container.innerHTML = SELF_CHECK_SKILLS.map((sk) => {
      const role = ROLES[sk.role];
      const val = selfCheckValues[sk.id];
      return `
        <div class="slider-group">
          <div class="slider-head">
            <span class="slider-title">${sk.title}</span>
            <span class="slider-role-pill" style="background:${role.softVar}; color:${role.colorVar};">${role.shortName}</span>
          </div>
          <p class="slider-desc">${sk.desc}</p>
          <div class="slider-row">
            <input type="range" min="1" max="10" value="${val}" data-skill-id="${sk.id}" aria-label="${sk.title}" />
            <span class="slider-val" id="val-${sk.id}">${val}/10</span>
          </div>
        </div>
      `;
    }).join("");

    container.querySelectorAll('input[type="range"]').forEach((input) => {
      input.addEventListener("input", () => {
        const id = input.dataset.skillId;
        selfCheckValues[id] = Number(input.value);
        $(`val-${id}`).textContent = `${input.value}/10`;
        updateSelfCheckOutput();
      });
    });

    $("selfcheck-reset").addEventListener("click", () => {
      Object.keys(selfCheckValues).forEach((k) => {
        selfCheckValues[k] = 7;
      });
      renderSelfCheckSliders();
      updateSelfCheckOutput();
    });

    updateSelfCheckOutput();
  }

  function updateSelfCheckOutput() {
    const sums = { report: 0, code: 0, sim: 0 };
    SELF_CHECK_SKILLS.forEach((sk) => {
      sums[sk.role] += selfCheckValues[sk.id];
    });
    const percents = computeBalancedPercents(sums);
    const sorted = ROLE_IDS.slice().sort((a, b) => sums[b] - sums[a]);

    $("selfcheck-radar").innerHTML = buildRadarSVG(percents, 260);
    $("selfcheck-bars").innerHTML = renderScoreBarsHTML(percents);

    if (sums.report === sums.code && sums.code === sums.sim) {
      $("selfcheck-verdict").innerHTML =
        "Cả 3 nhóm kỹ năng đang <strong>cân bằng tuyệt đối</strong> — hãy kéo các thanh trượt theo điểm mạnh thực tế của bạn!";
    } else if (sums[sorted[0]] === sums[sorted[1]]) {
      const r1 = ROLES[sorted[0]];
      const r2 = ROLES[sorted[1]];
      $("selfcheck-verdict").innerHTML =
        `Bạn đang cân bằng nổi trội ở cả <strong style="color:${r1.colorVar}">${r1.icon} ${r1.name}</strong> và <strong style="color:${r2.colorVar}">${r2.icon} ${r2.name}</strong> (${percents[sorted[0]]}%).`;
    } else {
      const bestId = sorted[0];
      const best = ROLES[bestId];
      $("selfcheck-verdict").innerHTML = `Theo tự đánh giá, bạn nghiêng mạnh nhất về <strong style="color:${best.colorVar}">${best.icon} ${best.name}</strong> (${percents[bestId]}%).`;
    }
  }

  // ===== Optimal Team Assignment Algorithm =====
  // Ghép 1-1 tối ưu giữa thành viên và 3 vai trò nhằm tối đa hóa tổng % tương thích
  function computeOptimalAssignment(members) {
    if (members.length === 0) return { assignments: {}, avgFit: 0 };

    // Trường hợp >= 3 người: duyệt toàn bộ tổ hợp 3 người khác nhau cho 3 vị trí
    if (members.length >= 3) {
      let bestSum = -1;
      let bestTriplet = null;

      for (let i = 0; i < members.length; i++) {
        for (let j = 0; j < members.length; j++) {
          if (j === i) continue;
          for (let k = 0; k < members.length; k++) {
            if (k === i || k === j) continue;
            const total =
              members[i].percents.report +
              members[j].percents.code +
              members[k].percents.sim;
            if (total > bestSum) {
              bestSum = total;
              bestTriplet = {
                report: members[i],
                code: members[j],
                sim: members[k]
              };
            }
          }
        }
      }
      return {
        assignments: bestTriplet,
        avgFit: Math.round(bestSum / 3)
      };
    }

    // Trường hợp 1 hoặc 2 người: mỗi vai trò chọn người có % cao nhất cho vai trò đó (ghi chú kiêm nhiệm)
    const assignments = {};
    let sum = 0;
    ROLE_IDS.forEach((roleId) => {
      const bestMember = members
        .slice()
        .sort((a, b) => b.percents[roleId] - a.percents[roleId])[0];
      assignments[roleId] = bestMember;
      sum += bestMember.percents[roleId];
    });
    return {
      assignments,
      avgFit: Math.round(sum / 3)
    };
  }

  function renderTeamTab() {
    updateTeamBadge();
    if (!isAdmin) {
      $("team-admin-lock").classList.remove("hidden");
      $("team-admin-area").classList.add("hidden");
      return;
    }
    $("team-admin-lock").classList.add("hidden");
    $("team-admin-area").classList.remove("hidden");

    const allEntries = getAllAssessments();
    const empty = $("team-empty-state");
    const content = $("team-content");

    if (allEntries.length === 0) {
      empty.classList.remove("hidden");
      content.classList.add("hidden");
      return;
    }

    empty.classList.add("hidden");
    content.classList.remove("hidden");

    const uniqueMembers = getLatestUniqueMembers(allEntries);
    const { assignments, avgFit } = computeOptimalAssignment(uniqueMembers);
    $("team-fit-score").textContent =
      uniqueMembers.length >= 3
        ? `ĐỘ KHỚP ĐỘI HÌNH TỐI ƯU: ${avgFit}% / VỊ TRÍ`
        : `CHẾ ĐỘ ${uniqueMembers.length} NGƯỜI (KIÊM NHIỆM)`;

    const assignGrid = $("team-assignment-grid");
    assignGrid.innerHTML = ROLE_IDS.map((roleId) => {
      const role = ROLES[roleId];
      const member = assignments[roleId];
      const pct = member.percents[roleId];
      const note =
        uniqueMembers.length >= 3
          ? member.primaryRole === roleId
            ? `Sở trường số 1 của ${member.name} khớp hoàn hảo với vai trò này.`
            : `Tối ưu tổng thể cho cả nhóm nhờ mức tương thích ${pct}% ở mảng này.`
          : `Hiện có ${uniqueMembers.length} thành viên — ${member.name} đạt điểm cao nhất cho mảng này.`;

      return `
        <div class="assign-card" style="--role-color:${role.colorVar}; --role-soft:${role.softVar};">
          <span class="assign-role-label">${role.icon} ${role.name}</span>
          <div class="assign-person">${escapeHtml(member.name)}</div>
          <span class="assign-score">Tương thích ${pct}%</span>
          <p class="assign-reason">${escapeHtml(note)}</p>
        </div>
      `;
    }).join("");

    const query = historySearchQuery.trim().toLowerCase();
    const filteredEntries = query
      ? allEntries.filter((m) => m.name.toLowerCase().includes(query))
      : allEntries;

    $("team-member-summary").textContent = query
      ? `Hiển thị ${filteredEntries.length} / ${allEntries.length} lượt làm bài (${uniqueMembers.length} thành viên)`
      : `Tổng cộng ${allEntries.length} lượt làm bài · ${uniqueMembers.length} thành viên`;

    const tbody = $("team-table-body");
    if (filteredEntries.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; padding: 24px; color: var(--text-muted);">Không tìm thấy lượt làm bài nào khớp với "${escapeHtml(historySearchQuery)}".</td></tr>`;
      return;
    }

    tbody.innerHTML = filteredEntries
      .map((m) => {
        const pr = ROLES[m.primaryRole] || ROLES.report;
        const badgeClass = m.isDemo ? "demo" : m.syncedToCloud ? "ok" : "pending";
        const badgeText = m.isDemo ? "Mẫu" : m.syncedToCloud ? "Firebase" : "Cục bộ";
        const timeStr = m.timeText || formatDateTime(m.timestamp);
        const qCountStr = m.questionCount ? `${m.questionCount} câu` : "—";

        return `
          <tr>
            <td class="time-cell">${escapeHtml(timeStr)}</td>
            <td><strong>${escapeHtml(m.name)}</strong></td>
            <td>${escapeHtml(qCountStr)}</td>
            <td class="col-report"><strong>${m.percents.report}%</strong></td>
            <td class="col-code"><strong>${m.percents.code}%</strong></td>
            <td class="col-sim"><strong>${m.percents.sim}%</strong></td>
            <td>
              <span class="role-pill-sm" style="background:${pr.softVar}; color:${pr.colorVar};">
                ${pr.icon} ${pr.shortName}
              </span>
            </td>
            <td>
              <span class="sync-badge ${badgeClass}">
                ${badgeText}
              </span>
            </td>
            <td>
              <div class="row-actions">
                <button type="button" class="btn-view" data-view-id="${escapeHtml(m.id)}">Xem</button>
                <button type="button" class="btn-del" data-del-id="${escapeHtml(m.id)}" data-cloud-id="${escapeHtml(m.cloudId || "")}">Xóa</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll(".btn-view").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.viewId;
        const entry = allEntries.find((x) => x.id === id);
        if (!entry) return;
        lastResult = entry;
        switchTab("quiz");
        renderQuizResult(entry);
      });
    });

    tbody.querySelectorAll(".btn-del").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.delId;
        const cloudId = btn.dataset.cloudId;
        btn.disabled = true;
        try {
          if (cloudId && typeof FirebaseDB === "object" && FirebaseDB && FirebaseDB.isReady()) {
            await FirebaseDB.deleteAssessment(cloudId);
          }
          localAssessments = localAssessments.filter((m) => m.id !== id && (!cloudId || m.cloudId !== cloudId));
          cloudAssessments = cloudAssessments.filter((m) => m.id !== id && (!cloudId || m.cloudId !== cloudId));
          saveLocalAssessments();
          renderTeamTab();
          showToast("Đã xóa lượt đánh giá.");
        } catch (err) {
          btn.disabled = false;
          showToast(`Không xóa được trên Firebase: ${err.message || err}`);
        }
      });
    });
  }

  function loadDemoTeam() {
    const existingAll = getAllAssessments();
    DEMO_TEAM_MEMBERS.forEach((demo) => {
      const exists = existingAll.some(
        (m) => m.name.toLowerCase() === demo.name.toLowerCase()
      );
      if (!exists) {
        localAssessments.push(
          normalizeEntry({
            ...demo,
            isDemo: true,
            syncedToCloud: false,
            questionCount: 24
          })
        );
      }
    });
    saveLocalAssessments();
    renderTeamTab();
    showToast("Đã nạp nhóm mẫu 3 thành viên (Minh Anh, Quốc Bảo, Thảo Vy)!");
  }

  function initTeamEvents() {
    $("team-load-demo").addEventListener("click", loadDemoTeam);
    $("empty-load-demo").addEventListener("click", loadDemoTeam);

    const openNewTest = () => {
      switchTab("quiz");
      $("player-name").value = "";
      showQuizIntro();
    };
    $("team-add-member").addEventListener("click", openNewTest);
    $("empty-start-quiz").addEventListener("click", openNewTest);

    $("history-search-input").addEventListener("input", (e) => {
      historySearchQuery = e.target.value || "";
      renderTeamTab();
    });

    $("team-clear-all").addEventListener("click", async () => {
      const entries = getAllAssessments();
      if (entries.length === 0) return;
      const hasCloud = entries.some((m) => m.cloudId);
      const ok = window.confirm(
        hasCloud
          ? `Xác nhận xóa toàn bộ ${entries.length} lượt làm bài (bao gồm cả dữ liệu trên Firebase Cloud)?`
          : `Xác nhận xóa toàn bộ ${entries.length} lượt làm bài cục bộ?`
      );
      if (!ok) return;

      try {
        if (hasCloud && typeof FirebaseDB === "object" && FirebaseDB && FirebaseDB.isReady()) {
          await FirebaseDB.clearAllAssessments();
        }
        localAssessments = [];
        cloudAssessments = [];
        saveLocalAssessments();
        renderTeamTab();
        showToast("Đã xóa toàn bộ lịch sử đánh giá.");
      } catch (err) {
        showToast(`Lỗi khi xóa dữ liệu trên Firebase: ${err.message || err}`);
      }
    });
  }

  // ===== Bootstrap =====
  function init() {
    initTheme();
    initNameGate();
    initFirebaseIntegration();
    initNavigation();
    renderRolesOverview();
    initQuizEvents();
    renderSelfCheckSliders();
    initTeamEvents();
    initAdminAuth();
    updateTeamBadge();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
