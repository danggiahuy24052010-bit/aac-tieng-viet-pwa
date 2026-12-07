/**
 * Bộ phát âm AAC ưu tiên 3 tầng (Offline-first, độ trễ thấp, chống chồng âm):
 * 1. audioBlob lưu trong IndexedDB (ưu tiên cao nhất — giọng người thân tự thu)
 * 2. File âm thanh cục bộ tại /assets/audio/${card.id}.mp3 (tương thích cả dữ liệu cũ
 *    khi card.audioUrl trống hoặc khác định dạng; kiểm tra content-type: audio/* và
 *    lưu đệm trạng thái tồn tại để thẻ Tier 2 chuyển nhanh sang Tầng 3)
 * 3. Dự phòng bằng Web Speech API (giọng vi-VN), an toàn tuyệt đối khi offline
 */

const preloadedUrls = new Set();
const missingAudioUrls = new Set();

let activeHtmlAudio = null;
let activeAudioObjectUrl = null;
let fallbackEndTimer = null;

function revokeActiveAudioUrl() {
  if (activeAudioObjectUrl) {
    URL.revokeObjectURL(activeAudioObjectUrl);
    activeAudioObjectUrl = null;
  }
}

export function stopAudio() {
  if (fallbackEndTimer) {
    clearTimeout(fallbackEndTimer);
    fallbackEndTimer = null;
  }

  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.onended = null;
      activeHtmlAudio.onerror = null;
      activeHtmlAudio.pause();
      activeHtmlAudio.removeAttribute('src');
      activeHtmlAudio.load();
    } catch (_err) {
      // Bỏ qua lỗi dừng audio trên trình duyệt cũ
    }
    activeHtmlAudio = null;
  }

  revokeActiveAudioUrl();

  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch (_err) {
    // Bỏ qua nếu thiết bị không hỗ trợ speechSynthesis
  }
}

function normalizeLocalAudioUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  if (/^https?:\/\//i.test(rawUrl)) return ''; // Cấm tuyệt đối gọi URL ngoài (Hard Rule 1.3)
  return rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
}

/**
 * Xác định danh sách URL âm thanh cục bộ cần kiểm tra theo thứ tự ưu tiên:
 * luôn ưu tiên `/assets/audio/${card.id}.mp3` trước (trừ thẻ tự tạo/bản nháp).
 */
function getLocalAudioCandidates(card) {
  if (!card) return [];
  const candidates = [];

  const canHaveBundledMp3 =
    typeof card.id === 'string' &&
    card.id.length > 0 &&
    !card.isCustom &&
    card.id !== 'draft_preview' &&
    !card.id.startsWith('custom_');

  if (canHaveBundledMp3) {
    candidates.push(`/assets/audio/${card.id}.mp3`);
  }

  const normalizedCustomUrl = normalizeLocalAudioUrl(card.audioUrl);
  if (normalizedCustomUrl && !candidates.includes(normalizedCustomUrl)) {
    candidates.push(normalizedCustomUrl);
  }

  return candidates;
}

async function checkLocalAudioExists(url) {
  if (!url) return false;
  if (preloadedUrls.has(url)) return true;
  if (missingAudioUrls.has(url)) return false;

  try {
    // Dùng GET (cache: 'force-cache') để khớp trực tiếp với Workbox precache khi bật Chế độ máy bay
    const res = await fetch(url, { method: 'GET', cache: 'force-cache' });
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    // Tránh nhầm trang fallback index.html (text/html) với file âm thanh thật
    if (res.ok && contentType.startsWith('audio/')) {
      preloadedUrls.add(url);
      return true;
    }
    missingAudioUrls.add(url);
    return false;
  } catch (_err) {
    missingAudioUrls.add(url);
    return false;
  }
}

/**
 * Kiểm tra & nạp đệm sẵn file âm thanh cục bộ cho các thẻ đang hiển thị
 * để khi trẻ chạm sẽ phản hồi tức thì (<150ms) và thẻ Tier 2 không bị khựng.
 */
