import { db } from '../db/schema.js';
import { CATEGORIES_BY_ID } from '../db/seed.js';
import { getCardDisplayName } from './parentCardsTab.js';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function formatLogTime(timestamp) {
  const d = new Date(timestamp);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${hh}:${mm} · ${dd}/${mo}`;
}

/**
 * Tab (c) Nhật ký sử dụng cơ bản (đọc trực tiếp từ db.logs, HTML/CSS thuần, không thư viện biểu đồ):
 * - Tổng lượt chạm Hôm nay & 7 ngày gần nhất
 * - Top 5 thẻ bấm nhiều nhất
 * - 15 lượt bấm gần nhất + nút Xóa nhật ký có xác nhận
 */
export function createParentLogsTab({ containerEl }) {
  const todayCountEl = containerEl.querySelector('#logsTodayCount');
  const weekCountEl = containerEl.querySelector('#logsWeekCount');
  const topListEl = containerEl.querySelector('#logsTopList');
  const recentListEl = containerEl.querySelector('#logsRecentList');
  const clearLogsBtn = containerEl.querySelector('#clearLogsBtn');

  let clearArmed = false;
  let clearTimer = null;
  let latestCards = [];

  function disarmClear() {
    clearArmed = false;
    clearTimeout(clearTimer);
    clearTimer = null;
    clearLogsBtn.textContent = 'Xóa nhật ký';
    clearLogsBtn.classList.remove('is-armed');
  }

  async function refresh(allCards) {
    if (Array.isArray(allCards)) {
      latestCards = allCards;
    }

    disarmClear();

    const byId = new Map(latestCards.map((c) => [c.id, c]));
    let logs = [];
    try {
      logs = await db.logs.toArray();
    } catch (_err) {
      logs = [];
    }

    const now = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayCutoff = startOfToday.getTime();
    const weekCutoff = now - SEVEN_DAYS_MS;

    let todayCount = 0;
    let weekCount = 0;
    const freqMap = new Map();

    logs.forEach((entry) => {
      const ts = Number(entry.timestamp) || 0;
      if (ts >= todayCutoff) todayCount++;
      if (ts >= weekCutoff) weekCount++;
      if (entry.cardId) {
        freqMap.set(entry.cardId, (freqMap.get(entry.cardId) || 0) + 1);
      }
    });

    todayCountEl.textContent = `${todayCount} lượt`;
    weekCountEl.textContent = `${weekCount} lượt`;
    clearLogsBtn.disabled = logs.length === 0;

    // Top 5 thẻ bấm nhiều nhất
    topListEl.textContent = '';
    const topItems = Array.from(freqMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    if (topItems.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'Chưa có dữ liệu chạm thẻ nào.';
      topListEl.appendChild(empty);
    } else {
      const maxCount = topItems[0][1] || 1;
      const frag = document.createDocumentFragment();

      topItems.forEach(([cardId, count], idx) => {
        const card = byId.get(cardId);
        const cat = card ? CATEGORIES_BY_ID[card.category] : null;
        const barColor = cat ? cat.border_hex : '#5C5B55';

        const row = document.createElement('div');
        row.className = 'log-top-row';

        const head = document.createElement('div');
        head.className = 'log-top-head';

        const nameSpan = document.createElement('span');
        nameSpan.className = 'log-card-name';
        nameSpan.textContent = `${idx + 1}. ${getCardDisplayName(card)}`;

        const countSpan = document.createElement('span');
        countSpan.className = 'log-count-badge';
        countSpan.textContent = `${count} lượt`;

        head.appendChild(nameSpan);
        head.appendChild(countSpan);

        const track = document.createElement('div');
        track.className = 'log-bar-track';

        const fill = document.createElement('div');
        fill.className = 'log-bar-fill';
        fill.style.width = `${Math.max(8, Math.round((count / maxCount) * 100))}%`;
        fill.style.backgroundColor = barColor;
        track.appendChild(fill);

        row.appendChild(head);
        row.appendChild(track);
        frag.appendChild(row);
      });

      topListEl.appendChild(frag);
    }

    // 15 lượt bấm gần nhất
    recentListEl.textContent = '';
    const recent = [...logs]
      .sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0))
      .slice(0, 15);

    if (recent.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'Chưa có lượt chạm gần đây.';
      recentListEl.appendChild(empty);
    } else {
      const frag = document.createDocumentFragment();
      recent.forEach((entry) => {
        const card = byId.get(entry.cardId);
        const row = document.createElement('div');
        row.className = 'log-recent-row';

        const nameEl = document.createElement('span');
        nameEl.className = 'log-recent-name';
        nameEl.textContent = getCardDisplayName(card);

        const timeEl = document.createElement('span');
        timeEl.className = 'log-recent-time';
        timeEl.textContent = formatLogTime(entry.timestamp);

        row.appendChild(nameEl);
        row.appendChild(timeEl);
        frag.appendChild(row);
      });
      recentListEl.appendChild(frag);
    }
  }

  clearLogsBtn.addEventListener('click', async () => {
    if (clearLogsBtn.disabled) return;
    if (!clearArmed) {
      clearArmed = true;
      clearLogsBtn.textContent = 'Bấm lại để xác nhận xóa';
      clearLogsBtn.classList.add('is-armed');
      clearTimer = setTimeout(disarmClear, 4000);
      return;
    }

    disarmClear();
    try {
      await db.logs.clear();
      await refresh(latestCards);
    } catch (_err) {
      // Bỏ qua lỗi xóa tạm thời
    }
  });

  return {
    refresh,
    cleanup: disarmClear
  };
}
