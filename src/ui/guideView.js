import { stopAudio } from '../utils/audioPlayer.js';

const ONBOARDING_STEPS = [
  {
    title: 'Bảng nói của bé',
    desc: 'Bé chạm vào từng hình để phát tiếng nói ngay lập tức. Hai nút Đau và Giúp con luôn cố định ở hàng trên cùng để bé tìm thật nhanh mỗi khi cần.',
    tip: 'Có thể chọn hiển thị 6, 9 hoặc 12 nút tùy độ tuổi và khả năng tập trung của bé.',
    illustrationSvg: `
      <svg viewBox="0 0 240 148" fill="none" role="img" aria-label="Minh họa bảng nói với 2 nút cố định ở hàng trên">
        <rect x="8" y="6" width="224" height="136" rx="14" fill="#FAFAF8" stroke="#5C5B55" stroke-width="2.5"/>
        <!-- Hàng ghim 2 nút khẩn cấp -->
        <rect x="20" y="18" width="96" height="34" rx="8" fill="#FDF0F0" stroke="#D64545" stroke-width="2.5"/>
        <text x="68" y="40" text-anchor="middle" fill="#7A1C1C" font-size="13" font-weight="800" font-family="system-ui, sans-serif">Đau</text>
        <rect x="124" y="18" width="96" height="34" rx="8" fill="#FDF0F0" stroke="#D64545" stroke-width="2.5"/>
        <text x="172" y="40" text-anchor="middle" fill="#7A1C1C" font-size="13" font-weight="800" font-family="system-ui, sans-serif">Giúp con</text>
        <!-- Lưới thẻ phía dưới -->
        <rect x="20" y="62" width="96" height="30" rx="8" fill="#EEF8F2" stroke="#2F855A" stroke-width="2"/>
        <text x="68" y="82" text-anchor="middle" fill="#1B4D33" font-size="12" font-weight="700" font-family="system-ui, sans-serif">Uống nước</text>
        <rect x="124" y="62" width="96" height="30" rx="8" fill="#EEF8F2" stroke="#2F855A" stroke-width="2"/>
        <text x="172" y="82" text-anchor="middle" fill="#1B4D33" font-size="12" font-weight="700" font-family="system-ui, sans-serif">Ăn cơm</text>
        <rect x="20" y="100" width="96" height="30" rx="8" fill="#FEF5E7" stroke="#D97706" stroke-width="2"/>
        <text x="68" y="120" text-anchor="middle" fill="#7C3F00" font-size="12" font-weight="700" font-family="system-ui, sans-serif">Đồ chơi</text>
        <rect x="124" y="100" width="96" height="30" rx="8" fill="#EDF5FD" stroke="#2B6CB0" stroke-width="2"/>
        <text x="172" y="120" text-anchor="middle" fill="#1A3E68" font-size="12" font-weight="700" font-family="system-ui, sans-serif">Đi chơi</text>
      </svg>
    `
  },
  {
    title: 'Mở Khu vực Phụ huynh',
    desc: 'Biểu tượng ổ khóa nhỏ nằm ở góc trên bên phải màn hình. Ba mẹ hãy nhấn giữ liên tục trong 3 giây để mở phần cài đặt.',
    tip: 'Cách khóa này giúp bé thoải mái chạm trên màn hình mà không vô tình mở nhầm phần chỉnh sửa.',
    illustrationSvg: `
      <svg viewBox="0 0 240 148" fill="none" role="img" aria-label="Minh họa nút ổ khóa góc trên bên phải nhấn giữ 3 giây">
        <rect x="8" y="14" width="224" height="120" rx="14" fill="#FAFAF8" stroke="#5C5B55" stroke-width="2.5"/>
        <!-- Thanh trên cùng -->
        <rect x="10" y="16" width="220" height="44" rx="12" fill="#F5F5F4"/>
        <rect x="20" y="25" width="144" height="26" rx="8" fill="#FAFAF8" stroke="#DCDAD3" stroke-width="1.8"/>
        <!-- Nút ổ khóa nổi bật góc trên phải -->
        <rect x="174" y="22" width="46" height="32" rx="8" fill="#EEF8F2" stroke="#2F855A" stroke-width="2.8"/>
        <rect x="190" y="37" width="14" height="10" rx="2" stroke="#1B4D33" stroke-width="2"/>
        <path d="M193 37V34C193 31.8 194.8 30 197 30C199.2 30 201 31.8 201 34V37" stroke="#1B4D33" stroke-width="2"/>
        <rect x="176" y="49" width="32" height="3.5" rx="1.5" fill="#2F855A"/>
        <!-- Mũi tên & chú thích 3 giây -->
        <path d="M197 62 V80" stroke="#2F855A" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M191 70 L197 62 L203 70" stroke="#2F855A" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="52" y="84" width="168" height="36" rx="10" fill="#EEF8F2" stroke="#2F855A" stroke-width="2"/>
        <text x="136" y="107" text-anchor="middle" fill="#1B4D33" font-size="13.5" font-weight="800" font-family="system-ui, sans-serif">Nhấn giữ ổ khóa 3 giây</text>
      </svg>
    `
  },
  {
    title: 'Ảnh thật, giọng ba mẹ & Dùng không cần mạng',
    desc: 'Trong Khu vực Phụ huynh, ba mẹ có thể chụp ảnh đồ vật quen thuộc trong nhà, thu giọng người thân cho từng thẻ và mở Góc Tập đọc cho bé.',
    tip: 'Hãy thêm ứng dụng ra màn hình chính điện thoại để bé dùng mượt mọi lúc, kể cả khi tắt mạng.',
    illustrationSvg: `
      <svg viewBox="0 0 240 148" fill="none" role="img" aria-label="Minh họa chụp ảnh thật, thu giọng và dùng không cần mạng">
        <!-- 3 thẻ phẳng tĩnh: Ảnh thật, Thu giọng, Tập đọc -->
        <rect x="12" y="24" width="66" height="96" rx="12" fill="#FEF5E7" stroke="#D97706" stroke-width="2.5"/>
        <rect x="24" y="42" width="42" height="30" rx="6" fill="#FAFAF8" stroke="#7C3F00" stroke-width="2.2"/>
        <circle cx="45" cy="57" r="7" fill="#FDE6C4" stroke="#7C3F00" stroke-width="2"/>
        <text x="45" y="100" text-anchor="middle" fill="#7C3F00" font-size="11.5" font-weight="800" font-family="system-ui, sans-serif">Ảnh thật</text>

        <rect x="87" y="24" width="66" height="96" rx="12" fill="#FDF0F0" stroke="#D64545" stroke-width="2.5"/>
        <rect x="112" y="38" width="16" height="26" rx="8" fill="#FAFAF8" stroke="#7A1C1C" stroke-width="2.2"/>
        <path d="M106 56C106 64 112 70 120 70C128 70 134 64 134 56M120 70V78M112 78H128" stroke="#7A1C1C" stroke-width="2.2" stroke-linecap="round"/>
        <text x="120" y="100" text-anchor="middle" fill="#7A1C1C" font-size="11.5" font-weight="800" font-family="system-ui, sans-serif">Giọng nhà</text>

        <rect x="162" y="24" width="66" height="96" rx="12" fill="#EEF8F2" stroke="#2F855A" stroke-width="2.5"/>
        <circle cx="195" cy="56" r="16" fill="#FAFAF8" stroke="#1B4D33" stroke-width="2.2"/>
        <path d="M188 56L193 61L203 51" stroke="#2F855A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <text x="195" y="100" text-anchor="middle" fill="#1B4D33" font-size="11.5" font-weight="800" font-family="system-ui, sans-serif">Không mạng</text>
      </svg>
    `
  }
];

