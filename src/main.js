import './styles.css';
import { db } from './db/schema.js';
import { seedDatabase, CATEGORIES_BY_ID } from './db/seed.js';
import { compressImage } from './utils/compressImage.js';
import { initPwaStatus } from './pwa/registerSW.js';

const networkStatusEl = document.getElementById('networkStatus');
const swStatusEl = document.getElementById('swStatus');
const swDetailEl = document.getElementById('swDetail');
const totalCardsCountEl = document.getElementById('totalCardsCount');
const dbBreakdownEl = document.getElementById('dbBreakdown');
const seedResultEl = document.getElementById('seedResult');
const tier1CountPillEl = document.getElementById('tier1CountPill');
const tier1ListEl = document.getElementById('tier1List');
const reloadDbBtnEl = document.getElementById('reloadDbBtn');

const imageInputEl = document.getElementById('imageInput');
const compressModeEl = document.getElementById('compressMode');
const compressOutputEl = document.getElementById('compressOutput');
const compressMetricsEl = document.getElementById('compressMetrics');
const compressPreviewEl = document.getElementById('compressPreview');
const compressErrorEl = document.getElementById('compressError');

let currentPreviewUrl = null;
let lastSelectedFile = null;

function formatKB(bytes) {
  return (bytes / 1024).toFixed(1) + ' KB';
}

function revokeCurrentPreview() {
  if (currentPreviewUrl) {
    URL.revokeObjectURL(currentPreviewUrl);
    currentPreviewUrl = null;
  }
}

function getBlobImageDimensions(blob) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const dims = { width: img.naturalWidth, height: img.naturalHeight };
      URL.revokeObjectURL(url);
      resolve(dims);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ width: 0, height: 0 });
    };
    img.src = url;
  });
}

function renderTier1Cards(cards) {
  tier1ListEl.textContent = '';
  tier1CountPillEl.textContent = `${cards.length} thẻ`;

  const fragment = document.createDocumentFragment();

  cards.forEach((card) => {
    const cat = CATEGORIES_BY_ID[card.category] || {
      name: card.category,
      bg_hex: '#FAFAF8',
      border_hex: '#DCDAD3',
      text_hex: '#222220'
    };

    const item = document.createElement('article');
    item.className = 'card-item';
    item.style.setProperty('--c-bg', cat.bg_hex);
    item.style.setProperty('--c-border', cat.border_hex);
    item.style.setProperty('--c-text', cat.text_hex);

    const top = document.createElement('div');
    top.className = 'card-top';

    const title = document.createElement('div');
    title.className = 'card-title';
    title.textContent = `#${card.priority} ${card.text}`;

    const tags = document.createElement('div');
    tags.className = 'card-tags';

    if (card.pinned) {
      const pinTag = document.createElement('span');
      pinTag.className = 'tag tag-pinned';
      pinTag.textContent = 'Ghim';
      tags.appendChild(pinTag);
    }

    const typeTag = document.createElement('span');
    typeTag.className = 'tag';
    typeTag.textContent = card.visualType === 'real_photo' ? 'Ảnh thật' : 'Biểu tượng';
    tags.appendChild(typeTag);

    top.appendChild(title);
    top.appendChild(tags);

    const spoken = document.createElement('div');
    spoken.className = 'card-spoken';
    spoken.textContent = `Câu đọc: "${card.spokenText}"`;

    // Fallback tĩnh gọn gàng cho Chặng 1 (chưa tải file ảnh/âm thanh placeholder thật)
    const fallback = document.createElement('div');
    fallback.className = 'card-fallback';
    const hasCustomImg = card.imageBlob instanceof Blob;
    const hasCustomAudio = card.audioBlob instanceof Blob;
    fallback.textContent =
      `Ảnh: ${hasCustomImg ? 'Blob tùy chỉnh' : `chưa có file (${card.imageUrl || 'trống'})`} · ` +
      `Âm thanh: ${hasCustomAudio ? 'Blob ghi âm' : 'chờ Chặng 2'}`;

    item.appendChild(top);
    item.appendChild(spoken);
    item.appendChild(fallback);
    fragment.appendChild(item);
  });

  tier1ListEl.appendChild(fragment);
}

