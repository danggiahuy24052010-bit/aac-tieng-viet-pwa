/**
 * Bộ sinh câu hỏi cho Góc Tập Đọc (Ghép Hình – Chữ).
 * - Chỉ đọc dữ liệu (KHÔNG bao giờ ghi vào db.logs).
 * - Chỉ lấy các thẻ có nhãn chữ hợp lệ (card.text.trim().length > 0),
 *   tự động bỏ qua thẻ tự tạo không gõ chữ (text: "").
 * - Ưu tiên: (1) visible=true có lượt bấm cao nhất trong logs ->
 *            (2) visible=true còn lại theo priority ->
 *            (3) dự phòng thẻ tier=1 -> (4) thẻ hợp lệ còn lại.
 * - An toàn tuyệt đối với kho ít từ (2–4 thẻ): không vòng lặp vô hạn,
 *   không lặp 1 từ hai câu liên tiếp, luôn xáo trộn ngẫu nhiên vị trí đáp án.
 */

const DEFAULT_ROUND_SIZE = 5;

function normalizeLabel(text) {
  return String(text || '')
    .trim()
    .toLowerCase();
}

function shuffleArray(items) {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Xây dựng danh sách thẻ hợp lệ đã khử trùng nhãn chữ và sắp xếp theo độ ưu tiên quen thuộc của bé.
 */
function buildPrioritizedPool(cards, logs) {
  const freqMap = new Map();
  if (Array.isArray(logs)) {
    logs.forEach((entry) => {
      if (entry && entry.cardId) {
        freqMap.set(entry.cardId, (freqMap.get(entry.cardId) || 0) + 1);
      }
    });
  }

  // Lọc thẻ có chữ hợp lệ
  const withValidText = (Array.isArray(cards) ? cards : []).filter(
    (card) => card && typeof card.text === 'string' && card.text.trim().length > 0
  );

  // Sắp xếp từng nhóm theo đúng thứ tự ưu tiên đề bài
  const sortByUsageThenPriority = (a, b) => {
    const countDiff = (freqMap.get(b.id) || 0) - (freqMap.get(a.id) || 0);
    if (countDiff !== 0) return countDiff;
    return (a.priority ?? 999) - (b.priority ?? 999);
  };

  const group1LoggedVisible = withValidText
    .filter((c) => c.visible === true && (freqMap.get(c.id) || 0) > 0)
    .sort(sortByUsageThenPriority);

  const group2OtherVisible = withValidText
    .filter((c) => c.visible === true && (freqMap.get(c.id) || 0) === 0)
    .sort((a, b) => (a.priority ?? 999) - (b.priority ?? 999));

  const group3Tier1Fallback = withValidText
    .filter((c) => c.visible !== true && Number(c.tier) === 1)
    .sort(sortByUsageThenPriority);

  const group4RestFallback = withValidText
    .filter((c) => c.visible !== true && Number(c.tier) !== 1)
    .sort(sortByUsageThenPriority);

  const combined = [
    ...group1LoggedVisible,
    ...group2OtherVisible,
    ...group3Tier1Fallback,
    ...group4RestFallback
  ];

  // Khử trùng theo nhãn chữ (giữ thẻ ưu tiên cao nhất nếu trùng chữ)
  const seenIds = new Set();
  const seenLabels = new Set();
  const uniquePool = [];

  for (const card of combined) {
    const labelKey = normalizeLabel(card.text);
    if (!labelKey || seenIds.has(card.id) || seenLabels.has(labelKey)) continue;
    seenIds.add(card.id);
    seenLabels.add(labelKey);
    uniquePool.push(card);
  }

  return uniquePool;
}

/**
 * Sinh 1 lượt câu hỏi ghép hình – chữ (mặc định 5 câu).
 * @param {{ cards: Array, logs: Array, choiceCount?: number, roundSize?: number }} params
 */
export function generatePracticeRound({
  cards,
  logs,
  choiceCount = 2,
  roundSize = DEFAULT_ROUND_SIZE
}) {
  const pool = buildPrioritizedPool(cards, logs);

  if (pool.length < 2) {
    return {
      ready: false,
      reason:
        'Cần ít nhất 2 thẻ có nhãn chữ để bắt đầu Góc Tập đọc. Phụ huynh vui lòng vào mục "Thẻ từ" bật thêm thẻ hoặc đặt tên cho các thẻ tự tạo.',
      questions: []
    };
  }

  const desiredChoices = Number(choiceCount) === 3 ? 3 : 2;
  const actualChoices = Math.min(desiredChoices, pool.length);
  const totalQuestions = Math.max(1, Number(roundSize) || DEFAULT_ROUND_SIZE);

  // Tập ứng viên ưu tiên hàng đầu (tối đa 8 từ quen thuộc nhất để xoay vòng gọn cho bé)
  const primaryTargets = pool.slice(0, Math.min(pool.length, Math.max(totalQuestions, 6)));

  const questions = [];
  let lastTargetId = null;
  let cycleBag = [];

  for (let i = 0; i < totalQuestions; i++) {
    if (cycleBag.length === 0) {
      // Giữ ưu tiên cao cho các từ quen thuộc nhưng xáo trộn nhẹ từng vòng để không quá rập khuôn
      cycleBag = shuffleArray(primaryTargets);
    }

    // Tìm thẻ trong cycleBag khác với câu ngay trước đó
    let pickIndex = cycleBag.findIndex((c) => c.id !== lastTargetId);
    let target;

    if (pickIndex >= 0) {
      target = cycleBag.splice(pickIndex, 1)[0];
    } else {
      // Nếu phần tử cuối của cycleBag trùng lastTargetId, nạp lại vòng mới và chọn thẻ khác
      const fallbackCandidates = primaryTargets.filter((c) => c.id !== lastTargetId);
      target = fallbackCandidates[Math.floor(Math.random() * fallbackCandidates.length)];
      cycleBag = shuffleArray(primaryTargets.filter((c) => c.id !== target.id));
    }

    lastTargetId = target.id;
    const targetLabel = normalizeLabel(target.text);

    // Chọn đáp án nhiễu khác hoàn toàn cả id lẫn text
    const distractorCandidates = pool.filter(
      (c) => c.id !== target.id && normalizeLabel(c.text) !== targetLabel
    );
    const distractors = shuffleArray(distractorCandidates).slice(0, actualChoices - 1);
    const options = shuffleArray([target, ...distractors]);

    questions.push({
      index: i,
      target,
      options
    });
  }

  return {
    ready: true,
    reason: '',
    actualChoices,
    questions
  };
}