/**
 * Quản lý màn hình Hướng dẫn nhanh 3 bước lần đầu và Sổ tay Hướng dẫn xem lại trong Khu vực Phụ huynh.
 * - Phẳng tĩnh tuyệt đối, không slide animation, không tạo Blob URL thừa.
 */
export function createGuideView({ onboardingEl, handbookEl, onCompleteFirstGuide }) {
  // Phần tử Hướng dẫn nhanh 3 bước
  const stepTextEl = onboardingEl.querySelector('#guideStepText');
  const stepDotsEl = onboardingEl.querySelector('#guideStepDots');
  const skipBtn = onboardingEl.querySelector('#guideSkipBtn');
  const illustrationEl = onboardingEl.querySelector('#guideIllustration');
  const titleEl = onboardingEl.querySelector('#guideStepTitle');
  const descEl = onboardingEl.querySelector('#guideStepDesc');
  const tipEl = onboardingEl.querySelector('#guideStepTip');
  const prevBtn = onboardingEl.querySelector('#guidePrevBtn');
  const nextBtn = onboardingEl.querySelector('#guideNextBtn');

  // Phần tử Sổ tay Hướng dẫn 6 mục
  const handbookBackBtn = handbookEl.querySelector('#handbookBackBtn');
  const handbookBodyEl = handbookEl.querySelector('#handbookBody');
  const replayOnboardingBtn = handbookEl.querySelector('#handbookReplayGuideBtn');

  let currentStep = 0;
  let openedFromHandbook = false;

  function applyProfileAppearance(profile) {
    const isReduced = Boolean(profile?.reducedMotion);
    const fontKey = ['small', 'medium', 'large'].includes(profile?.fontSize)
      ? profile.fontSize
      : 'medium';

    [onboardingEl, handbookEl].forEach((el) => {
      el.classList.remove('font-small', 'font-medium', 'font-large');
      el.classList.add(`font-${fontKey}`);
      el.classList.toggle('is-reduced-motion', isReduced);
    });
  }

  function renderOnboardingStep() {
    const total = ONBOARDING_STEPS.length;
    const step = ONBOARDING_STEPS[currentStep] || ONBOARDING_STEPS[0];

    stepTextEl.textContent = `Bước ${currentStep + 1} / ${total}`;

    stepDotsEl.textContent = '';
    const frag = document.createDocumentFragment();
    for (let i = 0; i < total; i++) {
      const dot = document.createElement('span');
      dot.className =
        i < currentStep ? 'p-dot is-done' : i === currentStep ? 'p-dot is-current' : 'p-dot';
      frag.appendChild(dot);
    }
    stepDotsEl.appendChild(frag);

    illustrationEl.innerHTML = step.illustrationSvg;
    titleEl.textContent = step.title;
    descEl.textContent = step.desc;
    tipEl.textContent = step.tip;

    // Bước 2 và Bước 3 hiện thêm nút phụ [← Trước]
    prevBtn.hidden = currentStep === 0;

    const isLast = currentStep >= total - 1;
    if (isLast) {
      nextBtn.textContent = openedFromHandbook ? 'Đóng hướng dẫn' : 'Bắt đầu dùng';
    } else {
      nextBtn.textContent = 'Tiếp theo →';
    }

    skipBtn.textContent = openedFromHandbook ? 'Đóng' : 'Bỏ qua';
  }

  async function finishOnboarding() {
    const wasFirstRun = !openedFromHandbook;
    onboardingEl.hidden = true;
    openedFromHandbook = false;

    if (wasFirstRun) {
      await onCompleteFirstGuide?.();
    }
  }

  function openOnboarding({ fromHandbook = false } = {}) {
    stopAudio();
    openedFromHandbook = Boolean(fromHandbook);
    // Luôn reset về Bước 1 mỗi khi mở
    currentStep = 0;
    renderOnboardingStep();
    onboardingEl.hidden = false;
  }

  function openHandbook() {
    stopAudio();
    handbookEl.hidden = false;
    // Luôn đưa thanh cuộn Sổ tay về đầu trang khi mở
    if (handbookBodyEl) {
      handbookBodyEl.scrollTop = 0;
    }
  }

  function closeHandbook() {
    handbookEl.hidden = true;
  }

  prevBtn.addEventListener('click', () => {
    if (currentStep > 0) {
      currentStep -= 1;
      renderOnboardingStep();
    }
  });

  nextBtn.addEventListener('click', () => {
    if (currentStep < ONBOARDING_STEPS.length - 1) {
      currentStep += 1;
      renderOnboardingStep();
    } else {
      finishOnboarding();
    }
  });

  skipBtn.addEventListener('click', () => {
    finishOnboarding();
  });

  handbookBackBtn.addEventListener('click', () => {
    closeHandbook();
  });

  replayOnboardingBtn.addEventListener('click', () => {
    openOnboarding({ fromHandbook: true });
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    if (!onboardingEl.hidden) {
      finishOnboarding();
    } else if (!handbookEl.hidden) {
      closeHandbook();
    }
  });

  return {
    openOnboarding,
    openHandbook,
    closeHandbook,
    closeAll() {
      onboardingEl.hidden = true;
      handbookEl.hidden = true;
      openedFromHandbook = false;
    },
    syncProfile: applyProfileAppearance,
    isAnyOpen() {
      return !onboardingEl.hidden || !handbookEl.hidden;
    }
  };
}
