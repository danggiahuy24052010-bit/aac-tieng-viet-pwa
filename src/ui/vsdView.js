import { CATEGORIES_BY_ID } from '../db/seed.js';
import { getVsdSceneById } from '../data/vsdScenes.js';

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

/**
 * Tính và áp kích thước pixel vừa khít cho `.vsd-stage` bên trong `.vsd-viewport`
 * theo đúng `aspectRatio` của cảnh SVG, đảm bảo ảnh và hotspot khớp từng pixel
 * trên cả màn hình rộng lẫn điện thoại Android đời cũ.
 */
export function fitVsdStage(viewportEl, stageEl, aspectRatio) {
  if (!viewportEl || !stageEl || !aspectRatio) return;

  const computed = window.getComputedStyle(viewportEl);
  const padX =
    (parseFloat(computed.paddingLeft) || 0) + (parseFloat(computed.paddingRight) || 0);
  const padY =
    (parseFloat(computed.paddingTop) || 0) + (parseFloat(computed.paddingBottom) || 0);

  const availW = viewportEl.clientWidth - padX;
  const availH = viewportEl.clientHeight - padY;

  if (availW <= 0 || availH <= 0) return;

  let stageW = availW;
  let stageH = stageW / aspectRatio;

  if (stageH > availH) {
    stageH = availH;
    stageW = stageH * aspectRatio;
  }

  stageEl.style.width = `${Math.floor(stageW)}px`;
  stageEl.style.height = `${Math.floor(stageH)}px`;
}

let activeAspectRatio = 800 / 560;
let boundViewportEl = null;
let boundStageEl = null;
let listenersBound = false;
let orientationTimer = null;

function handleViewportResize() {
  if (!boundViewportEl || !boundStageEl) return;
  fitVsdStage(boundViewportEl, boundStageEl, activeAspectRatio);
}

function bindVsdResizeListeners(viewportEl, stageEl) {
  boundViewportEl = viewportEl;
  boundStageEl = stageEl;

  if (listenersBound) return;
  listenersBound = true;

  window.addEventListener('resize', handleViewportResize);
  window.addEventListener('orientationchange', () => {
    handleViewportResize();
    clearTimeout(orientationTimer);
    orientationTimer = setTimeout(handleViewportResize, 120);
  });

  if (typeof ResizeObserver !== 'undefined' && viewportEl) {
    const observer = new ResizeObserver(handleViewportResize);
    observer.observe(viewportEl);
  }
}

/**
 * Render chế độ Cảnh hình ảnh (VSD) cục bộ bằng SVG đơn nét + vùng chạm hotspot.
 */
export function renderVsdBoard(elements, allCards, profile, { onCardTap }) {
  const { viewportEl, stageEl, photoEl, hotspotsEl, readoutEl, readoutWordEl, readoutSubEl } =
    elements;
  const scene = getVsdSceneById(profile.activeVsdScene);
  const byId = new Map(allCards.map((c) => [c.id, c]));

  activeAspectRatio = scene.aspectRatio || 800 / 560;
  bindVsdResizeListeners(viewportEl, stageEl);

  photoEl.src = scene.imageUrl;
  photoEl.alt = scene.alt;

  hotspotsEl.textContent = '';
  const visibleCards = [];

  const fragment = document.createDocumentFragment();
  scene.hotspots.forEach((spot) => {
    const card = byId.get(spot.cardId);
    if (!card) return;
    visibleCards.push(card);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'vsd-hotspot';
    btn.dataset.cardId = card.id;
    btn.style.left = spot.left;
    btn.style.top = spot.top;
    btn.style.width = spot.width;
    btn.style.height = spot.height;
    btn.setAttribute('aria-label', card.text);
    applyCategoryColors(btn, card.category);

    const tag = document.createElement('span');
    tag.className = 'vsd-hotspot-tag';
    tag.textContent = card.text;
    btn.appendChild(tag);

    btn.addEventListener('click', () => {
      onCardTap(card, btn, { isVsd: true });
    });

    fragment.appendChild(btn);
  });

  hotspotsEl.appendChild(fragment);

  // Reset thanh chữ đọc về trạng thái chờ tĩnh của cảnh hiện tại
  readoutEl.classList.remove('is-active');
  readoutWordEl.textContent = scene.name;
  readoutSubEl.textContent = 'Chạm vào đồ vật trong tranh để nghe';

  // Căn khít `.vsd-stage` ngay lập tức và sau khung layout kế tiếp khi vừa bỏ [hidden]
  fitVsdStage(viewportEl, stageEl, activeAspectRatio);
  requestAnimationFrame(() => {
    fitVsdStage(viewportEl, stageEl, activeAspectRatio);
  });

  return visibleCards;
}

export function highlightVsdReadout(elements, card) {
  const { readoutEl, readoutWordEl, readoutSubEl } = elements;
  applyCategoryColors(readoutEl, card.category);
  readoutEl.classList.add('is-active');
  readoutWordEl.textContent = card.text;
  readoutSubEl.textContent = card.spokenText || card.text;
}

export function clearVsdReadoutHighlight(elements) {
  elements.readoutEl.classList.remove('is-active');
}
