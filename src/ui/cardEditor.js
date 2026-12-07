import { CATEGORIES_BY_ID } from '../db/seed.js';
import { compressImage } from '../utils/compressImage.js';
import { createBlobUrlManager } from '../utils/blobUrlManager.js';
import { createAudioRecorderSession, MAX_RECORD_MS } from '../utils/audioRecorder.js';
import { playCardAudio, stopAudio } from '../utils/audioPlayer.js';

const PINNED_EMERGENCY_IDS = new Set(['emg_dau', 'emg_giup_con']);
const FALLBACK_SVG_URL = '/assets/svg/fallback.svg';
const CATEGORY_LIST = Object.values(CATEGORIES_BY_ID);

function formatSec(ms) {
  return (ms / 1000).toFixed(1);
}

function formatKB(bytes) {
  return (bytes / 1024).toFixed(1) + ' KB';
}

/**
 * Trình chỉnh sửa 1 màn hình duy nhất cho cả:
 * - Luồng A: Sửa thẻ có sẵn (ưu tiên 2 nút lớn Đổi ảnh & Thu giọng + Nghe thử + Lưu)
 * - Luồng B: Tạo thẻ mới không ép gõ chữ (mặc định nhóm Cam food_object;
 *            nếu để trống chữ thì chỉ cần đủ Ảnh + Giọng ghi âm là lưu được).
 */
