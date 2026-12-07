/**
 * GitSubmit Pro - Google Sheets Integration Client
 * Hỗ trợ:
 * 1. Tự động tạo Google Sheet thật, kẻ bảng giống mẫu (Bài | Link GitHub),
 *    bật quyền chia sẻ công khai và trả về link ngay qua Google Apps Script Web App.
 * 2. Chế độ dự phòng không cần cài đặt: Copy bảng chuẩn Google Sheets (TSV) + mở sheets.new,
 *    hoặc tải file Excel (.xls) đã định dạng sẵn.
 */

class GoogleSheetsClient {
  constructor() {
    this.webhookUrl = (localStorage.getItem('gitsubmit_gsheet_webhook') || '').trim();
    this.permission = localStorage.getItem('gitsubmit_gsheet_permission') || 'VIEW'; // 'VIEW' | 'EDIT'
    this.titleFormat = localStorage.getItem('gitsubmit_gsheet_title_format') || 'session'; // 'session' | 'session_subject' | 'full'
  }

  isConfigured() {
    return Boolean(this.webhookUrl && this.webhookUrl.startsWith('https://script.google.com/'));
  }

  setConfig({ webhookUrl, permission, titleFormat }) {
    if (typeof webhookUrl === 'string') {
      this.webhookUrl = webhookUrl.trim();
      if (this.webhookUrl) {
        localStorage.setItem('gitsubmit_gsheet_webhook', this.webhookUrl);
      } else {
        localStorage.removeItem('gitsubmit_gsheet_webhook');
      }
    }
    if (permission) {
      this.permission = permission;
      localStorage.setItem('gitsubmit_gsheet_permission', permission);
    }
    if (titleFormat) {
      this.titleFormat = titleFormat;
      localStorage.setItem('gitsubmit_gsheet_title_format', titleFormat);
    }
  }

  disconnect() {
    this.webhookUrl = '';
    localStorage.removeItem('gitsubmit_gsheet_webhook');
  }

  /**
   * Chuẩn hóa tên Session cho tiêu đề Google Sheet
   * Ví dụ: "Session2" -> "Session 2", "Lab3" -> "Lab 3"
   */
  formatSessionLabel(rawSession) {
    const clean = (rawSession || 'Session 1').trim();
    return clean.replace(/^([a-zA-ZÀ-ỹ]+)(\d+)$/, '$1 $2');
  }

  /**
   * Tạo tiêu đề Google Sheet theo định dạng đã chọn
   */
  buildSheetTitle({ session = '', subject = '', studentName = '', format = null }) {
    const fmt = format || this.titleFormat || 'session';
    const sessionLabel = this.formatSessionLabel(session || 'Session 1');
    const cleanSubject = (subject || '').trim();
    const cleanStudent = (studentName || '').trim();

    if (fmt === 'session_subject' && cleanSubject) {
      return `${sessionLabel} - ${cleanSubject}`;
    }
    if (fmt === 'full') {
      const parts = [sessionLabel];
      if (cleanSubject) parts.push(cleanSubject);
      if (cleanStudent) parts.push(cleanStudent);
      return parts.join(' - ');
    }
    return sessionLabel;
  }

  /**
   * Sắp xếp danh sách bài nộp theo thứ tự tự nhiên (Bai_1, Bai_2, ..., Bai_10)
   */
  sortLinksNaturally(links) {
    return [...links].sort((a, b) => {
      const nameA = (a.name || a.gitUrl || '').toString();
      const nameB = (b.name || b.gitUrl || '').toString();
      return nameA.localeCompare(nameB, 'vi', { numeric: true, sensitivity: 'base' });
    });
  }

  /**
   * Chuyển danh sách link thành các dòng dữ liệu bảng (Bài | Link GitHub)
   */
  buildRows(links) {
    const sorted = this.sortLinksNaturally(links);
    return sorted.map((item, idx) => ({
      bai: idx + 1,
      url: item.gitUrl || item.repoUrl || item.webUrl || '',
      name: item.name || `Bài ${idx + 1}`
    }));
  }

