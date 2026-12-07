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

  const list = Array.from(options);
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }

  return { a, b, answer, options: list };
}

/**
 * Khóa trẻ em cho một hoặc nhiều nút ổ khóa kín đáo (Bảng nói + Góc Tập đọc):
 * - Mặc định ('hold3s'): nhấn giữ liên tục đủ 3 giây mới mở Khu vực Phụ huynh.
 * - Tùy chọn ('math'): mở hộp thoại xác nhận phép cộng 1 chữ số đơn giản.
 */
export function initChildLock({
  lockBtn,
  lockProgressEl,
  lockButtons,
  mathModalEl,
  getLockMode,
  onUnlock
}) {
  const mathQuestionEl = mathModalEl.querySelector('#mathLockQuestion');
  const mathOptionsEl = mathModalEl.querySelector('#mathLockOptions');
  const mathFeedbackEl = mathModalEl.querySelector('#mathLockFeedback');
  const mathCancelBtn = mathModalEl.querySelector('#mathLockCancelBtn');

  const targets =
    Array.isArray(lockButtons) && lockButtons.length > 0
      ? lockButtons.filter((item) => item && item.btn && item.progressEl)
      : lockBtn && lockProgressEl
        ? [{ btn: lockBtn, progressEl: lockProgressEl }]
        : [];

  let holdStart = 0;
  let holdTimer = null;
  let activeHoldTarget = null;
  let currentChallenge = null;

  function cancelHold() {
    if (holdTimer) {
      clearInterval(holdTimer);
      holdTimer = null;
    }
    holdStart = 0;
    if (activeHoldTarget) {
      activeHoldTarget.btn.classList.remove('is-holding');
      activeHoldTarget.progressEl.style.width = '0%';
      activeHoldTarget = null;
    }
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

  targets.forEach((target) => {
    const { btn, progressEl } = target;

    // Chặn bật menu ngữ cảnh khi giữ tay lâu trên Chrome Android
    btn.addEventListener('contextmenu', (ev) => ev.preventDefault());

    btn.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      if (getLockMode() === 'math') {
        openMathModal();
        return;
      }

      cancelHold();
      activeHoldTarget = target;
      holdStart = Date.now();
      btn.classList.add('is-holding');

      holdTimer = setInterval(() => {
        const elapsed = Date.now() - holdStart;
        const pct = Math.min(100, (elapsed / HOLD_DURATION_MS) * 100);
        progressEl.style.width = `${pct}%`;

        if (elapsed >= HOLD_DURATION_MS) {
          cancelHold();
          onUnlock();
        }
      }, 50);
    });

    btn.addEventListener('pointerup', cancelHold);
    btn.addEventListener('pointerleave', cancelHold);
    btn.addEventListener('pointercancel', cancelHold);
  });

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
    cancelHold,
    syncTooltips(mode) {
      const isMath = mode === 'math';
      const title = isMath
        ? 'Chạm để mở khóa bằng phép cộng đơn giản'
        : 'Nhấn giữ 3 giây để mở Khu vực Phụ huynh';
      const aria = isMath
        ? 'Khu vực Phụ huynh, chạm để xác nhận phép cộng'
        : 'Khu vực Phụ huynh, nhấn giữ 3 giây để mở';

      targets.forEach(({ btn }) => {
        btn.title = title;
        btn.setAttribute('aria-label', aria);
      });
    }
  };
}
