/**
 * Mockup Tĩnh Tham Vấn — PWA AAC & Học Đọc Tiếng Việt (Giai đoạn 1)
 * - 100% cục bộ, không gọi API ngoài, không dùng Web Speech API
 * - Dữ liệu đối chiếu trực tiếp từ colour.json (v1.1.0)
 * - Chống spam chạm 650ms (tuân thủ ngưỡng 500–800ms)
 * - Khóa trẻ em nhấn giữ 3 giây
 */

(function () {
  'use strict';

  const CATEGORIES = {
    emergency: {
      id: 'emergency',
      name: 'Khẩn cấp',
      border: '#D64545',
      bg: '#FDF0F0',
      text: '#7A1C1C'
    },
    action: {
      id: 'action',
      name: 'Hành động',
      border: '#2F855A',
      bg: '#EEF8F2',
      text: '#1B4D33'
    },
    food_object: {
      id: 'food_object',
      name: 'Đồ ăn & Đồ vật',
      border: '#D97706',
      bg: '#FEF5E7',
      text: '#7C3F00'
    },
    feeling_state: {
      id: 'feeling_state',
      name: 'Cảm xúc & Trạng thái',
      border: '#2B6CB0',
      bg: '#EDF5FD',
      text: '#1A3E68'
    }
  };

  // Hai nút khẩn cấp ghim cố định (priority 1–2 trong colour.json)
  const PINNED_WORDS = [
    {
      id: 'emg_dau',
      text: 'Đau',
      spoken_text: 'Con bị đau',
      category: 'emergency',
      visual_type: 'pictogram',
      image: 'assets/pictograms/emg_dau.svg',
      toneHz: 392
    },
    {
      id: 'emg_giup_con',
      text: 'Giúp con',
      spoken_text: 'Giúp con với',
      category: 'emergency',
      visual_type: 'pictogram',
      image: 'assets/pictograms/emg_giup_con.svg',
      toneHz: 440
    }
  ];

  // Các thẻ Tier 1 (priority 3–11 trong colour.json)
  // Lưới 6 nút: 2 nút ghim + 4 thẻ đầu (priority 3–6)
  // Lưới 9 thẻ + 2 ghim: 2 nút ghim + 9 thẻ (priority 3–11)
  const GRID_WORDS = [
    {
      id: 'act_uong_nuoc',
      text: 'Uống nước',
      spoken_text: 'Con muốn uống nước',
      category: 'action',
      visual_type: 'real_photo',
      image: 'assets/photos/act_uong_nuoc.jpg',
      toneHz: 523
    },
    {
      id: 'act_an_com',
      text: 'Ăn cơm',
      spoken_text: 'Con muốn ăn cơm',
      category: 'action',
      visual_type: 'real_photo',
      image: 'assets/photos/act_an_com.jpg',
      toneHz: 554
    },
    {
      id: 'emg_di_ve_sinh',
      text: 'Đi vệ sinh',
      spoken_text: 'Con muốn đi vệ sinh',
      category: 'emergency',
      visual_type: 'real_photo',
      image: 'assets/photos/emg_di_ve_sinh.jpg',
      toneHz: 466
    },
    {
      id: 'obj_do_choi',
      text: 'Đồ chơi',
      spoken_text: 'Con muốn chơi đồ chơi',
      category: 'food_object',
      visual_type: 'real_photo',
      image: 'assets/photos/obj_do_choi.jpg',
      toneHz: 587
    },
    {
      id: 'act_choi_nua',
      text: 'Chơi nữa',
      spoken_text: 'Con muốn chơi nữa',
      category: 'action',
      visual_type: 'pictogram',
      image: 'assets/pictograms/act_choi_nua.svg',
      toneHz: 622
    },
    {
      id: 'act_het_roi',
      text: 'Hết rồi',
      spoken_text: 'Hết rồi',
      category: 'action',
      visual_type: 'pictogram',
      image: 'assets/pictograms/act_het_roi.svg',
      toneHz: 494
    },
    {
      id: 'emg_dung_lai',
      text: 'Dừng lại',
      spoken_text: 'Không, dừng lại đi',
      category: 'emergency',
      visual_type: 'pictogram',
      image: 'assets/pictograms/emg_dung_lai.svg',
      toneHz: 370
    },
    {
      id: 'act_om_con',
      text: 'Ôm con',
      spoken_text: 'Bế con, ôm con đi',
      category: 'action',
      visual_type: 'pictogram',
      image: 'assets/pictograms/act_om_con.svg',
      toneHz: 523
    },
    {
      id: 'act_di_choi',
      text: 'Đi chơi',
      spoken_text: 'Con muốn đi ra ngoài chơi',
      category: 'action',
      visual_type: 'real_photo',
      image: 'assets/photos/act_di_choi.jpg',
      toneHz: 659
    }
  ];

  // 5 điểm chạm (hotspots) đo chính xác theo ảnh mẫu góc bàn ăn (vsd_ban_an.jpg)
  const VSD_HOTSPOTS = [
    {
      id: 'vsd_uong_nuoc',
      text: 'Uống nước',
      spoken_text: 'Con muốn uống nước',
      category: 'action',
      left: '11.5%',
      top: '54%',
      width: '15%',
      height: '27%',
      tagPos: 'bottom',
      toneHz: 523
    },
    {
      id: 'vsd_uong_sua',
      text: 'Uống sữa',
      spoken_text: 'Con muốn uống sữa',
      category: 'food_object',
      left: '28%',
      top: '34%',
      width: '10.5%',
      height: '30%',
      tagPos: 'top',
      toneHz: 587
    },
    {
      id: 'vsd_an_com',
      text: 'Ăn cơm',
      spoken_text: 'Con muốn ăn cơm',
      category: 'action',
      left: '38.8%',
      top: '61.5%',
      width: '22%',
      height: '23%',
      tagPos: 'bottom',
      toneHz: 554
    },
    {
      id: 'vsd_cai_muong',
      text: 'Cái muỗng',
      spoken_text: 'Cái muỗng',
      category: 'food_object',
      left: '62%',
      top: '65%',
      width: '18.5%',
      height: '21%',
      tagPos: 'bottom',
      toneHz: 622
    },
    {
      id: 'vsd_trai_cay',
      text: 'Trái cây',
      spoken_text: 'Con muốn ăn trái cây',
      category: 'food_object',
      left: '65%',
      top: '49.5%',
      width: '24%',
      height: '15%',
      tagPos: 'top',
      toneHz: 659
    }
  ];

  const DEBOUNCE_MS = 650;
  const HIGHLIGHT_MS = 1350;
  const HOLD_LOCK_MS = 3000;

  const state = {
    screen: 'grid',       // 'grid' | 'vsd'
    density: 6,           // 6 (2 ghim + 4 thẻ) | 9 (2 ghim + 9 thẻ)
    pinnedPosition: 'top',// 'top' | 'bottom'
    textMode: 'always',   // 'always' | 'ontap' | 'hidden'
    showHotspots: true,
    soundEnabled: true,
    childOnly: false,
    isTapLocked: false,
    activeTimer: null,
    lockTimer: null
  };

  // Tham chiếu DOM
  const workspaceEl = document.getElementById('workspace');
  const consultPanelEl = document.getElementById('consultPanel');
  const gridControlsEl = document.getElementById('gridControls');
  const vsdControlsEl = document.getElementById('vsdControls');
  const childContentEl = document.getElementById('childContent');
  const pinnedRowEl = document.getElementById('pinnedRow');
  const gridBoardEl = document.getElementById('gridBoard');
  const vsdBoardEl = document.getElementById('vsdBoard');
  const vsdHotspotsEl = document.getElementById('vsdHotspots');
  const vsdReadoutEl = document.getElementById('vsdReadout');
  const vsdReadoutWordEl = document.getElementById('vsdReadoutWord');
  const vsdReadoutSubEl = document.getElementById('vsdReadoutSub');
  const speechBarEl = document.getElementById('speechBar');
  const speechTextEl = document.getElementById('speechText');
  const soundToggleEl = document.getElementById('soundToggle');
  const childOnlyBtnEl = document.getElementById('childOnlyBtn');
  const childLockBtnEl = document.getElementById('childLockBtn');
  const lockProgressEl = document.getElementById('lockProgress');
  const mobileDensityBtnEl = document.getElementById('mobileDensityBtn');
  const mobilePanelToggleEl = document.getElementById('mobilePanelToggle');

  // Web Audio dịu nhẹ (1 nốt đơn thuần offline, KHÔNG dùng Web Speech API)
  let audioCtx = null;
  function playGentleChime(freqHz) {
    if (!state.soundEnabled) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!audioCtx) {
        audioCtx = new AudioContextClass();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqHz || 523, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    } catch (_err) {
      // Bỏ qua nếu thiết bị chặn audio context
    }
  }

  function applyCategoryVars(el, categoryId) {
    const cat = CATEGORIES[categoryId] || CATEGORIES.action;
    el.style.setProperty('--c-bg', cat.bg);
    el.style.setProperty('--c-border', cat.border);
    el.style.setProperty('--c-text', cat.text);
  }

  function createCardElement(word, isPinned) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = isPinned ? 'aac-card is-pinned' : 'aac-card';
    btn.dataset.wordId = word.id;
    btn.setAttribute('aria-label', word.text);
    applyCategoryVars(btn, word.category);

    if (isPinned) {
      const tag = document.createElement('span');
      tag.className = 'pin-tag';
      tag.textContent = 'Ghim';
      btn.appendChild(tag);
    }

    const media = document.createElement('span');
    media.className = 'card-media';

    const img = document.createElement('img');
    img.src = word.image;
    img.alt = word.text;
    img.draggable = false;
    img.className = word.visual_type === 'pictogram' ? 'card-img is-pictogram' : 'card-img';
    media.appendChild(img);

    const label = document.createElement('span');
    label.className = 'card-label';
    label.textContent = word.text;

    btn.appendChild(media);
    btn.appendChild(label);

    btn.addEventListener('click', function () {
      handleWordActivation(word, btn, false);
    });

    return btn;
  }

  function renderPinnedRow() {
    pinnedRowEl.textContent = '';
    PINNED_WORDS.forEach(function (word) {
      pinnedRowEl.appendChild(createCardElement(word, true));
    });
  }

  function renderGridBoard() {
    gridBoardEl.textContent = '';
    const isNine = state.density === 9;
    gridBoardEl.className = isNine ? 'grid-board cols-3' : 'grid-board cols-2';
    const count = isNine ? 9 : 4;
    const visibleWords = GRID_WORDS.slice(0, count);

    visibleWords.forEach(function (word) {
      gridBoardEl.appendChild(createCardElement(word, false));
    });

    if (mobileDensityBtnEl) {
      mobileDensityBtnEl.textContent = isNine ? '9 thẻ' : '6 nút';
    }
  }

  function renderVsdHotspots() {
    vsdHotspotsEl.textContent = '';
    vsdHotspotsEl.className = state.showHotspots ? 'vsd-hotspots' : 'vsd-hotspots hide-guides';

    VSD_HOTSPOTS.forEach(function (spot) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = spot.tagPos === 'top' ? 'vsd-hotspot tag-top' : 'vsd-hotspot';
      btn.style.left = spot.left;
      btn.style.top = spot.top;
      btn.style.width = spot.width;
      btn.style.height = spot.height;
      btn.setAttribute('aria-label', spot.text);
      applyCategoryVars(btn, spot.category);

      const tag = document.createElement('span');
      tag.className = 'vsd-hotspot-tag';
      tag.textContent = spot.text;
      btn.appendChild(tag);

      btn.addEventListener('click', function () {
        handleWordActivation(spot, btn, true);
      });

      vsdHotspotsEl.appendChild(btn);
    });
  }

  function clearActiveHighlight() {
    document.querySelectorAll('.aac-card.is-active, .vsd-hotspot.is-active').forEach(function (el) {
      el.classList.remove('is-active');
    });
    speechBarEl.classList.remove('is-speaking');
    vsdReadoutEl.classList.remove('is-active');
  }

  function handleWordActivation(item, triggerEl, isVsdItem) {
    // Khóa chạm chống spam 650ms (Hard Rule 3.2)
    if (state.isTapLocked) return;

    state.isTapLocked = true;
    childContentEl.classList.add('is-locked');
    clearTimeout(state.activeTimer);
    clearTimeout(state.lockTimer);

    clearActiveHighlight();

    const cat = CATEGORIES[item.category] || CATEGORIES.action;
    triggerEl.classList.add('is-active');

    // Cập nhật thanh đọc mô phỏng
    speechBarEl.style.setProperty('--speak-bg', cat.bg);
    speechBarEl.style.setProperty('--speak-border', cat.border);
    speechBarEl.style.setProperty('--speak-text', cat.text);
    speechBarEl.classList.add('is-speaking');
    speechTextEl.textContent = 'Đọc mẫu: "' + item.spoken_text + '"';

    // Nếu đang ở màn hình VSD, cập nhật luôn khung chữ lớn phía dưới ảnh
    if (state.screen === 'vsd') {
      applyCategoryVars(vsdReadoutEl, item.category);
      vsdReadoutEl.classList.add('is-active');
      vsdReadoutWordEl.textContent = item.text;
      vsdReadoutSubEl.textContent = isVsdItem
        ? 'Giọng đọc mẫu: "' + item.spoken_text + '"'
        : 'Nút khẩn cấp cố định: "' + item.spoken_text + '"';
    }

    playGentleChime(item.toneHz);

    state.lockTimer = setTimeout(function () {
      state.isTapLocked = false;
      childContentEl.classList.remove('is-locked');
    }, DEBOUNCE_MS);

    state.activeTimer = setTimeout(function () {
      triggerEl.classList.remove('is-active');
      speechBarEl.classList.remove('is-speaking');
    }, HIGHLIGHT_MS);
  }

  function syncUI() {
    const isGrid = state.screen === 'grid';
    gridBoardEl.hidden = !isGrid;
    vsdBoardEl.hidden = isGrid;
    gridControlsEl.hidden = !isGrid;
    vsdControlsEl.hidden = isGrid;

    childContentEl.classList.toggle('pinned-top', state.pinnedPosition === 'top');
    childContentEl.classList.toggle('pinned-bottom', state.pinnedPosition === 'bottom');

    childContentEl.classList.remove('text-mode-always', 'text-mode-ontap', 'text-mode-hidden');
    childContentEl.classList.add('text-mode-' + state.textMode);

    workspaceEl.classList.toggle('is-child-only', state.childOnly);

    // Đồng bộ nút active trong bảng tham vấn & thanh nhanh mobile
    document.querySelectorAll('[data-screen]').forEach(function (btn) {
      const active = btn.dataset.screen === state.screen;
      btn.classList.toggle('is-active', active);
      if (btn.getAttribute('role') === 'tab') {
        btn.setAttribute('aria-selected', String(active));
      }
    });

    document.querySelectorAll('[data-density]').forEach(function (btn) {
      btn.classList.toggle('is-active', Number(btn.dataset.density) === state.density);
    });

    document.querySelectorAll('[data-pinned]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.dataset.pinned === state.pinnedPosition);
    });

    document.querySelectorAll('[data-textmode]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.dataset.textmode === state.textMode);
    });

    document.querySelectorAll('[data-hotspots]').forEach(function (btn) {
      const show = btn.dataset.hotspots === 'show';
      btn.classList.toggle('is-active', show === state.showHotspots);
    });

    soundToggleEl.classList.toggle('is-active', state.soundEnabled);
    soundToggleEl.setAttribute('aria-pressed', String(state.soundEnabled));
    soundToggleEl.textContent = state.soundEnabled ? 'Âm báo dịu: Bật' : 'Âm báo dịu: Tắt';

    renderGridBoard();
    renderVsdHotspots();
  }

  // Gắn sự kiện điều khiển tham vấn
  document.querySelectorAll('[data-screen]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.screen = btn.dataset.screen;
      clearActiveHighlight();
      syncUI();
    });
  });

  document.querySelectorAll('[data-density]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.density = Number(btn.dataset.density);
      syncUI();
    });
  });

  document.querySelectorAll('[data-pinned]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.pinnedPosition = btn.dataset.pinned;
      syncUI();
    });
  });

  document.querySelectorAll('[data-textmode]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.textMode = btn.dataset.textmode;
      syncUI();
    });
  });

  document.querySelectorAll('[data-hotspots]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.showHotspots = btn.dataset.hotspots === 'show';
      syncUI();
    });
  });

  soundToggleEl.addEventListener('click', function () {
    state.soundEnabled = !state.soundEnabled;
    syncUI();
  });

  childOnlyBtnEl.addEventListener('click', function () {
    state.childOnly = true;
    consultPanelEl.classList.remove('is-mobile-open');
    speechTextEl.textContent = 'Chế độ trẻ em — Nhấn giữ nút khóa 3 giây để thoát';
    syncUI();
  });

  if (mobileDensityBtnEl) {
    mobileDensityBtnEl.addEventListener('click', function () {
      state.screen = 'grid';
      state.density = state.density === 6 ? 9 : 6;
      syncUI();
    });
  }

  if (mobilePanelToggleEl) {
    mobilePanelToggleEl.addEventListener('click', function () {
      consultPanelEl.classList.toggle('is-mobile-open');
    });
  }

  // Khóa trẻ em (Child Lock): bắt buộc nhấn giữ đủ 3 giây mới mở lại bảng người lớn
  let holdStart = 0;
  let holdInterval = null;

  function cancelHold() {
    if (holdInterval) {
      clearInterval(holdInterval);
      holdInterval = null;
    }
    holdStart = 0;
    childLockBtnEl.classList.remove('is-holding');
    lockProgressEl.style.width = '0%';
  }

  function startHold(ev) {
    ev.preventDefault();
    cancelHold();
    holdStart = Date.now();
    childLockBtnEl.classList.add('is-holding');

    holdInterval = setInterval(function () {
      const elapsed = Date.now() - holdStart;
      const pct = Math.min(100, (elapsed / HOLD_LOCK_MS) * 100);
      lockProgressEl.style.width = pct + '%';

      if (elapsed >= HOLD_LOCK_MS) {
        cancelHold();
        state.childOnly = false;
        consultPanelEl.classList.add('is-mobile-open');
        speechTextEl.textContent = 'Đã mở khóa Chế độ Người lớn (tham vấn)';
        syncUI();
      }
    }, 60);
  }

  childLockBtnEl.addEventListener('pointerdown', startHold);
  childLockBtnEl.addEventListener('pointerup', cancelHold);
  childLockBtnEl.addEventListener('pointerleave', cancelHold);
  childLockBtnEl.addEventListener('pointercancel', cancelHold);

  // Khởi tạo lần đầu
  renderPinnedRow();
  syncUI();
})();
