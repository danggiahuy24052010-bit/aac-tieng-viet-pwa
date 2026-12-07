import { CATEGORIES_BY_ID } from '../db/seed.js';
import { createBlobUrlManager } from '../utils/blobUrlManager.js';
import { playCardAudio, stopAudio } from '../utils/audioPlayer.js';
import { generatePracticeRound } from '../utils/practiceGenerator.js';

const FALLBACK_SVG_URL = '/assets/svg/fallback.svg';
const CORRECT_LOCK_MS = 600;
const ROUND_SIZE = 5;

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

function attachCardImage(imgEl, card, blobManager) {
  imgEl.alt = card.text || 'Hình minh họa';
  imgEl.draggable = false;
  imgEl.decoding = 'async';
  imgEl.onerror = null;

  if (card.imageBlob instanceof Blob && card.imageBlob.size > 0) {
    imgEl.src = blobManager.create(card.imageBlob);
    imgEl.className = 'practice-img is-photo';
  } else {
    imgEl.src = `/assets/svg/${card.id}.svg`;
    imgEl.className = 'practice-img is-svg';
    imgEl.onerror = () => {
      if (imgEl.dataset.fallbackApplied === '1') return;
      imgEl.dataset.fallbackApplied = '1';
      imgEl.src = FALLBACK_SVG_URL;
    };
  }
}

/**
 * Giao diện Góc Tập Đọc — Ghép Hình Với Chữ (Chặng 4).
 * - Tách riêng vòng đời Blob URL (practiceBlobManager), KHÔNG ảnh hưởng ảnh của gridView.
 * - Tuyệt đối KHÔNG ghi vào bảng db.logs.
 * - Phản hồi chọn sai kiểu Errorless (làm mờ nhẹ + vô hiệu hóa, không kêu lỗi, không chớp đỏ).
 * - Phản hồi chọn đúng tĩnh dịu (viền xanh lá + dấu tích ✓ + đọc lại từ 1 lần + khóa chạm 600ms).
 */
