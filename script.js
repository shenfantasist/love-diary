/**
 * 恋爱日记 — 日历引擎 + 查看/添加交互
 *
 * 格子三层结构（z-index 从底到顶）：
 *   0: cell-back-layer   — 背层（Background.png 静态填充）
 *   1: cell-middle-layer — 中层（结构保留，无文字/图片预览）
 *   2: cell-front-layer  — 前层（帧动画层，下半部分 70%）
 *   3: folder-tab        — 日期标签（紧凑型，不遮挡格子）
 *
 * 点击格子的行为：
 *   - 空格子 → 空状态面板，直接选择添加文字或图片
 *   - 有内容 → 查看面板（只读浏览），底部有低调的添加按钮
 *
 * PNG 帧动画：
 *   1. 图片放在 Tap-Frame/ 文件夹（Background / e-frame_1~7 / frame_1~7）
 *   2. 背层始终展示静态 Background.png
 *   3. 前层静止展示第 1 帧，点击播放 7 帧动画（半秒）→ 打开日记面板
 *   4. 有内容日期用 e-frame，无内容日期用 frame
 */

;(function () {
  'use strict';

  // ==================== DOM 引用 ====================
  const $ = (sel) => document.querySelector(sel);

  const calendarGrid      = $('#calendarGrid');
  const monthText         = $('#monthText');
  const yearText          = $('#yearText');
  const prevBtn           = $('#prevMonth');
  const nextBtn           = $('#nextMonth');
  const yearPickerOverlay  = $('#yearPickerOverlay');
  const yearPickerGrid     = $('#yearPickerGrid');
  const yearPickerClose    = $('#yearPickerClose');
  const monthPickerOverlay = $('#monthPickerOverlay');
  const monthPickerGrid    = $('#monthPickerGrid');
  const monthPickerClose   = $('#monthPickerClose');

  // 日记面板 — 绘本布局
  const diaryOverlay      = $('#diaryOverlay');
  const diaryDate         = $('#diaryDate');
  const diaryClose        = $('#diaryClose');

  // 绘本元素
  const bookStage         = $('#bookStage');
  const bookEmpty         = $('#bookEmpty');
  const bookSpreadWrap    = $('#bookSpreadWrap');
  const bookPageLeft      = $('#bookPageLeft');
  const bookPageRight     = $('#bookPageRight');
  const bookLeftHeader    = $('#bookLeftHeader');
  const bookLeftBody      = $('#bookLeftBody');
  const bookLeftNum       = $('#bookLeftNum');
  const bookRightHeader   = $('#bookRightHeader');
  const bookRightBody     = $('#bookRightBody');
  const bookRightNum      = $('#bookRightNum');
  const bookNavBar        = $('#bookNavBar');
  const bookPrevBtn       = $('#bookPrevBtn');
  const bookNextBtn       = $('#bookNextBtn');
  const bookNavInfo       = $('#bookNavInfo');

  // 底部栏
  const bookBottomEmpty   = $('#bookBottomEmpty');
  const bookBottomView    = $('#bookBottomView');
  const bookBottomEdit    = $('#bookBottomEdit');

  // 按钮
  const bookNewStoryBtn   = $('#bookNewStoryBtn');
  const bookEditBtn       = $('#bookEditBtn');
  const bookAddTextBtn    = $('#bookAddTextBtn');
  const bookAddImageBtn   = $('#bookAddImageBtn');
  const bookSaveBtn       = $('#bookSaveBtn');
  const bookCancelBtn     = $('#bookCancelBtn');

  // ==================== 状态 ====================
  const today = new Date();
  let currentYear  = today.getFullYear();
  let currentMonth = today.getMonth() + 1;

  // 日记面板状态
  let activeDateStr   = null;
  let activePages     = null;    // 原始页面数组（查看模式）
  let editPages       = null;    // 编辑中的页面数组
  let panelMode       = null;    // 'empty' | 'view' | 'edit'
  let currentSpread   = 0;       // 当前跨页索引（0 = 第 1-2 页）

  // ==================== 帧动画配置 ====================
  // 图片放在 Tap-Frame/ 文件夹中
  //   Background.png  — 背层静态背景（始终展示，不参与动画）
  //   e-frame_1~7.png — 有内容日期的前层帧（静止展示第 1 帧，点击播放 1→7）
  //   frame_1~7.png — 无内容日期的前层帧（静止展示第 1 帧，点击播放 1→7）
  var FRAME_CONFIG = {
    background: 'Tap-Frame/Background.png',   // 背层静态图
    eFrame: [  // 有内容 — 前层 7 帧
      'Tap-Frame/e-frame_1.png',
      'Tap-Frame/e-frame_2.png',
      'Tap-Frame/e-frame_3.png',
      'Tap-Frame/e-frame_4.png',
      'Tap-Frame/e-frame_5.png',
      'Tap-Frame/e-frame_6.png',
      'Tap-Frame/e-frame_7.png',
    ],
    frame: [   // 无内容 — 前层 7 帧
      'Tap-Frame/frame_1.png',
      'Tap-Frame/frame_2.png',
      'Tap-Frame/frame_3.png',
      'Tap-Frame/frame_4.png',
      'Tap-Frame/frame_5.png',
      'Tap-Frame/frame_6.png',
      'Tap-Frame/frame_7.png',
    ],
    totalDuration: 500,  // 动画总时长（半秒），7 帧均匀分配
  };

  /** 预加载帧图片，返回 Image 对象数组 */
  var preloadedFrames = {
    background: null,  // 单张 Image
    eFrame: [],        // Image[]
    frame: [],         // Image[]
  };

  function preloadFrame(url) {
    var img = new Image();
    img.src = url;
    return img;
  }

  /**
   * 在容器内播放帧序列动画
   * @param {HTMLElement} container  - 前层容器
   * @param {HTMLElement} staticImg  - 静止态展示的 <img>（动画期间隐藏）
   * @param {Image[]}     frames     - 预加载的 Image 对象数组
   * @param {number}      durationMs - 动画总时长
   */
  function playFrameSequence(container, staticImg, frames, durationMs) {
    return new Promise(function (resolve) {
      if (!frames || frames.length === 0) { resolve(); return; }
      if (container._animating) { resolve(); return; }
      container._animating = true;

      // 隐藏静止帧，显示动画层
      if (staticImg) staticImg.style.visibility = 'hidden';

      var frameDuration = durationMs / frames.length;
      var idx = 0;

      var animImg = document.createElement('img');
      animImg.className = 'frame-anim-img';
      animImg.src = frames[0].src;
      container.appendChild(animImg);

      var timer = setInterval(function () {
        idx++;
        if (idx >= frames.length) {
          clearInterval(timer);
          if (animImg.parentNode) animImg.parentNode.removeChild(animImg);
          if (staticImg) staticImg.style.visibility = '';
          container._animating = false;
          resolve();
        } else {
          animImg.src = frames[idx].src;
        }
      }, frameDuration);
    });
  }

  // ==================== 工具函数 ====================

  function fmtDate(y, m, d) {
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  function daysInMonth(y, m) {
    return new Date(y, m, 0).getDate();
  }

  function firstDayOfWeek(y, m) {
    var d = new Date(y, m - 1, 1).getDay();
    return d === 0 ? 6 : d - 1;
  }

  /**
   * 图片压缩 — 限制最大宽度 800px，JPEG quality 0.7
   */
  function compressImage(file) {
    return new Promise(function (resolve, reject) {
      if (!file.type.startsWith('image/')) {
        reject(new Error('请选择图片文件'));
        return;
      }
      var reader = new FileReader();
      reader.onload = function (e) {
        var img = new Image();
        img.onload = function () {
          var canvas = document.createElement('canvas');
          var maxW = 800;
          var w = img.width;
          var h = img.height;
          if (w > maxW) {
            h = Math.round(h * maxW / w);
            w = maxW;
          }
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.7));
        };
        img.onerror = function () { reject(new Error('图片加载失败')); };
        img.src = e.target.result;
      };
      reader.onerror = function () { reject(new Error('文件读取失败')); };
      reader.readAsDataURL(file);
    });
  }

  /**
   * 创建安全图片 — 加载成功才显示，失败替换为占位
   */
  function createSafeImage(src, opts) {
    opts = opts || {};
    var className = opts.className || '';
    var wrapperClass = opts.wrapperClass || '';
    var fallbackText = opts.fallbackText || '📷';
    var fallbackClass = opts.fallbackClass || 'img-placeholder';

    var wrapper = document.createElement('div');
    if (wrapperClass) wrapper.className = wrapperClass;
    var img = document.createElement('img');
    img.className = className;
    img.alt = '';
    img.loading = 'lazy';
    img.style.display = 'none';

    img.onload = function () { img.style.display = ''; };
    img.onerror = function () {
      var ph = document.createElement('div');
      ph.className = fallbackClass;
      ph.textContent = fallbackText;
      wrapper.replaceChild(ph, img);
    };

    img.src = src;
    wrapper.appendChild(img);
    return wrapper;
  }

  // ==================== 日历渲染 ====================

  function renderCalendar(year, month) {
    monthText.textContent = month + '月';
    yearText.textContent = year;
    calendarGrid.innerHTML = '';

    var totalDays = daysInMonth(year, month);
    var startDow = firstDayOfWeek(year, month);

    var prevYear = month === 1 ? year - 1 : year;
    var prevM = month === 1 ? 12 : month - 1;
    var prevMonthTotal = daysInMonth(prevYear, prevM);

    var cells = [];

    for (var i = startDow - 1; i >= 0; i--) {
      cells.push({ day: prevMonthTotal - i, month: prevM, year: prevYear, isOtherMonth: true });
    }

    for (var d = 1; d <= totalDays; d++) {
      cells.push({ day: d, month: month, year: year, isOtherMonth: false });
    }

    var remaining = 42 - cells.length;
    var nextYear = month === 12 ? year + 1 : year;
    var nextM = month === 12 ? 1 : month + 1;
    for (var dd = 1; dd <= remaining; dd++) {
      cells.push({ day: dd, month: nextM, year: nextYear, isOtherMonth: true });
    }

    cells.forEach(function (cell) {
      var dateStr = fmtDate(cell.year, cell.month, cell.day);
      var isToday = dateStr === fmtDate(today.getFullYear(), today.getMonth() + 1, today.getDate());
      var hasContent = typeof hasDiary === 'function' && hasDiary(dateStr);

      var el = buildFolderCell(cell.day, dateStr, {
        isOtherMonth: cell.isOtherMonth,
        isToday: isToday,
        hasContent: hasContent,
      });

      calendarGrid.appendChild(el);
    });
  }

  /**
   * 构建单个文件夹格子 DOM — 三层结构（帧动画就绪）
   *
   * 背层：Background.png 完整填充格子，静态常驻
   * 中层：保留结构，不显示文字/图片预览
   * 前层：占据下半部分（~70%），静止展示第 1 帧
   *       点击 → 7 帧动画（半秒）→ 打开面板
   *       hasContent → e-frame，无内容 → frame
   */
  function buildFolderCell(dayNum, dateStr, opts) {
    var isOtherMonth = opts.isOtherMonth;
    var isToday = opts.isToday;
    var hasContent = opts.hasContent;

    var cell = document.createElement('div');
    cell.className = 'folder-cell';
    if (isOtherMonth) cell.classList.add('other-month');
    if (isToday)       cell.classList.add('today');
    if (hasContent)    cell.classList.add('has-diary');

    // =====================================================
    // 背层 — 静态背景图（始终展示）
    // =====================================================
    var backLayer = document.createElement('div');
    backLayer.className = 'cell-back-layer';
    if (preloadedFrames.background) {
      var backImg = document.createElement('img');
      backImg.className = 'cell-back-bg-img';
      backImg.src = preloadedFrames.background.src;
      backImg.draggable = false;
      backLayer.appendChild(backImg);
    }
    // 保留 CSS 背景色作为图片未加载时的 fallback
    var backBg = document.createElement('div');
    backBg.className = 'cell-back-bg';
    backLayer.appendChild(backBg);

    // =====================================================
    // 中层 — 保留结构但不再显示文字/图片预览
    // =====================================================
    var middleLayer = document.createElement('div');
    middleLayer.className = 'cell-middle-layer';

    // =====================================================
    // 前层 — 静止展示第 1 帧，点击播放 7 帧动画
    //   hasContent → eFrame，无内容 → frame
    // =====================================================
    var frontLayer = document.createElement('div');
    frontLayer.className = 'cell-front-layer';
    // 保留 CSS 渐变作为 fallback
    var frontBg = document.createElement('div');
    frontBg.className = 'cell-front-bg';
    frontLayer.appendChild(frontBg);

    // 选择帧集：有内容用 eFrame，无内容用 frame
    var frameSet = hasContent ? preloadedFrames.eFrame : preloadedFrames.frame;
    var staticFrontImg = null;
    if (frameSet && frameSet.length > 0) {
      staticFrontImg = document.createElement('img');
      staticFrontImg.className = 'frame-static-img';
      staticFrontImg.src = frameSet[0].src;
      staticFrontImg.draggable = false;
      frontLayer.appendChild(staticFrontImg);
    }

    // ---- 日期标签 ----
    var tab = document.createElement('div');
    tab.className = 'folder-tab';
    var numSpan = document.createElement('span');
    numSpan.className = 'day-num';
    numSpan.textContent = dayNum;
    tab.appendChild(numSpan);

    // 组装（z-index 从底到顶）
    cell.appendChild(backLayer);
    cell.appendChild(middleLayer);
    cell.appendChild(frontLayer);
    cell.appendChild(tab);

    // 点击 → 播放前层帧动画 → 打开日记面板
    if (!isOtherMonth) {
      cell.addEventListener('click', function () {
        if (cell._animating) return;
        cell._animating = true;

        playFrameSequence(
          frontLayer,
          staticFrontImg,
          frameSet,
          FRAME_CONFIG.totalDuration
        ).then(function () {
          cell._animating = false;
          openDiaryPanel(dateStr);
        });
      });
    }

    return cell;
  }

  // ==================== 日记面板 — 绘本模式 ====================

  /**
   * 打开日记面板
   * - 无内容 → 空状态（显示「新的故事」按钮）
   * - 有内容 → 查看模式（绘本跨页 + 「编辑」按钮）
   */
  function openDiaryPanel(dateStr) {
    activeDateStr = dateStr;
    var pages = typeof getPages === 'function' ? getPages(dateStr) : null;
    activePages = pages ? pages.slice() : [];
    currentSpread = 0;

    var parts = dateStr.split('-');
    diaryDate.textContent = parts[0] + '年' + parseInt(parts[1]) + '月' + parseInt(parts[2]) + '日';

    if (activePages.length > 0) {
      switchToViewMode();
    } else {
      switchToEmptyMode();
    }

    diaryOverlay.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeDiaryPanel() {
    diaryOverlay.classList.remove('active');
    document.body.style.overflow = '';
    activeDateStr = null;
    activePages = null;
    editPages = null;
    panelMode = null;
    currentSpread = 0;
  }

  // ---- 模式切换 ----

  /** 空状态 */
  function switchToEmptyMode() {
    panelMode = 'empty';
    editPages = null;
    bookEmpty.style.display = '';
    bookSpreadWrap.style.display = 'none';
    bookNavBar.style.display = 'none';
    bookBottomEmpty.style.display = '';
    bookBottomView.style.display = 'none';
    bookBottomEdit.style.display = 'none';
  }

  /** 查看模式 — 绘本跨页只读 */
  function switchToViewMode() {
    panelMode = 'view';
    editPages = null;
    bookEmpty.style.display = 'none';
    bookSpreadWrap.style.display = '';
    bookNavBar.style.display = '';
    bookBottomEmpty.style.display = 'none';
    bookBottomView.style.display = '';
    bookBottomEdit.style.display = 'none';
    renderBookSpread();
  }

  /** 编辑模式 — 每页可编辑 */
  function switchToEditMode() {
    panelMode = 'edit';
    // 深拷贝当前页面数据用于编辑
    editPages = (activePages || []).map(function (p) {
      var copy = { type: p.type };
      if (p.type === 'text') { copy.title = p.title || ''; copy.body = p.body || ''; }
      if (p.type === 'image') { copy.src = p.src || ''; }
      return copy;
    });
    // 确保至少有一页
    if (editPages.length === 0) {
      editPages = [{ type: 'text', title: '', body: '' }];
    }
    currentSpread = 0;
    bookEmpty.style.display = 'none';
    bookSpreadWrap.style.display = '';
    bookNavBar.style.display = '';
    bookBottomEmpty.style.display = 'none';
    bookBottomView.style.display = 'none';
    bookBottomEdit.style.display = '';
    renderBookSpread();
  }

  // ---- 绘本渲染 ----

  /** 获取总跨页数 */
  function totalSpreads() {
    var pages = panelMode === 'edit' ? (editPages || []) : (activePages || []);
    return Math.max(1, Math.ceil(pages.length / 2));
  }

  /** 预加载指定跨页的图片（翻页不卡顿） */
  function preloadSpreadImages(spreadIdx) {
    if (spreadIdx < 0 || spreadIdx >= totalSpreads()) return;
    // 编辑模式下不预加载（数据在变化）
    if (panelMode === 'edit') return;
    var spread = getSpreadPages(spreadIdx);
    [spread[0], spread[1]].forEach(function (page) {
      if (page.data && page.data.type === 'image' && page.data.src) {
        (new Image()).src = page.data.src;
      }
    });
  }

  /** 获取指定跨页索引的 [左页数据, 右页数据] */
  function getSpreadPages(spreadIdx) {
    var pages = panelMode === 'edit' ? (editPages || []) : (activePages || []);
    var leftIdx = spreadIdx * 2;
    var rightIdx = leftIdx + 1;
    return [
      leftIdx < pages.length ? { data: pages[leftIdx], num: leftIdx + 1 } : { data: null, num: null },
      rightIdx < pages.length ? { data: pages[rightIdx], num: rightIdx + 1 } : { data: null, num: null },
    ];
  }

  /** 渲染整个跨页 */
  function renderBookSpread() {
    var spread = getSpreadPages(currentSpread);
    var isEditing = panelMode === 'edit';

    renderSinglePage(bookPageLeft, bookLeftHeader, bookLeftBody, bookLeftNum, spread[0], isEditing);
    renderSinglePage(bookPageRight, bookRightHeader, bookRightBody, bookRightNum, spread[1], isEditing);

    updateNavButtons();

    // 预加载相邻跨页的图片
    preloadSpreadImages(currentSpread - 1);
    preloadSpreadImages(currentSpread + 1);
  }

  /** 渲染单个页面 */
  function renderSinglePage(pageEl, headerEl, bodyEl, numEl, pageInfo, isEditing) {
    var data = pageInfo.data;
    var num = pageInfo.num;

    // 重置
    pageEl.classList.remove('editing');
    headerEl.innerHTML = '';
    bodyEl.innerHTML = '';
    numEl.textContent = '';

    if (!data) {
      // 空白页
      pageEl.style.visibility = 'hidden';
      return;
    }
    pageEl.style.visibility = '';

    // 页码
    numEl.textContent = num;

    if (isEditing) {
      pageEl.classList.add('editing');
      renderPageEditable(pageEl, headerEl, bodyEl, data, num);
    } else {
      renderPageReadOnly(headerEl, bodyEl, data);
    }
  }

  /** 查看模式 — 只读渲染 */
  function renderPageReadOnly(headerEl, bodyEl, data) {
    if (data.type === 'text') {
      // 题头
      if (data.title) {
        headerEl.textContent = data.title;
      }
      // 正文
      bodyEl.textContent = data.body || '';
    } else if (data.type === 'image') {
      // 题头为空（图片页无题头）
      headerEl.textContent = '';
      if (data.src) {
        var img = document.createElement('img');
        img.className = 'book-page-image';
        img.src = data.src;
        img.alt = '';
        img.loading = 'lazy';
        img.onerror = function () {
          var ph = document.createElement('div');
          ph.className = 'book-page-image-placeholder';
          ph.textContent = '📷 图片加载失败';
          bodyEl.innerHTML = '';
          bodyEl.appendChild(ph);
        };
        bodyEl.appendChild(img);
      } else {
        var ph = document.createElement('div');
        ph.className = 'book-page-image-placeholder';
        ph.textContent = '📷';
        bodyEl.appendChild(ph);
      }
    }
  }

  /** 编辑模式 — 可编辑渲染 */
  function renderPageEditable(pageEl, headerEl, bodyEl, data, pageNum) {
    var pageIndex = pageNum - 1; // 0-indexed

    if (data.type === 'text') {
      // 题头输入框
      var titleInput = document.createElement('input');
      titleInput.className = 'book-page-header-input';
      titleInput.type = 'text';
      titleInput.placeholder = '题头（可选）';
      titleInput.value = data.title || '';
      titleInput.addEventListener('input', function () {
        if (editPages[pageIndex]) editPages[pageIndex].title = titleInput.value;
      });
      headerEl.appendChild(titleInput);

      // 正文输入框
      var bodyTextarea = document.createElement('textarea');
      bodyTextarea.className = 'book-page-body-textarea';
      bodyTextarea.placeholder = '写点什么…';
      bodyTextarea.value = data.body || '';
      bodyTextarea.addEventListener('input', function () {
        if (editPages[pageIndex]) editPages[pageIndex].body = bodyTextarea.value;
      });
      bodyEl.appendChild(bodyTextarea);

      // 删除此页按钮
      var delBtn = document.createElement('button');
      delBtn.className = 'book-page-delete-btn';
      delBtn.textContent = '🗑 删';
      delBtn.title = '删除此页';
      delBtn.addEventListener('click', function () {
        if (!confirm('删除第 ' + pageNum + ' 页？')) return;
        editPages.splice(pageIndex, 1);
        if (editPages.length === 0) {
          editPages = [{ type: 'text', title: '', body: '' }];
        }
        if (currentSpread > 0 && currentSpread >= totalSpreads()) {
          currentSpread = totalSpreads() - 1;
        }
        renderBookSpread();
      });
      bodyEl.appendChild(delBtn);

    } else if (data.type === 'image') {
      // 图片页编辑
      headerEl.textContent = ''; // 图片页无题头

      var imgWrap = document.createElement('div');
      imgWrap.className = 'book-page-image-wrap';

      // 图片 URL 输入
      var urlInput = document.createElement('input');
      urlInput.className = 'book-page-image-url-input';
      urlInput.type = 'text';
      urlInput.placeholder = '图片链接（如 images/xxx.jpg）';
      urlInput.value = (data.src && !data.src.startsWith('data:')) ? data.src : (data.src ? '[本地图片]' : '');
      urlInput.addEventListener('input', function () {
        editPages[pageIndex].src = urlInput.value.trim();
      });
      imgWrap.appendChild(urlInput);

      // 文件选择按钮
      var fileRow = document.createElement('div');
      fileRow.style.display = 'flex';
      fileRow.style.gap = '8px';
      fileRow.style.alignItems = 'center';

      var fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = 'image/*';
      fileInput.style.display = 'none';

      var fileBtn = document.createElement('button');
      fileBtn.className = 'book-page-delete-btn';
      fileBtn.textContent = '📁 选文件';
      fileBtn.style.borderColor = 'var(--folder-mid)';
      fileBtn.style.color = 'var(--text-secondary)';
      fileBtn.addEventListener('click', function () { fileInput.click(); });

      fileInput.addEventListener('change', function () {
        if (!fileInput.files[0]) return;
        fileBtn.textContent = '⏳ 压缩中…';
        fileBtn.disabled = true;
        compressImage(fileInput.files[0]).then(function (dataUrl) {
          editPages[pageIndex].src = dataUrl;
          urlInput.value = '[本地图片]';
          fileBtn.textContent = '📁 重选';
          fileBtn.disabled = false;
          fileInput.value = '';
        }).catch(function (err) {
          alert('图片处理失败：' + err.message);
          fileBtn.textContent = '📁 选文件';
          fileBtn.disabled = false;
          fileInput.value = '';
        });
      });

      fileRow.appendChild(fileBtn);
      fileRow.appendChild(fileInput);
      imgWrap.appendChild(fileRow);

      // 当前图片预览
      if (data.src) {
        var preview = document.createElement('img');
        preview.className = 'book-page-image';
        preview.src = data.src;
        preview.alt = '';
        preview.style.flex = '1';
        preview.style.minHeight = '80px';
        preview.style.objectFit = 'contain';
        preview.onerror = function () { preview.style.display = 'none'; };
        imgWrap.appendChild(preview);
      }

      bodyEl.appendChild(imgWrap);

      // 删除此页按钮
      var delBtn = document.createElement('button');
      delBtn.className = 'book-page-delete-btn';
      delBtn.textContent = '🗑 删';
      delBtn.title = '删除此页';
      delBtn.style.marginTop = '6px';
      delBtn.addEventListener('click', function () {
        if (!confirm('删除第 ' + pageNum + ' 页？')) return;
        editPages.splice(pageIndex, 1);
        if (editPages.length === 0) {
          editPages = [{ type: 'text', title: '', body: '' }];
        }
        if (currentSpread > 0 && currentSpread >= totalSpreads()) {
          currentSpread = totalSpreads() - 1;
        }
        renderBookSpread();
      });
      bodyEl.appendChild(delBtn);
    }
  }

  /** 更新导航按钮状态 */
  function updateNavButtons() {
    var total = totalSpreads();
    bookNavInfo.textContent = (currentSpread + 1) + ' / ' + total;
    bookPrevBtn.disabled = currentSpread <= 0;
    bookNextBtn.disabled = currentSpread >= total - 1;
  }

  /** 翻页 */
  function navigateSpread(delta) {
    var total = totalSpreads();
    var newIdx = currentSpread + delta;
    if (newIdx < 0 || newIdx >= total) return;
    currentSpread = newIdx;
    renderBookSpread();
  }

  // ---- 编辑操作 ----

  /** 在编辑模式中添加文字页 */
  function addTextPage() {
    if (panelMode !== 'edit') return;
    editPages.push({ type: 'text', title: '', body: '' });
    // 翻到新页所在跨页
    currentSpread = totalSpreads() - 1;
    renderBookSpread();
  }

  /** 在编辑模式中添加图片页 */
  function addImagePage() {
    if (panelMode !== 'edit') return;
    editPages.push({ type: 'image', src: '' });
    currentSpread = totalSpreads() - 1;
    renderBookSpread();
  }

  /** 收集编辑后的页面，过滤空页 */
  function collectEditedPages() {
    if (!editPages) return [];
    return editPages.filter(function (p) {
      if (p.type === 'text') {
        return (p.title || '').trim() || (p.body || '').trim();
      }
      if (p.type === 'image') {
        return !!(p.src && p.src.trim());
      }
      return false;
    }).map(function (p) {
      var clean = { type: p.type };
      if (p.type === 'text') { clean.title = (p.title || '').trim(); clean.body = (p.body || '').trim(); }
      if (p.type === 'image') { clean.src = (p.src || '').trim(); }
      return clean;
    });
  }

  /** 保存编辑 */
  function saveBook() {
    if (!activeDateStr || panelMode !== 'edit') return;

    var pages = collectEditedPages();

    // 验证：至少有一页非空
    if (pages.length === 0) {
      // 删除该日期
      if (typeof removeDate === 'function') {
        removeDate(activeDateStr);
      }
      activePages = [];
      renderCalendar(currentYear, currentMonth);
      closeDiaryPanel();
      return;
    }

    // 持久化
    if (typeof savePages === 'function') {
      savePages(activeDateStr, pages);
    }

    // 更新本地状态并回到查看模式
    activePages = pages;
    switchToViewMode();
    renderCalendar(currentYear, currentMonth);
  }

  /** 取消编辑 */
  function cancelEdit() {
    if (activePages && activePages.length > 0) {
      switchToViewMode();
    } else {
      switchToEmptyMode();
    }
  }

  /** 从空状态开始「新的故事」→ 直接进入编辑模式（带一个空文字页） */
  function startNewStory() {
    activePages = [];
    editPages = [{ type: 'text', title: '', body: '' }];
    panelMode = 'edit';
    currentSpread = 0;
    bookEmpty.style.display = 'none';
    bookSpreadWrap.style.display = '';
    bookNavBar.style.display = '';
    bookBottomEmpty.style.display = 'none';
    bookBottomView.style.display = 'none';
    bookBottomEdit.style.display = '';
    renderBookSpread();
  }

  /** HTML 转义 */
  function escHtml(str) {
    var div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }

  // ==================== 年份选择器 ====================

  function showYearPicker() {
    yearPickerGrid.innerHTML = '';
    for (var y = 2006; y <= 2026; y++) {
      var btn = document.createElement('button');
      btn.className = 'year-option';
      if (y === currentYear) btn.classList.add('active');
      btn.textContent = y;
      btn.addEventListener('click', (function (year) {
        return function () {
          currentYear = year;
          renderCalendar(currentYear, currentMonth);
          hideYearPicker();
        };
      })(y));
      yearPickerGrid.appendChild(btn);
    }
    yearPickerOverlay.classList.add('active');
  }

  function hideYearPicker() {
    yearPickerOverlay.classList.remove('active');
  }

  // ---- 月份选择器 ----

  function showMonthPicker() {
    monthPickerGrid.innerHTML = '';
    var monthNames = ['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月'];
    for (var m = 0; m < 12; m++) {
      var btn = document.createElement('button');
      btn.className = 'month-option';
      if (m + 1 === currentMonth) btn.classList.add('active');
      btn.textContent = monthNames[m];
      btn.addEventListener('click', (function (month) {
        return function () {
          currentMonth = month;
          renderCalendar(currentYear, currentMonth);
          hideMonthPicker();
        };
      })(m + 1));
      monthPickerGrid.appendChild(btn);
    }
    monthPickerOverlay.classList.add('active');
  }

  function hideMonthPicker() {
    monthPickerOverlay.classList.remove('active');
  }

  // ==================== 事件绑定 ====================

  // 月份切换
  prevBtn.addEventListener('click', function () {
    if (currentMonth === 1) {
      currentMonth = 12;
      currentYear--;
    } else {
      currentMonth--;
    }
    renderCalendar(currentYear, currentMonth);
  });

  nextBtn.addEventListener('click', function () {
    if (currentMonth === 12) {
      currentMonth = 1;
      currentYear++;
    } else {
      currentMonth++;
    }
    renderCalendar(currentYear, currentMonth);
  });

  // 年份选择器
  yearText.addEventListener('click', showYearPicker);
  yearPickerClose.addEventListener('click', hideYearPicker);
  yearPickerOverlay.addEventListener('click', function (e) {
    if (e.target === yearPickerOverlay) hideYearPicker();
  });

  // 月份选择器
  monthText.addEventListener('click', showMonthPicker);
  monthPickerClose.addEventListener('click', hideMonthPicker);
  monthPickerOverlay.addEventListener('click', function (e) {
    if (e.target === monthPickerOverlay) hideMonthPicker();
  });

  // 日记面板 — 关闭
  diaryClose.addEventListener('click', closeDiaryPanel);
  diaryOverlay.addEventListener('click', function (e) {
    if (e.target === diaryOverlay) closeDiaryPanel();
  });

  // 绘本导航 — 翻页
  bookPrevBtn.addEventListener('click', function () { navigateSpread(-1); });
  bookNextBtn.addEventListener('click', function () { navigateSpread(1); });

  // 空状态 → 「新的故事」
  bookNewStoryBtn.addEventListener('click', function () {
    startNewStory();
  });

  // 查看模式 → 「编辑」
  bookEditBtn.addEventListener('click', function () {
    switchToEditMode();
  });

  // 编辑模式 → 添加页面
  bookAddTextBtn.addEventListener('click', addTextPage);
  bookAddImageBtn.addEventListener('click', addImagePage);

  // 编辑模式 → 保存 / 取消
  bookSaveBtn.addEventListener('click', saveBook);
  bookCancelBtn.addEventListener('click', cancelEdit);

  // 键盘
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (diaryOverlay.classList.contains('active')) {
        if (panelMode === 'edit') {
          cancelEdit();
        } else {
          closeDiaryPanel();
        }
      } else if (yearPickerOverlay.classList.contains('active')) {
        hideYearPicker();
      } else if (monthPickerOverlay.classList.contains('active')) {
        hideMonthPicker();
      }
    }
    // Ctrl+Enter 保存（在编辑模式下）
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && diaryOverlay.classList.contains('active')) {
      if (panelMode === 'edit') {
        e.preventDefault();
        saveBook();
      }
    }
    // 左右箭头翻页（在绘本查看/编辑模式下）
    if (diaryOverlay.classList.contains('active') && (panelMode === 'view' || panelMode === 'edit')) {
      if (e.key === 'ArrowLeft' && !e.target.closest('input, textarea')) {
        navigateSpread(-1);
      } else if (e.key === 'ArrowRight' && !e.target.closest('input, textarea')) {
        navigateSpread(1);
      }
    }
    // 左右箭头切换月份（无弹窗时）
    if (!diaryOverlay.classList.contains('active') && !yearPickerOverlay.classList.contains('active')) {
      if (e.key === 'ArrowLeft') prevBtn.click();
      else if (e.key === 'ArrowRight') nextBtn.click();
    }
  });

  // 触摸滑动（左右滑切换月份）
  var touchStartX = 0;
  calendarGrid.addEventListener('touchstart', function (e) {
    touchStartX = e.touches[0].clientX;
  }, { passive: true });
  calendarGrid.addEventListener('touchend', function (e) {
    var diff = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(diff) > 60) {
      if (diff > 0) prevBtn.click();
      else nextBtn.click();
    }
  });

  // ==================== 帧动画预加载 ====================
  var loadPromises = [];

  // 背层静态图
  if (FRAME_CONFIG.background) {
    preloadedFrames.background = preloadFrame(FRAME_CONFIG.background);
    loadPromises.push(new Promise(function (resolve) {
      var img = preloadedFrames.background;
      if (img.complete) { resolve(); return; }
      img.onload = resolve;
      img.onerror = resolve;
    }));
  }

  // eFrame（有内容前层帧）
  if (FRAME_CONFIG.eFrame && FRAME_CONFIG.eFrame.length > 0) {
    preloadedFrames.eFrame = FRAME_CONFIG.eFrame.map(function (url) {
      return preloadFrame(url);
    });
    loadPromises.push(Promise.all(
      preloadedFrames.eFrame.map(function (img) {
        return new Promise(function (resolve) {
          if (img.complete) { resolve(); return; }
          img.onload = resolve;
          img.onerror = resolve;
        });
      })
    ));
  }

  // frame（无内容前层帧）
  if (FRAME_CONFIG.frame && FRAME_CONFIG.frame.length > 0) {
    preloadedFrames.frame = FRAME_CONFIG.frame.map(function (url) {
      return preloadFrame(url);
    });
    loadPromises.push(Promise.all(
      preloadedFrames.frame.map(function (img) {
        return new Promise(function (resolve) {
          if (img.complete) { resolve(); return; }
          img.onload = resolve;
          img.onerror = resolve;
        });
      })
    ));
  }

  // 全部加载完后渲染日历
  Promise.all(loadPromises).then(function () {
    renderCalendar(currentYear, currentMonth);
  });
})();