  /**
   * Kiểm tra kết nối với Google Apps Script Web App URL (qua GET)
   */
  async verifyWebhook(urlToTest) {
    const url = (urlToTest || this.webhookUrl || '').trim();
    if (!url) {
      throw new Error('Vui lòng dán URL Web App của Google Apps Script!');
    }
    if (!url.startsWith('https://script.google.com/macros/s/')) {
      throw new Error('URL không đúng định dạng Google Apps Script (phải bắt đầu bằng https://script.google.com/macros/s/...).');
    }

    let response;
    try {
      response = await fetch(url, {
        method: 'GET',
        redirect: 'follow'
      });
    } catch (networkErr) {
      throw new Error('Không thể kết nối tới Apps Script. Hãy đảm bảo mục "Ai có quyền truy cập" đã chọn "Bất kỳ ai (Anyone)" khi triển khai!');
    }

    if (!response.ok) {
      throw new Error(`Apps Script trả về lỗi HTTP ${response.status}. Hãy kiểm tra lại quyền truy cập Web App!`);
    }

    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      throw new Error('Phản hồi không phải JSON hợp lệ. Hãy chắc chắn bạn đã dán đúng code Apps Script và chọn "Ai có quyền truy cập: Bất kỳ ai (Anyone)".');
    }

    if (!data.ok) {
      throw new Error(data.error || 'Apps Script báo lỗi không xác định.');
    }

