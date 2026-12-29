/**
 * Google Apps Script — Nhận & Đồng bộ kết quả từ website "La Bàn Năng Lực" vào Google Sheet.
 *
 * Cách cài đặt (3 bước):
 * 1. Mở file Google Sheet của bạn -> Tiện ích mở rộng (Extensions) -> Apps Script.
 * 2. Xóa mã mặc định, dán toàn bộ đoạn mã này vào và bấm Lưu (Ctrl+S).
 * 3. Bấm Triển khai (Deploy) -> Tùy chọn triển khai mới (New deployment) -> chọn "Ứng dụng web" (Web app):
 *    - Thực thi dưới dạng (Execute as): Tôi (Me)
 *    - Người có quyền truy cập (Who has access): Bất kỳ ai (Anyone)
 *    Bấm Triển khai, cấp quyền rồi sao chép URL Web App (/exec) dán vào mục "Google Sheet" trên website.
 */

const SHEET_NAME = "KetQuaDanhGia";
const HEADERS = [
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

function getOrCreateSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.getSheets()[0];
    if (sheet.getLastRow() === 0) {
      sheet.setName(SHEET_NAME);
    } else {
      sheet = ss.insertSheet(SHEET_NAME);
    }
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    const data = JSON.parse(raw);
    const sheet = getOrCreateSheet_();

    const now = data.timeText || Utilities.formatDate(new Date(), Session.getScriptTimeZone() || "Asia/Ho_Chi_Minh", "dd/MM/yyyy HH:mm:ss");
    sheet.appendRow([
      now,
      data.name || "Ẩn danh",
      Number(data.reportPercent || 0),
      Number(data.codePercent || 0),
      Number(data.simPercent || 0),
      Number(data.reportScore || 0),
      Number(data.codeScore || 0),
      Number(data.simScore || 0),
      data.primaryRoleName || "",
      data.archetype || ""
    ]);

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, message: "Đã ghi kết quả vào Google Sheet" }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet() {
  try {
    const sheet = getOrCreateSheet_();
    const values = sheet.getDataRange().getValues();
    const rows = [];
    for (let i = 1; i < values.length; i++) {
      const r = values[i];
      if (!r[1]) continue;
      rows.push({
        timeText: String(r[0] || ""),
        name: String(r[1] || ""),
        reportPercent: Number(r[2] || 0),
        codePercent: Number(r[3] || 0),
        simPercent: Number(r[4] || 0),
        reportScore: Number(r[5] || 0),
        codeScore: Number(r[6] || 0),
        simScore: Number(r[7] || 0),
        primaryRoleName: String(r[8] || ""),
        archetype: String(r[9] || "")
      });
    }
    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, rows: rows }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
