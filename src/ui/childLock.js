const HOLD_DURATION_MS = 3000;

function generateAdditionChallenge() {
  const a = Math.floor(Math.random() * 8) + 2; // 2..9
  const b = Math.floor(Math.random() * 8) + 2; // 2..9
  const answer = a + b;

  const options = new Set([answer]);
  while (options.size < 4) {
    const offset = Math.floor(Math.random() * 7) - 3; // -3..+3
    const candidate = answer + offset;
    if (candidate > 0 && candidate !== answer) {
      options.add(candidate);
    }
  }

  // Xáo trộn nhẹ 4 đáp án
  const list = Array.from(options);
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }

  return { a, b, answer, options: list };
}

/**
 * Khóa trẻ em ở nút ổ khóa góc trên phải:
 * - Mặc định ('hold3s'): nhấn giữ liên tục đủ 3 giây mới mở Khu vực Phụ huynh.
 * - Tùy chọn ('math'): mở hộp thoại xác nhận phép cộng 1 chữ số đơn giản.
 */
export function initChildLock({
  lockBtn,
  lockProgressEl,
  mathModalEl,
  getLockMode,
  onUnlock
}) {
  const mathQuestionEl = mathModalEl.querySelector('#mathLockQuestion');
  const mathOptionsEl = mathModalEl.querySelector('#mathLockOptions');
  const mathFeedbackEl = mathModalEl.querySelector('#mathLockFeedback');
  const mathCancelBtn = mathModalEl.querySelector('#mathLockCancelBtn');

  let holdStart = 0;
  let holdTimer = null;
  let currentChallenge = null;

  function cancelHold() {
    if (holdTimer) {
      clearInterval(holdTimer);
      holdTimer = null;
    }
    holdStart = 0;
    lockBtn.classList.remove('is-holding');
    lockProgressEl.style.width = '0%';
  }

  function closeMathModal() {
    mathModalEl.hidden = true;
    currentChallenge = null;
  }

  function renderMathChallenge(feedbackText = '') {
    currentChallenge = generateAdditionChallenge();
    mathQuestionEl.textContent = `${currentChallenge.a} + ${currentChallenge.b} = ?`;
    mathFeedbackEl.textContent = feedbackText;
    mathFeedbackEl.hidden = !feedbackText;

    mathOptionsEl.textContent = '';
    const fragment = document.createDocumentFragment();
    currentChallenge.options.forEach((num) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'math-opt-btn';
      btn.textContent = String(num);
      btn.addEventListener('click', () => {
        if (!currentChallenge) return;
        if (num === currentChallenge.answer) {
          closeMathModal();
          onUnlock();
        } else {
          renderMathChallenge('Chưa đúng, hãy thử phép tính mới.');
        }
      });
      fragment.appendChild(btn);
    });
    mathOptionsEl.appendChild(fragment);
  }

  function openMathModal() {
    renderMathChallenge('');
    mathModalEl.hidden = false;
  }

  function handlePointerDown(ev) {
    ev.preventDefault();
    if (getLockMode() === 'math') {
      openMathModal();
      return;
    }

    cancelHold();
    holdStart = Date.now();
    lockBtn.classList.add('is-holding');

    holdTimer = setInterval(() => {
      const elapsed = Date.now() - holdStart;
      const pct = Math.min(100, (elapsed / HOLD_DURATION_MS) * 100);
      lockProgressEl.style.width = `${pct}%`;

      if (elapsed >= HOLD_DURATION_MS) {
        cancelHold();
        onUnlock();
      }
    }, 50);
  }

  // Chặn bật menu ngữ cảnh khi giữ tay lâu trên Chrome Android
  lockBtn.addEventListener('contextmenu', (ev) => ev.preventDefault());
  lockBtn.addEventListener('pointerdown', handlePointerDown);
  lockBtn.addEventListener('pointerup', cancelHold);
  lockBtn.addEventListener('pointerleave', cancelHold);
  lockBtn.addEventListener('pointercancel', cancelHold);

  if (mathCancelBtn) {
    mathCancelBtn.addEventListener('click', closeMathModal);
  }

  mathModalEl.addEventListener('click', (ev) => {
    if (ev.target === mathModalEl) {
      closeMathModal();
    }
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !mathModalEl.hidden) {
      closeMathModal();
    }
  });

  return {
    closeMathModal,
    cancelHold
  };
}
