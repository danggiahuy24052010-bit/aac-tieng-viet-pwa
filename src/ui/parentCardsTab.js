import { CATEGORIES_BY_ID } from '../db/seed.js';
import { createBlobUrlManager } from '../utils/blobUrlManager.js';

const PINNED_EMERGENCY_IDS = new Set(['emg_dau', 'emg_giup_con']);
const FALLBACK_SVG_URL = '/assets/svg/fallback.svg';

export function getCardDisplayName(card) {
  if (!card) return 'Thẻ đã xóa';
  const trimmed = (card.text || '').trim();
  if (trimmed) return trimmed;
  return 'Thẻ tự tạo (chưa đặt tên)';
}

/**
 * Tab (a) Thẻ từ trong Khu vực Phụ huynh:
 * - Lọc Khởi đầu (tier 1) / Mở rộng (tier 2) / Tự tạo (isCustom — lọc bằng JS, không đổi schema)
 * - Bật/tắt nhanh visible; khóa cứng 2 nút khẩn cấp emg_dau & emg_giup_con
 * - Cảnh báo gọn nếu số thẻ đang bật vượt mật độ lưới hiện tại
 */
export function createParentCardsTab({
  containerEl,
  onToggleVisible,
  onOpenEdit,
  onOpenCreate
}) {
  const filterBtns = Array.from(containerEl.querySelectorAll('[data-card-filter]'));
  const addNewBtn = containerEl.querySelector('#parentAddCardBtn');
  const overflowNoticeEl = containerEl.querySelector('#cardsOverflowNotice');
  const listEl = containerEl.querySelector('#parentCardsList');

  const thumbUrlManager = createBlobUrlManager();

  let activeFilter = 'tier1'; // 'tier1' | 'tier2' | 'custom'
  let currentCards = [];
  let currentProfile = null;

  function filterCards(cards) {
    const sorted = [...cards].sort((a, b) => (a.priority ?? 999) - (b.priority ?? 999));
    if (activeFilter === 'tier2') {
      return sorted.filter((c) => !c.isCustom && Number(c.tier) === 2);
    }
    if (activeFilter === 'custom') {
      return sorted.filter((c) => Boolean(c.isCustom));
    }
    // Mặc định 'tier1': thẻ khởi đầu (tier 1 không phải tự tạo)
    return sorted.filter((c) => !c.isCustom && Number(c.tier) === 1);
  }

  function renderFilterCounts() {
    const tier1Count = currentCards.filter((c) => !c.isCustom && Number(c.tier) === 1).length;
    const tier2Count = currentCards.filter((c) => !c.isCustom && Number(c.tier) === 2).length;
    const customCount = currentCards.filter((c) => Boolean(c.isCustom)).length;

    const labels = {
      tier1: `Khởi đầu (${tier1Count})`,
      tier2: `Mở rộng (${tier2Count})`,
      custom: `Tự tạo (${customCount})`
    };

    filterBtns.forEach((btn) => {
      const key = btn.dataset.cardFilter;
      btn.textContent = labels[key] || btn.textContent;
      const active = key === activeFilter;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function renderOverflowNotice() {
    const visibleCount = currentCards.filter((c) => c.visible === true).length;
    const gridSize = Number(currentProfile?.gridSize) || 6;

    if (visibleCount > gridSize) {
      overflowNoticeEl.textContent =
        `Đang bật ${visibleCount} thẻ nhưng mật độ lưới đang là ${gridSize} nút — màn hình của bé sẽ ưu tiên hiển thị ${gridSize} thẻ ưu tiên cao nhất (gồm 2 nút ghim).`;
      overflowNoticeEl.hidden = false;
    } else {
      overflowNoticeEl.hidden = true;
    }
  }

  function renderList() {
    thumbUrlManager.revokeAll();
    listEl.textContent = '';

    renderFilterCounts();
    renderOverflowNotice();

    const filtered = filterCards(currentCards);
    if (filtered.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent =
        activeFilter === 'custom'
          ? 'Chưa có thẻ tự tạo nào. Bấm "+ Thêm thẻ mới" để tạo thẻ bằng Ảnh + Giọng nói.'
          : 'Không có thẻ nào trong nhóm này.';
      listEl.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();

    filtered.forEach((card) => {
      const isEmergencyPinned = PINNED_EMERGENCY_IDS.has(card.id);
      const cat = CATEGORIES_BY_ID[card.category] || {
        bg_hex: '#FAFAF8',
        border_hex: '#DCDAD3',
        text_hex: '#222220'
      };

      const row = document.createElement('div');
      row.className = 'p-card-row';
      row.style.setProperty('--c-bg', cat.bg_hex);
      row.style.setProperty('--c-border', cat.border_hex);
      row.style.setProperty('--c-text', cat.text_hex);

      // Nút chính bên trái: chạm vào mở màn hình sửa 1 màn hình
      const editTrigger = document.createElement('button');
      editTrigger.type = 'button';
      editTrigger.className = 'p-card-main';
      editTrigger.setAttribute('aria-label', `Sửa thẻ ${getCardDisplayName(card)}`);

      const thumbWrap = document.createElement('span');
      thumbWrap.className = 'p-card-thumb';

      const img = document.createElement('img');
      img.alt = '';
      img.decoding = 'async';
      if (card.imageBlob instanceof Blob && card.imageBlob.size > 0) {
        img.src = thumbUrlManager.create(card.imageBlob);
        img.className = 'p-thumb-img is-photo';
      } else {
        img.src = `/assets/svg/${card.id}.svg`;
        img.className = 'p-thumb-img is-svg';
        img.onerror = () => {
          img.onerror = null;
          img.src = FALLBACK_SVG_URL;
        };
      }
      thumbWrap.appendChild(img);

      const info = document.createElement('span');
      info.className = 'p-card-info';

      const nameEl = document.createElement('span');
      nameEl.className = 'p-card-name';
      nameEl.textContent = getCardDisplayName(card);
      info.appendChild(nameEl);

      const metaEl = document.createElement('span');
      metaEl.className = 'p-card-meta';
      const metaParts = [];
      if (isEmergencyPinned) metaParts.push('Ghim cố định');
      if (card.imageBlob instanceof Blob && card.imageBlob.size > 0) metaParts.push('Ảnh riêng');
      if (card.audioBlob instanceof Blob && card.audioBlob.size > 0) metaParts.push('Giọng thu');
      if (metaParts.length === 0) metaParts.push('Mặc định · Chạm để sửa');
      metaEl.textContent = metaParts.join(' · ');
      info.appendChild(metaEl);

      editTrigger.appendChild(thumbWrap);
      editTrigger.appendChild(info);
      editTrigger.addEventListener('click', () => {
        onOpenEdit(card);
      });

      // Công tắc bật/tắt nhanh visible bên phải (khóa cứng 2 nút khẩn cấp)
      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      if (isEmergencyPinned) {
        toggleBtn.className = 'vis-toggle-btn is-locked';
        toggleBtn.textContent = 'Cố định';
        toggleBtn.disabled = true;
        toggleBtn.title = 'Hai nút khẩn cấp luôn được ghim cố định để bảo toàn trí nhớ vận động';
      } else {
        const isVisible = card.visible === true;
        toggleBtn.className = isVisible ? 'vis-toggle-btn is-on' : 'vis-toggle-btn';
        toggleBtn.textContent = isVisible ? 'Đang hiện' : 'Đang ẩn';
        toggleBtn.setAttribute('aria-pressed', String(isVisible));
        toggleBtn.addEventListener('click', () => {
          onToggleVisible(card.id, !isVisible);
        });
      }

      row.appendChild(editTrigger);
      row.appendChild(toggleBtn);
      fragment.appendChild(row);
    });

    listEl.appendChild(fragment);
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.cardFilter || 'tier1';
      renderList();
    });
  });

  addNewBtn.addEventListener('click', () => {
    onOpenCreate();
  });

  return {
    update(cards, profile, { switchToFilter } = {}) {
      currentCards = cards || [];
      currentProfile = profile || null;
      if (switchToFilter) {
        activeFilter = switchToFilter;
      }
      renderList();
    },
    cleanup() {
      thumbUrlManager.revokeAll();
    }
  };
}
