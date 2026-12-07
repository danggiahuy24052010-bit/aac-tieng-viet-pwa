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
import { initChildLock } from './ui/childLock.js';
import { createParentView } from './ui/parentView.js';
import { createPracticeView } from './ui/practiceView.js';
import { createGuideView } from './ui/guideView.js';

const TAP_LOCK_MS = 600;
const MIN_HIGHLIGHT_MS = 650;
const PINNED_EMERGENCY_IDS = new Set(['emg_dau', 'emg_giup_con']);

const appShellEl = document.getElementById('appShell');
const speechStripEl = document.getElementById('speechStrip');
const speechTextEl = document.getElementById('speechText');
const childLockBtnEl = document.getElementById('childLockBtn');
const lockProgressEl = document.getElementById('lockProgress');
const practiceLockBtnEl = document.getElementById('practiceLockBtn');
const practiceLockProgressEl = document.getElementById('practiceLockProgress');
const mathLockModalEl = document.getElementById('mathLockModal');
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

const parentViewEl = document.getElementById('parentView');
const cardEditorModalEl = document.getElementById('cardEditorModal');
const practiceViewEl = document.getElementById('practiceView');
const onboardingGuideModalEl = document.getElementById('onboardingGuideModal');
const handbookModalEl = document.getElementById('handbookModal');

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

  childLock.syncTooltips(profile.childLockMode || 'hold3s');
  practiceView.syncProfile(profile);
  guideView.syncProfile(profile);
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
  db.logs
    .add({
      profileId,
      cardId,
      timestamp: Date.now()
    })
    .catch(() => {});
}

function handleCardTap(card, triggerEl, { isVsd }) {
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

  activeTriggerEl = triggerEl;
  triggerEl.classList.add('is-active');

  speechStripEl.style.setProperty('--speak-bg', cat.bg_hex);
  speechStripEl.style.setProperty('--speak-border', cat.border_hex);
  speechStripEl.style.setProperty('--speak-text', cat.text_hex);
  speechStripEl.classList.add('is-speaking');
  speechTextEl.textContent = card.spokenText || card.text || 'Đang phát giọng thu...';

  if (currentProfile.viewMode === 'vsd' || isVsd) {
    highlightVsdReadout(vsdElements, card);
  }

  logCardTapInBackground(currentProfile.id, card.id);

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

function renderChildScreen() {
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

async function reloadFromDatabase() {
  const [savedProfile, cards] = await Promise.all([
    db.profiles.get(DEFAULT_PROFILE.id),
    db.cards.toArray()
  ]);
  currentProfile = normalizeProfile(savedProfile);
  allCards = cards;
}

async function loadPracticeData() {
  await reloadFromDatabase();
  const logs = await db.logs.toArray();
  return {
    cards: allCards,
    logs,
    profile: currentProfile
  };
}

const guideView = createGuideView({
  onboardingEl: onboardingGuideModalEl,
  handbookEl: handbookModalEl,
  async onCompleteFirstGuide() {
    currentProfile = normalizeProfile({ ...currentProfile, hasSeenGuide: true });
    try {
      await db.profiles.put({ ...currentProfile });
    } catch (_err) {
      // Giữ trạng thái đã xem trong phiên hiện tại nếu ghi nền gặp lỗi nhất thời
    }
  }
});

const practiceView = createPracticeView({
  overlayEl: practiceViewEl,
  onExitToBoard() {
    renderChildScreen();
  },
  onRequestData: loadPracticeData
});

const parentView = createParentView({
  overlayEl: parentViewEl,
  editorModalEl: cardEditorModalEl,

  async onToggleCardVisible(cardId, nextVisible) {
    if (PINNED_EMERGENCY_IDS.has(cardId)) return;
    await db.cards.update(cardId, { visible: Boolean(nextVisible) });
    await reloadFromDatabase();
    parentView.syncData(allCards, currentProfile);
    renderChildScreen();
  },

  async onSaveCard(cardToSave, mode) {
    await db.cards.put(cardToSave);
    await reloadFromDatabase();
    parentView.syncData(allCards, currentProfile, {
      switchToFilter: mode === 'create' ? 'custom' : undefined
    });
    renderChildScreen();
  },

  async onDeleteCard(cardId) {
    if (PINNED_EMERGENCY_IDS.has(cardId)) return;
    const target = allCards.find((c) => c.id === cardId);
    if (!target || !target.isCustom) return;
    await db.cards.delete(cardId);
    await reloadFromDatabase();
    parentView.syncData(allCards, currentProfile);
    renderChildScreen();
  },

  async onUpdateProfile(patch) {
    currentProfile = normalizeProfile({ ...currentProfile, ...patch });
    await db.profiles.put({ ...currentProfile });
    parentView.syncData(allCards, currentProfile);
    renderChildScreen();
  },

  async onBackupImported() {
    await reloadFromDatabase();
    parentView.syncData(allCards, currentProfile);
    renderChildScreen();
  },

  async onOpenPractice() {
    const data = await loadPracticeData();
    practiceView.open(data);
  },

  onOpenHandbook() {
    guideView.openHandbook();
  },

  isGuideOpen() {
    return guideView.isAnyOpen();
  },

  onClose() {
    guideView.closeAll();
    renderChildScreen();
  }
});

const childLock = initChildLock({
  lockButtons: [
    { btn: childLockBtnEl, progressEl: lockProgressEl },
    { btn: practiceLockBtnEl, progressEl: practiceLockProgressEl }
  ],
  mathModalEl: mathLockModalEl,
  getLockMode: () => currentProfile.childLockMode || 'hold3s',
  onUnlock() {
    if (practiceView.isOpen()) {
      practiceView.close({ notifyExit: false });
    }
    parentView.open(allCards, currentProfile);
  }
});

async function bootstrap() {
  initPwaStatus(() => {});

  try {
    await seedDatabase();
    await reloadFromDatabase();
    renderChildScreen();

    if (currentProfile.hasSeenGuide === false) {
      guideView.openOnboarding({ fromHandbook: false });
    }
  } catch (err) {
    speechTextEl.textContent = `Không thể nạp dữ liệu cục bộ: ${
      err instanceof Error ? err.message : String(err)
    }`;
  }
}

function cleanupResources() {
  practiceView.cleanup();
  parentView.cleanup();
  stopAudio();
  blobUrlManager.revokeAll();
}

window.addEventListener('pagehide', cleanupResources);
window.addEventListener('beforeunload', cleanupResources);

bootstrap();