async function loadAndRenderDatabase() {
  try {
    const seedInfo = await seedDatabase();
    const [totalCards, profileCount, logCount, tier1Cards] = await Promise.all([
      db.cards.count(),
      db.profiles.count(),
      db.logs.count(),
      db.cards.where('tier').equals(1).sortBy('priority')
    ]);

    totalCardsCountEl.textContent = `${totalCards} thẻ`;
    dbBreakdownEl.textContent = `${tier1Cards.length} Tier 1 · ${profileCount} hồ sơ · ${logCount} logs`;

    if (seedInfo.addedCards > 0 || seedInfo.addedProfile) {
      seedResultEl.textContent =
        `seedDatabase(): đã nạp mới ${seedInfo.addedCards} thẻ và ${seedInfo.addedProfile ? '1 hồ sơ mặc định' : '0 hồ sơ'} vào IndexedDB.`;
    } else {
      seedResultEl.textContent =
        `seedDatabase(): dữ liệu đã tồn tại (thêm mới 0 thẻ — xác nhận idempotent, không ghi đè dữ liệu cũ).`;
    }

    renderTier1Cards(tier1Cards);
  } catch (err) {
    seedResultEl.textContent = `Lỗi IndexedDB: ${err instanceof Error ? err.message : String(err)}`;
  }
}

async function runCompressionTest(file) {
  if (!file) return;
  lastSelectedFile = file;
  compressErrorEl.hidden = true;

  try {
    const mode = compressModeEl.value;
    const started = performance.now();
    const compressedBlob = await compressImage(file, {
      maxSize: 400,
      quality: 0.78,
      mode
    });
    const elapsedMs = Math.round(performance.now() - started);
    const dims = await getBlobImageDimensions(compressedBlob);

    const savedPct = file.size > 0
      ? Math.round((1 - compressedBlob.size / file.size) * 100)
      : 0;
    const withinLimit = compressedBlob.size <= 150 * 1024;

    compressMetricsEl.textContent = '';
    const lines = [
      `File gốc: ${file.name} (${formatKB(file.size)})`,
      `Sau khi nén: ${formatKB(compressedBlob.size)} (${savedPct >= 0 ? `giảm ${savedPct}%` : `tăng ${Math.abs(savedPct)}%`})`,
      `Kích thước xuất: ${dims.width}×${dims.height}px · Định dạng: ${compressedBlob.type}`,
      `Mục tiêu < 150KB: ${withinLimit ? 'ĐẠT' : 'VƯỢT NGƯỠNG'} · Thời gian xử lý: ${elapsedMs}ms`
    ];
    lines.forEach((line) => {
      const p = document.createElement('p');
      p.textContent = line;
      compressMetricsEl.appendChild(p);
    });

    revokeCurrentPreview();
    currentPreviewUrl = URL.createObjectURL(compressedBlob);
    compressPreviewEl.src = currentPreviewUrl;
    compressOutputEl.hidden = false;
  } catch (err) {
    compressOutputEl.hidden = true;
    compressErrorEl.textContent = `Lỗi nén ảnh: ${err instanceof Error ? err.message : String(err)}`;
    compressErrorEl.hidden = false;
  }
}

// Khởi chạy trạng thái PWA & mạng
initPwaStatus(({ swState, swDetail, isOnline }) => {
  networkStatusEl.textContent = isOnline ? 'Trực tuyến (Online)' : 'Ngoại tuyến (Offline)';
  swStatusEl.textContent = swState;
  swDetailEl.textContent = swDetail;
});

reloadDbBtnEl.addEventListener('click', () => {
  loadAndRenderDatabase();
});

imageInputEl.addEventListener('change', (ev) => {
  const file = ev.target.files && ev.target.files[0];
  if (file) {
    runCompressionTest(file);
  }
});

compressModeEl.addEventListener('change', () => {
  if (lastSelectedFile) {
    runCompressionTest(lastSelectedFile);
  }
});

window.addEventListener('beforeunload', revokeCurrentPreview);

// Nạp IndexedDB lần đầu
loadAndRenderDatabase();