    return data;
  }

  /**
   * Gọi Google Apps Script để tự động tạo Google Sheet mới, điền dữ liệu, kẻ khung, căn giữa và mở quyền chia sẻ
   */
  async createSheet({ title, links, permission = null }) {
    if (!this.isConfigured()) {
      throw new Error('Chưa kết nối Google Sheets Apps Script! Vui lòng cài đặt URL Web App trước.');
    }

    const rows = this.buildRows(links);
    if (rows.length === 0) {
      throw new Error('Không có link bài tập nào để tạo Google Sheet!');
    }

    const payload = {
      title: (title || 'Session 1').trim(),
      permission: permission || this.permission || 'VIEW',
      rows: rows.map(r => [r.bai, r.url])
    };

    // Dùng Content-Type text/plain để tránh CORS preflight OPTIONS với Google Apps Script
    let response;
    try {
      response = await fetch(this.webhookUrl, {
        method: 'POST',
        redirect: 'follow',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8'
        },
        body: JSON.stringify(payload)
      });
    } catch (networkErr) {
      throw new Error('Lỗi mạng hoặc CORS khi gọi Apps Script. Hãy kiểm tra lại bản triển khai Web App (chọn "Bất kỳ ai / Anyone").');
    }

    if (!response.ok) {
      throw new Error(`Không thể tạo Google Sheet (HTTP ${response.status}).`);
    }

    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      throw new Error('Apps Script không trả về JSON hợp lệ. Hãy kiểm tra lại code và triển khai phiên bản mới.');
    }

    if (!data.ok) {
      throw new Error(data.error || 'Apps Script gặp lỗi khi tạo Google Sheet.');
    }

    return data;
  }

  /**
   * Tạo chuỗi TSV (Tab-Separated Values) để dán trực tiếp vào Google Sheets (Ctrl+V là tự chia cột A, B)
   */
  buildTsvContent(links) {
    const rows = this.buildRows(links);
    const lines = ['Bài\tLink GitHub'];
    rows.forEach(r => {
      lines.push(`${r.bai}\t${r.url}`);
    });
    return lines.join('\n');
  }

  /**
   * Tải xuống file Excel (.xls) có kẻ khung, căn giữa, link bấm được giống hệt mẫu Google Sheet
   */
  downloadFormattedExcel(title, links) {
    const rows = this.buildRows(links);
    const safeFileName = (title || 'Session')
      .replace(/[\\/:*?"<>|]/g, '_')
      .trim();

    const rowsHtml = rows.map(r => `
      <tr>
        <td style="border: 1px solid #000000; text-align: center; vertical-align: middle; padding: 4px 12px;">${r.bai}</td>
        <td style="border: 1px solid #000000; text-align: center; vertical-align: middle; padding: 4px 18px;">
          <a href="${r.url}" style="color: #1155cc; text-decoration: underline;">${r.url}</a>
        </td>
      </tr>
    `).join('');

    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office"
            xmlns:x="urn:schemas-microsoft-com:office:excel"
            xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="UTF-8">
        <style>
          table { border-collapse: collapse; font-family: Arial, sans-serif; font-size: 10pt; }
        </style>
      </head>
      <body>
        <table>
          <thead>
            <tr>
              <th style="border: 1px solid #000000; text-align: center; vertical-align: middle; font-weight: normal; padding: 4px 16px; width: 90px;">Bài</th>
              <th style="border: 1px solid #000000; text-align: center; vertical-align: middle; font-weight: normal; padding: 4px 20px; width: 420px;">Link GitHub</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob(['\ufeff' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeFileName}.xls`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /**
   * Mã nguồn Google Apps Script mẫu để người dùng copy & deploy 1 lần duy nhất
   */
  getAppsScriptTemplate() {
    return `/**
 * GitSubmit Pro - Tự động tạo Google Sheet nộp bài & mở quyền chia sẻ
 * Hướng dẫn: Triển khai (Deploy) -> Ứng dụng web (Web app)
 * - Thực thi với tư cách: Tôi (Me)
 * - Ai có quyền truy cập: Bất kỳ ai (Anyone)
 */

function doGet() {
  return ContentService
    .createTextOutput(JSON.stringify({
      ok: true,
      service: 'GitSubmit Google Sheets Bridge',
      version: '1.0'
    }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var title = data.title || 'Session 1';
    var rows = data.rows || [];
    var permissionMode = (data.permission || 'VIEW').toUpperCase();

    // 1. Tạo file Google Sheet mới
    var ss = SpreadsheetApp.create(title);
    var sheet = ss.getSheets()[0];

    // 2. Ghi tiêu đề và dữ liệu giống mẫu (Bài | Link GitHub)
    var tableData = [['Bài', 'Link GitHub']];
    for (var i = 0; i < rows.length; i++) {
      tableData.push([rows[i][0], rows[i][1]]);
    }

    var numRows = tableData.length;
    var range = sheet.getRange(1, 1, numRows, 2);
    range.setValues(tableData);

    // 3. Định dạng giống hệt mẫu: căn giữa, kẻ khung đen, font Arial 10
    range
      .setFontFamily('Arial')
      .setFontSize(10)
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle')
      .setBorder(true, true, true, true, true, true, '#000000', SpreadsheetApp.BorderStyle.SOLID);

    // Chỉnh độ rộng cột gọn đẹp, không bị cắt link
    sheet.setColumnWidth(1, 100);
    sheet.autoResizeColumn(2);
    var col2Width = sheet.getColumnWidth(2);
    sheet.setColumnWidth(2, Math.max(col2Width + 40, 420));

    SpreadsheetApp.flush();

    // 4. Tự động bật chia sẻ công khai cho nhóm trưởng / thầy cô
    var file = DriveApp.getFileById(ss.getId());
    var drivePerm = permissionMode === 'EDIT'
      ? DriveApp.Permission.EDIT
      : DriveApp.Permission.VIEW;
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, drivePerm);

    return ContentService
      .createTextOutput(JSON.stringify({
        ok: true,
        id: ss.getId(),
        title: title,
        url: ss.getUrl(),
        permission: permissionMode
      }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({
        ok: false,
        error: err.toString()
      }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;
  }
}

window.GoogleSheetsClient = GoogleSheetsClient;
