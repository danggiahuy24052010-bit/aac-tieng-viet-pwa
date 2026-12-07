import './styles.css';
import { db } from './db/schema.js';
import {
  DEFAULT_PROFILE,
  CATEGORIES_BY_ID,
  normalizeProfile,
  seedDatabase
} from './db/seed.js';
import { initPwaStatus } from './pwa/registerSW.js';
import { createBlobUrlManager } from './utils/blobUrlManager.js';
import { playCardAudio, preloadCardsAudio, stopAudio } from './utils/audioPlayer.js';
import { renderPinnedRow, renderGridBoard } from './ui/gridView.js';
import {
  renderVsdBoard,
  highlightVsdReadout,
  clearVsdReadoutHighlight
} from './ui/vsdView.js';
import { initQuickSettings } from './ui/quickSettings.js';

const TAP_LOCK_MS = 600;
const MIN_HIGHLIGHT_MS = 650;

const appShellEl = document.getElementById('appShell');
const speechStripEl = document.getElementById('speechStrip');
const speechTextEl = document.getElementById('speechText');
const childLockBtnEl = document.getElementById('childLockBtn');
const lockProgressEl = document.getElementById('lockProgress');
const childStageEl = document.getElementById('childStage');
const pinnedRowEl = document.getElementById('pinnedRow');
const gridBoardEl = document.getElementById('gridBoard');
const vsdBoardEl = document.getElementById('vsdBoard');

const vsdElements = {
  viewportEl: document.getElementById('vsdViewport'),
  stageEl: document.getElementById('vsdStage'),
  photoEl: document.getElementById('vsdPhoto'),
  hotspotsEl: document.getElementById('vsdHotspots'),
  readoutEl: document.getElementById('vsdReadout'),
  readoutWordEl: document.getElementById('vsdReadoutWord'),
  readoutSubEl: document.getElementById('vsdReadoutSub')
};

const quickSettingsModalEl = document.getElementById('quickSettingsModal');
const closeQuickSettingsBtnEl = document.getElementById('closeQuickSettingsBtn');

const blobUrlManager = createBlobUrlManager();

let currentProfile = { ...DEFAULT_PROFILE };
let allCards = [];
let isTapLocked = false;
let tapLockTimer = null;
let highlightClearTimer = null;
let activeTriggerEl = null;
let activeTapToken = 0;

function applyProfileClasses(profile) {
  appShellEl.classList.remove('font-small', 'font-medium', 'font-large');
  const fontKey = ['small', 'medium', 'large'].includes(profile.fontSize)
    ? profile.fontSize
    : 'medium';
  appShellEl.classList.add(`font-${fontKey}`);

  appShellEl.classList.remove('text-always', 'text-ontap', 'text-hidden');
  const textKey = ['always', 'ontap', 'hidden'].includes(profile.textMode)
    ? profile.textMode
    : 'always';
  appShellEl.classList.add(`text-${textKey}`);

  appShellEl.classList.toggle('is-reduced-motion', Boolean(profile.reducedMotion));
}

function clearActiveVisuals() {
  if (highlightClearTimer) {
    clearTimeout(highlightClearTimer);
    highlightClearTimer = null;
  }
  if (activeTriggerEl) {
    activeTriggerEl.classList.remove('is-active');
    activeTriggerEl = null;
  }
  speechStripEl.classList.remove('is-speaking');
  clearVsdReadoutHighlight(vsdElements);
}

function logCardTapInBackground(profileId, cardId) {
  // Ghi nền không chặn UI, không gây trễ chạm-ra-tiếng
  db.logs
    .add({
      profileId,
      cardId,
      timestamp: Date.now()
    })
    .catch(() => {});
}

