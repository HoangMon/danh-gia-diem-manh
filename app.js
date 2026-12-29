// Logic chính cho website La Bàn Năng Lực

(function () {
  const STORAGE_KEY = "laban_nangluc_team_v1";
  const THEME_KEY = "laban_nangluc_theme";
  const USER_STORAGE_KEY = "laban_nangluc_current_user_v1";
  const SHEET_CONFIG_KEY = "laban_nangluc_sheet_config_v1";
  const ADMIN_SESSION_KEY = "laban_nangluc_admin_auth_v1";
  const ADMIN_CREDENTIALS = { username: "admin", password: "admin123" };
  const ROLE_IDS = ["report", "code", "sim"];

  const APPS_SCRIPT_SNIPPET = `const SHEET_NAME = "KetQuaDanhGia";
const HEADERS = [
  "Thời gian", "Họ và tên",
  "Viết báo cáo (%)", "Code & Thuật toán (%)", "Giả lập & Kiểm thử (%)",
  "Điểm Báo cáo", "Điểm Code", "Điểm Giả lập",
  "Vai trò phù hợp nhất", "Hình mẫu"
];

function getOrCreateSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.getSheets()[0];
    if (sheet.getLastRow() === 0) sheet.setName(SHEET_NAME);
    else sheet = ss.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function doPost(e) {
  const data = JSON.parse((e && e.postData && e.postData.contents) || "{}");
  const sheet = getOrCreateSheet_();
  const now = data.timeText || Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "dd/MM/yyyy HH:mm:ss");
  sheet.appendRow([
    now, data.name || "Ẩn danh",
    Number(data.reportPercent || 0), Number(data.codePercent || 0), Number(data.simPercent || 0),
    Number(data.reportScore || 0), Number(data.codeScore || 0), Number(data.simScore || 0),
    data.primaryRoleName || "", data.archetype || ""
  ]);
  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  const sheet = getOrCreateSheet_();
  const values = sheet.getDataRange().getValues();
  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const r = values[i];
    if (!r[1]) continue;
    rows.push({
      timeText: String(r[0] || ""), name: String(r[1] || ""),
      reportPercent: Number(r[2] || 0), codePercent: Number(r[3] || 0), simPercent: Number(r[4] || 0),
      reportScore: Number(r[5] || 0), codeScore: Number(r[6] || 0), simScore: Number(r[7] || 0),
      primaryRoleName: String(r[8] || ""), archetype: String(r[9] || "")
    });
  }
  return ContentService.createTextOutput(JSON.stringify({ ok: true, rows: rows })).setMimeType(ContentService.MimeType.JSON);
}`;

  let currentUser = loadCurrentUser();
  let sheetConfig = loadSheetConfig();
  let isAdmin = loadAdminSession();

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

  let teamMembers = loadTeamFromStorage();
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

  function loadSheetConfig() {
    const fallback =
      typeof DEFAULT_SHEET_CONFIG === "object" && DEFAULT_SHEET_CONFIG
        ? {
            sheetUrl: (DEFAULT_SHEET_CONFIG.sheetUrl || "").trim(),
            webhookUrl: (DEFAULT_SHEET_CONFIG.webhookUrl || "").trim()
          }
        : { sheetUrl: "", webhookUrl: "" };
    try {
      const raw = localStorage.getItem(SHEET_CONFIG_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return {
        sheetUrl: (parsed.sheetUrl || fallback.sheetUrl || "").trim(),
        webhookUrl: (parsed.webhookUrl || fallback.webhookUrl || "").trim()
      };
    } catch {
      return fallback;
    }
  }

  function saveSheetConfig(next) {
    sheetConfig = {
      sheetUrl: (next.sheetUrl || "").trim(),
      webhookUrl: (next.webhookUrl || "").trim()
    };
    try {
      localStorage.setItem(SHEET_CONFIG_KEY, JSON.stringify(sheetConfig));
    } catch {
      // Bỏ qua nếu trình duyệt chặn storage
    }
    updateSheetStatusIndicators();
    if (lastResult) {
      updateResultSheetBar(lastResult, lastResult.syncedToSheet ? "synced" : "idle");
    }
  }

  function extractSheetId(url) {
    if (!url) return "";
    const match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    return match ? match[1] : "";
  }

  function formatDateTime(ts) {
    const d = new Date(ts || Date.now());
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  function loadTeamFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveTeamToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(teamMembers));
    } catch {
      // Bỏ qua nếu trình duyệt chặn storage
    }
    updateTeamBadge();
  }

  function updateTeamBadge() {
    $("team-count-badge").textContent = String(teamMembers.length);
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

    // Ẩn/hiện nút Google Sheet, khóa tab Phân công nhóm và bộ đếm thành viên
    $("sheet-config-btn").classList.toggle("hidden", !isAdmin);
    $("team-nav-lock").classList.toggle("hidden", isAdmin);
    $("team-count-badge").classList.toggle("hidden", !isAdmin);

    // Khóa/mở khóa khu vực Phân công nhóm
    $("team-admin-lock").classList.toggle("hidden", isAdmin);
    $("team-admin-area").classList.toggle("hidden", !isAdmin);
    if (isAdmin) {
      renderTeamTab();
    } else {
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
        closeSheetModal();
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

  // ===== Google Sheet Integration =====
  function updateSheetStatusIndicators() {
    const dot = $("sheet-status-dot");
    dot.classList.remove("connected", "partial", "error");
    if (sheetConfig.webhookUrl) {
      dot.classList.add("connected");
    } else if (sheetConfig.sheetUrl) {
      dot.classList.add("partial");
    }

    const teamOpenLink = $("team-open-sheet-link");
    if (sheetConfig.sheetUrl) {
      teamOpenLink.href = sheetConfig.sheetUrl;
      teamOpenLink.classList.remove("hidden");
    } else {
      teamOpenLink.classList.add("hidden");
    }

    const previewLink = $("sheet-preview-link");
    if (sheetConfig.sheetUrl) {
      previewLink.href = sheetConfig.sheetUrl;
      previewLink.classList.remove("hidden");
    } else {
      previewLink.classList.add("hidden");
    }

    const modalStatus = $("sheet-modal-status");
    if (sheetConfig.webhookUrl && sheetConfig.sheetUrl) {
      modalStatus.innerHTML =
        `<strong style="color:var(--accent-sim)">✓ Đã kết nối đầy đủ:</strong> Tự động ghi từng kết quả mới lên Google Sheet và mở trực tiếp file Sheet.`;
    } else if (sheetConfig.webhookUrl) {
      modalStatus.innerHTML =
        `<strong style="color:var(--accent-sim)">✓ Đã bật tự động ghi:</strong> Kết quả sẽ tự động gửi qua Apps Script Web App. Bạn có thể dán thêm link file Sheet ở ô 1 để mở nhanh.`;
    } else if (sheetConfig.sheetUrl) {
      modalStatus.innerHTML =
        `<strong style="color:var(--accent-report)">● Đã gắn link file Google Sheet:</strong> Bạn có thể mở nhanh Sheet, copy dòng dữ liệu hoặc đồng bộ bảng công khai. Để <em>tự động ghi</em> mỗi khi làm xong 10 câu, hãy điền thêm ô số 2.`;
    } else {
      modalStatus.innerHTML =
        `Chưa liên kết file Google Sheet nào. Dán link Google Sheet của bạn ở trên để lưu và theo dõi kết quả tập trung.`;
    }
  }

  function openSheetModal() {
    if (!isAdmin) {
      openAdminModal();
      showToast("Chỉ tài khoản Admin mới được cấu hình Google Sheet.");
      return;
    }
    $("sheet-url-input").value = sheetConfig.sheetUrl;
    $("sheet-webhook-input").value = sheetConfig.webhookUrl;
    updateSheetStatusIndicators();
    $("sheet-modal-overlay").classList.remove("hidden");
    $("sheet-url-input").focus();
  }

  function closeSheetModal() {
    $("sheet-modal-overlay").classList.add("hidden");
  }

  function buildSheetPayload(result) {
    const primary = ROLES[result.primaryRole];
    return {
      timeText: formatDateTime(result.timestamp),
      name: result.name,
      reportPercent: result.percents.report,
      codePercent: result.percents.code,
      simPercent: result.percents.sim,
      reportScore: result.scores.report,
      codeScore: result.scores.code,
      simScore: result.scores.sim,
      primaryRoleName: primary.name,
      archetype: primary.archetype
    };
  }

  function buildTSVRow(result) {
    const p = buildSheetPayload(result);
    return [
      p.timeText,
      p.name,
      p.reportPercent,
      p.codePercent,
      p.simPercent,
      p.reportScore,
      p.codeScore,
      p.simScore,
      p.primaryRoleName,
      p.archetype
    ].join("\t");
  }

  function updateResultSheetBar(result, state = "idle", detail = "") {
    const dot = $("result-sheet-dot");
    const text = $("result-sheet-text");
    const openLink = $("result-open-sheet-link");
    const retryBtn = $("btn-retry-sheet-sync");

    dot.classList.remove("connected", "partial", "error");

    if (sheetConfig.sheetUrl) {
      openLink.href = sheetConfig.sheetUrl;
      openLink.classList.remove("hidden");
    } else {
      openLink.classList.add("hidden");
    }

    if (state === "sending") {
      dot.classList.add("partial");
      text.innerHTML = `Đang gửi kết quả của <strong>${escapeHtml(result.name)}</strong> lên Google Sheet...`;
      retryBtn.disabled = true;
      retryBtn.classList.remove("hidden");
      return;
    }

    retryBtn.disabled = false;

    if (state === "synced" || result.syncedToSheet) {
      dot.classList.add("connected");
      text.innerHTML = `<strong>✓ Đã đồng bộ lên Google Sheet</strong> cho <strong>${escapeHtml(result.name)}</strong>.`;
      retryBtn.textContent = "Gửi lại Sheet";
      retryBtn.classList.remove("hidden");
    } else if (state === "error") {
      dot.classList.add("error");
      text.innerHTML = `Không thể gửi tự động lên Google Sheet (${escapeHtml(detail || "lỗi kết nối")}). Bạn có thể bấm thử lại hoặc dùng nút Copy dòng dán Sheet.`;
      retryBtn.textContent = "Thử gửi lại";
      retryBtn.classList.remove("hidden");
    } else if (sheetConfig.webhookUrl) {
      dot.classList.add("partial");
      text.innerHTML = `Sẵn sàng gửi kết quả của <strong>${escapeHtml(result.name)}</strong> lên Google Sheet.`;
      retryBtn.textContent = "Gửi lên Sheet";
      retryBtn.classList.remove("hidden");
    } else if (sheetConfig.sheetUrl) {
      dot.classList.add("partial");
      text.innerHTML = `Đã gắn link Google Sheet. Dùng <strong>Copy dòng dán Sheet</strong> rồi mở Sheet để dán, hoặc bấm <strong>Cài đặt Sheet</strong> để bật tự động ghi.`;
      retryBtn.classList.add("hidden");
    } else {
      text.innerHTML = `Chưa liên kết Google Sheet. Bấm <strong>Cài đặt Sheet</strong> để gắn link file Google Sheet của bạn.`;
      retryBtn.classList.add("hidden");
    }
  }

  async function syncResultToGoogleSheet(result) {
    if (!sheetConfig.webhookUrl) {
      updateResultSheetBar(result, "idle");
      return false;
    }

    updateResultSheetBar(result, "sending");
    const payload = buildSheetPayload(result);

    try {
      const res = await fetch(sheetConfig.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      result.syncedToSheet = true;
      saveTeamToStorage();
      updateResultSheetBar(result, "synced");
      if (lastResult && lastResult.id === result.id) updateLockedSyncNote(result);
      showToast(isAdmin ? "Đã tự động ghi kết quả vào Google Sheet!" : "Bài đánh giá đã được ghi nhận thành công!");
      return true;
    } catch {
      // Fallback no-cors cho trường hợp Google Apps Script redirect bị chặn đọc response bởi CORS
      try {
        await fetch(sheetConfig.webhookUrl, {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(payload)
        });
        result.syncedToSheet = true;
        saveTeamToStorage();
        updateResultSheetBar(result, "synced");
        if (lastResult && lastResult.id === result.id) updateLockedSyncNote(result);
        showToast(isAdmin ? "Đã gửi kết quả lên Google Sheet!" : "Bài đánh giá đã được ghi nhận thành công!");
        return true;
      } catch (err2) {
        updateResultSheetBar(result, "error", err2.message || "Không kết nối được");
        return false;
      }
    }
  }

  function parseCSVLine(line) {
    const out = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        out.push(cur);
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur);
    return out;
  }

  function mergeSheetRowsIntoTeam(rows) {
    let addedOrUpdated = 0;
    rows.forEach((row) => {
      const name = String(row.name || "").trim();
      if (!name) return;
      const pReport = Math.max(0, Math.min(100, Math.round(Number(row.reportPercent) || 0)));
      const pCode = Math.max(0, Math.min(100, Math.round(Number(row.codePercent) || 0)));
      const pSim = Math.max(0, Math.min(100, Math.round(Number(row.simPercent) || 0)));
      const percents = { report: pReport, code: pCode, sim: pSim };
      const scores = {
        report: Number(row.reportScore) || pReport,
        code: Number(row.codeScore) || pCode,
        sim: Number(row.simScore) || pSim
      };
      const ranked = ROLE_IDS.slice().sort((a, b) => percents[b] - percents[a]);
      const entry = {
        id: `sheet-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        scores,
        percents,
        primaryRole: ranked[0],
        secondaryRole: ranked[1],
        ranked,
        syncedToSheet: true,
        timestamp: Date.now()
      };
      const existingIdx = teamMembers.findIndex(
        (m) => m.name.toLowerCase() === name.toLowerCase()
      );
      if (existingIdx >= 0) {
        teamMembers[existingIdx] = entry;
      } else {
        teamMembers.push(entry);
      }
      addedOrUpdated++;
    });
    if (addedOrUpdated > 0) {
      saveTeamToStorage();
      renderTeamTab();
    }
    return addedOrUpdated;
  }

  async function pullTeamFromGoogleSheet() {
    if (!sheetConfig.webhookUrl && !sheetConfig.sheetUrl) {
      openSheetModal();
      showToast("Hãy dán link Google Sheet trước khi đồng bộ.");
      return;
    }

    const btn = $("team-sync-from-sheet");
    const origText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Đang tải...";

    try {
      let rows = [];
      if (sheetConfig.webhookUrl) {
        const res = await fetch(sheetConfig.webhookUrl, { method: "GET" });
        const json = await res.json();
        if (json && Array.isArray(json.rows)) {
          rows = json.rows;
        }
      } else {
        const sheetId = extractSheetId(sheetConfig.sheetUrl);
        if (!sheetId) throw new Error("Link Google Sheet không đúng định dạng.");
        const csvUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv`;
        const res = await fetch(csvUrl);
        if (!res.ok) throw new Error("Không đọc được file Sheet (hãy chia sẻ chế độ Ai có liên kết đều xem được).");
        const csv = await res.text();
        const lines = csv.split(/\r?\n/).filter((l) => l.trim().length > 0);
        for (let i = 1; i < lines.length; i++) {
          const cols = parseCSVLine(lines[i]);
          if (cols.length >= 5 && cols[1]) {
            rows.push({
              timeText: cols[0],
              name: cols[1],
              reportPercent: cols[2],
              codePercent: cols[3],
              simPercent: cols[4],
              reportScore: cols[5],
              codeScore: cols[6],
              simScore: cols[7]
            });
          }
        }
      }

      const count = mergeSheetRowsIntoTeam(rows);
      if (count > 0) {
        showToast(`Đã đồng bộ ${count} kết quả từ Google Sheet!`);
      } else {
        showToast("Google Sheet hiện chưa có dòng kết quả nào.");
      }
    } catch (err) {
      showToast(`Không tải được từ Sheet: ${err.message || "Kiểm tra quyền chia sẻ / URL"}`);
    } finally {
      btn.disabled = false;
      btn.textContent = origText;
    }
  }

  function exportTeamCSV() {
    if (teamMembers.length === 0) {
      showToast("Chưa có dữ liệu thành viên để xuất CSV.");
      return;
    }
    const headers = [
      "Thời gian",
      "Họ và tên",
      "Viết báo cáo (%)",
      "Code & Thuật toán (%)",
      "Giả lập & Kiểm thử (%)",
      "Điểm Báo cáo",
      "Điểm Code",
      "Điểm Giả lập",
      "Vai trò phù hợp nhất",
      "Hình mẫu"
    ];
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [headers.map(esc).join(",")];
    teamMembers.forEach((m) => {
      const p = buildSheetPayload(m);
      lines.push(
        [
          p.timeText,
          p.name,
          p.reportPercent,
          p.codePercent,
          p.simPercent,
          p.reportScore,
          p.codeScore,
          p.simScore,
          p.primaryRoleName,
          p.archetype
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
    a.download = "ket-qua-la-ban-nang-luc.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Đã tải file CSV (nhập trực tiếp vào Google Sheet)!");
  }

  function initSheetIntegration() {
    $("apps-script-preview").textContent = APPS_SCRIPT_SNIPPET;
    updateSheetStatusIndicators();

    $("sheet-config-btn").addEventListener("click", openSheetModal);
    $("sheet-modal-close").addEventListener("click", closeSheetModal);
    $("sheet-modal-cancel").addEventListener("click", closeSheetModal);
    $("sheet-modal-overlay").addEventListener("click", (e) => {
      if (e.target === $("sheet-modal-overlay")) closeSheetModal();
    });

    $("sheet-url-input").addEventListener("input", () => {
      const val = $("sheet-url-input").value.trim();
      const preview = $("sheet-preview-link");
      if (/^https:\/\/docs\.google\.com\/spreadsheets\//i.test(val)) {
        preview.href = val;
        preview.classList.remove("hidden");
      } else {
        preview.classList.add("hidden");
      }
    });

    $("sheet-config-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const sheetUrl = $("sheet-url-input").value.trim();
      const webhookUrl = $("sheet-webhook-input").value.trim();

      if (sheetUrl && !/^https:\/\/docs\.google\.com\/spreadsheets\//i.test(sheetUrl)) {
        showToast("Link Google Sheet cần bắt đầu bằng https://docs.google.com/spreadsheets/...");
        $("sheet-url-input").focus();
        return;
      }
      if (webhookUrl && !/^https:\/\/script\.google\.com\//i.test(webhookUrl)) {
        showToast("Link Apps Script cần bắt đầu bằng https://script.google.com/...");
        $("sheet-webhook-input").focus();
        return;
      }

      saveSheetConfig({ sheetUrl, webhookUrl });
      closeSheetModal();
      showToast("Đã lưu liên kết Google Sheet!");
    });

    $("sheet-clear-btn").addEventListener("click", () => {
      $("sheet-url-input").value = "";
      $("sheet-webhook-input").value = "";
      saveSheetConfig({ sheetUrl: "", webhookUrl: "" });
      showToast("Đã gỡ liên kết Google Sheet.");
    });

    $("btn-copy-apps-script").addEventListener("click", () => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(APPS_SCRIPT_SNIPPET).then(
          () => showToast("Đã sao chép mã Google Apps Script!"),
          () => showToast("Không thể sao chép tự động, hãy bôi đen và copy thủ công.")
        );
      }
    });

    $("btn-open-sheet-config-from-result").addEventListener("click", openSheetModal);
    $("btn-retry-sheet-sync").addEventListener("click", () => {
      if (lastResult) syncResultToGoogleSheet(lastResult);
    });
    $("btn-copy-sheet-row").addEventListener("click", () => {
      if (!lastResult) return;
      const tsv = buildTSVRow(lastResult);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(tsv).then(
          () => showToast("Đã copy dòng dữ liệu! Mở Google Sheet và nhấn Ctrl+V để dán."),
          () => showToast("Không thể truy cập clipboard tự động.")
        );
      }
    });

    $("team-sync-from-sheet").addEventListener("click", pullTeamFromGoogleSheet);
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

    return {
      id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: quizState.playerName,
      questionCount: quizState.activeQuestions.length,
      scores,
      percents,
      primaryRole: ranked[0],
      secondaryRole: ranked[1],
      ranked,
      syncedToSheet: false,
      timestamp: Date.now()
    };
  }

  function finishQuiz() {
    const result = computeQuizResult();
    lastResult = result;

    // Lưu vào danh sách nhóm (nếu trùng tên không phân biệt hoa thường thì cập nhật kết quả mới nhất)
    const existingIdx = teamMembers.findIndex(
      (m) => m.name.toLowerCase() === result.name.toLowerCase()
    );
    if (existingIdx >= 0) {
      teamMembers[existingIdx] = result;
    } else {
      teamMembers.push(result);
    }
    saveTeamToStorage();

    renderQuizResult(result);
    if (sheetConfig.webhookUrl) {
      syncResultToGoogleSheet(result);
    } else {
      updateResultSheetBar(result, "idle");
      showToast(
        isAdmin
          ? `Đã lưu kết quả của "${result.name}" vào Bảng phân công nhóm!`
          : `Đã ghi nhận bài đánh giá của "${result.name}"! Kết quả sẽ được Admin tổng hợp.`
      );
    }
  }

  function updateLockedSyncNote(result) {
    const noteEl = $("result-locked-sync-note");
    if (!noteEl) return;
    const qCount = result.questionCount ? `${result.questionCount} câu` : "đầy đủ";
    if (result.syncedToSheet) {
      noteEl.innerHTML = `Người thực hiện: <strong>${escapeHtml(result.name)}</strong> (${qCount}) · <span style="color:var(--accent-sim); font-weight:700;">Đã đồng bộ lên Google Sheet ✓</span>`;
    } else if (sheetConfig.webhookUrl) {
      noteEl.innerHTML = `Người thực hiện: <strong>${escapeHtml(result.name)}</strong> (${qCount}) · Đang gửi dữ liệu lên hệ thống...`;
    } else {
      noteEl.innerHTML = `Người thực hiện: <strong>${escapeHtml(result.name)}</strong> (${qCount}) · Đã lưu vào hệ thống chờ Admin xem.`;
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
    updateResultSheetBar(result, result.syncedToSheet ? "synced" : "idle");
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

    const empty = $("team-empty-state");
    const content = $("team-content");

    if (teamMembers.length === 0) {
      empty.classList.remove("hidden");
      content.classList.add("hidden");
      return;
    }

    empty.classList.add("hidden");
    content.classList.remove("hidden");

    const { assignments, avgFit } = computeOptimalAssignment(teamMembers);
    $("team-fit-score").textContent =
      teamMembers.length >= 3
        ? `ĐỘ KHỚP ĐỘI HÌNH TỐI ƯU: ${avgFit}% / VỊ TRÍ`
        : `CHẾ ĐỘ ${teamMembers.length} NGƯỜI (KIÊM NHIỆM)`;

    const assignGrid = $("team-assignment-grid");
    assignGrid.innerHTML = ROLE_IDS.map((roleId) => {
      const role = ROLES[roleId];
      const member = assignments[roleId];
      const pct = member.percents[roleId];
      const note =
        teamMembers.length >= 3
          ? member.primaryRole === roleId
            ? `Sở trường số 1 của ${member.name} khớp hoàn hảo với vai trò này.`
            : `Tối ưu tổng thể cho cả nhóm nhờ mức tương thích ${pct}% ở mảng này.`
          : `Hiện có ${teamMembers.length} thành viên — ${member.name} đạt điểm cao nhất cho mảng này.`;

      return `
        <div class="assign-card" style="--role-color:${role.colorVar}; --role-soft:${role.softVar};">
          <span class="assign-role-label">${role.icon} ${role.name}</span>
          <div class="assign-person">${escapeHtml(member.name)}</div>
          <span class="assign-score">Tương thích ${pct}%</span>
          <p class="assign-reason">${escapeHtml(note)}</p>
        </div>
      `;
    }).join("");

    $("team-member-summary").textContent = `Tổng cộng ${teamMembers.length} thành viên đã tham gia`;

    const tbody = $("team-table-body");
    tbody.innerHTML = teamMembers
      .map((m) => {
        const pr = ROLES[m.primaryRole];
        return `
          <tr>
            <td><strong>${escapeHtml(m.name)}</strong></td>
            <td class="col-report"><strong>${m.percents.report}%</strong></td>
            <td class="col-code"><strong>${m.percents.code}%</strong></td>
            <td class="col-sim"><strong>${m.percents.sim}%</strong></td>
            <td>
              <span class="role-pill-sm" style="background:${pr.softVar}; color:${pr.colorVar};">
                ${pr.icon} ${pr.shortName}
              </span>
            </td>
            <td>
              <span class="sync-badge ${m.syncedToSheet ? "ok" : "pending"}">
                ${m.syncedToSheet ? "Đã lưu Sheet" : "Cục bộ"}
              </span>
            </td>
            <td>
              <button type="button" class="btn-del" data-del-id="${m.id}">Xóa</button>
            </td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll(".btn-del").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.delId;
        teamMembers = teamMembers.filter((m) => m.id !== id);
        saveTeamToStorage();
        renderTeamTab();
      });
    });
  }

  function loadDemoTeam() {
    DEMO_TEAM_MEMBERS.forEach((demo) => {
      const exists = teamMembers.some(
        (m) => m.name.toLowerCase() === demo.name.toLowerCase()
      );
      if (!exists) {
        teamMembers.push({ ...demo });
      }
    });
    saveTeamToStorage();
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

    $("team-clear-all").addEventListener("click", () => {
      if (teamMembers.length === 0) return;
      teamMembers = [];
      saveTeamToStorage();
      renderTeamTab();
      showToast("Đã xóa toàn bộ danh sách nhóm.");
    });
  }

  // ===== Bootstrap =====
  function init() {
    initTheme();
    initNameGate();
    initSheetIntegration();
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
