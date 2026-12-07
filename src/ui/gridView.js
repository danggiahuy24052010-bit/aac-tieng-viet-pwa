import { CATEGORIES_BY_ID } from '../db/seed.js';

const PINNED_IDS = ['emg_dau', 'emg_giup_con'];
const FALLBACK_SVG_URL = '/assets/svg/fallback.svg';

function applyCategoryColors(el, categoryId) {
  const cat = CATEGORIES_BY_ID[categoryId] || {
    bg_hex: '#EEF8F2',
    border_hex: '#2F855A',
    text_hex: '#1B4D33'
  };
  el.style.setProperty('--c-bg', cat.bg_hex);
  el.style.setProperty('--c-border', cat.border_hex);
  el.style.setProperty('--c-text', cat.text_hex);
}

function createCardButton(card, { isPinned, blobUrlManager, onCardTap }) {
  const trimmedText = (card.text || '').trim();
  const hasLabel = trimmedText.length > 0;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = isPinned
    ? 'aac-card is-pinned'
    : hasLabel
      ? 'aac-card'
      : 'aac-card is-textless';
  btn.dataset.cardId = card.id;
  btn.setAttribute('aria-label', hasLabel ? trimmedText : 'Thẻ tự tạo');
  applyCategoryColors(btn, card.category);

  const media = document.createElement('span');
  media.className = 'card-media';

  const img = document.createElement('img');
  img.alt = hasLabel ? trimmedText : 'Thẻ tự tạo';
  img.draggable = false;
  img.decoding = 'async';

  // Ưu tiên 1: imageBlob trong IndexedDB -> 2: icon SVG cục bộ theo card.id -> fallback.svg
  if (card.imageBlob instanceof Blob && card.imageBlob.size > 0) {
    img.src = blobUrlManager.create(card.imageBlob);
    img.className = 'card-img is-photo';
  } else {
    img.src = `/assets/svg/${card.id}.svg`;
    img.className = 'card-img is-svg';
    img.onerror = () => {
      if (img.dataset.fallbackApplied === '1') return;
      img.dataset.fallbackApplied = '1';
      img.src = FALLBACK_SVG_URL;
    };
  }

  media.appendChild(img);
  btn.appendChild(media);

  if (hasLabel || isPinned) {
    const label = document.createElement('span');
    label.className = 'card-label';
    label.textContent = trimmedText;
    btn.appendChild(label);
  }

  btn.addEventListener('click', () => {
    onCardTap(card, btn, { isVsd: false });
  });

  return btn;
}

/**
 * Render 2 nút khẩn cấp ghim cố định (Đau, Giúp con) ở hàng trên cùng.
 * Tọa độ giữ nguyên tuyệt đối khi đổi mật độ lưới 6/9/12 hoặc chuyển VSD.
 */
export function renderPinnedRow(container, allCards, { blobUrlManager, onCardTap }) {
  container.textContent = '';

  const byId = new Map(allCards.map((c) => [c.id, c]));
  const pinnedCards = PINNED_IDS.map((id) => byId.get(id)).filter(Boolean);

  const fragment = document.createDocumentFragment();
  pinnedCards.forEach((card) => {
    fragment.appendChild(createCardButton(card, { isPinned: true, blobUrlManager, onCardTap }));
  });
  container.appendChild(fragment);

  return pinnedCards;
}

/**
 * Render lưới giao tiếp bên dưới 2 nút ghim cố định:
 * - 6 nút:  4 thẻ (lưới 2x2)
 * - 9 nút:  7 thẻ (lưới 3 cột, không kéo giãn thẻ cuối)
 * - 12 nút: 10 thẻ (lưới 3 cột x 4 hàng vừa khung dọc 100dvh)
 */
export function renderGridBoard(container, allCards, profile, { blobUrlManager, onCardTap }) {
  container.textContent = '';

  const gridSize = [6, 9, 12].includes(Number(profile.gridSize)) ? Number(profile.gridSize) : 6;
  const maxBodyCards = gridSize === 6 ? 4 : gridSize === 9 ? 7 : 10;

  container.className =
    gridSize === 6
      ? 'grid-board grid-6'
      : gridSize === 9
        ? 'grid-board grid-9'
        : 'grid-board grid-12';

  const pinnedSet = new Set(PINNED_IDS);
  const bodyCards = allCards
    .filter((card) => card.visible === true && !pinnedSet.has(card.id))
    .sort((a, b) => (a.priority ?? 999) - (b.priority ?? 999))
    .slice(0, maxBodyCards);

  const fragment = document.createDocumentFragment();
  bodyCards.forEach((card) => {
    fragment.appendChild(createCardButton(card, { isPinned: false, blobUrlManager, onCardTap }));
  });
  container.appendChild(fragment);

  return bodyCards;
}
