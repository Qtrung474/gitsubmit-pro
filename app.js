/**
 * GitSubmit Pro - Main Application Logic
 * Hỗ trợ 2 chế độ:
 * 1. Batch Mode (Mỗi file bài tập là 1 Repository & 1 Link riêng biệt - như Bai1_Session2_IT206, Bai2_Session2_IT206, BTTH_Session2_IT206)
 * 2. Single Mode (Nộp 1 bài tập đơn lẻ)
 */

document.addEventListener('DOMContentLoaded', () => {
  // --- State ---
  const state = {
    token: localStorage.getItem('gitsubmit_token') || '',
    user: null,
    currentMode: 'batch', // 'batch' hoặc 'single'
    selectedFiles: [], // Dùng cho Single Mode
    batchItems: [],    // Dùng cho Batch Mode: Array<{ file: File, filename: string, cleanName: string, repoName: string, status: string, repoUrl?: string }>
    latestSubmittedLinks: [], // Lưu danh sách link vừa nộp để tạo Google Sheet
    latestSheetUrl: '',       // Lưu link Google Sheet vừa tạo
    isProcessing: false,
    isCancelled: false,
    abortController: null,
    history: JSON.parse(localStorage.getItem('gitsubmit_history') || '[]')
  };

  const client = new GitHubClient(state.token);
  const gsheetClient = new GoogleSheetsClient();

  // --- DOM Elements ---
  const tokenBanner = document.getElementById('token-banner');
  const userBadge = document.getElementById('user-badge');
  const userAvatar = document.getElementById('user-avatar');
  const userLogin = document.getElementById('user-login');
  const btnLogout = document.getElementById('btn-logout');
  const btnSettingsModal = document.getElementById('btn-settings-modal');
  const btnQuickToken = document.getElementById('btn-quick-token');
  const btnGsheetModal = document.getElementById('btn-gsheet-modal');
  const gsheetHeaderDot = document.getElementById('gsheet-header-dot');

  // Mode Switcher
  const tabBatchMode = document.getElementById('tab-batch-mode');
  const tabSingleMode = document.getElementById('tab-single-mode');
  const singleModeFields = document.getElementById('single-mode-fields');
  const batchModeBanner = document.getElementById('batch-mode-banner');
  const dropTitleText = document.getElementById('drop-title-text');
  const dropSubtitleText = document.getElementById('drop-subtitle-text');

  // Modal
  const tokenModal = document.getElementById('token-modal');
  const btnCloseModal = document.getElementById('btn-close-modal');
  const inputPatToken = document.getElementById('input-pat-token');
  const btnToggleVisibility = document.getElementById('btn-toggle-token-visibility');
  const btnTestSaveToken = document.getElementById('btn-test-save-token');
  const tokenFeedback = document.getElementById('token-test-feedback');
  const tokenBtnText = document.getElementById('token-btn-text');

  // Form Fields
  const inputStudentName = document.getElementById('student-name');
  const inputStudentId = document.getElementById('student-id');
  const inputSubjectName = document.getElementById('subject-name');
  const inputSessionNumber = document.getElementById('session-number');
  const inputRepoName = document.getElementById('repo-name');
  const inputRepoDesc = document.getElementById('repo-desc');
  const btnRegenName = document.getElementById('btn-regen-name');
  const repoPrefixPreview = document.getElementById('repo-prefix-preview');
  const presetPills = document.querySelectorAll('.preset-pill');

  let currentSelectedExerciseType = 'Bai1';

  // File Upload Elements
  const dropZone = document.getElementById('drop-zone');
  const fileFolderInput = document.getElementById('file-folder-input');
  const fileFilesInput = document.getElementById('file-files-input');
  const btnPickFolder = document.getElementById('btn-pick-folder');
  const btnPickFiles = document.getElementById('btn-pick-files');

  // Single Mode Summary
  const filesSummaryCard = document.getElementById('files-summary-card');
  const summaryFileCount = document.getElementById('summary-file-count');
  const summaryFileSize = document.getElementById('summary-file-size');
  const filesTreeList = document.getElementById('files-tree-list');
  const btnClearFiles = document.getElementById('btn-clear-files');

  // Batch Mode Table
  const batchTableCard = document.getElementById('batch-table-card');
  const batchTableBody = document.getElementById('batch-table-body');
  const batchItemCount = document.getElementById('batch-item-count');
  const btnClearBatchFiles = document.getElementById('btn-clear-batch-files');
  const btnAddMoreBatch = document.getElementById('btn-add-more-batch');

  // Options & Actions
  const optAutoGsheet = document.getElementById('opt-auto-gsheet');
  const optAutoGsheetHint = document.getElementById('opt-auto-gsheet-hint');
  const gsheetSwitchRow = document.getElementById('gsheet-switch-row');
  const gsheetToggleStatePill = document.getElementById('gsheet-toggle-state-pill');
  const optGenerateReadme = document.getElementById('opt-generate-readme');
  const optGenerateGitignore = document.getElementById('opt-generate-gitignore');
  const btnStartProcess = document.getElementById('btn-start-process');
  const btnCancelProcess = document.getElementById('btn-cancel-process');
  const submitBtnText = document.getElementById('submit-btn-text');
  const progressCancelActions = document.getElementById('progress-cancel-actions');

  // Google Sheets Result & Modal Elements
  const gsheetResultBox = document.getElementById('gsheet-result-box');
  const gsheetResultBadge = document.getElementById('gsheet-result-badge');
  const gsheetStatusSubtext = document.getElementById('gsheet-status-subtext');
  const gsheetTitleInput = document.getElementById('gsheet-title-input');
  const gsheetPermSelect = document.getElementById('gsheet-perm-select');
  const gsheetPreviewTbody = document.getElementById('gsheet-preview-tbody');
  const gsheetCreatedBox = document.getElementById('gsheet-created-box');
  const finalGsheetUrl = document.getElementById('final-gsheet-url');
  const btnCopyGsheetLink = document.getElementById('btn-copy-gsheet-link');
  const btnOpenGsheet = document.getElementById('btn-open-gsheet');
  const gsheetResultError = document.getElementById('gsheet-result-error');
  const btnCreateGsheet = document.getElementById('btn-create-gsheet');
  const btnCreateGsheetText = document.getElementById('btn-create-gsheet-text');
  const btnCopyTableOpenSheet = document.getElementById('btn-copy-table-open-sheet');
  const btnDownloadExcel = document.getElementById('btn-download-excel');

  const gsheetModal = document.getElementById('gsheet-modal');
  const btnCloseGsheetModal = document.getElementById('btn-close-gsheet-modal');
  const inputGsheetUrl = document.getElementById('input-gsheet-url');
  const btnTestOpenGsheetUrl = document.getElementById('btn-test-open-gsheet-url');
  const selectGsheetPermission = document.getElementById('select-gsheet-permission');
  const selectGsheetTitleFormat = document.getElementById('select-gsheet-title-format');
  const btnCopyAppsScript = document.getElementById('btn-copy-apps-script');
  const appsScriptCodePreview = document.getElementById('apps-script-code-preview');
  const gsheetTestFeedback = document.getElementById('gsheet-test-feedback');
  const btnDisconnectGsheet = document.getElementById('btn-disconnect-gsheet');
  const btnTestSaveGsheet = document.getElementById('btn-test-save-gsheet');
  const gsheetSaveBtnText = document.getElementById('gsheet-save-btn-text');

  // Progress Elements
  const progressContainer = document.getElementById('progress-container');
  const progressStatusText = document.getElementById('progress-status-text');
  const progressPercent = document.getElementById('progress-percent');
  const progressBarFill = document.getElementById('progress-bar-fill');
  const progressLogs = document.getElementById('progress-logs');

  // Result Elements
  const resultSuccessCard = document.getElementById('result-success-card');
  const singleResultBox = document.getElementById('single-result-box');
  const finalRepoUrl = document.getElementById('final-repo-url');
  const btnCopyLink = document.getElementById('btn-copy-link');
  const btnOpenRepo = document.getElementById('btn-open-repo');

  // Workflow Stepper, Profile Pill & History Counter
  const stepperSteps = [
    document.getElementById('stepper-step-1'),
    document.getElementById('stepper-step-2'),
    document.getElementById('stepper-step-3')
  ];
  const profileSummaryPill = document.getElementById('student-profile-pill');
  const singleRepoSummaryPill = document.getElementById('single-repo-summary-pill');
  const historyCountPill = document.getElementById('history-count-badge');

  // Batch Result Elements
  const batchResultsBox = document.getElementById('batch-results-box');
  const batchLinksContainer = document.getElementById('batch-links-container');
  const btnCopyAllGitLinks = document.getElementById('btn-copy-all-git-links');

  // CLI & History
  const cliCommandsPreview = document.getElementById('cli-commands-preview');
  const btnCopyCli = document.getElementById('btn-copy-cli');
  const historyList = document.getElementById('history-list');
  const historyEmpty = document.getElementById('history-empty');
  const btnClearHistory = document.getElementById('btn-clear-history');

  // Toast Container
  const toastContainer = document.getElementById('toast-container');

  // Ignored patterns
  const IGNORED_PATTERNS = [
    'node_modules', '.git', '.vs', '.idea', 'bin/', 'obj/', '__pycache__',
    '.DS_Store', 'Thumbs.db', 'dist/', 'build/'
  ];

  // --- Smooth Liquid Glass Glider & Modal Motion Helpers ---
  const modeTabsGlider = document.getElementById('mode-tabs-glider');
  const visibilityGlider = document.getElementById('visibility-glider');
  const historyFilterGlider = document.getElementById('history-filter-glider');
  const gsheetPermGlider = document.getElementById('gsheet-perm-glider');
  const gsheetPermButtons = document.querySelectorAll('.gsheet-perm-btn');

  function moveGlider(gliderEl, targetEl, instant = false) {
    if (!gliderEl || !targetEl || !targetEl.offsetWidth) return;
    if (instant) {
      gliderEl.style.transition = 'none';
    }
    gliderEl.style.width = `${targetEl.offsetWidth}px`;
    gliderEl.style.transform = `translate3d(${targetEl.offsetLeft}px, 0, 0)`;
    if (instant) {
      void gliderEl.offsetWidth;
      gliderEl.style.transition = '';
    }
  }

  function syncVisibilityGlider(instant = false) {
    const checked = document.querySelector('input[name="repo-visibility"]:checked');
    if (!checked || !visibilityGlider) return;
    const pillLabel = checked.closest('.radio-pill');
    visibilityGlider.classList.toggle('is-private', checked.value === 'private');
    moveGlider(visibilityGlider, pillLabel, instant);
  }

  function syncModeTabsGlider(instant = false) {
    const activeTab = state.currentMode === 'single' ? tabSingleMode : tabBatchMode;
    moveGlider(modeTabsGlider, activeTab, instant);
  }

  function syncHistoryFilterGlider(instant = false) {
    const activePill = document.querySelector('.history-filter-pill.active');
    if (activePill && historyFilterGlider) {
      const filterType = activePill.dataset.filter || 'all';
      historyFilterGlider.classList.toggle('is-today', filterType === 'today');
      historyFilterGlider.classList.toggle('is-sheet', filterType === 'sheet');
      historyFilterGlider.classList.toggle('is-git', filterType === 'git');
      moveGlider(historyFilterGlider, activePill, instant);
    }
  }

  function syncGsheetPermGlider(instant = false) {
    const activeBtn = document.querySelector('.gsheet-perm-btn.active');
    if (activeBtn && gsheetPermGlider) {
      gsheetPermGlider.classList.toggle('is-edit', activeBtn.dataset.perm === 'EDIT');
      moveGlider(gsheetPermGlider, activeBtn, instant);
    }
  }

  function setGsheetPermMode(perm, instant = false) {
    const normalized = perm === 'EDIT' ? 'EDIT' : 'VIEW';
    if (gsheetPermSelect) {
      gsheetPermSelect.value = normalized;
    }
    gsheetPermButtons.forEach(btn => {
      const isActive = btn.dataset.perm === normalized;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-checked', isActive ? 'true' : 'false');
    });
    syncGsheetPermGlider(instant);
  }

  gsheetPermButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      setGsheetPermMode(btn.dataset.perm, false);
    });
  });

  document.querySelectorAll('input[name="repo-visibility"]').forEach(radio => {
    radio.addEventListener('change', () => syncVisibilityGlider(false));
  });

  window.addEventListener('resize', () => {
    syncModeTabsGlider(true);
    syncVisibilityGlider(true);
    syncHistoryFilterGlider(true);
    syncGsheetPermGlider(true);
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      syncModeTabsGlider(true);
      syncVisibilityGlider(true);
      syncHistoryFilterGlider(true);
      syncGsheetPermGlider(true);
    });
  }

  function openModalSmooth(modalEl) {
    if (!modalEl) return;
    if (modalEl._closeTimer) {
      clearTimeout(modalEl._closeTimer);
      modalEl._closeTimer = null;
    }
    modalEl.classList.remove('hidden');
    void modalEl.offsetWidth;
    modalEl.classList.add('is-open');
  }

  function closeModalSmooth(modalEl) {
    if (!modalEl || modalEl.classList.contains('hidden')) return;
    modalEl.classList.remove('is-open');
    if (modalEl._closeTimer) clearTimeout(modalEl._closeTimer);
    modalEl._closeTimer = setTimeout(() => {
      modalEl.classList.add('hidden');
      modalEl._closeTimer = null;
    }, 230);
  }

  // --- Mode Switching ---
  function setMode(mode) {
    state.currentMode = mode;
    if (mode === 'batch') {
      tabBatchMode.classList.add('active');
      tabSingleMode.classList.remove('active');
      singleModeFields.classList.add('hidden');
      batchModeBanner.classList.remove('hidden');
      dropTitleText.textContent = 'Kéo & Thả các thư mục bài tập (Bai1, Bai2...) hoặc file vào đây';
      dropSubtitleText.textContent = 'Tự động gom file theo thư mục và tạo link nộp bài riêng cho từng bài!';
      submitBtnText.textContent = 'Tạo Repo & Lấy Link Nộp Bài';
      filesSummaryCard.classList.add('hidden');
      if (state.batchItems.length > 0) {
        batchTableCard.classList.remove('hidden');
      }
    } else {
      tabSingleMode.classList.add('active');
      tabBatchMode.classList.remove('active');
      singleModeFields.classList.remove('hidden');
      batchModeBanner.classList.add('hidden');
      dropTitleText.textContent = 'Kéo & Thả toàn bộ thư mục bài tập vào đây';
      dropSubtitleText.textContent = 'Tất cả các file trong thư mục sẽ được đẩy chung vào 1 Repository duy nhất';
      submitBtnText.textContent = 'Tạo Repo & Đẩy Bài Lên GitHub';
      batchTableCard.classList.add('hidden');
      if (state.selectedFiles.length > 0) {
        filesSummaryCard.classList.remove('hidden');
      }
    }
    requestAnimationFrame(() => syncModeTabsGlider(false));
    updateCliCommandsPreview();
  }

  tabBatchMode.addEventListener('click', () => setMode('batch'));
  tabSingleMode.addEventListener('click', () => setMode('single'));

  // --- Helper Functions ---
  function showToast(message, type = 'info') {
    // Giữ tối đa 3 thông báo cùng lúc cho gọn màn hình
    while (toastContainer.children.length >= 3) {
      toastContainer.firstElementChild.remove();
    }

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    let iconSvg = '';
    let titleText = 'Thông báo';
    if (type === 'success') {
      titleText = 'Thành công';
      iconSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
    } else if (type === 'error') {
      titleText = 'Có lỗi xảy ra';
      iconSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>';
    } else {
      titleText = 'Thông báo';
      iconSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>';
    }

    const iconWrap = document.createElement('div');
    iconWrap.className = 'toast-icon-badge';
    iconWrap.innerHTML = iconSvg;

    const bodyWrap = document.createElement('div');
    bodyWrap.className = 'toast-body';
    const titleEl = document.createElement('strong');
    titleEl.className = 'toast-title';
    titleEl.textContent = titleText;
    const msgEl = document.createElement('span');
    msgEl.className = 'toast-message';
    msgEl.textContent = message;
    bodyWrap.appendChild(titleEl);
    bodyWrap.appendChild(msgEl);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'toast-close';
    closeBtn.setAttribute('aria-label', 'Đóng thông báo');
    closeBtn.innerHTML = '&times;';

    const progressEl = document.createElement('div');
    progressEl.className = 'toast-progress';

    toast.appendChild(iconWrap);
    toast.appendChild(bodyWrap);
    toast.appendChild(closeBtn);
    toast.appendChild(progressEl);
    toastContainer.appendChild(toast);

    const dismiss = () => {
      if (toast.dataset.closing) return;
      toast.dataset.closing = '1';
      toast.classList.add('toast-hide');
      setTimeout(() => toast.remove(), 260);
    };

    closeBtn.addEventListener('click', dismiss);
    const timer = setTimeout(dismiss, 3600);
    closeBtn.addEventListener('click', () => clearTimeout(timer));
  }

  function formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  function sanitizeRepoSlug(text) {
    if (!text) return '';
    return text
      .toString()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // Chuyển tiếng Việt có dấu thành không dấu
      .replace(/[\s\t\n]+/g, '_')     // Thay khoảng trắng thành dấu gạch dưới _
      .replace(/[^a-zA-Z0-9_.-]/g, '')// Chỉ giữ chữ cái, số, gạch dưới, gạch ngang, dấu chấm
      .replace(/_+/g, '_')           // Rút gọn nhiều dấu gạch dưới liên tiếp
      .replace(/^[-_.]+|[-_.]+$/g, '')// Không bắt đầu hoặc kết thúc bằng ký tự đặc biệt
      .slice(0, 100);                 // GitHub giới hạn tên repo tối đa 100 ký tự
  }

  function cleanBaseFileName(fileName) {
    let base = fileName;
    const dotIndex = fileName.lastIndexOf('.');
    // Nếu có đuôi mở rộng file (.cpp, .c, .docx,...) thì cắt đuôi
    if (dotIndex > 0) {
      base = fileName.substring(0, dotIndex);
    }
    return sanitizeRepoSlug(base) || 'Exercise';
  }

  function generateRepoNameForBatchItem(cleanName) {
    const rawSession = inputSessionNumber ? inputSessionNumber.value.trim() : 'Session2';
    const rawSubject = inputSubjectName ? inputSubjectName.value.trim() : 'IT206';

    const session = sanitizeRepoSlug(rawSession);
    const subject = sanitizeRepoSlug(rawSubject);
    const base = sanitizeRepoSlug(cleanName) || 'Bai1';

    if (session && base.toLowerCase().includes(session.toLowerCase())) {
      if (subject && !base.toLowerCase().includes(subject.toLowerCase())) {
        return sanitizeRepoSlug(`${base}_${subject}`);
      }
      return base;
    }
    const parts = [base];
    if (session) parts.push(session);
    if (subject) parts.push(subject);
    return sanitizeRepoSlug(parts.join('_'));
  }

  function generateStandardRepoName() {
    const exerciseType = sanitizeRepoSlug(currentSelectedExerciseType || 'Bai1');
    const session = sanitizeRepoSlug(inputSessionNumber ? inputSessionNumber.value.trim() : 'Session2');
    const subject = sanitizeRepoSlug(inputSubjectName ? inputSubjectName.value.trim() : 'IT206');

    const parts = [];
    if (exerciseType) parts.push(exerciseType);
    if (session) parts.push(session);
    if (subject) parts.push(subject);

    return sanitizeRepoSlug(parts.join('_'));
  }

  function updateRepoNameSuggestion() {
    const generated = generateStandardRepoName();
    inputRepoName.value = generated;
    updateCliCommandsPreview();

    // Nếu đang ở batch mode, cập nhật lại tên repo cho các batch items
    if (state.currentMode === 'batch' && state.batchItems.length > 0) {
      state.batchItems.forEach(item => {
        item.repoName = generateRepoNameForBatchItem(item.cleanName);
      });
      renderBatchTable();
    }
  }

  function updateCliCommandsPreview() {
    const username = state.user ? state.user.login : 'Qtrung474';
    const repo = inputRepoName.value.trim() || 'Bai1_Session2_IT206';
    const student = inputStudentName.value.trim() || '';

    if (singleRepoSummaryPill) {
      singleRepoSummaryPill.textContent = repo;
    }

    const commitMsg = student ? `Nop bai ${repo} - ${student}` : `Nop bai ${repo}`;

    cliCommandsPreview.textContent = 
`git init
git add .
git commit -m "${commitMsg}"
git branch -M main
git remote add origin https://github.com/${username}/${repo}.git
git push -u origin main`;
  }

  // --- Initial Load & Storage Restore ---
  function initLoad() {
    inputStudentName.value = localStorage.getItem('gitsubmit_student_name') || '';
    inputStudentId.value = localStorage.getItem('gitsubmit_student_id') || '';
    inputSubjectName.value = localStorage.getItem('gitsubmit_subject_name') || 'IT206';
    if (inputSessionNumber) {
      inputSessionNumber.value = localStorage.getItem('gitsubmit_session_number') || 'Session2';
    }

    setMode('batch'); // Default to batch mode as requested
    initBackgroundTheme();
    initWorkspaceSync();
    updateRepoNameSuggestion();
    renderHistory();
    updateGsheetConnectionUI();
    updateProfileSummaryPill();
    setWorkflowStep(1);
    requestAnimationFrame(() => {
      syncModeTabsGlider(true);
      syncVisibilityGlider(true);
      syncHistoryFilterGlider(true);
    });

    if (appsScriptCodePreview) {
      appsScriptCodePreview.textContent = gsheetClient.getAppsScriptTemplate();
    }

    if (state.token) {
      authenticateWithToken(state.token, false);
    } else {
      tokenBanner.classList.remove('hidden');
    }
  }

  // --- Background & HUD Appearance Customization ---
  function initBackgroundTheme() {
    const validThemes = ['bg-aurora', 'bg-skyline', 'bg-sakura', 'bg-minimal'];
    const themeNames = {
      'bg-aurora': 'Cực Quang Pastel',
      'bg-skyline': 'Bầu Trời Xanh',
      'bg-sakura': 'Hoàng Hôn Hồng Tím',
      'bg-minimal': 'Lưới Tối Giản'
    };

    const btnAppearanceModal = document.getElementById('btn-appearance-modal');
    const appearanceModal = document.getElementById('appearance-modal');
    const btnCloseAppearance = document.getElementById('btn-close-appearance-modal');
    const btnDoneAppearance = document.getElementById('btn-done-appearance');
    const btnResetAppearance = document.getElementById('btn-reset-appearance');
    const bgCards = document.querySelectorAll('.bg-card-option');

    const hudOptGlass = document.getElementById('hud-opt-glass');
    const hudOptPattern = document.getElementById('hud-opt-pattern');
    const hudOptGuide = document.getElementById('hud-opt-guide');
    const hudOptCli = document.getElementById('hud-opt-cli');
    const hudOptCompact = document.getElementById('hud-opt-compact');

    const comfortOverlay = document.getElementById('display-comfort-overlay');
    const hudOptBrightness = document.getElementById('hud-opt-brightness');
    const hudOptWarmth = document.getElementById('hud-opt-warmth');
    const hudOptSaturation = document.getElementById('hud-opt-saturation');
    const hudValBrightness = document.getElementById('hud-val-brightness');
    const hudValWarmth = document.getElementById('hud-val-warmth');
    const hudValSaturation = document.getElementById('hud-val-saturation');
    const comfortPresetBtns = document.querySelectorAll('.comfort-preset-btn');

    const workflowGuideCard = document.getElementById('workflow-guide-card');
    const cliHelperCard = document.getElementById('cli-helper-card');

    const comfortPresets = {
      standard: { brightness: 100, warmth: 0, saturation: 100, label: 'Sáng chuẩn' },
      soft: { brightness: 92, warmth: 12, saturation: 88, label: 'Dịu nhẹ' },
      warm: { brightness: 86, warmth: 28, saturation: 82, label: 'Giấy ấm' },
      night: { brightness: 76, warmth: 40, saturation: 78, label: 'Ban đêm' }
    };

    const defaultHud = {
      bg: 'bg-aurora',
      glass: true,
      pattern: true,
      guide: true,
      cli: true,
      compact: false,
      brightness: 100,
      warmth: 0,
      saturation: 100
    };

    function clampNum(val, min, max, fallback) {
      const n = Number(val);
      if (Number.isNaN(n)) return fallback;
      return Math.max(min, Math.min(max, Math.round(n)));
    }

    function loadHudSettings() {
      try {
        const raw = JSON.parse(localStorage.getItem('gitsubmit_hud_settings') || 'null');
        if (raw && typeof raw === 'object') {
          return {
            ...defaultHud,
            ...raw,
            brightness: clampNum(raw.brightness, 65, 100, defaultHud.brightness),
            warmth: clampNum(raw.warmth, 0, 55, defaultHud.warmth),
            saturation: clampNum(raw.saturation, 65, 105, defaultHud.saturation)
          };
        }
      } catch (e) {
        // Fallback default
      }
      const legacyBg = localStorage.getItem('gitsubmit_bg_theme');
      return { ...defaultHud, bg: validThemes.includes(legacyBg) ? legacyBg : defaultHud.bg };
    }

    let hud = loadHudSettings();

    function syncRangeVisual(inputEl, valEl, value, suffix = '%') {
      if (inputEl) {
        inputEl.value = String(value);
        const min = Number(inputEl.min || 0);
        const max = Number(inputEl.max || 100);
        const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
        inputEl.style.setProperty('--range-pct', `${pct.toFixed(1)}%`);
      }
      if (valEl) {
        valEl.textContent = `${value}${suffix}`;
      }
    }

    function applyDisplayComfort() {
      const brightness = clampNum(hud.brightness, 65, 100, defaultHud.brightness);
      const warmth = clampNum(hud.warmth, 0, 55, defaultHud.warmth);
      const saturation = clampNum(hud.saturation, 65, 105, defaultHud.saturation);

      hud.brightness = brightness;
      hud.warmth = warmth;
      hud.saturation = saturation;

      syncRangeVisual(hudOptBrightness, hudValBrightness, brightness, '%');
      syncRangeVisual(hudOptWarmth, hudValWarmth, warmth, '%');
      syncRangeVisual(hudOptSaturation, hudValSaturation, saturation, '%');

      comfortPresetBtns.forEach(btn => {
        const p = comfortPresets[btn.dataset.preset];
        const isMatch = Boolean(
          p &&
          p.brightness === brightness &&
          p.warmth === warmth &&
          p.saturation === saturation
        );
        btn.classList.toggle('active', isMatch);
      });

      const isNeutralSat = saturation === 100;
      document.documentElement.style.setProperty(
        '--ui-sat-filter',
        isNeutralSat ? 'none' : `saturate(${(saturation / 100).toFixed(2)})`
      );

      if (comfortOverlay) {
        const dimAlpha = Math.max(0, (100 - brightness) / 100);
        const warmAlpha = Math.max(0, (warmth / 100) * 0.38);
        const isNeutralColor = dimAlpha === 0 && warmAlpha === 0;

        if (isNeutralColor) {
          comfortOverlay.style.display = 'none';
          comfortOverlay.style.backgroundColor = 'transparent';
        } else {
          const totalWeight = dimAlpha + warmAlpha;
          const warmWeight = totalWeight > 0 ? warmAlpha / totalWeight : 0;
          const r = Math.round(15 + warmWeight * 225);
          const g = Math.round(23 + warmWeight * 135);
          const b = Math.round(42 - warmWeight * 22);
          const alpha = Math.min(0.42, dimAlpha + warmAlpha * 0.68);
          comfortOverlay.style.display = 'block';
          comfortOverlay.style.backgroundColor = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        }
      }
    }

    function applyHud(save = false) {
      const targetBg = validThemes.includes(hud.bg) ? hud.bg : 'bg-aurora';
      validThemes.forEach(cls => document.body.classList.remove(cls));
      document.body.classList.add(targetBg);

      document.body.classList.toggle('hud-no-glass', !hud.glass);
      document.body.classList.toggle('hud-no-pattern', !hud.pattern);
      document.body.classList.toggle('hud-compact', Boolean(hud.compact));

      if (workflowGuideCard) workflowGuideCard.classList.toggle('hidden', !hud.guide);
      if (cliHelperCard) cliHelperCard.classList.toggle('hidden', !hud.cli);

      bgCards.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.bg === targetBg);
      });
      if (hudOptGlass) hudOptGlass.checked = Boolean(hud.glass);
      if (hudOptPattern) hudOptPattern.checked = Boolean(hud.pattern);
      if (hudOptGuide) hudOptGuide.checked = Boolean(hud.guide);
      if (hudOptCli) hudOptCli.checked = Boolean(hud.cli);
      if (hudOptCompact) hudOptCompact.checked = Boolean(hud.compact);

      applyDisplayComfort();

      if (save) {
        localStorage.setItem('gitsubmit_hud_settings', JSON.stringify(hud));
        localStorage.setItem('gitsubmit_bg_theme', targetBg);
      }
    }

    function openAppearance() {
      openModalSmooth(appearanceModal);
    }
    function closeAppearance() {
      closeModalSmooth(appearanceModal);
    }

    if (btnAppearanceModal) btnAppearanceModal.addEventListener('click', openAppearance);
    if (btnCloseAppearance) btnCloseAppearance.addEventListener('click', closeAppearance);
    if (btnDoneAppearance) btnDoneAppearance.addEventListener('click', closeAppearance);
    if (appearanceModal) {
      appearanceModal.addEventListener('click', (e) => {
        if (e.target === appearanceModal) closeAppearance();
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && appearanceModal && !appearanceModal.classList.contains('hidden')) {
        closeAppearance();
      }
    });

    comfortPresetBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const preset = comfortPresets[btn.dataset.preset];
        if (!preset) return;
        hud.brightness = preset.brightness;
        hud.warmth = preset.warmth;
        hud.saturation = preset.saturation;
        applyHud(true);
        showToast(`Đã bật chế độ hiển thị: ${preset.label}`, 'info');
      });
    });

    if (hudOptBrightness) {
      hudOptBrightness.addEventListener('input', () => { hud.brightness = Number(hudOptBrightness.value); applyDisplayComfort(); });
      hudOptBrightness.addEventListener('change', () => applyHud(true));
    }
    if (hudOptWarmth) {
      hudOptWarmth.addEventListener('input', () => { hud.warmth = Number(hudOptWarmth.value); applyDisplayComfort(); });
      hudOptWarmth.addEventListener('change', () => applyHud(true));
    }
    if (hudOptSaturation) {
      hudOptSaturation.addEventListener('input', () => { hud.saturation = Number(hudOptSaturation.value); applyDisplayComfort(); });
      hudOptSaturation.addEventListener('change', () => applyHud(true));
    }

    bgCards.forEach(btn => {
      btn.addEventListener('click', () => {
        hud.bg = btn.dataset.bg;
        applyHud(true);
        showToast(`Đã chọn nền: ${themeNames[hud.bg] || hud.bg}`, 'info');
      });
    });

    if (hudOptGlass) hudOptGlass.addEventListener('change', () => { hud.glass = hudOptGlass.checked; applyHud(true); });
    if (hudOptPattern) hudOptPattern.addEventListener('change', () => { hud.pattern = hudOptPattern.checked; applyHud(true); });
    if (hudOptGuide) hudOptGuide.addEventListener('change', () => { hud.guide = hudOptGuide.checked; applyHud(true); });
    if (hudOptCli) hudOptCli.addEventListener('change', () => { hud.cli = hudOptCli.checked; applyHud(true); });
    if (hudOptCompact) hudOptCompact.addEventListener('change', () => { hud.compact = hudOptCompact.checked; applyHud(true); });

    if (btnResetAppearance) {
      btnResetAppearance.addEventListener('click', () => {
        hud = { ...defaultHud };
        applyHud(true);
        showToast('Đã khôi phục giao diện & HUD về mặc định!', 'success');
      });
    }

    applyHud(false);
  }

  function setWorkflowStep(activeStep) {
    stepperSteps.forEach((el, idx) => {
      if (!el) return;
      const num = idx + 1;
      el.classList.remove('active', 'done');
      if (num < activeStep) {
        el.classList.add('done');
      } else if (num === activeStep) {
        el.classList.add('active');
      }
    });
  }

  function updateProfileSummaryPill() {
    if (!profileSummaryPill) return;
    const name = inputStudentName ? inputStudentName.value.trim() : '';
    const sid = inputStudentId ? inputStudentId.value.trim() : '';
    const parts = [];
    if (name) parts.push(name);
    if (sid) parts.push(sid);
    profileSummaryPill.textContent = parts.length > 0 ? parts.join(' • ') : 'Tùy chọn';
  }

  function saveStudentPreferences() {
    localStorage.setItem('gitsubmit_student_name', inputStudentName.value.trim());
    localStorage.setItem('gitsubmit_student_id', inputStudentId.value.trim());
    localStorage.setItem('gitsubmit_subject_name', inputSubjectName.value.trim());
    if (inputSessionNumber) {
      localStorage.setItem('gitsubmit_session_number', inputSessionNumber.value.trim());
    }
    updateProfileSummaryPill();
  }

  // --- GitHub Authentication ---
  async function authenticateWithToken(token, showSuccessToast = true) {
    try {
      client.setToken(token);
      const user = await client.verifyUser();
      state.user = user;
      state.token = token;
      localStorage.setItem('gitsubmit_token', token);

      tokenBanner.classList.add('hidden');
      userBadge.classList.remove('hidden');
      if (btnSettingsModal) btnSettingsModal.classList.add('hidden');
      userAvatar.src = user.avatar_url;
      userLogin.textContent = user.name || user.login;
      repoPrefixPreview.textContent = `github.com/${user.login}/`;

      updateCliCommandsPreview();

      if (showSuccessToast) {
        showToast(`Đã kết nối GitHub: @${user.login}`, 'success');
      }
      return true;
    } catch (err) {
      state.user = null;
      userBadge.classList.add('hidden');
      if (btnSettingsModal) btnSettingsModal.classList.remove('hidden');
      tokenBanner.classList.remove('hidden');
      repoPrefixPreview.textContent = 'github.com/username/';
      throw err;
    }
  }

  function logoutUser() {
    state.token = '';
    state.user = null;
    client.setToken('');
    client.tokenScopes = '';
    localStorage.removeItem('gitsubmit_token');
    userBadge.classList.add('hidden');
    if (btnSettingsModal) btnSettingsModal.classList.remove('hidden');
    tokenBanner.classList.remove('hidden');
    repoPrefixPreview.textContent = 'github.com/username/';
    showToast('Đã đăng xuất GitHub Token', 'info');
  }

  // --- Linked Accounts Modal ---
  const accountModal = document.getElementById('account-modal');
  const btnCloseAccountModal = document.getElementById('btn-close-account-modal');
  const accBtnCloseFooter = document.getElementById('acc-btn-close-footer');
  const accGhAvatar = document.getElementById('acc-gh-avatar');
  const accGhName = document.getElementById('acc-gh-name');
  const accGhLogin = document.getElementById('acc-gh-login');
  const accGhBio = document.getElementById('acc-gh-bio');
  const accGhPublicRepos = document.getElementById('acc-gh-public-repos');
  const accGhPrivateRepos = document.getElementById('acc-gh-private-repos');
  const accGhFollowers = document.getElementById('acc-gh-followers');
  const accGhTokenMasked = document.getElementById('acc-gh-token-masked');
  const accGhScopes = document.getElementById('acc-gh-scopes');
  const accBtnOpenGithub = document.getElementById('acc-btn-open-github');
  const accBtnOpenRepos = document.getElementById('acc-btn-open-repos');
  const accBtnChangeToken = document.getElementById('acc-btn-change-token');
  const accGsheetStatus = document.getElementById('acc-gsheet-status');
  const accGsheetDetail = document.getElementById('acc-gsheet-detail');
  const accBtnConfigGsheet = document.getElementById('acc-btn-config-gsheet');
  const accWorkspaceStatus = document.getElementById('acc-workspace-status');
  const accWorkspaceDetail = document.getElementById('acc-workspace-detail');
  const accBtnChangeWorkspace = document.getElementById('acc-btn-change-workspace');
  const accBtnLogout = document.getElementById('acc-btn-logout');

  function maskTokenString(token) {
    if (!token) return 'Chưa có';
    if (token.length <= 10) return '••••••••';
    return `${token.slice(0, 6)}••••••••${token.slice(-4)}`;
  }

  function populateAccountModal() {
    const user = state.user;
    if (user) {
      if (accGhAvatar) accGhAvatar.src = user.avatar_url || '';
      if (accGhName) accGhName.textContent = user.name || user.login;
      if (accGhLogin) accGhLogin.textContent = `@${user.login}${user.email ? ` • ${user.email}` : ''}`;
      if (accGhBio) {
        if (user.bio) {
          accGhBio.textContent = user.bio;
          accGhBio.classList.remove('hidden');
        } else {
          accGhBio.classList.add('hidden');
        }
      }
      if (accGhPublicRepos) accGhPublicRepos.textContent = String(user.public_repos ?? 0);
      const privCount = user.total_private_repos ?? user.owned_private_repos ?? 0;
      if (accGhPrivateRepos) accGhPrivateRepos.textContent = String(privCount);
      if (accGhFollowers) accGhFollowers.textContent = String(user.followers ?? 0);

      const profileUrl = user.html_url || `https://github.com/${user.login}`;
      if (accBtnOpenGithub) accBtnOpenGithub.href = profileUrl;
      if (accBtnOpenRepos) accBtnOpenRepos.href = `${profileUrl}?tab=repositories`;
    }

    if (accGhTokenMasked) {
      accGhTokenMasked.textContent = maskTokenString(state.token);
    }

    if (accGhScopes) {
      accGhScopes.innerHTML = '';
      const rawScopes = (client.tokenScopes || '').split(',').map(s => s.trim()).filter(Boolean);
      const list = rawScopes.length > 0 ? rawScopes : ['Fine-grained / Đã xác thực'];
      list.forEach(sc => {
        const span = document.createElement('span');
        span.className = 'account-scope-chip';
        span.textContent = sc;
        accGhScopes.appendChild(span);
      });
    }

    if (accGsheetStatus && accGsheetDetail) {
      if (gsheetClient.isConfigured()) {
        accGsheetStatus.textContent = 'Đã kết nối';
        accGsheetStatus.className = 'account-status-pill pill-online';
        const permLabel = gsheetClient.permission === 'EDIT' ? 'Ai có link đều sửa' : 'Ai có link đều xem';
        accGsheetDetail.textContent = `${permLabel} • Apps Script (/exec)`;
        accGsheetDetail.title = String(gsheetClient.webhookUrl || '');
      } else {
        accGsheetStatus.textContent = 'Chưa kết nối';
        accGsheetStatus.className = 'account-status-pill pill-muted';
        accGsheetDetail.textContent = 'Chưa cấu hình URL ứng dụng web Apps Script';
        accGsheetDetail.title = '';
      }
    }

    if (accWorkspaceStatus && accWorkspaceDetail) {
      const names = Array.isArray(state.workspaceFolderNames) ? state.workspaceFolderNames : [];
      if (names.length > 0) {
        accWorkspaceStatus.textContent = state.workspaceLocked
          ? 'Chờ xác nhận'
          : (names.length > 1 ? `Đã gắn (${names.length} môn)` : 'Đã gắn');
        accWorkspaceStatus.className = `account-status-pill ${state.workspaceLocked ? 'pill-warn' : 'pill-online'}`;
        accWorkspaceDetail.textContent = names.join(' • ');
        accWorkspaceDetail.title = names.join(', ');
        if (accBtnChangeWorkspace) accBtnChangeWorkspace.textContent = '+ Thêm môn';
      } else {
        accWorkspaceStatus.textContent = 'Chưa gắn';
        accWorkspaceStatus.className = 'account-status-pill pill-muted';
        accWorkspaceDetail.textContent = 'Chưa liên kết thư mục cục bộ trên máy';
        accWorkspaceDetail.title = '';
        if (accBtnChangeWorkspace) accBtnChangeWorkspace.textContent = 'Gắn ngay';
      }
    }
  }

  function openAccountModal() {
    if (!state.user) {
      openTokenModal();
      return;
    }
    populateAccountModal();
    openModalSmooth(accountModal);
  }

  function closeAccountModal() {
    closeModalSmooth(accountModal);
  }

  if (userBadge) {
    userBadge.addEventListener('click', (e) => {
      if (e.target.closest('#btn-logout')) return;
      openAccountModal();
    });
    userBadge.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('#btn-logout')) {
        e.preventDefault();
        openAccountModal();
      }
    });
  }
  if (btnCloseAccountModal) btnCloseAccountModal.addEventListener('click', closeAccountModal);
  if (accBtnCloseFooter) accBtnCloseFooter.addEventListener('click', closeAccountModal);
  if (accountModal) {
    accountModal.addEventListener('click', (e) => {
      if (e.target === accountModal) closeAccountModal();
    });
  }
  if (accBtnChangeToken) {
    accBtnChangeToken.addEventListener('click', () => {
      closeAccountModal();
      setTimeout(openTokenModal, 120);
    });
  }
  if (accBtnConfigGsheet) {
    accBtnConfigGsheet.addEventListener('click', () => {
      closeAccountModal();
      setTimeout(openGsheetModal, 120);
    });
  }
  if (accBtnChangeWorkspace) {
    accBtnChangeWorkspace.addEventListener('click', () => {
      closeAccountModal();
      const hasLinked = Array.isArray(state.workspaceFolderNames) && state.workspaceFolderNames.length > 0;
      const triggerBtn = document.getElementById(hasLinked ? 'btn-add-workspace' : 'btn-link-workspace');
      if (triggerBtn) {
        triggerBtn.click();
      } else {
        showToast('Trình duyệt hiện tại không hỗ trợ gắn thư mục cục bộ.', 'info');
      }
    });
  }
  if (accBtnLogout) {
    accBtnLogout.addEventListener('click', () => {
      closeAccountModal();
      logoutUser();
    });
  }

  // --- Modal Events ---
  function openTokenModal() {
    inputPatToken.value = state.token;
    tokenFeedback.classList.add('hidden');
    openModalSmooth(tokenModal);
    setTimeout(() => inputPatToken.focus(), 60);
  }

  function closeTokenModal() {
    closeModalSmooth(tokenModal);
  }

  btnQuickToken.addEventListener('click', openTokenModal);
  btnSettingsModal.addEventListener('click', openTokenModal);
  btnCloseModal.addEventListener('click', closeTokenModal);
  btnLogout.addEventListener('click', (e) => {
    e.stopPropagation();
    logoutUser();
  });

  tokenModal.addEventListener('click', (e) => {
    if (e.target === tokenModal) closeTokenModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!tokenModal.classList.contains('hidden')) closeTokenModal();
      if (gsheetModal && !gsheetModal.classList.contains('hidden')) closeGsheetModal();
      if (accountModal && !accountModal.classList.contains('hidden')) closeAccountModal();
    }
  });

  // --- Google Sheets Modal & Integration ---
  function updateGsheetToggleVisual() {
    const isOn = Boolean(optAutoGsheet && optAutoGsheet.checked);
    if (gsheetSwitchRow) {
      gsheetSwitchRow.classList.toggle('is-disabled', !isOn);
    }
    if (gsheetToggleStatePill) {
      gsheetToggleStatePill.className = isOn
        ? 'toggle-state-pill toggle-state-on'
        : 'toggle-state-pill toggle-state-off';
      gsheetToggleStatePill.textContent = isOn
        ? 'Đang bật'
        : 'Đang tắt • Chỉ đẩy GitHub';
    }
  }

  function updateGsheetConnectionUI() {
    const connected = gsheetClient.isConfigured();

    if (gsheetHeaderDot) {
      gsheetHeaderDot.classList.toggle('connected', connected);
    }

    if (gsheetPermSelect) {
      setGsheetPermMode(gsheetClient.permission || 'VIEW', true);
    }

    if (optAutoGsheet) {
      const savedAuto = localStorage.getItem('gitsubmit_gsheet_auto');
      if (savedAuto === null) {
        optAutoGsheet.checked = connected;
      } else {
        optAutoGsheet.checked = savedAuto === 'true';
      }
    }

    updateGsheetToggleVisual();

    if (optAutoGsheetHint) {
      if (connected) {
        const permLabel = gsheetClient.permission === 'EDIT' ? 'ai có link đều sửa' : 'ai có link đều xem';
        optAutoGsheetHint.innerHTML = `✅ Đã kết nối Google Sheets — tự tạo bảng <code>Bài | Link GitHub</code> & bật chia sẻ (${permLabel}). <button type="button" id="btn-inline-gsheet-setup" class="btn-inline-link">Cấu hình</button>`;
      } else {
        optAutoGsheetHint.innerHTML = `Tự tạo file Google Sheet (cột Bài | Link GitHub), kẻ bảng căn giữa & mở quyền chia sẻ cho nhóm trưởng. <button type="button" id="btn-inline-gsheet-setup" class="btn-inline-link">Cài đặt ngay (60 giây)</button>`;
      }
      const inlineBtn = document.getElementById('btn-inline-gsheet-setup');
      if (inlineBtn) {
        inlineBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          openGsheetModal();
        });
      }
    }

    if (btnCreateGsheetText && !state.latestSheetUrl) {
      btnCreateGsheetText.textContent = connected
        ? 'Tự Động Tạo Google Sheet'
        : 'Cài Đặt & Tạo Google Sheet Tự Động';
    }
  }

  function openGsheetModal() {
    if (!gsheetModal) return;
    inputGsheetUrl.value = gsheetClient.webhookUrl || '';
    selectGsheetPermission.value = gsheetClient.permission || 'VIEW';
    selectGsheetTitleFormat.value = gsheetClient.titleFormat || 'session';
    gsheetTestFeedback.classList.add('hidden');
    btnDisconnectGsheet.classList.toggle('hidden', !gsheetClient.isConfigured());
    openModalSmooth(gsheetModal);
    setTimeout(() => inputGsheetUrl.focus(), 60);
  }

  function closeGsheetModal() {
    closeModalSmooth(gsheetModal);
  }

  if (btnGsheetModal) btnGsheetModal.addEventListener('click', openGsheetModal);
  if (btnCloseGsheetModal) btnCloseGsheetModal.addEventListener('click', closeGsheetModal);
  if (gsheetModal) {
    gsheetModal.addEventListener('click', (e) => {
      if (e.target === gsheetModal) closeGsheetModal();
    });
  }

  if (optAutoGsheet) {
    optAutoGsheet.addEventListener('change', () => {
      const isOn = optAutoGsheet.checked;
      localStorage.setItem('gitsubmit_gsheet_auto', String(isOn));
      updateGsheetToggleVisual();

      if (isOn && !gsheetClient.isConfigured()) {
        showToast('Hãy dán URL Google Apps Script (chỉ mất 60 giây) để bật tự động tạo Google Sheet!', 'info');
        openGsheetModal();
      } else if (isOn) {
        showToast('Đã bật tự động tạo Google Sheet sau khi đẩy bài!', 'success');
      } else {
        showToast('Đã tắt tự động tạo Google Sheet (lần nộp này chỉ đẩy bài lên GitHub).', 'info');
      }
    });
  }

  if (btnCopyAppsScript) {
    btnCopyAppsScript.addEventListener('click', () => {
      navigator.clipboard.writeText(gsheetClient.getAppsScriptTemplate()).then(() => {
        showToast('Đã sao chép code Apps Script! Hãy dán vào script.google.com, bấm Ctrl+S rồi Triển khai.', 'success');
      });
    });
  }

  if (btnTestOpenGsheetUrl) {
    btnTestOpenGsheetUrl.addEventListener('click', () => {
      const urlVal = gsheetClient.normalizeWebhookUrl(inputGsheetUrl.value);
      if (!urlVal) {
        showToast('Hãy dán URL Apps Script vào ô bên dưới trước nhé!', 'error');
        inputGsheetUrl.focus();
        return;
      }
      window.open(urlVal, '_blank', 'noopener');
    });
  }

  if (btnDisconnectGsheet) {
    btnDisconnectGsheet.addEventListener('click', () => {
      gsheetClient.disconnect();
      localStorage.setItem('gitsubmit_gsheet_auto', 'false');
      inputGsheetUrl.value = '';
      btnDisconnectGsheet.classList.add('hidden');
      gsheetTestFeedback.className = 'token-feedback success';
      gsheetTestFeedback.textContent = 'Đã ngắt kết nối Google Sheets.';
      gsheetTestFeedback.classList.remove('hidden');
      updateGsheetConnectionUI();
      showToast('Đã ngắt kết nối Google Sheets', 'info');
    });
  }

  if (btnTestSaveGsheet) {
    btnTestSaveGsheet.addEventListener('click', async () => {
      const urlVal = gsheetClient.normalizeWebhookUrl(inputGsheetUrl.value);
      inputGsheetUrl.value = urlVal;
      const permVal = selectGsheetPermission.value;
      const fmtVal = selectGsheetTitleFormat.value;

      if (!urlVal) {
        gsheetTestFeedback.className = 'token-feedback error';
        gsheetTestFeedback.textContent = 'Vui lòng dán URL Web App của Google Apps Script (kết thúc bằng /exec).';
        gsheetTestFeedback.classList.remove('hidden');
        return;
      }

      gsheetSaveBtnText.textContent = 'Đang kiểm tra kết nối Apps Script...';
      btnTestSaveGsheet.disabled = true;

      try {
        await gsheetClient.verifyWebhook(urlVal);
        gsheetClient.setConfig({
          webhookUrl: urlVal,
          permission: permVal,
          titleFormat: fmtVal
        });
        localStorage.setItem('gitsubmit_gsheet_auto', 'true');
        updateGsheetConnectionUI();

        gsheetTestFeedback.className = 'token-feedback success';
        gsheetTestFeedback.textContent = 'Kết nối thành công! Từ giờ ứng dụng có thể tự động tạo Google Sheet & mở quyền chia sẻ cho bạn.';
        gsheetTestFeedback.classList.remove('hidden');
        btnDisconnectGsheet.classList.remove('hidden');
        showToast('Đã kết nối Google Sheets thành công!', 'success');

        setTimeout(() => {
          closeGsheetModal();
        }, 1100);
      } catch (err) {
        gsheetTestFeedback.className = 'token-feedback error';
        gsheetTestFeedback.textContent = `Lỗi: ${err.message}`;
        gsheetTestFeedback.classList.remove('hidden');
      } finally {
        gsheetSaveBtnText.textContent = 'Kiểm Tra & Lưu Kết Nối';
        btnTestSaveGsheet.disabled = false;
      }
    });
  }

  function populateGsheetResultPanel(links) {
    if (!gsheetResultBox) return;
    const sorted = gsheetClient.sortLinksNaturally(links || []);
    state.latestSubmittedLinks = sorted;
    state.latestSheetUrl = '';

    if (sorted.length === 0) {
      gsheetResultBox.classList.add('hidden');
      return;
    }
    gsheetResultBox.classList.remove('hidden');

    const subject = inputSubjectName.value.trim() || '';
    const session = inputSessionNumber ? inputSessionNumber.value.trim() : 'Session 1';
    const studentName = inputStudentName.value.trim();

    gsheetTitleInput.value = gsheetClient.buildSheetTitle({ session, subject, studentName });
    setGsheetPermMode(gsheetClient.permission || 'VIEW', true);
    requestAnimationFrame(() => syncGsheetPermGlider(true));

    // Render mini preview table (Bài | Link GitHub)
    const rows = gsheetClient.buildRows(sorted);
    gsheetPreviewTbody.innerHTML = '';
    rows.forEach(r => {
      const tr = document.createElement('tr');
      const webHref = r.url.replace(/\.git$/i, '');
      tr.innerHTML = `
        <td>${r.bai}</td>
        <td><a href="${webHref}" target="_blank" rel="noopener">${r.url}</a></td>
      `;
      gsheetPreviewTbody.appendChild(tr);
    });

    gsheetCreatedBox.classList.add('hidden');
    gsheetResultError.classList.add('hidden');
    if (btnCreateGsheet) btnCreateGsheet.classList.remove('btn-gsheet-subtle');
    gsheetResultBadge.className = 'gsheet-badge gsheet-badge-idle';
    gsheetResultBadge.textContent = gsheetClient.isConfigured() ? 'Sẵn sàng tự tạo' : 'Chưa kết nối tự động';
    gsheetStatusSubtext.textContent = `Bảng gồm ${rows.length} bài (Bài | Link GitHub), căn giữa, kẻ khung đen`;
    btnCreateGsheetText.textContent = gsheetClient.isConfigured()
      ? 'Tự Động Tạo Google Sheet'
      : 'Cài Đặt & Tạo Google Sheet Tự Động';
  }

  async function triggerCreateGoogleSheet({ isAuto = false } = {}) {
    if (!state.latestSubmittedLinks || state.latestSubmittedLinks.length === 0) {
      showToast('Chưa có link bài tập nào để tạo Google Sheet!', 'error');
      return null;
    }

    if (!gsheetClient.isConfigured()) {
      if (!isAuto) {
        showToast('Hãy cài đặt kết nối Google Sheets (60 giây 1 lần), hoặc bấm "Copy Bảng & Mở Sheet Mới" để dùng ngay!', 'info');
        openGsheetModal();
      }
      return null;
    }

    const title = (gsheetTitleInput ? gsheetTitleInput.value.trim() : '') ||
      gsheetClient.buildSheetTitle({
        session: inputSessionNumber ? inputSessionNumber.value.trim() : 'Session 1',
        subject: inputSubjectName.value.trim(),
        studentName: inputStudentName.value.trim()
      });
    const permission = gsheetPermSelect ? gsheetPermSelect.value : gsheetClient.permission;

    btnCreateGsheet.disabled = true;
    btnCreateGsheetText.textContent = 'Đang tạo Google Sheet & mở quyền chia sẻ...';
    gsheetResultBadge.className = 'gsheet-badge gsheet-badge-loading';
    gsheetResultBadge.textContent = '⏳ Đang tạo...';
    gsheetResultError.classList.add('hidden');

    try {
      const result = await gsheetClient.createSheet({
        title,
        links: state.latestSubmittedLinks,
        permission
      });

      state.latestSheetUrl = result.url;
      finalGsheetUrl.value = result.url;
      btnOpenGsheet.href = result.url;
      gsheetCreatedBox.classList.remove('hidden');

      const permBadgeText = permission === 'EDIT' ? 'Ai có link đều sửa' : 'Đã mở quyền xem';
      gsheetResultBadge.className = 'gsheet-badge gsheet-badge-done';
      gsheetResultBadge.innerHTML = `<span class="badge-live-dot"></span>${permBadgeText}`;
      gsheetStatusSubtext.textContent = `Đã tạo "${result.title || title}" trên Google Drive`;
      btnCreateGsheetText.textContent = 'Tạo lại Google Sheet mới';
      if (btnCreateGsheet) btnCreateGsheet.classList.add('btn-gsheet-subtle');

      // Lưu Google Sheet vào đầu lịch sử để copy lại bất cứ lúc nào
      saveToHistory({
        id: 'sheet_' + Date.now().toString(),
        repoName: `Google Sheet: ${result.title || title}`,
        repoUrl: result.url,
        sheetUrl: result.url,
        subject: inputSubjectName.value.trim() || 'IT206',
        assignment: result.title || title,
        studentName: inputStudentName.value.trim(),
        studentId: inputStudentId.value.trim(),
        date: new Date().toLocaleString('vi-VN'),
        fileCount: state.latestSubmittedLinks.length
      });

      showToast(`Đã tạo Google Sheet "${result.title || title}" & bật chia sẻ công khai!`, 'success');
      return result;
    } catch (err) {
      console.error(err);
      gsheetResultBadge.className = 'gsheet-badge gsheet-badge-idle';
      gsheetResultBadge.textContent = '⚠️ Lỗi tạo Sheet';
      gsheetResultError.textContent = `Không thể tạo Google Sheet tự động: ${err.message}`;
      gsheetResultError.classList.remove('hidden');
      btnCreateGsheetText.textContent = 'Thử Tạo Lại Google Sheet';
      showToast(`Lỗi tạo Google Sheet: ${err.message}`, 'error');
      return null;
    } finally {
      btnCreateGsheet.disabled = false;
    }
  }

  if (btnCreateGsheet) {
    btnCreateGsheet.addEventListener('click', () => {
      triggerCreateGoogleSheet({ isAuto: false });
    });
  }

  if (btnCopyGsheetLink) {
    btnCopyGsheetLink.addEventListener('click', () => {
      if (!finalGsheetUrl.value) return;
      navigator.clipboard.writeText(finalGsheetUrl.value).then(() => {
        showToast('Đã sao chép link Google Sheet để gửi nhóm trưởng!', 'success');
      });
    });
  }

  if (btnCopyTableOpenSheet) {
    btnCopyTableOpenSheet.addEventListener('click', () => {
      if (!state.latestSubmittedLinks || state.latestSubmittedLinks.length === 0) {
        showToast('Chưa có link bài tập nào để copy!', 'error');
        return;
      }
      const tsv = gsheetClient.buildTsvContent(state.latestSubmittedLinks);
      navigator.clipboard.writeText(tsv).then(() => {
        showToast('Đã copy bảng (Bài | Link GitHub)! Vào Google Sheet vừa mở và nhấn Ctrl+V vào ô A1.', 'success');
        window.open('https://sheets.new', '_blank', 'noopener');
      }).catch(() => {
        window.open('https://sheets.new', '_blank', 'noopener');
        showToast('Đã mở Google Sheet mới!', 'info');
      });
    });
  }

  if (btnDownloadExcel) {
    btnDownloadExcel.addEventListener('click', () => {
      if (!state.latestSubmittedLinks || state.latestSubmittedLinks.length === 0) {
        showToast('Chưa có link bài tập nào để xuất Excel!', 'error');
        return;
      }
      const title = (gsheetTitleInput ? gsheetTitleInput.value.trim() : '') || 'Session';
      gsheetClient.downloadFormattedExcel(title, state.latestSubmittedLinks);
      showToast(`Đã tải xuống file "${title}.xls" có kẻ khung & link sẵn!`, 'success');
    });
  }

  presetPills.forEach(pill => {
    pill.addEventListener('click', () => {
      presetPills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      currentSelectedExerciseType = pill.dataset.type;
      updateRepoNameSuggestion();
      showToast(`Đã chọn mẫu: ${currentSelectedExerciseType}`, 'info');
    });
  });

  btnToggleVisibility.addEventListener('click', () => {
    const isPass = inputPatToken.type === 'password';
    inputPatToken.type = isPass ? 'text' : 'password';
  });

  btnTestSaveToken.addEventListener('click', async () => {
    const tokenVal = inputPatToken.value.trim();
    if (!tokenVal) {
      tokenFeedback.className = 'token-feedback error';
      tokenFeedback.textContent = 'Vui lòng nhập GitHub Token của bạn.';
      tokenFeedback.classList.remove('hidden');
      return;
    }

    tokenBtnText.textContent = 'Đang kiểm tra token...';
    btnTestSaveToken.disabled = true;

    try {
      await authenticateWithToken(tokenVal, true);
      tokenFeedback.className = 'token-feedback success';
      tokenFeedback.textContent = `Thành công! Đã kết nối với @${state.user.login} (${state.user.public_repos} repos công khai).`;
      tokenFeedback.classList.remove('hidden');

      setTimeout(() => {
        closeTokenModal();
      }, 1000);
    } catch (err) {
      tokenFeedback.className = 'token-feedback error';
      tokenFeedback.textContent = `Lỗi: ${err.message}`;
      tokenFeedback.classList.remove('hidden');
    } finally {
      tokenBtnText.textContent = 'Kiểm Tra & Lưu Token';
      btnTestSaveToken.disabled = false;
    }
  });

  // --- Form Events ---
  inputSubjectName.addEventListener('input', () => {
    saveStudentPreferences();
    updateRepoNameSuggestion();
  });
  if (inputSessionNumber) {
    inputSessionNumber.addEventListener('input', () => {
      saveStudentPreferences();
      updateRepoNameSuggestion();
    });
  }
  inputStudentName.addEventListener('input', () => {
    saveStudentPreferences();
    updateCliCommandsPreview();
  });
  inputStudentId.addEventListener('input', () => {
    saveStudentPreferences();
    updateRepoNameSuggestion();
  });

  inputRepoName.addEventListener('input', () => {
    updateCliCommandsPreview();
  });

  btnRegenName.addEventListener('click', () => {
    inputRepoName.value = generateStandardRepoName();
    updateCliCommandsPreview();
    showToast('Đã tạo tên repo chuẩn hóa mới', 'info');
  });

  // --- File Selection Logic & Smart Folder Detection ---
  function isPathIgnored(path) {
    const normalized = path.replace(/\\/g, '/');
    return IGNORED_PATTERNS.some(pat => {
      return normalized.includes(pat) || normalized.split('/').includes(pat);
    });
  }

  function normalizeFileList(rawList) {
    if (!rawList) return [];
    const result = [];
    for (let i = 0; i < rawList.length; i++) {
      const item = rawList[i];
      if (item && item.file) {
        result.push({
          file: item.file,
          fullPath: item.fullPath || item.file.webkitRelativePath || item.file.name
        });
      } else if (item instanceof File) {
        result.push({
          file: item,
          fullPath: item.webkitRelativePath || item.name
        });
      }
    }
    return result;
  }

  function handleFilesSelected(rawList) {
    const list = normalizeFileList(rawList);
    if (list.length === 0) {
      showToast('Không có tệp tin hợp lệ nào được chọn!', 'error');
      return;
    }

    if (state.currentMode === 'batch') {
      handleBatchFilesSelected(list);
    } else {
      handleSingleFilesSelected(list);
    }
  }

  // --- Linked Local Workspace Folder (File System Access API + IndexedDB) ---
  function detectSessionFromSegment(seg) {
    if (!seg) return '';
    const trimmed = String(seg).trim();
    const ssMatch = trimmed.match(/^ss[_\s-]*(\d+)$/i);
    if (ssMatch) return `Session${ssMatch[1]}`;
    const fullMatch = trimmed.match(/(Session|Buoi|Lab|BTVN)[_\s-]*(\d+)/i);
    if (fullMatch) {
      const prefix = fullMatch[1].charAt(0).toUpperCase() + fullMatch[1].slice(1).toLowerCase();
      return `${prefix}${fullMatch[2]}`;
    }
    return '';
  }

  function initWorkspaceSync() {
    const syncBar = document.getElementById('workspace-sync-bar');
    if (!syncBar) return;

    if (typeof window.showDirectoryPicker !== 'function') {
      syncBar.classList.add('hidden');
      return;
    }

    const unlinkedView = document.getElementById('workspace-unlinked-view');
    const linkedView = document.getElementById('workspace-linked-view');
    const subjectTabsEl = document.getElementById('workspace-subject-tabs');
    const rootNameEl = document.getElementById('workspace-root-name');
    const subfolderCountEl = document.getElementById('workspace-subfolder-count');
    const reconnectRow = document.getElementById('workspace-reconnect-row');
    const reconnectNameEl = document.getElementById('workspace-reconnect-name');
    const foldersWrap = document.getElementById('workspace-folders-wrap');
    const chipsContainer = document.getElementById('workspace-folder-chips');

    const btnLink = document.getElementById('btn-link-workspace');
    const btnAdd = document.getElementById('btn-add-workspace');
    const btnRefresh = document.getElementById('btn-refresh-workspace');
    const btnReconnect = document.getElementById('btn-reconnect-workspace');

    const WORKSPACE_DB = 'gitsubmit_workspace_db';
    const WORKSPACE_STORE = 'handles';
    const LEGACY_WORKSPACE_KEY = 'root_workspace_dir';
    const WORKSPACES_LIST_KEY = 'workspace_dirs_list';
    const ACTIVE_WS_STORAGE_KEY = 'gitsubmit_active_workspace_id';
    const MAX_WORKSPACES = 6;
    const GENERIC_FOLDER_NAMES = new Set([
      'baitap', 'bai_tap', 'bt', 'btvn', 'homework', 'code', 'projects',
      'project', 'desktop', 'downloads', 'documents', 'hoc', 'hoctap', 'src', 'app'
    ]);
    const SKIP_DIRS = new Set([
      'node_modules', '.git', '.vs', '.idea', 'bin', 'obj',
      '__pycache__', 'dist', 'build', '.venv', 'venv', '.next', '.cache'
    ]);

    let workspaces = []; // Array<{ id: string, name: string, handle: FileSystemDirectoryHandle }>
    let activeWorkspaceId = localStorage.getItem(ACTIVE_WS_STORAGE_KEY) || '';
    let activeFolderName = '';
    let isLoadingFolder = false;

    function getActiveWorkspace() {
      return workspaces.find(w => w.id === activeWorkspaceId) || workspaces[0] || null;
    }

    function syncWorkspaceStateMeta(isLocked = false) {
      state.workspaceFolderNames = workspaces.map(w => w.name);
      const cur = getActiveWorkspace();
      state.workspaceFolderName = cur ? cur.name : '';
      state.workspaceLocked = isLocked;
    }

    function maybeSyncSubjectFromFolder(folderName) {
      if (!folderName || !inputSubjectName) return;
      const clean = String(folderName).trim();
      if (!clean || detectSessionFromSegment(clean)) return;
      if (GENERIC_FOLDER_NAMES.has(clean.toLowerCase().replace(/\s+/g, ''))) return;
      if (inputSubjectName.value.trim() !== clean) {
        inputSubjectName.value = clean;
        saveStudentPreferences();
        updateRepoNameSuggestion();
      }
    }

    function openWorkspaceDb() {
      return new Promise((resolve, reject) => {
        if (!window.indexedDB) {
          reject(new Error('IndexedDB unavailable'));
          return;
        }
        const req = indexedDB.open(WORKSPACE_DB, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(WORKSPACE_STORE)) {
            db.createObjectStore(WORKSPACE_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }

    async function saveWorkspacesList(list) {
      try {
        const db = await openWorkspaceDb();
        await new Promise((resolve, reject) => {
          const tx = db.transaction(WORKSPACE_STORE, 'readwrite');
          tx.objectStore(WORKSPACE_STORE).put(list, WORKSPACES_LIST_KEY);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
        db.close();
      } catch (err) {
        console.warn('Could not persist workspace handles:', err);
      }
    }

    async function loadWorkspacesList() {
      try {
        const db = await openWorkspaceDb();
        const stored = await new Promise((resolve, reject) => {
          const tx = db.transaction(WORKSPACE_STORE, 'readonly');
          const req = tx.objectStore(WORKSPACE_STORE).get(WORKSPACES_LIST_KEY);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => reject(req.error);
        });

        if (Array.isArray(stored) && stored.length > 0) {
          db.close();
          return stored.filter(item => item && item.handle);
        }

        // Migrate legacy single-folder key seamlessly so existing IT301A stays linked
        const legacy = await new Promise((resolve, reject) => {
          const tx = db.transaction(WORKSPACE_STORE, 'readonly');
          const req = tx.objectStore(WORKSPACE_STORE).get(LEGACY_WORKSPACE_KEY);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => reject(req.error);
        });
        db.close();

        if (legacy) {
          const migrated = [{ id: 'ws_' + Date.now(), name: legacy.name || 'Workspace', handle: legacy }];
          await saveWorkspacesList(migrated);
          return migrated;
        }
        return [];
      } catch (err) {
        return [];
      }
    }

    async function verifyPermission(handle, requestIfNeeded = false) {
      if (!handle) return false;
      try {
        const opts = { mode: 'read' };
        if ((await handle.queryPermission(opts)) === 'granted') return true;
        if (requestIfNeeded && (await handle.requestPermission(opts)) === 'granted') return true;
        return false;
      } catch (err) {
        return false;
      }
    }

    function renderSubjectTabs() {
      if (!subjectTabsEl) return;
      subjectTabsEl.innerHTML = '';

      const folderMiniSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>';

      workspaces.forEach(ws => {
        const isActive = ws.id === activeWorkspaceId;
        const tab = document.createElement('div');
        tab.className = `workspace-subject-tab${isActive ? ' active' : ''}`;
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
        tab.title = `Chuyển sang môn "${ws.name}"`;

        const mainBtn = document.createElement('button');
        mainBtn.type = 'button';
        mainBtn.className = 'workspace-subject-tab-btn';
        mainBtn.innerHTML = `${folderMiniSvg}<span>${ws.name}</span>`;
        mainBtn.addEventListener('click', () => {
          selectWorkspace(ws.id, { requestPermission: true, syncSubject: true });
        });

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'workspace-subject-remove';
        removeBtn.title = `Gỡ thư mục "${ws.name}"`;
        removeBtn.setAttribute('aria-label', `Gỡ thư mục ${ws.name}`);
        removeBtn.innerHTML = '&times;';
        removeBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          await removeWorkspaceById(ws.id);
        });

        tab.appendChild(mainBtn);
        tab.appendChild(removeBtn);
        subjectTabsEl.appendChild(tab);
      });

      if (btnAdd) {
        btnAdd.disabled = workspaces.length >= MAX_WORKSPACES;
        btnAdd.title = workspaces.length >= MAX_WORKSPACES
          ? `Tối đa ${MAX_WORKSPACES} thư mục môn học`
          : 'Gắn thêm thư mục môn học khác';
      }
    }

    function showUnlinkedUI() {
      workspaces = [];
      activeWorkspaceId = '';
      activeFolderName = '';
      localStorage.removeItem(ACTIVE_WS_STORAGE_KEY);
      syncWorkspaceStateMeta(false);
      unlinkedView.classList.remove('hidden');
      linkedView.classList.add('hidden');
      reconnectRow.classList.add('hidden');
      foldersWrap.classList.add('hidden');
      if (subjectTabsEl) subjectTabsEl.innerHTML = '';
      chipsContainer.innerHTML = '';
    }

    function showLinkedLockedUI(ws) {
      syncWorkspaceStateMeta(true);
      unlinkedView.classList.add('hidden');
      linkedView.classList.remove('hidden');
      renderSubjectTabs();
      if (rootNameEl) rootNameEl.textContent = ws.name;
      if (reconnectNameEl) reconnectNameEl.textContent = ws.name;
      subfolderCountEl.textContent = 'Chờ xác nhận';
      reconnectRow.classList.remove('hidden');
      foldersWrap.classList.add('hidden');
    }

    async function collectFilesFromDirectoryHandle(dirHandle, prefixPath = '') {
      const collected = [];
      for await (const [name, entry] of dirHandle.entries()) {
        if (entry.kind === 'directory') {
          if (name.startsWith('.') || SKIP_DIRS.has(name.toLowerCase())) continue;
          const nextPrefix = prefixPath ? `${prefixPath}/${name}` : name;
          const subFiles = await collectFilesFromDirectoryHandle(entry, nextPrefix);
          collected.push(...subFiles);
        } else if (entry.kind === 'file') {
          const fullPath = prefixPath ? `${prefixPath}/${name}` : name;
          if (isPathIgnored(fullPath)) continue;
          try {
            const file = await entry.getFile();
            collected.push({ file, fullPath });
          } catch (err) {
            console.warn('Skip unreadable file:', fullPath, err);
          }
        }
      }
      return collected;
    }

    async function loadDirectoryIntoApp(dirHandle, folderLabel, isRootLoad = false) {
      if (isLoadingFolder) return;
      isLoadingFolder = true;
      try {
        const curWs = getActiveWorkspace();
        const permitted = await verifyPermission((curWs && curWs.handle) || dirHandle, true);
        if (!permitted) {
          showToast('Cần cấp quyền đọc thư mục để nạp bài tự động!', 'error');
          return;
        }

        const collected = await collectFilesFromDirectoryHandle(dirHandle, folderLabel);
        if (collected.length === 0) {
          showToast(`Thư mục "${folderLabel}" chưa có tệp bài tập hợp lệ nào!`, 'info');
          return;
        }

        // Đồng bộ Mã Môn Học theo tab môn đang chọn (vd: IT301A, IT206)
        if (curWs) {
          maybeSyncSubjectFromFolder(curWs.name);
        }

        // Tự động cập nhật Session theo tên thư mục (vd: ss4 -> Session4)
        const detectedSession = detectSessionFromSegment(folderLabel);
        if (detectedSession && inputSessionNumber) {
          inputSessionNumber.value = detectedSession;
          saveStudentPreferences();
          updateRepoNameSuggestion();
        }

        // Làm mới danh sách hiện tại để không trộn nhầm buổi cũ với buổi vừa chọn
        if (state.currentMode === 'batch') {
          state.batchItems = [];
        } else {
          state.selectedFiles = [];
        }

        activeFolderName = isRootLoad ? '__ROOT__' : folderLabel;
        chipsContainer.querySelectorAll('.workspace-folder-chip').forEach(chip => {
          chip.classList.toggle('active', chip.dataset.folder === activeFolderName);
        });

        handleFilesSelected(collected);

        const targetPreview = state.currentMode === 'batch' ? batchTableCard : filesSummaryCard;
        if (targetPreview && !targetPreview.classList.contains('hidden')) {
          targetPreview.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      } catch (err) {
        console.error(err);
        showToast(`Không đọc được thư mục "${folderLabel}": ${err.message}`, 'error');
      } finally {
        isLoadingFolder = false;
      }
    }

    function naturalDescCompare(a, b) {
      return b.name.localeCompare(a.name, 'vi', { numeric: true, sensitivity: 'base' });
    }

    async function scanWorkspaceDirectory(ws) {
      const dirHandle = ws.handle;
      syncWorkspaceStateMeta(false);
      unlinkedView.classList.add('hidden');
      linkedView.classList.remove('hidden');
      reconnectRow.classList.add('hidden');
      foldersWrap.classList.remove('hidden');
      renderSubjectTabs();
      if (rootNameEl) rootNameEl.textContent = dirHandle.name;

      const subdirs = [];
      let rootFileCount = 0;

      for await (const [name, entry] of dirHandle.entries()) {
        if (entry.kind === 'directory') {
          if (name.startsWith('.') || SKIP_DIRS.has(name.toLowerCase())) continue;
          subdirs.push({ name, handle: entry });
        } else if (entry.kind === 'file' && !isPathIgnored(name)) {
          rootFileCount++;
        }
      }

      subdirs.sort(naturalDescCompare);

      subfolderCountEl.textContent = subdirs.length > 0
        ? `${subdirs.length} thư mục`
        : `${rootFileCount} tệp`;

      chipsContainer.innerHTML = '';

      const folderSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>';
      const loadAllSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="8 17 12 21 16 17"></polyline><line x1="12" y1="12" x2="12" y2="21"></line><path d="M20.88 18.09A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.29"></path></svg>';

      subdirs.forEach((sub, idx) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `workspace-folder-chip${activeFolderName === sub.name ? ' active' : ''}`;
        chip.dataset.folder = sub.name;
        chip.title = `Bấm để nạp ngay tất cả bài trong "${sub.name}"`;
        const latestTag = idx === 0 && subdirs.length > 1 ? '<span class="workspace-new-dot" title="Mới nhất"></span>' : '';
        chip.innerHTML = `${folderSvg}<span>${sub.name}</span>${latestTag}`;
        chip.addEventListener('click', () => loadDirectoryIntoApp(sub.handle, sub.name, false));
        chipsContainer.appendChild(chip);
      });

      const rootBtn = document.createElement('button');
      rootBtn.type = 'button';
      rootBtn.className = `workspace-folder-chip workspace-chip-all${activeFolderName === '__ROOT__' ? ' active' : ''}`;
      rootBtn.dataset.folder = '__ROOT__';
      rootBtn.title = `Nạp toàn bộ bài tập bên trong "${dirHandle.name}"`;
      rootBtn.innerHTML = `${loadAllSvg}<span>Nạp cả "${dirHandle.name}"</span>`;
      rootBtn.addEventListener('click', () => loadDirectoryIntoApp(dirHandle, dirHandle.name, true));
      chipsContainer.appendChild(rootBtn);
    }

    async function selectWorkspace(wsId, { requestPermission = false, syncSubject = false } = {}) {
      const target = workspaces.find(w => w.id === wsId) || workspaces[0];
      if (!target) {
        showUnlinkedUI();
        return;
      }
      activeWorkspaceId = target.id;
      activeFolderName = '';
      localStorage.setItem(ACTIVE_WS_STORAGE_KEY, activeWorkspaceId);

      if (syncSubject) {
        maybeSyncSubjectFromFolder(target.name);
      }

      const ok = await verifyPermission(target.handle, requestPermission);
      if (ok) {
        await scanWorkspaceDirectory(target);
      } else {
        showLinkedLockedUI(target);
      }
    }

    async function removeWorkspaceById(wsId) {
      const target = workspaces.find(w => w.id === wsId);
      workspaces = workspaces.filter(w => w.id !== wsId);
      await saveWorkspacesList(workspaces);

      if (workspaces.length === 0) {
        showUnlinkedUI();
        showToast(`Đã gỡ thư mục "${target ? target.name : ''}".`, 'info');
        return;
      }

      if (activeWorkspaceId === wsId) {
        await selectWorkspace(workspaces[0].id, { requestPermission: false, syncSubject: true });
      } else {
        syncWorkspaceStateMeta(state.workspaceLocked);
        renderSubjectTabs();
      }
      showToast(`Đã gỡ môn "${target ? target.name : ''}".`, 'info');
    }

    async function addNewWorkspaceFolder() {
      if (workspaces.length >= MAX_WORKSPACES) {
        showToast(`Bạn đã gắn tối đa ${MAX_WORKSPACES} thư mục môn học! Hãy gỡ bớt môn cũ nếu cần.`, 'info');
        return;
      }
      try {
        const handle = await window.showDirectoryPicker({
          id: 'gitsubmit-homework',
          mode: 'read'
        });

        // Kiểm tra trùng thư mục đã gắn
        for (const existing of workspaces) {
          try {
            if (typeof existing.handle.isSameEntry === 'function' && await existing.handle.isSameEntry(handle)) {
              await selectWorkspace(existing.id, { requestPermission: true, syncSubject: true });
              showToast(`Thư mục "${handle.name}" đã được gắn sẵn — đã chuyển sang môn này!`, 'info');
              return;
            }
          } catch (e) {
            // Fallback compare name
          }
        }

        const newWs = {
          id: 'ws_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          name: handle.name,
          handle: handle
        };
        workspaces.push(newWs);
        await saveWorkspacesList(workspaces);
        await selectWorkspace(newWs.id, { requestPermission: true, syncSubject: true });
        showToast(`Đã gắn thêm môn "${handle.name}" — tự động chuyển Mã Môn Học!`, 'success');
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        console.error(err);
        showToast(`Không thể gắn thư mục: ${err.message}`, 'error');
      }
    }

    if (btnLink) btnLink.addEventListener('click', addNewWorkspaceFolder);
    if (btnAdd) btnAdd.addEventListener('click', addNewWorkspaceFolder);

    if (btnReconnect) {
      btnReconnect.addEventListener('click', async () => {
        const cur = getActiveWorkspace();
        if (!cur) return addNewWorkspaceFolder();
        const ok = await verifyPermission(cur.handle, true);
        if (ok) {
          await scanWorkspaceDirectory(cur);
          showToast(`Đã kết nối lại thư mục "${cur.name}"!`, 'success');
        } else {
          showToast('Bạn chưa cấp quyền đọc thư mục cho Chrome.', 'info');
        }
      });
    }

    if (btnRefresh) {
      btnRefresh.addEventListener('click', async () => {
        const cur = getActiveWorkspace();
        if (!cur) return;
        const ok = await verifyPermission(cur.handle, true);
        if (!ok) {
          showLinkedLockedUI(cur);
          return;
        }
        await scanWorkspaceDirectory(cur);
        showToast(`Đã quét mới thư mục "${cur.name}"!`, 'info');
      });
    }

    // Tự động khôi phục danh sách môn học đã gắn từ lần trước
    loadWorkspacesList().then(async (savedList) => {
      if (!savedList || savedList.length === 0) {
        showUnlinkedUI();
        return;
      }
      workspaces = savedList;
      const initial = getActiveWorkspace();
      await selectWorkspace(initial.id, { requestPermission: false, syncSubject: false });
    });
  }

  // --- Thuật Toán Tự Động Phân Loại Thư Mục & Bài Tập Thông Minh ---
  function groupCollectedFilesIntoAssignments(collectedList) {
    // 1. Chuẩn hóa path và loại bỏ file bị bỏ qua
    const validItems = [];
    for (const it of collectedList) {
      let p = it.fullPath.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
      if (!isPathIgnored(p)) {
        validItems.push({
          file: it.file,
          fullPath: p,
          segments: p.split('/')
        });
      }
    }

    if (validItems.length === 0) return [];

    // Tự động nhận diện Session từ đường dẫn (ví dụ: ss4 -> Session4, Session 10 -> Session10)
    for (const item of validItems) {
      let matched = false;
      for (const seg of item.segments) {
        const detectedSession = detectSessionFromSegment(seg);
        if (detectedSession && inputSessionNumber) {
          if (!inputSessionNumber.value || ['session2', 'session5'].includes(inputSessionNumber.value.trim().toLowerCase())) {
            inputSessionNumber.value = detectedSession;
            saveStudentPreferences();
            updateRepoNameSuggestion();
            showToast(`Đã tự động nhận diện buổi học: ${detectedSession}`, 'info');
          }
          matched = true;
          break;
        }
      }
      if (matched) break;
    }

    // 2. Kiểm tra xem các file có chung thư mục gốc (common prefix) hay không
    let commonPrefixSegments = [];
    if (validItems.length > 0 && validItems[0].segments.length > 1) {
      const firstDirs = validItems[0].segments.slice(0, -1);
      for (let i = 0; i < firstDirs.length; i++) {
        const seg = firstDirs[i];
        const allMatch = validItems.every(item => item.segments.length > i + 1 && item.segments[i] === seg);
        if (allMatch) {
          commonPrefixSegments.push(seg);
        } else {
          break;
        }
      }
    }

    const groupsMap = new Map();

    if (commonPrefixSegments.length > 0) {
      const prefixLen = commonPrefixSegments.length;
      // Kiểm tra xem sau common prefix có subfolder hay không
      const hasSubdirectories = validItems.some(item => item.segments.length > prefixLen + 1);

      if (hasSubdirectories) {
        // Kéo thư mục mẹ (ví dụ Session 10 chứa Bai1, Bai2, Bai3) -> Gom theo từng thư mục con!
        for (const item of validItems) {
          const remaining = item.segments.slice(prefixLen);
          let groupName = '';
          let pathInsideRepo = '';

          if (remaining.length > 1) {
            groupName = remaining[0]; // Bai1, Bai2...
            pathInsideRepo = remaining.slice(1).join('/'); // main.c, README.md...
          } else {
            groupName = cleanBaseFileName(remaining[0]);
            pathInsideRepo = remaining[0];
          }

          const cleanName = cleanBaseFileName(groupName);
          if (!groupsMap.has(groupName)) {
            groupsMap.set(groupName, {
              name: groupName,
              cleanName: cleanName,
              files: []
            });
          }
          groupsMap.get(groupName).files.push({
            file: item.file,
            path: pathInsideRepo,
            size: item.file.size || 0
          });
        }
      } else {
        // Tất cả file nằm trực tiếp trong cùng 1 thư mục (không có thư mục con)
        const groupName = commonPrefixSegments[commonPrefixSegments.length - 1];
        const isSessionContainer = Boolean(detectSessionFromSegment(groupName));
        const docNames = new Set(['readme.md', '.gitignore', 'license']);
        const codeFiles = validItems.filter(it => !docNames.has(it.file.name.toLowerCase()));
        const docFiles = validItems.filter(it => docNames.has(it.file.name.toLowerCase()));
        const numberedAssignmentPattern = /^(bai|bài|bt|btvn|btth|ex|exercise|cau|câu|lab|task|prob|problem|assignment)[_\s-]*\d+/i;
        const numberedCodeCount = codeFiles.filter(it => numberedAssignmentPattern.test(it.file.name)).length;

        // Nếu thư mục là thư mục Buổi học (Session 4, ss4, Buoi 4, Lab 4...)
        // HOẶC chứa nhiều file bài tập đánh số riêng (Bai1_Test.py, Bai2_Test.py...) -> Tách mỗi file 1 Repo!
        if ((isSessionContainer && codeFiles.length >= 1) || numberedCodeCount >= 2) {
          if (codeFiles.length === 1 && docFiles.length > 0) {
            const mainCode = codeFiles[0];
            const cleanName = cleanBaseFileName(mainCode.file.name);
            groupsMap.set(cleanName, {
              name: mainCode.file.name,
              cleanName: cleanName,
              files: validItems.map(it => ({
                file: it.file,
                path: it.segments.slice(prefixLen).join('/') || it.file.name,
                size: it.file.size || 0
              }))
            });
          } else {
            const targets = codeFiles.length > 0 ? codeFiles : validItems;
            for (const item of targets) {
              const fileName = item.segments.slice(prefixLen).join('/') || item.file.name;
              const cleanName = cleanBaseFileName(item.file.name);
              groupsMap.set(fileName, {
                name: item.file.name,
                cleanName: cleanName,
                files: [{
                  file: item.file,
                  path: fileName,
                  size: item.file.size || 0
                }]
              });
            }
          }
        } else {
          // Kéo DUY NHẤT 1 thư mục bài tập nhiều file (vd: folder Bai1 chứa main.py, don_hang.py, PHAN_TICH.md)
          // -> Gom thành 1 Repo mang tên thư mục Bai1!
          const cleanName = cleanBaseFileName(groupName);
          const files = validItems.map(item => ({
            file: item.file,
            path: item.segments.slice(prefixLen).join('/') || item.file.name,
            size: item.file.size || 0
          }));

          groupsMap.set(groupName, {
            name: groupName,
            cleanName: cleanName,
            files: files
          });
        }
      }
    } else {
      // Không có common prefix:
      const hasAnyDirectory = validItems.some(item => item.segments.length > 1);

      if (hasAnyDirectory) {
        // Kéo cùng lúc nhiều thư mục (ví dụ quét chọn Bai1, Bai2, Bai3 rồi kéo vào)
        for (const item of validItems) {
          let groupName = '';
          let pathInsideRepo = '';

          if (item.segments.length > 1) {
            groupName = item.segments[0];
            pathInsideRepo = item.segments.slice(1).join('/');
          } else {
            groupName = cleanBaseFileName(item.segments[0]);
            pathInsideRepo = item.segments[0];
          }

          const cleanName = cleanBaseFileName(groupName);
          if (!groupsMap.has(groupName)) {
            groupsMap.set(groupName, {
              name: groupName,
              cleanName: cleanName,
              files: []
            });
          }
          groupsMap.get(groupName).files.push({
            file: item.file,
            path: pathInsideRepo,
            size: item.file.size || 0
          });
        }
      } else {
        // Kéo các file đơn lẻ (không có thư mục)
        // Nếu chỉ kéo 1 file code và file tài liệu kèm theo (như main.c và README.md) -> Gom chung 1 repo!
        const codeFiles = validItems.filter(it => !['readme.md', '.gitignore', 'license'].includes(it.file.name.toLowerCase()));
        const docFiles = validItems.filter(it => ['readme.md', '.gitignore', 'license'].includes(it.file.name.toLowerCase()));

        if (codeFiles.length === 1 && docFiles.length > 0) {
          const mainCode = codeFiles[0];
          const groupName = cleanBaseFileName(mainCode.file.name);
          groupsMap.set(groupName, {
            name: groupName,
            cleanName: groupName,
            files: validItems.map(it => ({
              file: it.file,
              path: it.file.name,
              size: it.file.size || 0
            }))
          });
        } else {
          // Nhiều file code khác nhau (Bai1.cpp, Bai2.cpp...) -> Tách mỗi file 1 repo
          for (const item of validItems) {
            const fileName = item.file.name;
            const cleanName = cleanBaseFileName(fileName);
            groupsMap.set(fileName, {
              name: fileName,
              cleanName: cleanName,
              files: [{
                file: item.file,
                path: fileName,
                size: item.file.size || 0
              }]
            });
          }
        }
      }
    }

    const assignments = [];
    for (const [key, grp] of groupsMap.entries()) {
      const totalSize = grp.files.reduce((acc, f) => acc + f.size, 0);
      assignments.push({
        name: grp.name,
        cleanName: grp.cleanName,
        repoName: generateRepoNameForBatchItem(grp.cleanName),
        files: grp.files,
        totalSize: totalSize,
        status: 'pending'
      });
    }

    assignments.sort((a, b) =>
      (a.name || '').localeCompare(b.name || '', 'vi', { numeric: true, sensitivity: 'base' })
    );

    return assignments;
  }

  // --- Batch Mode Handling ---
  function handleBatchFilesSelected(collectedList) {
    const newAssignments = groupCollectedFilesIntoAssignments(collectedList);

    if (newAssignments.length === 0) {
      showToast('Không tìm thấy bài tập hoặc file hợp lệ nào!', 'error');
      return;
    }

    let addedCount = 0;
    let updatedCount = 0;

    newAssignments.forEach(newAss => {
      const existing = state.batchItems.find(it => it.cleanName.toLowerCase() === newAss.cleanName.toLowerCase());
      if (existing) {
        // Nếu đã có bài này, bổ sung thêm file nếu chưa có
        newAss.files.forEach(f => {
          if (!existing.files.some(ef => ef.path === f.path)) {
            existing.files.push(f);
            existing.totalSize += f.size;
            updatedCount++;
          }
        });
      } else {
        state.batchItems.push(newAss);
        addedCount++;
      }
    });

    fileFilesInput.value = '';
    fileFolderInput.value = '';

    renderBatchTable();

    const totalFilesCount = state.batchItems.reduce((acc, it) => acc + it.files.length, 0);
    if (addedCount > 0) {
      showToast(`Đã nhận diện ${addedCount} bài tập (${totalFilesCount} tệp tin) sẵn sàng nộp!`, 'success');
    } else if (updatedCount > 0) {
      showToast(`Đã cập nhật thêm ${updatedCount} tệp tin vào danh sách bài tập!`, 'info');
    } else {
      showToast('Các bài tập này đã có sẵn trong danh sách!', 'info');
    }
  }

  // --- Authentic Programming Language & File Type SVG Icons ---
  function getFileIconSvg(filename, size = 16) {
    const lower = (filename || '').toLowerCase();
    const ext = lower.includes('.') ? lower.split('.').pop() : '';
    const s = `width="${size}" height="${size}" class="lang-icon-svg"`;

    // Python (.py, .ipynb) — official two-snake blue & yellow emblem
    if (['py', 'pyw', 'ipynb'].includes(ext)) {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="Python">
        <path fill="#3776AB" d="M11.9 2C7.4 2 7.8 3.9 7.8 3.9l.01 2.04h4.18v.61H6.15S3.3 6.23 3.3 10.7c0 4.46 2.48 4.3 2.48 4.3h1.48v-2.07s-.08-2.48 2.44-2.48h4.15s2.34.04 2.34-2.26V4.38S16.54 2 11.9 2zm-2.3 1.38a.76.76 0 1 1 0 1.52.76.76 0 0 1 0-1.52z"/>
        <path fill="#FFD43B" d="M12.1 22c4.5 0 4.1-1.9 4.1-1.9l-.01-2.04h-4.18v-.61h5.84s2.85.32 2.85-4.15c0-4.46-2.48-4.3-2.48-4.3h-1.48v2.07s.08 2.48-2.44 2.48h-4.15s-2.34-.04-2.34 2.26v3.81S7.46 22 12.1 22zm2.3-1.38a.76.76 0 1 1 0-1.52.76.76 0 0 1 0-1.52z"/>
      </svg>`;
    }

    // C (.c, .h) — classic blue hexagon C emblem
    if (['c', 'h'].includes(ext)) {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="C">
        <polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="#283593"/>
        <polygon points="12,2 21,7 21,17 12,22" fill="#3949AB" opacity="0.55"/>
        <path fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" d="M15.4 9.2a4.4 4.4 0 1 0 0 5.6"/>
      </svg>`;
    }

    // C++ (.cpp, .cc, .cxx, .hpp) — classic blue hexagon C++ emblem
    if (['cpp', 'cc', 'cxx', 'hpp', 'hh'].includes(ext)) {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="C++">
        <polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="#00599C"/>
        <polygon points="12,2 21,7 21,17 12,22" fill="#004482" opacity="0.45"/>
        <path fill="none" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round" d="M12.6 9.3a3.7 3.7 0 1 0 0 5.4"/>
        <path fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" d="M14.2 12h2.4M15.4 10.8v2.4M17.4 12h2.4M18.6 10.8v2.4"/>
      </svg>`;
    }

    // C# (.cs) — purple hexagon C#
    if (ext === 'cs') {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="C#">
        <polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="#68217A"/>
        <text x="12" y="15.2" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-weight="800" font-size="9.5">C#</text>
      </svg>`;
    }

    // Java (.java)
    if (ext === 'java') {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="Java">
        <rect width="24" height="24" rx="6" fill="#EA2D2E"/>
        <path fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" d="M7 14h8v2a3 3 0 0 1-3 3h-2a3 3 0 0 1-3-3v-2zM15 14h1.5a1.5 1.5 0 0 1 0 3H15M9.5 10.5c0-1.5 1.5-1.5 1.5-3M12.8 10.5c0-1.5 1.5-1.5 1.5-3"/>
      </svg>`;
    }

    // JavaScript (.js, .mjs, .cjs)
    if (['js', 'mjs', 'cjs'].includes(ext)) {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="JavaScript">
        <rect width="24" height="24" rx="5" fill="#F7DF1E"/>
        <text x="13" y="18.2" text-anchor="middle" fill="#1E293B" font-family="Arial,sans-serif" font-weight="800" font-size="11.5">JS</text>
      </svg>`;
    }

    // TypeScript (.ts)
    if (ext === 'ts') {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="TypeScript">
        <rect width="24" height="24" rx="5" fill="#3178C6"/>
        <text x="12.5" y="18" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-weight="800" font-size="11">TS</text>
      </svg>`;
    }

    // React (.jsx, .tsx)
    if (['jsx', 'tsx'].includes(ext)) {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="React">
        <circle cx="12" cy="12" r="2.2" fill="#06B6D4"/>
        <ellipse cx="12" cy="12" rx="9" ry="3.6" fill="none" stroke="#06B6D4" stroke-width="1.6"/>
        <ellipse cx="12" cy="12" rx="9" ry="3.6" fill="none" stroke="#06B6D4" stroke-width="1.6" transform="rotate(60 12 12)"/>
        <ellipse cx="12" cy="12" rx="9" ry="3.6" fill="none" stroke="#06B6D4" stroke-width="1.6" transform="rotate(120 12 12)"/>
      </svg>`;
    }

    // HTML (.html, .htm)
    if (['html', 'htm'].includes(ext)) {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="HTML5">
        <path fill="#E34F26" d="M3 2l1.6 18L12 22l7.4-2L21 2H3z"/>
        <text x="12" y="16.5" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-weight="800" font-size="12">5</text>
      </svg>`;
    }

    // CSS / SCSS (.css, .scss, .sass)
    if (['css', 'scss', 'sass'].includes(ext)) {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="CSS3">
        <path fill="#1572B6" d="M3 2l1.6 18L12 22l7.4-2L21 2H3z"/>
        <text x="12" y="16.5" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-weight="800" font-size="12">3</text>
      </svg>`;
    }

    // PHP (.php)
    if (ext === 'php') {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="PHP">
        <ellipse cx="12" cy="12" rx="10.5" ry="7.2" fill="#777BB4"/>
        <text x="12" y="14.6" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-weight="800" font-size="7.8">php</text>
      </svg>`;
    }

    // Go (.go)
    if (ext === 'go') {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="Go">
        <rect width="24" height="24" rx="6" fill="#00ADD8"/>
        <text x="12" y="15.8" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-weight="800" font-size="10">Go</text>
      </svg>`;
    }

    // Rust (.rs)
    if (ext === 'rs') {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="Rust">
        <circle cx="12" cy="12" r="10" fill="#DEA584" stroke="#9A3412" stroke-width="1.6"/>
        <text x="12" y="15.8" text-anchor="middle" fill="#431407" font-family="Arial,sans-serif" font-weight="800" font-size="10.5">Rs</text>
      </svg>`;
    }

    // Kotlin / Swift / Dart
    if (['kt', 'kts'].includes(ext)) {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="Kotlin">
        <rect width="24" height="24" rx="5" fill="#7F52FF"/>
        <text x="12" y="16" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-weight="800" font-size="10.5">Kt</text>
      </svg>`;
    }
    if (ext === 'swift') {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="Swift">
        <rect width="24" height="24" rx="6" fill="#F05138"/>
        <text x="12" y="16" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-weight="800" font-size="10.5">Sw</text>
      </svg>`;
    }
    if (ext === 'dart') {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="Dart">
        <rect width="24" height="24" rx="6" fill="#0175C2"/>
        <text x="12" y="15.8" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-weight="800" font-size="9.5">Da</text>
      </svg>`;
    }

    // SQL / DB
    if (['sql', 'db', 'sqlite'].includes(ext)) {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="SQL">
        <ellipse cx="12" cy="6" rx="8" ry="3.2" fill="#0284C7"/>
        <path fill="#0EA5E9" d="M4 6v12c0 1.8 3.6 3.2 8 3.2s8-1.4 8-3.2V6c0 1.8-3.6 3.2-8 3.2S4 7.8 4 6z"/>
        <path fill="none" stroke="#ffffff" stroke-width="1.3" d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>
      </svg>`;
    }

    // JSON
    if (ext === 'json') {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="JSON">
        <rect width="24" height="24" rx="5" fill="#F59E0B"/>
        <text x="12" y="15.8" text-anchor="middle" fill="#ffffff" font-family="monospace" font-weight="800" font-size="12">{}</text>
      </svg>`;
    }

    // Markdown (.md)
    if (['md', 'markdown'].includes(ext)) {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="Markdown">
        <rect x="2" y="4" width="20" height="16" rx="4" fill="#334155"/>
        <path fill="#ffffff" d="M5.5 15.5v-7h2l2.1 2.7 2.1-2.7h2v7h-1.8v-4.2l-2.3 2.9-2.3-2.9v4.2H5.5zm11.2 0l-2.5-3.2h1.6V8.5h1.8v3.8h1.6l-2.5 3.2z"/>
      </svg>`;
    }

    // Word (.doc, .docx)
    if (['doc', 'docx'].includes(ext)) {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="Word">
        <rect width="24" height="24" rx="5" fill="#2563EB"/>
        <text x="12" y="16.5" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-weight="800" font-size="12">W</text>
      </svg>`;
    }

    // Excel / CSV
    if (['xls', 'xlsx', 'csv'].includes(ext)) {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="Excel">
        <rect width="24" height="24" rx="5" fill="#059669"/>
        <text x="12" y="16.5" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-weight="800" font-size="12">X</text>
      </svg>`;
    }

    // PowerPoint
    if (['ppt', 'pptx'].includes(ext)) {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="PowerPoint">
        <rect width="24" height="24" rx="5" fill="#EA580C"/>
        <text x="12" y="16.5" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-weight="800" font-size="12">P</text>
      </svg>`;
    }

    // PDF
    if (ext === 'pdf') {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="PDF">
        <rect width="24" height="24" rx="5" fill="#DC2626"/>
        <text x="12" y="15.2" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-weight="800" font-size="8">PDF</text>
      </svg>`;
    }

    // Images
    if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'].includes(ext)) {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="Image">
        <rect width="24" height="24" rx="5" fill="#8B5CF6"/>
        <circle cx="8.5" cy="8.5" r="2" fill="#FDE68A"/>
        <path fill="#ffffff" d="M4 18l5-5.5 3.5 3.8 2.5-2.8L20 18H4z"/>
      </svg>`;
    }

    // Archives
    if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="Archive">
        <rect width="24" height="24" rx="5" fill="#D97706"/>
        <path fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" d="M12 5v14M9 8h6M9 12h6M9 16h6"/>
      </svg>`;
    }

    // Shell / Script
    if (['sh', 'bat', 'ps1'].includes(ext)) {
      return `<svg ${s} viewBox="0 0 24 24" aria-label="Shell">
        <rect width="24" height="24" rx="5" fill="#0F172A"/>
        <path fill="none" stroke="#34D399" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M6 8l4 4-4 4M12 16h6"/>
      </svg>`;
    }

    // Default clean file icon
    return `<svg ${s} viewBox="0 0 24 24" aria-label="File">
      <path fill="#E2E8F0" stroke="#64748B" stroke-width="1.6" d="M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/>
      <polyline fill="none" stroke="#64748B" stroke-width="1.6" points="14 2 14 7 19 7"/>
      <line x1="8" y1="12" x2="16" y2="12" stroke="#64748B" stroke-width="1.6" stroke-linecap="round"/>
      <line x1="8" y1="16" x2="13" y2="16" stroke="#64748B" stroke-width="1.6" stroke-linecap="round"/>
    </svg>`;
  }

  // Nhận diện ngôn ngữ lập trình chính trong 1 thư mục bài tập (ví dụ có .py -> icon Python)
  function getAssignmentBadgeIconSvg(files, size = 20) {
    const codeExts = ['py', 'pyw', 'ipynb', 'c', 'h', 'cpp', 'cc', 'cxx', 'hpp', 'cs', 'java', 'ts', 'tsx', 'js', 'jsx', 'html', 'css', 'php', 'go', 'rs', 'kt', 'swift', 'dart', 'sql'];
    const counts = {};
    for (const f of (files || [])) {
      const p = (f.path || '').toLowerCase();
      const ext = p.includes('.') ? p.split('.').pop() : '';
      if (codeExts.includes(ext)) {
        counts[ext] = (counts[ext] || 0) + 1;
      }
    }
    const topExt = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    if (topExt) {
      return getFileIconSvg(`file.${topExt}`, size);
    }
    if (files && files.length === 1) {
      return getFileIconSvg(files[0].path, size);
    }
    return `<svg width="${size}" height="${size}" class="lang-icon-svg" viewBox="0 0 24 24" aria-label="Folder">
      <path fill="#F59E0B" d="M3 6a2 2 0 0 1 2-2h4.6l2 2.4H19a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6z"/>
      <path fill="#FBBF24" d="M3 9h18v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9z"/>
    </svg>`;
  }

  function renderBatchTable() {
    if (state.batchItems.length === 0) {
      batchTableCard.classList.add('hidden');
      return;
    }

    batchTableCard.classList.remove('hidden');
    const totalFiles = state.batchItems.reduce((sum, it) => sum + it.files.length, 0);
    const totalBytes = state.batchItems.reduce((sum, it) => sum + (it.totalSize || 0), 0);
    batchItemCount.textContent = `${state.batchItems.length} bài tập • ${totalFiles} tệp tin (${formatBytes(totalBytes)})`;
    batchTableBody.innerHTML = '';

    const userLoginText = state.user ? state.user.login : 'username';

    state.batchItems.forEach((item, index) => {
      const card = document.createElement('div');
      card.className = `batch-item-card batch-item-${item.status}`;

      let statusBadge = '';
      if (item.status === 'pending') {
        statusBadge = '<span class="batch-status-badge batch-status-pending">⏳ Chờ tạo</span>';
      } else if (item.status === 'uploading') {
        statusBadge = '<span class="batch-status-badge batch-status-uploading">🚀 Đang đẩy...</span>';
      } else if (item.status === 'done') {
        statusBadge = '<span class="batch-status-badge batch-status-done">✅ Đã xong</span>';
      } else if (item.status === 'error') {
        statusBadge = '<span class="batch-status-badge batch-status-error">❌ Lỗi</span>';
      }

      const fileIconHtml = getAssignmentBadgeIconSvg(item.files, 20);
      const fileMetaSubtitle = `${item.files.length} tệp tin • ${formatBytes(item.totalSize)}`;

      const subfileChipsHtml = `
        <div class="batch-files-sublist">
          ${item.files.map(f => {
            const fIconHtml = getFileIconSvg(f.path, 15);
            const fSize = formatBytes(f.size || 0);
            return `<span class="batch-subfile-chip" title="${f.path} (${fSize})">${fIconHtml}<span class="chip-filename">${f.path}</span><small class="chip-size">${fSize}</small></span>`;
          }).join('')}
        </div>
      `;

      const errorHtml = item.status === 'error' && item.errorMessage
        ? `<div class="batch-item-error-banner">⚠️ ${item.errorMessage}</div>`
        : '';

      card.innerHTML = `
        <div class="batch-card-top">
          <div class="batch-file-info">
            <span class="file-icon-badge">${fileIconHtml}</span>
            <div class="batch-title-block">
              <strong class="batch-file-name">${item.name}</strong>
              <span class="batch-file-size">${fileMetaSubtitle}</span>
            </div>
          </div>
          <div class="batch-card-right">
            ${statusBadge}
            <button type="button" class="btn-icon btn-remove-batch-item" data-index="${index}" title="Xóa bài này khỏi danh sách">✕</button>
          </div>
        </div>

        <div class="batch-card-repo-row">
          <span class="batch-repo-label">Repo GitHub:</span>
          <div class="repo-slug-wrap">
            <span class="repo-owner-tag">github.com/${userLoginText}/</span>
            <input type="text" class="batch-row-input" value="${item.repoName}" data-index="${index}" title="Bấm để chỉnh sửa tên Repo trên GitHub (không chứa khoảng trắng)">
            <span class="repo-suffix-tag">.git</span>
          </div>
        </div>

        ${subfileChipsHtml}
        ${errorHtml}
      `;

      // Cho phép sửa trực tiếp tên repo trên thẻ
      const inputEl = card.querySelector('.batch-row-input');
      inputEl.addEventListener('input', (e) => {
        state.batchItems[index].repoName = e.target.value;
      });
      inputEl.addEventListener('blur', (e) => {
        const cleanVal = sanitizeRepoSlug(e.target.value);
        e.target.value = cleanVal;
        state.batchItems[index].repoName = cleanVal;
      });

      // Xóa bài này khỏi danh sách
      const btnRemove = card.querySelector('.btn-remove-batch-item');
      btnRemove.addEventListener('click', () => {
        state.batchItems.splice(index, 1);
        renderBatchTable();
        showToast(`Đã xóa ${item.name} khỏi danh sách`, 'info');
      });

      batchTableBody.appendChild(card);
    });
  }

  if (btnAddMoreBatch) {
    btnAddMoreBatch.addEventListener('click', () => {
      fileFilesInput.click();
    });
  }

  btnClearBatchFiles.addEventListener('click', () => {
    state.batchItems = [];
    batchTableCard.classList.add('hidden');
    fileFolderInput.value = '';
    fileFilesInput.value = '';
    showToast('Đã xóa danh sách bài tập hàng loạt', 'info');
  });

  // --- Single Mode Handling ---
  function handleSingleFilesSelected(collectedList) {
    const validItems = [];
    let ignoredCount = 0;

    for (const it of collectedList) {
      let p = it.fullPath.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
      if (isPathIgnored(p)) {
        ignoredCount++;
        continue;
      }
      validItems.push({
        file: it.file,
        fullPath: p,
        segments: p.split('/')
      });
    }

    if (validItems.length === 0) {
      showToast('Không tìm thấy tệp tin hợp lệ nào!', 'error');
      return;
    }

    // Nếu tất cả các file đều chung 1 thư mục gốc (như folder Bai1), gọt bỏ thư mục gốc để file nằm ở root repo
    let stripPrefixLen = 0;
    if (validItems.length > 0 && validItems[0].segments.length > 1) {
      const topDir = validItems[0].segments[0];
      const allShareTop = validItems.every(it => it.segments[0] === topDir);
      if (allShareTop) {
        stripPrefixLen = 1;
        // Cập nhật tên bài tự động theo tên thư mục
        const cleanTop = cleanBaseFileName(topDir);
        if (cleanTop) {
          currentSelectedExerciseType = cleanTop;
          updateRepoNameSuggestion();
        }
      }
    } else if (validItems.length >= 1) {
      // Nếu kéo thả file đơn lẻ (ví dụ Bai2.py hoặc main.py + README.md), tự lấy tên file code làm tên bài
      const mainCode = validItems.find(it => !['readme.md', '.gitignore', 'license'].includes(it.file.name.toLowerCase())) || validItems[0];
      const cleanSingle = cleanBaseFileName(mainCode.file.name);
      if (cleanSingle) {
        currentSelectedExerciseType = cleanSingle;
        updateRepoNameSuggestion();
      }
    }

    state.selectedFiles = validItems.map(it => {
      const repoPath = stripPrefixLen > 0 
        ? it.segments.slice(stripPrefixLen).join('/') || it.file.name
        : it.fullPath;
      return {
        path: repoPath,
        file: it.file
      };
    });

    renderSelectedFilesSummary(ignoredCount);
  }

  function renderSelectedFilesSummary(ignoredCount = 0) {
    filesSummaryCard.classList.remove('hidden');
    summaryFileCount.textContent = `${state.selectedFiles.length} tệp tin`;

    const totalBytes = state.selectedFiles.reduce((acc, f) => acc + (f.file.size || 0), 0);
    summaryFileSize.textContent = formatBytes(totalBytes);

    filesTreeList.innerHTML = '';
    state.selectedFiles.slice(0, 50).forEach(item => {
      const row = document.createElement('div');
      row.className = 'tree-file-item';
      row.innerHTML = `
        <span class="tree-file-path">${getFileIconSvg(item.path, 15)}<span>${item.path}</span></span>
        <span class="tree-file-size">${formatBytes(item.file.size || 0)}</span>
      `;
      filesTreeList.appendChild(row);
    });

    if (state.selectedFiles.length > 50) {
      const moreRow = document.createElement('div');
      moreRow.className = 'tree-file-item';
      moreRow.innerHTML = `<span class="tree-file-path" style="color: var(--accent-cyan)">... và ${state.selectedFiles.length - 50} tệp tin khác</span>`;
      filesTreeList.appendChild(moreRow);
    }

    let msg = `Đã chọn ${state.selectedFiles.length} tệp tin sẵn sàng nộp!`;
    if (ignoredCount > 0) {
      msg += ` (Đã loại trừ ${ignoredCount} file rác)`;
    }
    showToast(msg, 'success');
  }

  btnClearFiles.addEventListener('click', () => {
    state.selectedFiles = [];
    filesSummaryCard.classList.add('hidden');
    fileFolderInput.value = '';
    fileFilesInput.value = '';
    showToast('Đã xóa danh sách file đã chọn', 'info');
  });

  // Pickers & Drag Drop
  btnPickFolder.addEventListener('click', (e) => {
    e.stopPropagation();
    fileFolderInput.click();
  });

  fileFolderInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files.length > 0) {
      const list = Array.from(e.target.files).map(f => ({
        file: f,
        fullPath: f.webkitRelativePath || f.name
      }));
      handleFilesSelected(list);
    }
  });

  btnPickFiles.addEventListener('click', (e) => {
    e.stopPropagation();
    fileFilesInput.click();
  });

  fileFilesInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files.length > 0) {
      const list = Array.from(e.target.files).map(f => ({
        file: f,
        fullPath: f.name
      }));
      handleFilesSelected(list);
    }
  });

  dropZone.addEventListener('click', () => {
    if (state.currentMode === 'batch') {
      fileFilesInput.click();
    } else {
      fileFolderInput.click();
    }
  });

  ['dragenter', 'dragover'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropZone.classList.add('dragover');
    });
  });

  ['dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropZone.classList.remove('dragover');
    });
  });

  dropZone.addEventListener('drop', async (e) => {
    const items = e.dataTransfer.items;
    if (items && items.length > 0) {
      const collectedFiles = [];
      const queue = [];

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.webkitGetAsEntry) {
          const entry = item.webkitGetAsEntry();
          if (entry) queue.push(traverseFileTree(entry, ''));
        } else if (item.kind === 'file') {
          const f = item.getAsFile();
          if (f) collectedFiles.push({ file: f, fullPath: f.name });
        }
      }

      await Promise.all(queue);

      async function traverseFileTree(item, currentPath) {
        if (item.isFile) {
          return new Promise(resolve => {
            item.file(file => {
              const fullRelPath = currentPath ? `${currentPath}/${file.name}` : file.name;
              if (!isPathIgnored(fullRelPath)) {
                collectedFiles.push({ file: file, fullPath: fullRelPath });
              }
              resolve();
            });
          });
        } else if (item.isDirectory) {
          if (isPathIgnored(item.name)) return;
          const nextPath = currentPath ? `${currentPath}/${item.name}` : item.name;
          const dirReader = item.createReader();

          // Đọc toàn bộ entries kể cả khi thư mục có nhiều hơn 100 file
          const readAllEntries = () => {
            return new Promise(resolve => {
              dirReader.readEntries(async entries => {
                if (entries.length === 0) {
                  resolve();
                } else {
                  for (const child of entries) {
                    await traverseFileTree(child, nextPath);
                  }
                  await readAllEntries();
                  resolve();
                }
              });
            });
          };

          return readAllEntries();
        }
      }

      if (collectedFiles.length > 0) {
        handleFilesSelected(collectedFiles);
      } else if (e.dataTransfer.files.length > 0) {
        const fallbackList = Array.from(e.dataTransfer.files).map(f => ({ file: f, fullPath: f.name }));
        handleFilesSelected(fallbackList);
      }
    }
  });

  // --- README & Template Generators ---
  function generateReadmeContent(repoName, repoUrl, specificFileName = '') {
    const studentName = inputStudentName.value.trim() || 'Chưa cập nhật';
    const studentId = inputStudentId.value.trim() || 'Chưa cập nhật';
    const subject = inputSubjectName.value.trim() || 'IT206';
    const session = inputSessionNumber ? inputSessionNumber.value.trim() : 'Session2';
    const now = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });

    let fileDetail = specificFileName ? `- 📄 \`${specificFileName}\`` : '- (Mã nguồn bài tập)';

    return `# 📚 ${repoName} - Môn ${subject} (${session})

> **Thông tin nộp bài tập** được tạo tự động bởi [GitSubmit Pro](https://github.com/).

---

## 👨‍🎓 Thông Tin Sinh Viên
| Mục | Chi tiết |
| :--- | :--- |
| **Họ và tên** | ${studentName} |
| **Mã số sinh viên (MSSV)** | ${studentId} |
| **Môn học** | ${subject} |
| **Buổi học / Session** | ${session} |
| **Tên bài nộp** | ${repoName} |
| **Thời gian nộp bài** | ${now} |
| **Repository URL** | [${repoName}](${repoUrl}) |

---

## 📁 File Bài Tập
\`\`\`text
${fileDetail}
\`\`\`

---
*Generated automatically with ❤️ by GitSubmit Pro.*
`;
  }

  function generateGitignoreContent() {
    return `# Logs
logs
*.log
npm-debug.log*

# Runtime
pids
*.pid
node_modules/
dist/
build/
bin/
obj/
*.exe
*.dll
.vscode/
.idea/
__pycache__/
*.py[cod]
.env
.DS_Store
Thumbs.db
`;
  }

  // --- Process & Submission Execution ---
  function logProgress(msg, type = 'info') {
    const item = document.createElement('div');
    item.className = `log-item ${type}`;
    item.textContent = `> ${msg}`;
    progressLogs.appendChild(item);
    progressLogs.scrollTop = progressLogs.scrollHeight;
  }

  function updateProgressBar(percent, statusText) {
    progressBarFill.style.width = `${percent}%`;
    progressPercent.textContent = `${percent}%`;
    if (statusText) progressStatusText.textContent = statusText;
  }

  function startUploadSession() {
    state.isProcessing = true;
    state.isCancelled = false;
    state.abortController = new AbortController();
    client.setAbortSignal(state.abortController.signal);
    btnStartProcess.disabled = true;
    if (btnCancelProcess) {
      btnCancelProcess.classList.remove('hidden');
      btnCancelProcess.disabled = false;
    }
    if (progressCancelActions) {
      progressCancelActions.classList.add('hidden');
      progressCancelActions.innerHTML = '';
    }
  }

  function endUploadSession() {
    state.isProcessing = false;
    state.abortController = null;
    client.setAbortSignal(null);
    btnStartProcess.disabled = false;
    if (btnCancelProcess) {
      btnCancelProcess.classList.add('hidden');
      btnCancelProcess.disabled = false;
    }
  }

  function isAbortError(err) {
    return Boolean(state.isCancelled || (err && err.name === 'AbortError'));
  }

  function renderCancelledCleanupActions(createdRepos) {
    if (!progressCancelActions || !createdRepos || createdRepos.length === 0) return;
    progressCancelActions.innerHTML = '';
    progressCancelActions.classList.remove('hidden');

    const note = document.createElement('div');
    note.className = 'cancel-cleanup-title';
    note.textContent = createdRepos.length === 1
      ? `Repo "${createdRepos[0].name}" đã kịp được tạo trước khi hủy:`
      : `Có ${createdRepos.length} Repo đã kịp được tạo trước khi hủy:`;
    progressCancelActions.appendChild(note);

    const list = document.createElement('div');
    list.className = 'cancel-cleanup-list';

    createdRepos.forEach(r => {
      const row = document.createElement('div');
      row.className = 'cancel-cleanup-row';
      row.innerHTML = `
        <span class="cancel-repo-name">${r.owner}/${r.name}</span>
        <div class="cancel-row-btns">
          <button type="button" class="btn-xs btn-delete-wrong-repo">🗑️ Xóa Repo nhầm</button>
          <a href="${r.htmlUrl}/settings#danger-zone" target="_blank" rel="noopener" class="btn-xs">Mở Settings ↗</a>
        </div>
      `;

      const delBtn = row.querySelector('.btn-delete-wrong-repo');
      delBtn.addEventListener('click', async () => {
        if (!confirm(`Bạn có chắc muốn XÓA VĨNH VIỄN repo "${r.owner}/${r.name}" trên GitHub không?`)) return;
        delBtn.disabled = true;
        delBtn.textContent = 'Đang xóa...';
        try {
          await client.deleteRepository(r.owner, r.name);
          delBtn.textContent = '✓ Đã xóa';
          row.classList.add('is-deleted');
          showToast(`Đã xóa repo nhầm "${r.name}" khỏi GitHub!`, 'success');
        } catch (delErr) {
          delBtn.disabled = false;
          delBtn.textContent = '🗑️ Xóa Repo nhầm';
          showToast(delErr.message, 'error');
          window.open(`${r.htmlUrl}/settings#danger-zone`, '_blank', 'noopener');
        }
      });

      list.appendChild(row);
    });

    progressCancelActions.appendChild(list);
  }

  if (btnCancelProcess) {
    btnCancelProcess.addEventListener('click', () => {
      if (!state.isProcessing || !state.abortController) return;
      state.isCancelled = true;
      btnCancelProcess.disabled = true;
      updateProgressBar(parseInt(progressPercent.textContent, 10) || 0, 'Đang hủy đẩy bài...');
      logProgress('Người dùng bấm Hủy — đang dừng ngay lập tức...', 'error');
      state.abortController.abort();
    });
  }

  btnStartProcess.addEventListener('click', async () => {
    if (state.isProcessing) return;

    if (!state.token) {
      showToast('Bạn chưa cấu hình GitHub Token!', 'error');
      openTokenModal();
      return;
    }

    saveStudentPreferences();

    if (state.currentMode === 'batch') {
      await processBatchSubmission();
    } else {
      await processSingleSubmission();
    }
  });

  // --- Chạy Xử Lý Nộp Hàng Loạt (Batch Mode) ---
  async function processBatchSubmission() {
    if (state.batchItems.length === 0) {
      showToast('Vui lòng chọn các file bài tập trước khi nộp hàng loạt!', 'error');
      return;
    }

    startUploadSession();
    submitBtnText.textContent = 'Đang tự động tạo các Repo & tải file...';
    progressContainer.classList.remove('hidden');
    progressLogs.innerHTML = '';
    resultSuccessCard.classList.add('hidden');
    setWorkflowStep(2);

    const total = state.batchItems.length;
    const completedLinks = [];
    const createdReposThisRun = [];

    try {
      updateProgressBar(5, 'Đang xác thực thông tin tài khoản GitHub...');
      logProgress(`Bắt đầu quy trình nộp hàng loạt ${total} bài tập...`);

      if (!state.user) {
        await client.verifyUser();
      }

      const visibility = document.querySelector('input[name="repo-visibility"]:checked').value;
      const isPrivate = visibility === 'private';

      for (let i = 0; i < total; i++) {
        client.checkAborted();
        const item = state.batchItems[i];
        item.repoName = sanitizeRepoSlug(item.repoName) || `Exercise_${i + 1}`;
        item.status = 'uploading';
        item.errorMessage = null;
        renderBatchTable();

        const currentPercent = Math.round(((i) / total) * 90) + 5;
        updateProgressBar(currentPercent, `Đang xử lý bài ${i + 1}/${total}: ${item.repoName}...`);
        logProgress(`[${i + 1}/${total}] Đang tạo Repository: ${state.user.login}/${item.repoName}`);

        try {
          // 1. Tạo Repo
          const repoDesc = inputRepoDesc.value.trim() || `Bài tập ${item.cleanName} môn ${inputSubjectName.value.trim() || 'IT206'}`;
          const isReadmeEnabled = Boolean(optGenerateReadme && optGenerateReadme.checked);
          const isGitignoreEnabled = Boolean(optGenerateGitignore && optGenerateGitignore.checked);
          const hasReadme = item.files.some(f => f.path.toLowerCase() === 'readme.md');

          const newRepo = await client.createRepository({
            name: item.repoName,
            description: repoDesc,
            isPrivate: isPrivate,
            autoInit: isReadmeEnabled && !hasReadme
          });
          createdReposThisRun.push({
            owner: state.user.login,
            name: newRepo.name,
            htmlUrl: newRepo.html_url
          });

          // 2. Upload tất cả file trong bài tập này
          const uploadFiles = item.files.map(f => ({
            path: f.path,
            file: f.file
          }));

          // Chỉ thêm README.md tự sinh nếu người dùng bật và trong bài chưa có file README.md
          if (isReadmeEnabled && !hasReadme) {
            uploadFiles.push({
              path: 'README.md',
              content: generateReadmeContent(item.repoName, newRepo.html_url, item.name)
            });
          }

          // Chỉ thêm .gitignore nếu người dùng bật và trong bài chưa có .gitignore
          const hasGitignore = uploadFiles.some(f => f.path.toLowerCase() === '.gitignore');
          if (isGitignoreEnabled && !hasGitignore) {
            uploadFiles.push({
              path: '.gitignore',
              content: generateGitignoreContent()
            });
          }

          const commitMsg = `Submit ${item.repoName} - ${inputStudentName.value.trim() || state.user.login}`;
          await client.uploadFilesCommit(
            state.user.login,
            item.repoName,
            uploadFiles,
            commitMsg,
            (prog) => {
              if (prog.step === 'blobs') {
                const subPct = currentPercent + Math.round((prog.current / prog.total) * (80 / total));
                updateProgressBar(subPct, `[${i + 1}/${total}] Đang đẩy tệp ${prog.current}/${prog.total}: ${prog.filename}`);
              }
            }
          );

          item.status = 'done';
          item.errorMessage = null;
          item.repoUrl = `${newRepo.html_url}.git`;
          completedLinks.push({
            name: item.repoName,
            gitUrl: `${newRepo.html_url}.git`,
            webUrl: newRepo.html_url
          });

          logProgress(`-> Hoàn tất [${i + 1}/${total}]: ${newRepo.html_url}.git`, 'success');

          // Lưu vào lịch sử
          saveToHistory({
            id: Date.now().toString() + '_' + i,
            repoName: item.repoName,
            repoUrl: `${newRepo.html_url}.git`,
            subject: inputSubjectName.value.trim() || 'IT206',
            assignment: item.cleanName,
            studentName: inputStudentName.value.trim(),
            studentId: inputStudentId.value.trim(),
            date: new Date().toLocaleString('vi-VN'),
            fileCount: uploadFiles.length
          });

        } catch (subErr) {
          if (isAbortError(subErr)) {
            item.status = 'pending';
            item.errorMessage = null;
            renderBatchTable();
            throw subErr;
          }
          item.status = 'error';
          item.errorMessage = subErr.message || 'Lỗi khi tạo repo hoặc tải file';
          logProgress(`Lỗi khi tạo ${item.repoName}: ${subErr.message}`, 'error');
        }

        renderBatchTable();
      }

      client.checkAborted();

      // Sắp xếp link theo thứ tự bài tự nhiên (Bai 1, Bai 2, ...)
      const sortedLinks = gsheetClient.sortLinksNaturally(completedLinks);

      // Hiển thị kết quả Batch Mode & bảng Google Sheet
      renderBatchResults(sortedLinks);
      populateGsheetResultPanel(sortedLinks);

      if (optAutoGsheet && optAutoGsheet.checked && sortedLinks.length > 0 && !state.isCancelled) {
        if (gsheetClient.isConfigured()) {
          updateProgressBar(95, 'Đang tự động tạo Google Sheet & mở quyền chia sẻ...');
          logProgress('Đang tự động tạo Google Sheet nộp bài cho nhóm trưởng...');
          const sheetRes = await triggerCreateGoogleSheet({ isAuto: true });
          if (sheetRes && sheetRes.url) {
            logProgress(`-> Đã tạo Google Sheet công khai: ${sheetRes.url}`, 'success');
          }
        } else {
          logProgress('Lưu ý: Chưa cấu hình Google Apps Script — hãy bấm nút "Google Sheets" góc trên để bật tự tạo Sheet 1 click.', 'info');
        }
      }

      updateProgressBar(100, `Hoàn tất toàn bộ ${sortedLinks.length}/${total} bài tập!`);
      logProgress(`Đã hoàn tất! Danh sách các link đã sẵn sàng bên dưới.`, 'success');

      showToast(`Đã tạo thành công ${sortedLinks.length} Repository và lấy đầy đủ link!`, 'success');

    } catch (err) {
      if (isAbortError(err)) {
        state.batchItems.forEach(it => {
          if (it.status === 'uploading') it.status = 'pending';
        });
        renderBatchTable();
        setWorkflowStep(1);
        updateProgressBar(0, '⏹️ Đã hủy đẩy bài!');
        logProgress('Đã dừng quá trình đẩy bài theo yêu cầu.', 'error');
        renderCancelledCleanupActions(createdReposThisRun);
        showToast('Đã hủy quá trình đẩy bài!', 'info');
      } else {
        console.error(err);
        logProgress(`Thất bại: ${err.message}`, 'error');
        showToast(`Lỗi: ${err.message}`, 'error');
      }
    } finally {
      endUploadSession();
      submitBtnText.textContent = 'Tạo Repo & Lấy Link Nộp Bài';
    }
  }

  function renderBatchResults(links) {
    resultSuccessCard.classList.remove('hidden');
    setWorkflowStep(3);
    singleResultBox.classList.add('hidden');
    batchResultsBox.classList.remove('hidden');
    batchLinksContainer.innerHTML = '';

    // Build plain links text (.git)
    const allGitLines = links.map(l => l.gitUrl).join('\n');

    // Render individual link rows with numbered badge, Open Repo & Copy buttons
    const openRepoIconSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>';
    links.forEach((l, idx) => {
      const row = document.createElement('div');
      row.className = 'batch-link-item';
      row.innerHTML = `
        <div class="batch-link-top">
          <div class="batch-link-title-wrap">
            <span class="batch-link-index">${idx + 1}</span>
            <span class="batch-link-name" title="${l.name}">${l.name}</span>
          </div>
          <div class="batch-link-actions">
            <a href="${l.webUrl}" target="_blank" rel="noopener" class="btn-xs btn-open-single-git" title="Mở Repo ${l.name} trên GitHub">
              <span>Mở Repo</span>${openRepoIconSvg}
            </a>
            <button type="button" class="btn-xs btn-copy-single-git" data-url="${l.gitUrl}">Copy</button>
          </div>
        </div>
        <a href="${l.webUrl}" target="_blank" rel="noopener" class="batch-link-url" title="${l.gitUrl}">${l.gitUrl}</a>
      `;

      const copyBtn = row.querySelector('.btn-copy-single-git');
      copyBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(l.gitUrl).then(() => {
          const orig = copyBtn.textContent;
          copyBtn.textContent = '✓ Đã copy';
          copyBtn.classList.add('is-copied');
          setTimeout(() => {
            copyBtn.textContent = orig;
            copyBtn.classList.remove('is-copied');
          }, 1400);
          showToast(`Đã sao chép link: ${l.name}`, 'success');
        });
      });

      batchLinksContainer.appendChild(row);
    });

    // Copy all .git links button
    btnCopyAllGitLinks.onclick = () => {
      navigator.clipboard.writeText(allGitLines).then(() => {
        showToast('Đã sao chép tất cả các link .git vào Clipboard!', 'success');
      });
    };

    resultSuccessCard.scrollIntoView({ behavior: 'smooth' });
  }

  // --- Chạy Xử Lý Nộp 1 Bài (Single Mode) ---
  async function processSingleSubmission() {
    let repoName = sanitizeRepoSlug(inputRepoName.value.trim());
    if (!repoName) {
      repoName = generateStandardRepoName();
    }
    inputRepoName.value = repoName;

    if (state.selectedFiles.length === 0) {
      const confirmContinue = confirm('Bạn chưa chọn tệp tin bài tập nào. Tạo repo trống có sẵn README?');
      if (!confirmContinue) return;
    }

    startUploadSession();
    submitBtnText.textContent = 'Đang xử lý tạo Repo & tải file...';
    progressContainer.classList.remove('hidden');
    progressLogs.innerHTML = '';
    resultSuccessCard.classList.add('hidden');
    setWorkflowStep(2);

    const createdReposThisRun = [];

    try {
      updateProgressBar(10, 'Đang xác thực thông tin tài khoản GitHub...');
      logProgress(`Bắt đầu xử lý cho sinh viên: ${inputStudentName.value.trim() || 'Ẩn danh'}`);

      if (!state.user) {
        await client.verifyUser();
      }

      const visibility = document.querySelector('input[name="repo-visibility"]:checked').value;
      const isPrivate = visibility === 'private';
      const repoDesc = inputRepoDesc.value.trim() || `Bài tập môn ${inputSubjectName.value.trim() || 'IT206'}`;
      const isReadmeEnabled = Boolean(optGenerateReadme && optGenerateReadme.checked);
      const isGitignoreEnabled = Boolean(optGenerateGitignore && optGenerateGitignore.checked);

      updateProgressBar(25, `Đang tạo repository "${repoName}" trên GitHub...`);
      logProgress(`Gọi API tạo Repository: ${state.user.login}/${repoName}`);

      const newRepo = await client.createRepository({
        name: repoName,
        description: repoDesc,
        isPrivate: isPrivate,
        autoInit: isReadmeEnabled
      });
      createdReposThisRun.push({
        owner: state.user.login,
        name: newRepo.name,
        htmlUrl: newRepo.html_url
      });

      logProgress(`Tạo Repository thành công: ${newRepo.html_url}`, 'success');
      updateProgressBar(40, 'Đang chuẩn bị file...');

      const uploadQueue = [...state.selectedFiles];

      if (isReadmeEnabled) {
        uploadQueue.push({
          path: 'README.md',
          content: generateReadmeContent(repoName, newRepo.html_url)
        });
      }

      if (isGitignoreEnabled) {
        uploadQueue.push({
          path: '.gitignore',
          content: generateGitignoreContent()
        });
      }

      if (uploadQueue.length > 0) {
        const commitMsg = `Submit ${repoName} - ${inputStudentName.value.trim() || state.user.login}`;
        await client.uploadFilesCommit(
          state.user.login,
          repoName,
          uploadQueue,
          commitMsg,
          (prog) => {
            if (prog.step === 'blobs') {
              updateProgressBar(prog.percent, `Đang đẩy tệp ${prog.current}/${prog.total}: ${prog.filename}`);
            } else if (prog.step === 'commit') {
              updateProgressBar(88, 'Đang tạo commit...');
            } else if (prog.step === 'push') {
              updateProgressBar(95, 'Đang cập nhật nhánh main...');
            }
          }
        );
      }

      updateProgressBar(100, 'Hoàn tất 100%!');
      logProgress('Tuyệt vời! Repository đã sẵn sàng!', 'success');

      // Hiển thị kết quả Single Mode
      resultSuccessCard.classList.remove('hidden');
      setWorkflowStep(3);
      singleResultBox.classList.remove('hidden');
      batchResultsBox.classList.add('hidden');

      const repoGitUrl = `${newRepo.html_url}.git`;
      finalRepoUrl.value = repoGitUrl;
      btnOpenRepo.href = newRepo.html_url;

      const subject = inputSubjectName.value.trim() || 'IT206';
      const studentName = inputStudentName.value.trim();
      const studentId = inputStudentId.value.trim();
      const now = new Date().toLocaleString('vi-VN');

      saveToHistory({
        id: Date.now().toString(),
        repoName: newRepo.name,
        repoUrl: repoGitUrl,
        subject: subject,
        assignment: repoName,
        studentName: studentName,
        studentId: studentId,
        date: now,
        fileCount: uploadQueue.length
      });

      const singleLinkList = [{
        name: repoName,
        gitUrl: repoGitUrl,
        webUrl: newRepo.html_url
      }];
      populateGsheetResultPanel(singleLinkList);

      if (optAutoGsheet && optAutoGsheet.checked && gsheetClient.isConfigured() && !state.isCancelled) {
        updateProgressBar(96, 'Đang tự động tạo Google Sheet & mở quyền chia sẻ...');
        logProgress('Đang tự động tạo Google Sheet nộp bài...');
        const sheetRes = await triggerCreateGoogleSheet({ isAuto: true });
        if (sheetRes && sheetRes.url) {
          logProgress(`-> Đã tạo Google Sheet công khai: ${sheetRes.url}`, 'success');
        }
        updateProgressBar(100, 'Hoàn tất 100%!');
      }

      resultSuccessCard.scrollIntoView({ behavior: 'smooth' });
      showToast('Đã nộp bài thành công!', 'success');

    } catch (err) {
      if (isAbortError(err)) {
        setWorkflowStep(1);
        updateProgressBar(0, '⏹️ Đã hủy đẩy bài!');
        logProgress('Đã dừng quá trình đẩy bài theo yêu cầu.', 'error');
        renderCancelledCleanupActions(createdReposThisRun);
        showToast('Đã hủy quá trình đẩy bài!', 'info');
      } else {
        console.error(err);
        logProgress(`Thất bại: ${err.message}`, 'error');
        showToast(`Lỗi: ${err.message}`, 'error');
      }
    } finally {
      endUploadSession();
      submitBtnText.textContent = 'Tạo Repo & Đẩy Bài Lên GitHub';
    }
  }

  // Copy Buttons
  btnCopyLink.addEventListener('click', () => {
    navigator.clipboard.writeText(finalRepoUrl.value).then(() => {
      showToast('Đã sao chép link GitHub vào Clipboard!', 'success');
    });
  });

  btnCopyCli.addEventListener('click', () => {
    navigator.clipboard.writeText(cliCommandsPreview.textContent).then(() => {
      showToast('Đã sao chép lệnh Git Terminal!', 'success');
    });
  });

  // --- History Management ---
  let currentHistoryFilter = 'all';
  const historyFilterBar = document.getElementById('history-filter-bar');
  const historyFilterPills = document.querySelectorAll('.history-filter-pill');

  historyFilterPills.forEach(pill => {
    pill.addEventListener('click', () => {
      const nextFilter = pill.dataset.filter || 'all';
      if (nextFilter === currentHistoryFilter) return;
      currentHistoryFilter = nextFilter;
      historyFilterPills.forEach(p => p.classList.toggle('active', p === pill));
      syncHistoryFilterGlider(false);
      renderHistory({ skipGliderSync: true });
    });
  });

  // --- Silky 120fps Momentum Wheel Scroll & Soft Edge Fades for History List ---
  let historyScrollTarget = 0;
  let historyScrollCurrent = 0;
  let historyScrollRaf = null;
  let historyScrollLastTs = 0;
  let isHistoryInertiaActive = false;

  function updateHistoryScrollFades() {
    if (!historyList) return;
    const maxScroll = Math.max(0, historyList.scrollHeight - historyList.clientHeight);
    if (maxScroll <= 2) {
      historyList.classList.remove('has-fade-top', 'has-fade-bottom');
      return;
    }
    historyList.classList.toggle('has-fade-top', historyList.scrollTop > 6);
    historyList.classList.toggle('has-fade-bottom', historyList.scrollTop < maxScroll - 6);
  }

  function stopHistoryInertia() {
    if (historyScrollRaf) {
      cancelAnimationFrame(historyScrollRaf);
      historyScrollRaf = null;
    }
    isHistoryInertiaActive = false;
  }

  if (historyList) {
    historyList.addEventListener('scroll', () => {
      if (!isHistoryInertiaActive) {
        historyScrollCurrent = historyList.scrollTop;
        historyScrollTarget = historyList.scrollTop;
      }
      updateHistoryScrollFades();
    }, { passive: true });

    historyList.addEventListener('wheel', (e) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      const maxScroll = historyList.scrollHeight - historyList.clientHeight;
      if (maxScroll <= 1) return;

      // Normalize delta across mouse wheel / line mode / page mode
      let delta = e.deltaY;
      if (e.deltaMode === 1) delta *= 32;
      else if (e.deltaMode === 2) delta *= historyList.clientHeight;

      const atTop = historyList.scrollTop <= 0 && historyScrollTarget <= 0 && delta < 0;
      const atBottom = historyList.scrollTop >= maxScroll - 1 && historyScrollTarget >= maxScroll - 1 && delta > 0;
      if (atTop || atBottom) return;

      e.preventDefault();

      if (!isHistoryInertiaActive) {
        historyScrollCurrent = historyList.scrollTop;
        historyScrollTarget = historyList.scrollTop;
      }

      historyScrollTarget = Math.max(0, Math.min(maxScroll, historyScrollTarget + delta * 0.92));

      if (!isHistoryInertiaActive) {
        isHistoryInertiaActive = true;
        historyScrollLastTs = performance.now();

        const step = (now) => {
          const dt = Math.min(0.05, Math.max(0.001, (now - historyScrollLastTs) / 1000));
          historyScrollLastTs = now;
          const ease = 1 - Math.exp(-15 * dt);
          const diff = historyScrollTarget - historyScrollCurrent;

          if (Math.abs(diff) < 0.35) {
            historyScrollCurrent = historyScrollTarget;
            historyList.scrollTop = historyScrollTarget;
            updateHistoryScrollFades();
            stopHistoryInertia();
            return;
          }

          historyScrollCurrent += diff * ease;
          historyList.scrollTop = historyScrollCurrent;
          updateHistoryScrollFades();
          historyScrollRaf = requestAnimationFrame(step);
        };

        historyScrollRaf = requestAnimationFrame(step);
      }
    }, { passive: false });
  }

  const historyTodayCountEl = document.getElementById('history-today-count');

  function isHistoryItemToday(item) {
    if (!item) return false;
    const now = new Date();
    const todayD = now.getDate();
    const todayM = now.getMonth() + 1;
    const todayY = now.getFullYear();

    // 1. Check explicit timestamp if present
    if (typeof item.timestamp === 'number' && !Number.isNaN(item.timestamp)) {
      const d = new Date(item.timestamp);
      return d.getDate() === todayD && (d.getMonth() + 1) === todayM && d.getFullYear() === todayY;
    }

    // 2. Parse Vietnamese date string (e.g. "20:17:37 10/12/2026" or "10/12/2026, 20:17")
    const dateStr = String(item.date || '');
    const m = dateStr.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) {
      return Number(m[1]) === todayD && Number(m[2]) === todayM && Number(m[3]) === todayY;
    }

    // 3. Fallback: parse epoch ms from item.id ("17969..." or "sheet_17969...")
    const idDigits = String(item.id || '').replace(/^sheet_/, '');
    if (/^\d{12,14}$/.test(idDigits)) {
      const d = new Date(Number(idDigits));
      return d.getDate() === todayD && (d.getMonth() + 1) === todayM && d.getFullYear() === todayY;
    }

    return false;
  }

  function saveToHistory(entry) {
    const stamped = { timestamp: Date.now(), ...entry };
    state.history.unshift(stamped);
    if (state.history.length > 50) state.history.pop();
    localStorage.setItem('gitsubmit_history', JSON.stringify(state.history));
    renderHistory();
  }

  function renderHistory({ skipGliderSync = false } = {}) {
    stopHistoryInertia();
    if (historyList) {
      historyList.scrollTop = 0;
      historyScrollCurrent = 0;
      historyScrollTarget = 0;
    }

    const count = state.history ? state.history.length : 0;
    if (historyCountPill) {
      historyCountPill.textContent = String(count);
      historyCountPill.classList.toggle('hidden', count === 0);
    }

    const todayTotalCount = (state.history || []).filter(isHistoryItemToday).length;
    if (historyTodayCountEl) {
      historyTodayCountEl.textContent = String(todayTotalCount);
      historyTodayCountEl.classList.toggle('hidden', todayTotalCount === 0);
    }

    if (historyFilterBar) {
      historyFilterBar.classList.toggle('hidden', count === 0);
      if (count > 0 && !skipGliderSync) {
        requestAnimationFrame(() => syncHistoryFilterGlider(true));
      }
    }

    if (!state.history || state.history.length === 0) {
      historyEmpty.classList.remove('hidden');
      historyList.classList.add('hidden');
      updateHistoryScrollFades();
      return;
    }

    const filtered = state.history.filter(item => {
      const isSheet = Boolean(item.sheetUrl);
      if (currentHistoryFilter === 'today') return isHistoryItemToday(item);
      if (currentHistoryFilter === 'sheet') return isSheet;
      if (currentHistoryFilter === 'git') return !isSheet;
      return true;
    });

    historyEmpty.classList.add('hidden');
    historyList.classList.remove('hidden');
    historyList.innerHTML = '';

    if (filtered.length === 0) {
      const emptyFilter = document.createElement('div');
      emptyFilter.className = 'history-empty-filter';
      if (currentHistoryFilter === 'today') {
        emptyFilter.textContent = 'Hôm nay bạn chưa nộp bài nào.';
      } else if (currentHistoryFilter === 'sheet') {
        emptyFilter.textContent = 'Chưa có Google Sheet nào trong lịch sử.';
      } else {
        emptyFilter.textContent = 'Chưa có Repository GitHub nào trong lịch sử.';
      }
      historyList.appendChild(emptyFilter);
      updateHistoryScrollFades();
      return;
    }

    const sheetIconSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2.5"></rect><line x1="3" y1="9" x2="21" y2="9"></line><line x1="3" y1="15" x2="21" y2="15"></line><line x1="9" y1="9" x2="9" y2="21"></line></svg>';
    const gitIconSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="18" r="3"></circle><circle cx="6" cy="6" r="3"></circle><path d="M13 6h3a2 2 0 0 1 2 2v7"></path><line x1="6" y1="9" x2="6" y2="21"></line></svg>';
    const clockIconSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="12" height="12"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>';
    const copyIconSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>';
    const checkIconSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
    const externalIconSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>';

    let animIdx = 0;

    function appendSectionDivider(label, itemCount, isTodaySection) {
      const divider = document.createElement('div');
      divider.className = `history-section-divider${isTodaySection ? ' is-today' : ''}`;
      divider.innerHTML = `
        <span class="history-section-label">${label}</span>
        <span class="history-section-line" aria-hidden="true"></span>
        <span class="history-section-count">${itemCount}</span>
      `;
      historyList.appendChild(divider);
    }

    function appendHistoryCard(item, isToday) {
      const card = document.createElement('div');
      const isSheetItem = Boolean(item.sheetUrl);
      card.className = `history-item ${isSheetItem ? 'history-item-sheet' : 'history-item-git'}`;
      if (animIdx < 7) {
        card.style.animationDelay = `${animIdx * 24}ms`;
      }
      animIdx++;

      const openHref = isSheetItem ? item.sheetUrl : item.repoUrl.replace('.git', '');
      const rawTitle = (item.repoName || item.assignment || '').replace(/^📊\s*/, '');
      const cleanTitle = isSheetItem ? rawTitle.replace(/^Google Sheet:\s*/i, '') : rawTitle;
      const compactDate = String(item.date || '').replace(/(\d{1,2}:\d{2}):\d{2}/, '$1');
      const timeOnlyMatch = compactDate.match(/(\d{1,2}:\d{2})/);
      const displayTime = isToday && timeOnlyMatch
        ? `Hôm nay • ${timeOnlyMatch[1]}`
        : compactDate;
      const copyBtnClass = isSheetItem ? 'btn-xs btn-history-copy history-sheet-btn' : 'btn-xs btn-history-copy';
      const openBtnClass = isSheetItem ? 'btn-history-open is-sheet' : 'btn-history-open is-git';
      const typeTagHtml = isSheetItem
        ? '<span class="history-kind-tag kind-sheet">Sheet</span>'
        : '';

      card.innerHTML = `
        <div class="history-item-left">
          <span class="history-type-badge ${isSheetItem ? 'type-sheet' : 'type-git'}">
            ${isSheetItem ? sheetIconSvg : gitIconSvg}
          </span>
          <div class="history-item-info">
            <div class="history-title-row">
              <span class="history-item-title" title="${rawTitle}">${cleanTitle}</span>
              ${typeTagHtml}
            </div>
            <div class="history-item-meta">
              <span class="history-meta-time">${clockIconSvg} ${displayTime}</span>
            </div>
          </div>
        </div>
        <div class="history-item-actions">
          <a href="${openHref}" target="_blank" rel="noopener" class="${openBtnClass}" title="${isSheetItem ? 'Mở Google Sheet' : 'Mở Repo trên GitHub'}" aria-label="${isSheetItem ? 'Mở Google Sheet' : 'Mở Repo trên GitHub'}">
            ${externalIconSvg}
          </a>
          <button type="button" class="${copyBtnClass}" data-url="${item.repoUrl}" title="${isSheetItem ? 'Copy Link Google Sheet' : 'Copy Link .git'}">
            ${copyIconSvg}<span>Copy</span>
          </button>
        </div>
      `;

      const copyBtn = card.querySelector('.btn-history-copy');
      copyBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(item.repoUrl).then(() => {
          copyBtn.innerHTML = `${checkIconSvg}<span>Đã copy</span>`;
          copyBtn.classList.add('is-copied');
          setTimeout(() => {
            copyBtn.innerHTML = `${copyIconSvg}<span>Copy</span>`;
            copyBtn.classList.remove('is-copied');
          }, 1400);
          showToast(isSheetItem ? 'Đã sao chép link Google Sheet!' : `Đã sao chép link ${cleanTitle}`, 'success');
        });
      });

      historyList.appendChild(card);
    }

    if (currentHistoryFilter === 'today') {
      appendSectionDivider('✨ Hôm nay đã nộp', filtered.length, true);
      filtered.forEach(item => appendHistoryCard(item, true));
    } else {
      const todayItems = filtered.filter(isHistoryItemToday);
      const olderItems = filtered.filter(item => !isHistoryItemToday(item));

      if (todayItems.length > 0) {
        appendSectionDivider('✨ Hôm nay', todayItems.length, true);
        todayItems.forEach(item => appendHistoryCard(item, true));
      }
      if (olderItems.length > 0) {
        appendSectionDivider('Lịch sử trước đó', olderItems.length, false);
        olderItems.forEach(item => appendHistoryCard(item, false));
      }
    }

    requestAnimationFrame(() => {
      updateHistoryScrollFades();
      if (!skipGliderSync) syncHistoryFilterGlider(true);
    });
  }

  btnClearHistory.addEventListener('click', () => {
    if (state.history.length === 0) return;
    if (confirm('Bạn có chắc muốn xóa lịch sử nộp bài?')) {
      state.history = [];
      localStorage.removeItem('gitsubmit_history');
      renderHistory();
      showToast('Đã làm sạch lịch sử', 'info');
    }
  });

  // Khởi động
  initLoad();
});
