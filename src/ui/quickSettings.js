import { VSD_SCENES } from '../data/vsdScenes.js';

const HOLD_DURATION_MS = 3000;
const EDGE_MARGIN_PX = 8;

/**
 * Gắn khóa trẻ em (nhấn giữ đủ 3 giây) và bảng cấu hình nhanh dạng cửa sổ nổi:
 * - Kéo di chuyển tự do bằng chuột hoặc tay (Pointer Events) và luôn giữ gọn trong màn hình.
 * - Nút Thu gọn / Mở rộng thành thanh tab gọn để nhìn & chạm trực tiếp màn hình trẻ phía sau.
 * - Mọi thay đổi lưu ngay vào bảng `profiles` qua callback `onUpdateProfile`.
 */
export function initQuickSettings({
  lockBtn,
  lockProgressEl,
  modalEl,
  closeBtn,
  onUpdateProfile
}) {
  const handleEl = modalEl.querySelector('#quickSettingsHandle');
  const bodyEl = modalEl.querySelector('#quickSettingsBody');
  const collapseBtn = modalEl.querySelector('#toggleCollapseSettingsBtn');

  let holdStart = 0;
  let holdTimer = null;

  let isCollapsed = false;
  let hasCustomPosition = false;
  let panelX = 12;
  let panelY = 56;

  let isDragging = false;
  let activePointerId = null;
  let dragOffsetX = 0;
  let dragOffsetY = 0;

  function clampPanelPosition(x, y) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = modalEl.getBoundingClientRect();
    const w = rect.width || 320;
    const h = rect.height || 52;

    const maxX = Math.max(EDGE_MARGIN_PX, vw - w - EDGE_MARGIN_PX);
    const maxY = Math.max(EDGE_MARGIN_PX, vh - h - EDGE_MARGIN_PX);

    return {
      x: Math.min(Math.max(EDGE_MARGIN_PX, x), maxX),
      y: Math.min(Math.max(EDGE_MARGIN_PX, y), maxY)
    };
  }

  function applyPanelPosition(x, y) {
    const clamped = clampPanelPosition(x, y);
    panelX = Math.round(clamped.x);
    panelY = Math.round(clamped.y);
    modalEl.style.left = `${panelX}px`;
    modalEl.style.top = `${panelY}px`;
  }

  function centerPanelInitially() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = modalEl.getBoundingClientRect();
    const startX = (vw - rect.width) / 2;
    const startY = Math.max(56, (vh - rect.height) / 2);
    applyPanelPosition(startX, startY);
  }

  function setCollapsed(nextCollapsed) {
    isCollapsed = Boolean(nextCollapsed);
    modalEl.classList.toggle('is-collapsed', isCollapsed);
    if (bodyEl) {
      bodyEl.hidden = isCollapsed;
    }
    if (collapseBtn) {
      collapseBtn.textContent = isCollapsed ? 'Mở rộng' : 'Thu gọn';
      collapseBtn.setAttribute('aria-expanded', String(!isCollapsed));
    }
    if (!modalEl.hidden) {
      applyPanelPosition(panelX, panelY);
    }
  }

  function openModal() {
    modalEl.hidden = false;
    setCollapsed(false);
    if (!hasCustomPosition) {
      centerPanelInitially();
    } else {
      applyPanelPosition(panelX, panelY);
    }
  }

  function closeModal() {
    stopDrag();
    modalEl.hidden = true;
  }

  // ---- Kéo di chuyển bằng chuột & cảm ứng trên thanh tiêu đề ----
  function stopDrag() {
    if (!isDragging) return;
    isDragging = false;
    if (handleEl) {
      handleEl.classList.remove('is-dragging');
      if (activePointerId !== null && handleEl.hasPointerCapture?.(activePointerId)) {
        try {
          handleEl.releasePointerCapture(activePointerId);
        } catch (_err) {
          // Bỏ qua nếu pointer đã tự giải phóng
        }
      }
    }
    activePointerId = null;
  }

  if (handleEl) {
    handleEl.addEventListener('contextmenu', (ev) => ev.preventDefault());

    handleEl.addEventListener('pointerdown', (ev) => {
      // Không bắt đầu kéo khi bấm vào nút Thu gọn / Đóng trên thanh tiêu đề
      if (ev.target.closest('button')) return;
      ev.preventDefault();

      const rect = modalEl.getBoundingClientRect();
      isDragging = true;
      hasCustomPosition = true;
      activePointerId = ev.pointerId;
      dragOffsetX = ev.clientX - rect.left;
      dragOffsetY = ev.clientY - rect.top;

      handleEl.classList.add('is-dragging');
      if (handleEl.setPointerCapture) {
        try {
          handleEl.setPointerCapture(ev.pointerId);
        } catch (_err) {
          // Trình duyệt cũ không hỗ trợ pointer capture
        }
      }
    });

    handleEl.addEventListener('pointermove', (ev) => {
      if (!isDragging || ev.pointerId !== activePointerId) return;
      ev.preventDefault();
      applyPanelPosition(ev.clientX - dragOffsetX, ev.clientY - dragOffsetY);
    });

    handleEl.addEventListener('pointerup', (ev) => {
      if (ev.pointerId === activePointerId) stopDrag();
    });

    handleEl.addEventListener('pointercancel', (ev) => {
      if (ev.pointerId === activePointerId) stopDrag();
    });
  }

  if (collapseBtn) {
    collapseBtn.addEventListener('click', () => {
      setCollapsed(!isCollapsed);
    });
  }

  // Giữ khung luôn nằm gọn trong màn hình khi xoay điện thoại hoặc đổi kích thước cửa sổ
  window.addEventListener('resize', () => {
    if (!modalEl.hidden) {
      applyPanelPosition(panelX, panelY);
    }
  });

  // ---- Khóa trẻ em: nhấn giữ 3 giây mới mở ----
  function cancelHold() {
    if (holdTimer) {
      clearInterval(holdTimer);
      holdTimer = null;
    }
    holdStart = 0;
    lockBtn.classList.remove('is-holding');
    lockProgressEl.style.width = '0%';
  }

  function startHold(ev) {
    ev.preventDefault();
    cancelHold();
    holdStart = Date.now();
    lockBtn.classList.add('is-holding');

    holdTimer = setInterval(() => {
      const elapsed = Date.now() - holdStart;
      const pct = Math.min(100, (elapsed / HOLD_DURATION_MS) * 100);
      lockProgressEl.style.width = `${pct}%`;

      if (elapsed >= HOLD_DURATION_MS) {
        cancelHold();
        openModal();
      }
    }, 50);
  }

  // Chặn bật menu ngữ cảnh khi giữ tay trên Chrome Android
  lockBtn.addEventListener('contextmenu', (ev) => ev.preventDefault());
  lockBtn.addEventListener('pointerdown', startHold);
  lockBtn.addEventListener('pointerup', cancelHold);
  lockBtn.addEventListener('pointerleave', cancelHold);
  lockBtn.addEventListener('pointercancel', cancelHold);

  closeBtn.addEventListener('click', closeModal);

  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !modalEl.hidden) {
      closeModal();
    }
  });

  // Render danh sách cảnh VSD động từ vsdScenes.js
  const vsdSceneGroup = modalEl.querySelector('#vsdSceneButtons');
  if (vsdSceneGroup) {
    vsdSceneGroup.textContent = '';
    VSD_SCENES.forEach((scene) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'opt-btn';
      btn.dataset.setting = 'activeVsdScene';
      btn.dataset.value = scene.id;
      btn.textContent = scene.name;
      vsdSceneGroup.appendChild(btn);
    });
  }

  // Ủy quyền sự kiện cho toàn bộ nút cài đặt trong panel
  modalEl.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-setting]');
    if (!btn) return;

    const key = btn.dataset.setting;
    const rawVal = btn.dataset.value;

    let value = rawVal;
    if (key === 'gridSize') {
      value = Number(rawVal);
    } else if (key === 'reducedMotion') {
      value = rawVal === 'true';
    }

    onUpdateProfile({ [key]: value });
  });

  return {
    sync(profile) {
      const isVsd = profile.viewMode === 'vsd';
      const gridSection = modalEl.querySelector('#settingGridSection');
      const vsdSection = modalEl.querySelector('#settingVsdSection');

      if (gridSection) gridSection.hidden = isVsd;
      if (vsdSection) vsdSection.hidden = !isVsd;

      modalEl.querySelectorAll('[data-setting]').forEach((btn) => {
        const key = btn.dataset.setting;
        const val = btn.dataset.value;
        const current = String(profile[key]);
        const isActive = current === val;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
      });
    },
    close: closeModal
  };
}