function handleCardTap(card, triggerEl, { isVsd }) {
  // Khóa chạm chống spam 600ms (Hard Rule 3.2)
  if (isTapLocked) return;

  isTapLocked = true;
  childStageEl.classList.add('is-tap-locked');
  clearTimeout(tapLockTimer);
  tapLockTimer = setTimeout(() => {
    isTapLocked = false;
    childStageEl.classList.remove('is-tap-locked');
  }, TAP_LOCK_MS);

  clearActiveVisuals();

  const tapToken = ++activeTapToken;
  const startedAt = performance.now();
  const cat = CATEGORIES_BY_ID[card.category] || {
    bg_hex: '#EEF8F2',
    border_hex: '#2F855A',
    text_hex: '#1B4D33'
  };

  // Phản hồi tĩnh ngay lập tức: viền thẻ đậm + tô sáng nền chữ
  activeTriggerEl = triggerEl;
  triggerEl.classList.add('is-active');

  speechStripEl.style.setProperty('--speak-bg', cat.bg_hex);
  speechStripEl.style.setProperty('--speak-border', cat.border_hex);
  speechStripEl.style.setProperty('--speak-text', cat.text_hex);
  speechStripEl.classList.add('is-speaking');
  speechTextEl.textContent = card.spokenText || card.text;

  if (currentProfile.viewMode === 'vsd' || isVsd) {
    highlightVsdReadout(vsdElements, card);
  }

  // Ghi log nền vào IndexedDB (không await)
  logCardTapInBackground(currentProfile.id, card.id);

  // Phát âm thanh theo thứ tự ưu tiên 1 -> 2 -> 3
  playCardAudio(card, () => {
    if (tapToken !== activeTapToken) return;
    const elapsed = performance.now() - startedAt;
    const remain = Math.max(0, MIN_HIGHLIGHT_MS - elapsed);
    highlightClearTimer = setTimeout(() => {
      if (tapToken !== activeTapToken) return;
      if (activeTriggerEl === triggerEl) {
        triggerEl.classList.remove('is-active');
        activeTriggerEl = null;
      }
      speechStripEl.classList.remove('is-speaking');
    }, remain);
  }).catch(() => {});
}

function renderScreen() {
  // Giải phóng toàn bộ Blob URL cũ trước khi render lại DOM (Hard Rule 3.3)
  blobUrlManager.revokeAll();
  clearActiveVisuals();
  applyProfileClasses(currentProfile);

  const pinnedCards = renderPinnedRow(pinnedRowEl, allCards, {
    blobUrlManager,
    onCardTap: handleCardTap
  });

  const isVsd = currentProfile.viewMode === 'vsd';
  gridBoardEl.hidden = isVsd;
  vsdBoardEl.hidden = !isVsd;

  let activeCards = [];
  if (isVsd) {
    // Không render thẻ lưới ẩn để giữ DOM phẳng tối giản trên Android 2-3GB
    gridBoardEl.textContent = '';
    activeCards = renderVsdBoard(vsdElements, allCards, currentProfile, {
      onCardTap: handleCardTap
    });
  } else {
    vsdElements.hotspotsEl.textContent = '';
    activeCards = renderGridBoard(gridBoardEl, allCards, currentProfile, {
      blobUrlManager,
      onCardTap: handleCardTap
    });
  }

  preloadCardsAudio([...pinnedCards, ...activeCards]);
}

const quickSettings = initQuickSettings({
  lockBtn: childLockBtnEl,
  lockProgressEl,
  modalEl: quickSettingsModalEl,
  closeBtn: closeQuickSettingsBtnEl,
  async onUpdateProfile(patch) {
    currentProfile = normalizeProfile({ ...currentProfile, ...patch });
    quickSettings.sync(currentProfile);
    renderScreen();

    try {
      await db.profiles.put({ ...currentProfile });
    } catch (_err) {
      // Giữ trạng thái hiện tại trên giao diện nếu lưu nền gặp lỗi nhất thời
    }
  }
});

async function bootstrap() {
  initPwaStatus(() => {});

  try {
    await seedDatabase();
    const [savedProfile, cards] = await Promise.all([
      db.profiles.get(DEFAULT_PROFILE.id),
      db.cards.toArray()
    ]);

    currentProfile = normalizeProfile(savedProfile);
    allCards = cards;

    quickSettings.sync(currentProfile);
    renderScreen();
  } catch (err) {
    speechTextEl.textContent = `Không thể nạp dữ liệu cục bộ: ${
      err instanceof Error ? err.message : String(err)
    }`;
  }
}

function cleanupResources() {
  stopAudio();
  blobUrlManager.revokeAll();
}

window.addEventListener('pagehide', cleanupResources);
window.addEventListener('beforeunload', cleanupResources);

bootstrap();