export function preloadCardsAudio(cards) {
  if (!Array.isArray(cards)) return;
  cards.forEach((card) => {
    if (!card || (card.audioBlob instanceof Blob && card.audioBlob.size > 0)) return;
    const candidates = getLocalAudioCandidates(card);
    candidates.forEach((url) => {
      if (!url || preloadedUrls.has(url) || missingAudioUrls.has(url)) return;
      checkLocalAudioExists(url).catch(() => {});
    });
  });
}

function playAudioElement(src, isObjectUrl, onEnd) {
  return new Promise((resolve) => {
    const audio = new Audio();
    activeHtmlAudio = audio;
    if (isObjectUrl) {
      activeAudioObjectUrl = src;
    }

    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      if (activeHtmlAudio === audio) {
        activeHtmlAudio = null;
      }
      if (isObjectUrl) {
        revokeActiveAudioUrl();
      }
      if (ok && typeof onEnd === 'function') {
        onEnd();
      }
      resolve(ok);
    };

    audio.preload = 'auto';
    audio.onended = () => finish(true);
    audio.onerror = () => finish(false);
    audio.src = src;

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => finish(false));
    }
  });
}

function speakWithWebSpeechFallback(text, onEnd) {
  const safeEnd = () => {
    if (fallbackEndTimer) {
      clearTimeout(fallbackEndTimer);
      fallbackEndTimer = null;
    }
    if (typeof onEnd === 'function') {
      onEnd();
    }
  };

  // Luôn đặt timer dự phòng để highlight tắt gọn nếu trình duyệt Android không bắn onend
  fallbackEndTimer = setTimeout(safeEnd, 1400);

  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) {
      return;
    }

    const synth = window.speechSynthesis;
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'vi-VN';
    utterance.rate = 0.95;
    utterance.pitch = 1.0;

    const voices = synth.getVoices ? synth.getVoices() : [];
    const viVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('vi'));
    if (viVoice) {
      utterance.voice = viVoice;
    }

    utterance.onend = safeEnd;
    utterance.onerror = safeEnd;

    synth.speak(utterance);
  } catch (_err) {
    // Im lặng hoàn toàn nếu thiết bị không có giọng đọc TTS offline
  }
}

/**
 * Phát âm thanh cho 1 thẻ AAC theo đúng thứ tự ưu tiên 1 -> 2 -> 3.
 * @param {object} card
 * @param {() => void} [onEnd]
 * @returns {Promise<'blob'|'local'|'tts'>}
 */
export async function playCardAudio(card, onEnd) {
  stopAudio();
  if (!card) {
    if (typeof onEnd === 'function') onEnd();
    return 'tts';
  }

  // 1. Ưu tiên audioBlob lưu trong IndexedDB (giọng người thân tự thu)
  if (card.audioBlob instanceof Blob && card.audioBlob.size > 0) {
    const objectUrl = URL.createObjectURL(card.audioBlob);
    const played = await playAudioElement(objectUrl, true, onEnd);
    if (played) return 'blob';
  }

  // 2. File âm thanh cục bộ tại /assets/audio/${card.id}.mp3 (hoặc card.audioUrl)
  const localCandidates = getLocalAudioCandidates(card);
  for (const localUrl of localCandidates) {
    if (!localUrl || missingAudioUrls.has(localUrl)) continue;
    const exists = preloadedUrls.has(localUrl) ? true : await checkLocalAudioExists(localUrl);
    if (exists) {
      const played = await playAudioElement(localUrl, false, onEnd);
      if (played) return 'local';
      missingAudioUrls.add(localUrl);
    }
  }

  // 3. Dự phòng bằng Web Speech API (vi-VN), an toàn khi offline
  const phrase = card.spokenText || card.text || '';
  speakWithWebSpeechFallback(phrase, onEnd);
  return 'tts';
}