export function createPracticeView({ overlayEl, onExitToBoard, onRequestData }) {
  const backBtn = overlayEl.querySelector('#practiceBackBtn');
  const progressTextEl = overlayEl.querySelector('#practiceProgressText');
  const progressDotsEl = overlayEl.querySelector('#practiceProgressDots');

  const emptyStateEl = overlayEl.querySelector('#practiceEmptyState');
  const emptyMsgEl = overlayEl.querySelector('#practiceEmptyMsg');
  const emptyBackBtn = overlayEl.querySelector('#practiceEmptyBackBtn');

  const activeBodyEl = overlayEl.querySelector('#practiceActiveBody');
  const promptBoxEl = overlayEl.querySelector('#practicePromptBox');
  const promptVisualEl = overlayEl.querySelector('#practicePromptVisual');
  const pairedStripEl = overlayEl.querySelector('#practicePairedStrip');
  const replayBtn = overlayEl.querySelector('#practiceReplayBtn');
  const choicesGridEl = overlayEl.querySelector('#practiceChoicesGrid');
  const footerEl = overlayEl.querySelector('#practiceFooter');
  const nextBtn = overlayEl.querySelector('#practiceNextBtn');

  const doneBodyEl = overlayEl.querySelector('#practiceDoneBody');
  const doneWordsListEl = overlayEl.querySelector('#practiceDoneWords');
  const againBtn = overlayEl.querySelector('#practiceAgainBtn');
  const doneBackBtn = overlayEl.querySelector('#practiceDoneBackBtn');

  // Bộ quản lý Blob URL hoàn toàn độc lập với gridView
  const practiceBlobManager = createBlobUrlManager();

  let currentProfile = null;
  let questions = [];
  let currentIndex = 0;
  let questionSolved = false;
  let nextUnlockTimer = null;

  function clearTimers() {
    if (nextUnlockTimer) {
      clearTimeout(nextUnlockTimer);
      nextUnlockTimer = null;
    }
  }

  function applyProfileAppearance(profile) {
    overlayEl.classList.remove('font-small', 'font-medium', 'font-large');
    const fontKey = ['small', 'medium', 'large'].includes(profile?.fontSize)
      ? profile.fontSize
      : 'medium';
    overlayEl.classList.add(`font-${fontKey}`);
    overlayEl.classList.toggle('is-reduced-motion', Boolean(profile?.reducedMotion));
  }

  function renderProgress() {
    const total = questions.length || ROUND_SIZE;
    const shownIndex = Math.min(currentIndex + 1, total);
    progressTextEl.textContent = `Câu ${shownIndex} / ${total}`;

    progressDotsEl.textContent = '';
    const frag = document.createDocumentFragment();
    for (let i = 0; i < total; i++) {
      const dot = document.createElement('span');
      dot.className =
        i < currentIndex
          ? 'p-dot is-done'
          : i === currentIndex
            ? 'p-dot is-current'
            : 'p-dot';
      frag.appendChild(dot);
    }
    progressDotsEl.appendChild(frag);
  }

  function renderPairedReveal(card) {
    pairedStripEl.textContent = '';

    const checkSpan = document.createElement('span');
    checkSpan.className = 'practice-check-badge';
    checkSpan.setAttribute('aria-hidden', 'true');
    checkSpan.textContent = '✓';

    const thumbWrap = document.createElement('span');
    thumbWrap.className = 'practice-pair-thumb';
    const thumbImg = document.createElement('img');
    attachCardImage(thumbImg, card, practiceBlobManager);
    thumbWrap.appendChild(thumbImg);

    const wordSpan = document.createElement('span');
    wordSpan.className = 'practice-pair-word';
    wordSpan.textContent = card.text;

    pairedStripEl.appendChild(checkSpan);
    pairedStripEl.appendChild(thumbWrap);
    pairedStripEl.appendChild(wordSpan);
    pairedStripEl.hidden = false;
  }

  function renderQuestion() {
    clearTimers();
    stopAudio();
    practiceBlobManager.revokeAll();

    const q = questions[currentIndex];
    if (!q) {
      renderDoneScreen();
      return;
    }

    questionSolved = false;
    emptyStateEl.hidden = true;
    doneBodyEl.hidden = true;
    activeBodyEl.hidden = false;
    footerEl.hidden = true;
    pairedStripEl.hidden = true;
    promptBoxEl.classList.remove('is-solved');

    renderProgress();

    const direction =
      currentProfile?.practiceDirection === 'text_to_image'
        ? 'text_to_image'
        : 'image_to_text';
    const target = q.target;

    // 1. Vùng đề bài phía trên
    promptVisualEl.textContent = '';
    if (direction === 'text_to_image') {
      const wordCard = document.createElement('div');
      wordCard.className = 'practice-prompt-word';
      wordCard.textContent = target.text;
      promptVisualEl.appendChild(wordCard);
    } else {
      const imgWrap = document.createElement('div');
      imgWrap.className = 'practice-prompt-media';
      const img = document.createElement('img');
      attachCardImage(img, target, practiceBlobManager);
      imgWrap.appendChild(img);
      promptVisualEl.appendChild(imgWrap);
    }

    // 2. Vùng lựa chọn phía dưới (2 hoặc 3 thẻ lớn)
    choicesGridEl.textContent = '';
    choicesGridEl.className =
      q.options.length === 3 ? 'practice-choices cols-3' : 'practice-choices cols-2';

    const frag = document.createDocumentFragment();
    q.options.forEach((optionCard) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        direction === 'text_to_image'
          ? 'practice-choice-btn is-image-choice'
          : 'practice-choice-btn is-text-choice';
      btn.dataset.cardId = optionCard.id;
      btn.setAttribute('aria-label', optionCard.text);
      applyCategoryColors(btn, optionCard.category);

      if (direction === 'text_to_image') {
        const media = document.createElement('span');
        media.className = 'practice-choice-media';
        const img = document.createElement('img');
        attachCardImage(img, optionCard, practiceBlobManager);
        media.appendChild(img);
        btn.appendChild(media);
      } else {
        const textSpan = document.createElement('span');
        textSpan.className = 'practice-choice-text';
        textSpan.textContent = optionCard.text;
        btn.appendChild(textSpan);
      }

      btn.addEventListener('click', () => {
        handleChoiceSelect(optionCard, btn, target);
      });

      frag.appendChild(btn);
    });
    choicesGridEl.appendChild(frag);

    // 3. Tự động đọc đề bài 1 lần (xử lý êm nếu trình duyệt chặn autoplay)
    playCardAudio(target).catch(() => {});
  }

  function handleChoiceSelect(selectedCard, btnEl, targetCard) {
    if (questionSolved || btnEl.disabled) return;

    // Chọn SAI (Errorless): tuyệt đối không tiếng báo sai, không chớp đỏ, không rung
    if (selectedCard.id !== targetCard.id) {
      btnEl.disabled = true;
      btnEl.classList.add('is-wrong-dimmed');
      return;
    }

    // Chọn ĐÚNG: phản hồi tĩnh dịu + ghép rõ Hình & Chữ + đọc lại 1 lần + khóa chạm 600ms
    questionSolved = true;
    promptBoxEl.classList.add('is-solved');

    choicesGridEl.querySelectorAll('.practice-choice-btn').forEach((choiceBtn) => {
      choiceBtn.disabled = true;
      if (choiceBtn !== btnEl) {
        choiceBtn.classList.add('is-other-muted');
      }
    });

    btnEl.classList.add('is-correct');
    const checkMark = document.createElement('span');
    checkMark.className = 'choice-check-mark';
    checkMark.setAttribute('aria-hidden', 'true');
    checkMark.textContent = '✓';
    btnEl.appendChild(checkMark);

    renderPairedReveal(targetCard);

    // Đọc lại đúng từ vừa chọn 1 lần (không hiệu ứng kèn/pháo hoa)
    playCardAudio(targetCard).catch(() => {});

    const isLast = currentIndex >= questions.length - 1;
    nextBtn.textContent = isLast ? 'Xem kết quả →' : 'Câu tiếp theo →';
    nextBtn.disabled = true;
    footerEl.hidden = false;

    // Khóa chống spam 600ms để bé đủ nhịp nhìn cặp Hình + Chữ trước khi bấm tiếp
    clearTimers();
    nextUnlockTimer = setTimeout(() => {
      nextBtn.disabled = false;
    }, CORRECT_LOCK_MS);
  }

  function renderDoneScreen() {
    clearTimers();
    stopAudio();
    practiceBlobManager.revokeAll();

    activeBodyEl.hidden = true;
    emptyStateEl.hidden = true;
    footerEl.hidden = true;
    doneBodyEl.hidden = false;

    progressTextEl.textContent = `Hoàn thành ${questions.length} / ${questions.length}`;
    progressDotsEl.textContent = '';
    for (let i = 0; i < questions.length; i++) {
      const dot = document.createElement('span');
      dot.className = 'p-dot is-done';
      progressDotsEl.appendChild(dot);
    }

    doneWordsListEl.textContent = '';
    const frag = document.createDocumentFragment();
    questions.forEach((q, idx) => {
      const li = document.createElement('li');
      li.className = 'practice-done-item';
      applyCategoryColors(li, q.target.category);
      li.textContent = `${idx + 1}. ${q.target.text}`;
      frag.appendChild(li);
    });
    doneWordsListEl.appendChild(frag);
  }

  function startNewRound({ cards, logs, profile }) {
    currentProfile = profile;
    applyProfileAppearance(profile);

    const round = generatePracticeRound({
      cards,
      logs,
      choiceCount: profile?.practiceChoices ?? 2,
      roundSize: ROUND_SIZE
    });

    if (!round.ready) {
      clearTimers();
      stopAudio();
      practiceBlobManager.revokeAll();
      questions = [];
      currentIndex = 0;

      progressTextEl.textContent = 'Góc Tập đọc';
      progressDotsEl.textContent = '';
      activeBodyEl.hidden = true;
      doneBodyEl.hidden = true;
      footerEl.hidden = true;
      emptyMsgEl.textContent = round.reason;
      emptyStateEl.hidden = false;
      return;
    }

    questions = round.questions;
    currentIndex = 0;
    renderQuestion();
  }

  function open(data) {
    stopAudio();
    overlayEl.hidden = false;
    startNewRound(data);
  }

  function close({ notifyExit = true } = {}) {
    clearTimers();
    stopAudio();
    practiceBlobManager.revokeAll();
    overlayEl.hidden = true;
    if (notifyExit) {
      onExitToBoard?.();
    }
  }

  replayBtn.addEventListener('click', () => {
    const q = questions[currentIndex];
    if (!q) return;
    playCardAudio(q.target).catch(() => {});
  });

  nextBtn.addEventListener('click', () => {
    if (nextBtn.disabled) return;
    currentIndex += 1;
    if (currentIndex < questions.length) {
      renderQuestion();
    } else {
      renderDoneScreen();
    }
  });

  againBtn.addEventListener('click', async () => {
    const freshData = await onRequestData?.();
    if (freshData) {
      startNewRound(freshData);
    }
  });

  backBtn.addEventListener('click', () => close({ notifyExit: true }));
  emptyBackBtn.addEventListener('click', () => close({ notifyExit: true }));
  doneBackBtn.addEventListener('click', () => close({ notifyExit: true }));

  return {
    open,
    close,
    syncProfile(profile) {
      currentProfile = profile;
      applyProfileAppearance(profile);
    },
    isOpen() {
      return !overlayEl.hidden;
    },
    cleanup() {
      clearTimers();
      practiceBlobManager.revokeAll();
    }
  };
}
