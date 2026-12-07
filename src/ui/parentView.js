import { stopAudio } from '../utils/audioPlayer.js';
import { createCardEditor } from './cardEditor.js';
import { createParentCardsTab } from './parentCardsTab.js';
import { createParentSettingsTab } from './parentSettingsTab.js';
import { createParentLogsTab } from './parentLogsTab.js';

/**
 * Khung Khu vực Phụ huynh toàn màn hình phẳng tĩnh gồm 3 tab:
 * (a) Thẻ từ  |  (b) Cài đặt bé  |  (c) Nhật ký
 */
export function createParentView({
  overlayEl,
  editorModalEl,
  onToggleCardVisible,
  onSaveCard,
  onDeleteCard,
  onUpdateProfile,
  onBackupImported,
  onOpenPractice,
  onOpenHandbook,
  isGuideOpen,
  onClose
}) {
  const handbookBtn = overlayEl.querySelector('#parentHandbookBtn');
  const exitBtn = overlayEl.querySelector('#parentExitBtn');
  const tabBtns = Array.from(overlayEl.querySelectorAll('[data-parent-tab]'));
  const panels = {
    cards: overlayEl.querySelector('#parentTabCards'),
    settings: overlayEl.querySelector('#parentTabSettings'),
    logs: overlayEl.querySelector('#parentTabLogs')
  };

  let activeTab = 'cards';
  let latestCards = [];
  let latestProfile = null;

  const cardEditor = createCardEditor({
    modalEl: editorModalEl,
    async onSaveCard(cardToSave, mode) {
      await onSaveCard(cardToSave, mode);
    },
    async onDeleteCard(cardId) {
      await onDeleteCard(cardId);
    }
  });

  const cardsTab = createParentCardsTab({
    containerEl: panels.cards,
    onToggleVisible: onToggleCardVisible,
    onOpenEdit(card) {
      cardEditor.openEdit(card, latestCards);
    },
    onOpenCreate() {
      cardEditor.openCreate(latestCards);
    }
  });

  const settingsTab = createParentSettingsTab({
    containerEl: panels.settings,
    onUpdateProfile,
    onBackupImported,
    onOpenPractice() {
      cardEditor.close();
      cardsTab.cleanup();
      logsTab.cleanup();
      stopAudio();
      overlayEl.hidden = true;
      onOpenPractice?.();
    }
  });

  const logsTab = createParentLogsTab({
    containerEl: panels.logs
  });

  function switchTab(tabId) {
    activeTab = panels[tabId] ? tabId : 'cards';

    tabBtns.forEach((btn) => {
      const isSelected = btn.dataset.parentTab === activeTab;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-selected', String(isSelected));
    });

    Object.entries(panels).forEach(([key, panelEl]) => {
      if (panelEl) {
        panelEl.hidden = key !== activeTab;
      }
    });

    if (activeTab === 'logs') {
      logsTab.refresh(latestCards);
    }
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      switchTab(btn.dataset.parentTab);
    });
  });

  function open(cards, profile) {
    stopAudio();
    latestCards = cards || [];
    latestProfile = profile || null;
    cardsTab.update(latestCards, latestProfile);
    settingsTab.sync(latestProfile);
    overlayEl.hidden = false;
    switchTab(activeTab);
  }

  function syncData(cards, profile, options = {}) {
    latestCards = cards || [];
    latestProfile = profile || null;
    if (!overlayEl.hidden) {
      cardsTab.update(latestCards, latestProfile, options);
      settingsTab.sync(latestProfile);
      if (activeTab === 'logs') {
        logsTab.refresh(latestCards);
      }
    }
  }

  function close() {
    cardEditor.close();
    cardsTab.cleanup();
    logsTab.cleanup();
    stopAudio();
    overlayEl.hidden = true;
    onClose?.();
  }

  if (handbookBtn) {
    handbookBtn.addEventListener('click', () => {
      stopAudio();
      onOpenHandbook?.();
    });
  }

  exitBtn.addEventListener('click', close);

  window.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    if (isGuideOpen?.()) return;
    if (cardEditor.isOpen()) {
      cardEditor.close();
    } else if (!overlayEl.hidden) {
      close();
    }
  });

  return {
    open,
    close,
    syncData,
    isOpen() {
      return !overlayEl.hidden;
    },
    cleanup() {
      cardEditor.close();
      cardsTab.cleanup();
      logsTab.cleanup();
    }
  };
}
