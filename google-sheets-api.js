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

  normalizeWebhookUrl(rawUrl) {
    let url = (rawUrl || '').trim();
    // Nếu user lỡ copy link có /macros/u/0/s/... thì chuẩn hóa về /macros/s/...
    url = url.replace(/https:\/\/script\.google\.com\/macros\/u\/\d+\/s\//i, 'https://script.google.com/macros/s/');
    return url;
  }

  isConfigured() {
    return Boolean(this.webhookUrl && this.webhookUrl.startsWith('https://script.google.com/macros/s/') && this.webhookUrl.endsWith('/exec'));
  }

  setConfig({ webhookUrl, permission, titleFormat }) {
    if (typeof webhookUrl === 'string') {
      this.webhookUrl = this.normalizeWebhookUrl(webhookUrl);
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
   * Gọi Apps Script qua JSONP (<script>) để vượt qua mọi lỗi CORS (khi mở từ file:// hoặc bị chặn redirect)
   */
  callJsonp(baseUrl, params = {}, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      const cbName = '__gitsubmit_gsheet_cb_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
      const script = document.createElement('script');
      let settled = false;

      const cleanup = () => {
        if (script.parentNode) script.parentNode.removeChild(script);
        try {
          delete window[cbName];
        } catch (e) {
          window[cbName] = undefined;
        }
      };

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error('Hết thời gian chờ phản hồi từ Apps Script.'));
      }, timeoutMs);

      window[cbName] = (data) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        resolve(data);
      };

      const query = new URLSearchParams({ ...params, callback: cbName });
      const sep = baseUrl.includes('?') ? '&' : '?';
      script.src = `${baseUrl}${sep}${query.toString()}`;
      script.async = true;
      script.onerror = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        reject(new Error('Không thể tải phản hồi từ Apps Script.'));
      };

      document.head.appendChild(script);
    });
  }

  /**
   * Kiểm tra kết nối với Google Apps Script Web App URL (qua GET fetch + JSONP dự phòng)
   */
  async verifyWebhook(urlToTest) {
    const url = this.normalizeWebhookUrl(urlToTest || this.webhookUrl || '');
    if (!url) {
      throw new Error('Vui lòng dán URL Web App của Google Apps Script!');
    }
    if (!url.startsWith('https://script.google.com/macros/s/')) {
      throw new Error('URL không đúng định dạng Google Apps Script (phải bắt đầu bằng https://script.google.com/macros/s/... và kết thúc bằng /exec).');
    }
    if (url.endsWith('/dev')) {
      throw new Error('Bạn đang dán nhầm link thử nghiệm (/dev)! Hãy copy "URL ứng dụng web" kết thúc bằng /exec ở cửa sổ Triển khai (Deploy).');
    }
    if (!url.endsWith('/exec')) {
      throw new Error('URL Web App phải kết thúc bằng "/exec". Hãy kiểm tra lại xem bạn có copy thiếu chữ hoặc copy nhầm Mã triển khai không!');
    }

    // Cách 1: Gọi fetch GET chuẩn
    try {
      const response = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        credentials: 'omit'
      });

      if (response.ok) {
        const text = await response.text();
        let data;
        try {
          data = JSON.parse(text);
        } catch (e) {
          throw new Error('Apps Script trả về trang HTML thay vì JSON. Hãy kiểm tra: 1) Đã bấm Lưu (Ctrl+S) trước khi Triển khai chưa? 2) Mở thử URL trên tab mới xem Google báo lỗi gì.');
        }
        if (!data.ok) {
          throw new Error(data.error || 'Apps Script báo lỗi không xác định.');
        }
        return data;
      }
    } catch (fetchErr) {
      // Nếu lỗi đã rõ ràng (không phải lỗi mạng/CORS TypeError) thì ném luôn
      if (fetchErr && !/Failed to fetch|NetworkError|Load failed/i.test(fetchErr.message || '')) {
        throw fetchErr;
      }
    }

    // Cách 2: Tự động thử JSONP (<script>) phòng trường hợp trình duyệt chặn CORS
    try {
      const jsonpData = await this.callJsonp(url, { ping: '1' }, 10000);
      if (jsonpData && jsonpData.ok) {
        return jsonpData;
      }
      if (jsonpData && jsonpData.error) {
        throw new Error(jsonpData.error);
      }
    } catch (jsonpErr) {
      // Bỏ qua để báo hướng dẫn chẩn đoán chi tiết bên dưới
    }

    throw new Error(
      'Không kết nối được tới Apps Script! Nguyên nhân thường gặp: (1) Bạn quên bấm Lưu (Ctrl+S) code trước khi bấm Triển khai, hoặc đã sửa code nhưng chưa tạo "Tùy chọn triển khai mới"; (2) Mục "Người có quyền truy cập" chưa phải "Bất kỳ ai". Hãy bấm nút "Mở thử link" bên cạnh ô URL để xem trình duyệt báo lỗi gì!'
    );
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

    // Cách 1: POST text/plain (tránh CORS preflight OPTIONS)
    try {
      const response = await fetch(this.webhookUrl, {
        method: 'POST',
        redirect: 'follow',
        credentials: 'omit',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8'
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        const text = await response.text();
        const data = JSON.parse(text);
        if (!data.ok) {
          throw new Error(data.error || 'Apps Script gặp lỗi khi tạo Google Sheet.');
        }
        return data;
      }
    } catch (fetchErr) {
      if (fetchErr && !/Failed to fetch|NetworkError|Load failed|Unexpected token/i.test(fetchErr.message || '')) {
        throw fetchErr;
      }
    }

    // Cách 2: Dự phòng qua JSONP (chạy qua doGet nếu trình duyệt chặn CORS POST)
    try {
      const encodedPayload = JSON.stringify(payload);
      const data = await this.callJsonp(this.webhookUrl, {
        action: 'create',
        payload: encodedPayload
      }, 25000);

      if (data && data.ok) {
        return data;
      }
      if (data && data.error) {
        throw new Error(data.error);
      }
    } catch (jsonpErr) {
      throw new Error('Không thể gọi Apps Script để tạo Sheet. Hãy kiểm tra lại: đã bấm Lưu (Ctrl+S), chọn "Bất kỳ ai" và triển khai bản mới chưa (hoặc bấm "Copy Bảng & Mở Sheet Mới" để dùng ngay).');
    }

    throw new Error('Không thể tạo Google Sheet từ Apps Script.');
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
   * Hỗ trợ cả JSON (fetch GET/POST) và JSONP (callback) để không bao giờ bị lỗi CORS
   */
  getAppsScriptTemplate() {
    return `/**
 * GitSubmit Pro - Tự động tạo Google Sheet nộp bài & mở quyền chia sẻ (v1.1)
 * QUAN TRỌNG: Dán xong nhớ bấm Lưu (Ctrl+S), rồi mới bấm Triển khai -> Tùy chọn triển khai mới -> Ứng dụng web
 * - Thực thi bằng tên: Tôi (Me)
 * - Người có quyền truy cập: Bất kỳ ai (Anyone)
 */

function makeResponse_(obj, callbackName) {
  var json = JSON.stringify(obj);
  if (callbackName) {
    var safeCb = String(callbackName).replace(/[^a-zA-Z0-9_$.]/g, '');
    return ContentService
      .createTextOutput(safeCb + '(' + json + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService
    .createTextOutput(json)
    .setMimeType(ContentService.MimeType.JSON);
}

function createSubmissionSheet_(data) {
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

  return {
    ok: true,
    id: ss.getId(),
    title: title,
    url: ss.getUrl(),
    permission: permissionMode
  };
}

function doGet(e) {
  var params = (e && e.parameter) ? e.parameter : {};
  var cb = params.callback || '';
  try {
    if (params.action === 'create' && params.payload) {
      var data = JSON.parse(params.payload);
      return makeResponse_(createSubmissionSheet_(data), cb);
    }
    return makeResponse_({
      ok: true,
      service: 'GitSubmit Google Sheets Bridge',
      version: '1.1'
    }, cb);
  } catch (err) {
    return makeResponse_({
      ok: false,
      error: err.toString()
    }, cb);
  }
}

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    return makeResponse_(createSubmissionSheet_(data), '');
  } catch (err) {
    return makeResponse_({
      ok: false,
      error: err.toString()
    }, '');
  }
}`;
  }
}

window.GoogleSheetsClient = GoogleSheetsClient;