export function createCardEditor({ modalEl, onSaveCard, onDeleteCard }) {
  const titleEl = modalEl.querySelector('#editorTitle');
  const closeBtn = modalEl.querySelector('#editorCloseBtn');
  const previewImgEl = modalEl.querySelector('#editorPreviewImg');
  const previewEmptyEl = modalEl.querySelector('#editorPreviewEmpty');
  const imageMetaEl = modalEl.querySelector('#editorImageMeta');
  const pickImageBtn = modalEl.querySelector('#editorPickImageBtn');
  const imageInputEl = modalEl.querySelector('#editorImageInput');

  const recordBtn = modalEl.querySelector('#editorRecordBtn');
  const playTestBtn = modalEl.querySelector('#editorPlayTestBtn');
  const audioStatusEl = modalEl.querySelector('#editorAudioStatus');
  const errorBoxEl = modalEl.querySelector('#editorErrorBox');

  const textInputEl = modalEl.querySelector('#editorTextInput');
  const categoryGridEl = modalEl.querySelector('#editorCategoryGrid');

  const resetDefaultBtn = modalEl.querySelector('#editorResetDefaultBtn');
  const deleteCustomBtn = modalEl.querySelector('#editorDeleteCustomBtn');
  const saveHintEl = modalEl.querySelector('#editorSaveHint');
  const saveBtn = modalEl.querySelector('#editorSaveBtn');

  const previewUrlManager = createBlobUrlManager();

  let mode = 'edit'; // 'edit' | 'create'
  let originalCard = null;
  let allCardsSnapshot = [];

  let draftImageBlob = null;
  let draftAudioBlob = null;
  let draftCategory = 'food_object';
  let isCompressingImage = false;
  let deleteConfirmArmed = false;
  let deleteConfirmTimer = null;

  const recorder = createAudioRecorderSession({
    onTick(elapsedMs, maxMs) {
      recordBtn.textContent = `Dừng thu (${formatSec(elapsedMs)}s / ${Math.round(maxMs / 1000)}s)`;
      audioStatusEl.textContent = `Đang thu âm... (${formatSec(elapsedMs)}s / 5.0s)`;
    },
    onFinish({ blob, durationMs }) {
      draftAudioBlob = blob;
      recordBtn.classList.remove('is-recording');
      recordBtn.textContent = 'Thu lại giọng nói';
      audioStatusEl.textContent = `Đã thu giọng người thân: ${formatSec(durationMs)}s (${formatKB(blob.size)})`;
      showError('');
      syncControls();
    },
    onError(message) {
      recordBtn.classList.remove('is-recording');
      recordBtn.textContent = draftAudioBlob ? 'Thu lại giọng nói' : 'Thu giọng người thân';
      showError(message);
      syncControls();
    }
  });

  function showError(msg) {
    errorBoxEl.textContent = msg || '';
    errorBoxEl.hidden = !msg;
  }

  function disarmDeleteConfirm() {
    deleteConfirmArmed = false;
    clearTimeout(deleteConfirmTimer);
    deleteConfirmTimer = null;
    deleteCustomBtn.textContent = 'Xóa thẻ tự tạo';
    deleteCustomBtn.classList.remove('is-armed');
  }

  function renderCategoryButtons() {
    categoryGridEl.textContent = '';
    const fragment = document.createDocumentFragment();

    CATEGORY_LIST.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cat-pick-btn';
      btn.dataset.categoryId = cat.id;
      btn.textContent = cat.name;
      btn.style.setProperty('--c-bg', cat.bg_hex);
      btn.style.setProperty('--c-border', cat.border_hex);
      btn.style.setProperty('--c-text', cat.text_hex);

      btn.addEventListener('click', () => {
        draftCategory = cat.id;
        syncCategorySelection();
      });

      fragment.appendChild(btn);
    });

    categoryGridEl.appendChild(fragment);
  }

  function syncCategorySelection() {
    categoryGridEl.querySelectorAll('.cat-pick-btn').forEach((btn) => {
      const active = btn.dataset.categoryId === draftCategory;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function renderImagePreview() {
    previewUrlManager.revokeAll();
    previewImgEl.onerror = null;

    if (draftImageBlob instanceof Blob && draftImageBlob.size > 0) {
      previewImgEl.src = previewUrlManager.create(draftImageBlob);
      previewImgEl.className = 'editor-preview-img is-photo';
      previewImgEl.hidden = false;
      previewEmptyEl.hidden = true;
      imageMetaEl.textContent = `Ảnh đã chọn: ${formatKB(draftImageBlob.size)} (nén tối đa 400×400px)`;
      return;
    }

    if (mode === 'edit' && originalCard && !originalCard.isCustom) {
      previewImgEl.src = `/assets/svg/${originalCard.id}.svg`;
      previewImgEl.className = 'editor-preview-img is-svg';
      previewImgEl.onerror = () => {
        previewImgEl.onerror = null;
        previewImgEl.src = FALLBACK_SVG_URL;
      };
      previewImgEl.hidden = false;
      previewEmptyEl.hidden = true;
      imageMetaEl.textContent = 'Đang dùng biểu tượng mặc định của ứng dụng.';
      return;
    }

    previewImgEl.removeAttribute('src');
    previewImgEl.hidden = true;
    previewEmptyEl.hidden = false;
    imageMetaEl.textContent = 'Chưa có ảnh — bấm nút bên dưới để chụp hoặc chọn từ thư viện.';
  }

  function syncAudioSummary() {
    if (recorder.isRecording()) return;

    if (draftAudioBlob instanceof Blob && draftAudioBlob.size > 0) {
      recordBtn.textContent = 'Thu lại giọng nói';
      audioStatusEl.textContent = `Đã có bản thu giọng người thân (${formatKB(draftAudioBlob.size)}).`;
    } else if (mode === 'edit' && originalCard && !originalCard.isCustom) {
      recordBtn.textContent = 'Thu giọng người thân';
      audioStatusEl.textContent = 'Đang dùng giọng đọc mặc định (tối đa 5 giây nếu thu mới).';
    } else {
      recordBtn.textContent = 'Thu giọng người thân';
      audioStatusEl.textContent = 'Chưa có giọng ghi âm (bấm để thu, tối đa 5 giây).';
    }
  }

  function syncControls() {
    const isRec = recorder.isRecording();
    const trimmedText = textInputEl.value.trim();
    const hasImage = draftImageBlob instanceof Blob && draftImageBlob.size > 0;
    const hasAudio = draftAudioBlob instanceof Blob && draftAudioBlob.size > 0;

    pickImageBtn.disabled = isCompressingImage || isRec;
    playTestBtn.disabled =
      isRec || (!hasAudio && mode === 'create' && !trimmedText);

    // Xác thực Luồng B: nếu bỏ trống chữ thì bắt buộc có đủ Ảnh + Giọng ghi âm
    let canSave = !isRec && !isCompressingImage;
    let hintText = '';

    if (mode === 'create') {
      if (!trimmedText) {
        canSave = canSave && hasImage && hasAudio;
        if (!hasImage && !hasAudio) {
          hintText = 'Tạo nhanh không cần gõ chữ: hãy thêm Ảnh và Giọng ghi âm để lưu.';
        } else if (!hasImage) {
          hintText = 'Còn thiếu Ảnh — bấm "Chụp / Chọn ảnh" để bật nút Lưu.';
        } else if (!hasAudio) {
          hintText = 'Còn thiếu Giọng ghi âm — bấm "Thu giọng người thân" để bật nút Lưu.';
        } else {
          hintText = 'Đã đủ Ảnh + Giọng nói, có thể bấm Lưu ngay không cần gõ chữ.';
        }
      } else {
        hintText = 'Bạn có thể lưu ngay hoặc bổ sung thêm Ảnh / Giọng nói cho bé dễ nhận biết.';
      }
    } else {
      const hasCustomMedia = hasImage || hasAudio;
      resetDefaultBtn.hidden = Boolean(originalCard?.isCustom);
      resetDefaultBtn.disabled = isRec || !hasCustomMedia;
      deleteCustomBtn.hidden = !originalCard?.isCustom;
      hintText = originalCard && PINNED_EMERGENCY_IDS.has(originalCard.id)
        ? 'Nút khẩn cấp luôn được ghim cố định; phụ huynh vẫn đổi ảnh và giọng thu thoải mái.'
        : 'Giữ nguyên chữ và nhóm màu cũ nếu bạn chỉ muốn đổi ảnh hoặc thu lại giọng.';
    }

    saveBtn.disabled = !canSave;
    saveHintEl.textContent = hintText;
    saveHintEl.hidden = !hintText;
  }

  function computeNextCustomPriority(cards) {
    const nonPinnedPriorities = cards
      .filter((c) => !PINNED_EMERGENCY_IDS.has(c.id))
      .map((c) => Number(c.priority))
      .filter((n) => Number.isFinite(n));

    const minPriority = nonPinnedPriorities.length > 0 ? Math.min(...nonPinnedPriorities) : 3;
    return Math.floor(minPriority) - 1;
  }

  function openEdit(card, allCards) {
    mode = 'edit';
    originalCard = card;
    allCardsSnapshot = allCards || [];
    draftImageBlob = card.imageBlob instanceof Blob ? card.imageBlob : null;
    draftAudioBlob = card.audioBlob instanceof Blob ? card.audioBlob : null;
    draftCategory = card.category || 'food_object';

    titleEl.textContent = card.text ? `Sửa thẻ: ${card.text}` : 'Sửa thẻ tự tạo';
    textInputEl.value = card.text || '';
    imageInputEl.value = '';
    resetDefaultBtn.hidden = Boolean(card.isCustom);
    deleteCustomBtn.hidden = !card.isCustom;

    disarmDeleteConfirm();
    showError('');
    syncCategorySelection();
    renderImagePreview();
    syncAudioSummary();
    syncControls();
    modalEl.hidden = false;
  }

  function openCreate(allCards) {
    mode = 'create';
    originalCard = null;
    allCardsSnapshot = allCards || [];
    draftImageBlob = null;
    draftAudioBlob = null;
    draftCategory = 'food_object'; // Mặc định nhóm Cam để giảm chạm (Luồng B)

    titleEl.textContent = 'Thêm thẻ mới';
    textInputEl.value = '';
    imageInputEl.value = '';
    resetDefaultBtn.hidden = true;
    deleteCustomBtn.hidden = true;

    disarmDeleteConfirm();
    showError('');
    syncCategorySelection();
    renderImagePreview();
    syncAudioSummary();
    syncControls();
    modalEl.hidden = false;
  }

  function close() {
    recorder.cancel();
    stopAudio();
    disarmDeleteConfirm();
    previewUrlManager.revokeAll();
    previewImgEl.removeAttribute('src');
    imageInputEl.value = '';
    recordBtn.classList.remove('is-recording');
    modalEl.hidden = true;
  }

  // ---- Sự kiện chọn/nén ảnh ----
  pickImageBtn.addEventListener('click', () => {
    if (isCompressingImage || recorder.isRecording()) return;
    imageInputEl.value = '';
    imageInputEl.click();
  });

  imageInputEl.addEventListener('change', async (ev) => {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;

    isCompressingImage = true;
    showError('');
    imageMetaEl.textContent = 'Đang nén ảnh cho nhẹ máy...';
    syncControls();

    try {
      const compressed = await compressImage(file, {
        maxSize: 400,
        quality: 0.78,
        mode: 'contain'
      });
      draftImageBlob = compressed;
      renderImagePreview();
    } catch (err) {
      showError(
        err instanceof Error
          ? `Không thể xử lý ảnh: ${err.message}`
          : 'Không thể đọc ảnh đã chọn. Vui lòng thử lại hoặc kiểm tra quyền truy cập ảnh.'
      );
      renderImagePreview();
    } finally {
      isCompressingImage = false;
      imageInputEl.value = '';
      syncControls();
    }
  });

  // ---- Sự kiện thu âm & nghe thử ----
  recordBtn.addEventListener('click', async () => {
    stopAudio();
    showError('');

    if (recorder.isRecording()) {
      recorder.stop();
      return;
    }

    recordBtn.classList.add('is-recording');
    recordBtn.textContent = `Dừng thu (0.0s / ${Math.round(MAX_RECORD_MS / 1000)}s)`;
    syncControls();

    const started = await recorder.start();
    if (!started) {
      recordBtn.classList.remove('is-recording');
      syncAudioSummary();
      syncControls();
    }
  });

  playTestBtn.addEventListener('click', () => {
    if (recorder.isRecording()) return;
    showError('');

    const trimmedText = textInputEl.value.trim();
    const previewCard = {
      id: originalCard?.id || 'draft_preview',
      text: trimmedText,
      spokenText:
        mode === 'edit' && originalCard && trimmedText === (originalCard.text || '')
          ? originalCard.spokenText || trimmedText
          : trimmedText,
      audioUrl: mode === 'edit' && !draftAudioBlob ? originalCard?.audioUrl || '' : '',
      audioBlob: draftAudioBlob
    };

    playTestBtn.textContent = 'Đang phát...';
    playCardAudio(previewCard, () => {
      playTestBtn.textContent = 'Nghe thử';
    }).catch(() => {
      playTestBtn.textContent = 'Nghe thử';
    });
  });

  // ---- Khôi phục mặc định (cho thẻ sẵn có) ----
  resetDefaultBtn.addEventListener('click', () => {
    if (mode !== 'edit' || !originalCard || originalCard.isCustom) return;
    stopAudio();
    draftImageBlob = null;
    draftAudioBlob = null;
    showError('');
    renderImagePreview();
    syncAudioSummary();
    syncControls();
  });

  // ---- Xóa thẻ tự tạo (xác nhận 2 bước phẳng, không dùng alert/confirm trình duyệt) ----
  deleteCustomBtn.addEventListener('click', async () => {
    if (mode !== 'edit' || !originalCard || !originalCard.isCustom) return;
    if (!deleteConfirmArmed) {
      deleteConfirmArmed = true;
      deleteCustomBtn.textContent = 'Bấm lại để xác nhận xóa';
      deleteCustomBtn.classList.add('is-armed');
      deleteConfirmTimer = setTimeout(disarmDeleteConfirm, 4000);
      return;
    }

    const cardIdToDelete = originalCard.id;
    close();
    await onDeleteCard(cardIdToDelete);
  });

  // ---- Nhập chữ tùy chọn ----
  textInputEl.addEventListener('input', () => {
    syncControls();
  });

  // ---- Lưu thẻ vào IndexedDB ----
  saveBtn.addEventListener('click', async () => {
    if (saveBtn.disabled || recorder.isRecording() || isCompressingImage) return;

    const trimmedText = textInputEl.value.trim();

    let cardToSave;
    if (mode === 'create') {
      cardToSave = {
        id: `custom_${Date.now()}`,
        text: trimmedText,
        spokenText: trimmedText,
        category: draftCategory || 'food_object',
        tier: 1,
        priority: computeNextCustomPriority(allCardsSnapshot),
        pinned: false,
        visible: true,
        visualType: 'real_photo',
        imageUrl: '',
        imageBlob: draftImageBlob,
        audioUrl: '',
        audioBlob: draftAudioBlob,
        isCustom: true
      };
    } else {
      const textChanged = trimmedText !== (originalCard.text || '');
      const isEmergencyPinned = PINNED_EMERGENCY_IDS.has(originalCard.id);
      cardToSave = {
        ...originalCard,
        text: trimmedText,
        spokenText: textChanged ? trimmedText : originalCard.spokenText || trimmedText,
        category: draftCategory || originalCard.category || 'food_object',
        pinned: isEmergencyPinned ? true : Boolean(originalCard.pinned),
        visible: isEmergencyPinned ? true : Boolean(originalCard.visible),
        imageBlob: draftImageBlob,
        audioBlob: draftAudioBlob
      };
    }

    saveBtn.disabled = true;
    try {
      await onSaveCard(cardToSave, mode);
      close();
    } catch (err) {
      showError(
        `Không thể lưu thẻ: ${err instanceof Error ? err.message : 'lỗi ghi bộ nhớ cục bộ'}`
      );
      syncControls();
    }
  });

  closeBtn.addEventListener('click', close);

  renderCategoryButtons();

  return {
    openEdit,
    openCreate,
    close,
    isOpen() {
      return !modalEl.hidden;
    }
  };
}
