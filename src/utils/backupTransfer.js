import { db } from '../db/schema.js';
import { DEFAULT_PROFILE, normalizeProfile } from '../db/seed.js';

const BACKUP_FORMAT = 'aac-viet-backup';
const BACKUP_VERSION = 1;
const PINNED_EMERGENCY_IDS = new Set(['emg_dau', 'emg_giup_con']);

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000; // 32KB mỗi khối để tránh tràn call stack trên Android RAM thấp
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, slice);
  }
  return btoa(binary);
}

function base64ToBlob(base64, mimeType) {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || 'application/octet-stream' });
}

async function serializeBlob(blob) {
  if (!(blob instanceof Blob) || blob.size === 0) return null;
  const buffer = await blob.arrayBuffer();
  return {
    mimeType: blob.type || 'application/octet-stream',
    data: arrayBufferToBase64(buffer)
  };
}

function deserializeBlob(serialized) {
  if (!serialized || typeof serialized !== 'object' || typeof serialized.data !== 'string') {
    return null;
  }
  try {
    return base64ToBlob(serialized.data, serialized.mimeType);
  } catch (_err) {
    return null;
  }
}

function formatDateStamp(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

/**
 * Xuất toàn bộ cấu hình hồ sơ + danh sách thẻ (kèm ảnh/ghi âm dạng Base64)
 * thành 1 file JSON cục bộ để gửi qua Zalo/Bluetooth/USB.
 */
export async function exportBoardBackup() {
  const [profiles, cards] = await Promise.all([db.profiles.toArray(), db.cards.toArray()]);

  const serializedCards = [];
  for (const card of cards) {
    const [imageBlobData, audioBlobData] = await Promise.all([
      serializeBlob(card.imageBlob),
      serializeBlob(card.audioBlob)
    ]);

    serializedCards.push({
      id: card.id,
      text: card.text ?? '',
      spokenText: card.spokenText ?? '',
      category: card.category || 'food_object',
      tier: Number(card.tier) || 1,
      priority: Number.isFinite(Number(card.priority)) ? Number(card.priority) : 99,
      pinned: Boolean(card.pinned),
      visible: Boolean(card.visible),
      visualType: card.visualType || 'real_photo',
      imageUrl: card.imageUrl || '',
      imageBlob: imageBlobData,
      audioUrl: card.audioUrl || '',
      audioBlob: audioBlobData,
      isCustom: Boolean(card.isCustom)
    });
  }

  const payload = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    profiles: profiles.map((p) => normalizeProfile(p)),
    cards: serializedCards
  };

  const jsonString = JSON.stringify(payload);
  const fileBlob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  const fileName = `aac-viet-backup-${formatDateStamp(new Date())}.json`;

  const downloadUrl = URL.createObjectURL(fileBlob);
  try {
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    // Thu hồi URL ngay sau nhịp trình duyệt bắt đầu tải
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 1500);
  }

  return {
    fileName,
    cardCount: serializedCards.length,
    sizeKB: (fileBlob.size / 1024).toFixed(1)
  };
}

/**
 * Nhập file sao lưu JSON cục bộ vào IndexedDB an toàn.
 * Luôn đảm bảo 2 nút khẩn cấp (emg_dau, emg_giup_con) giữ pinned=true và visible=true.
 */
export async function importBoardBackup(file) {
  if (!file || !(file instanceof Blob)) {
    throw new Error('Không tìm thấy file sao lưu hợp lệ.');
  }

  let parsed;
  try {
    const text = await file.text();
    parsed = JSON.parse(text);
  } catch (_err) {
    throw new Error('File không đúng định dạng JSON sao lưu của ứng dụng.');
  }

  if (
    !parsed ||
    parsed.format !== BACKUP_FORMAT ||
    !Array.isArray(parsed.cards) ||
    parsed.cards.length === 0
  ) {
    throw new Error('File không phải bản sao lưu hợp lệ của AAC Tiếng Việt.');
  }

  const restoredProfiles =
    Array.isArray(parsed.profiles) && parsed.profiles.length > 0
      ? parsed.profiles.map((p) => normalizeProfile(p))
      : [{ ...DEFAULT_PROFILE }];

  const restoredCards = parsed.cards
    .filter((c) => c && typeof c.id === 'string' && c.id.trim().length > 0)
    .map((c) => {
      const isEmergencyPinned = PINNED_EMERGENCY_IDS.has(c.id);
      return {
        id: c.id,
        text: typeof c.text === 'string' ? c.text : '',
        spokenText: typeof c.spokenText === 'string' ? c.spokenText : '',
        category: typeof c.category === 'string' ? c.category : 'food_object',
        tier: Number(c.tier) === 2 ? 2 : 1,
        priority: Number.isFinite(Number(c.priority)) ? Number(c.priority) : 99,
        pinned: isEmergencyPinned ? true : Boolean(c.pinned),
        visible: isEmergencyPinned ? true : Boolean(c.visible),
        visualType: c.visualType === 'pictogram' ? 'pictogram' : 'real_photo',
        imageUrl: typeof c.imageUrl === 'string' ? c.imageUrl : '',
        imageBlob: deserializeBlob(c.imageBlob),
        audioUrl: typeof c.audioUrl === 'string' ? c.audioUrl : '',
        audioBlob: deserializeBlob(c.audioBlob),
        isCustom: isEmergencyPinned ? false : Boolean(c.isCustom)
      };
    });

  if (restoredCards.length === 0) {
    throw new Error('File sao lưu không chứa thẻ hợp lệ nào.');
  }

  await db.transaction('rw', db.profiles, db.cards, async () => {
    await db.profiles.clear();
    await db.profiles.bulkPut(restoredProfiles);
    await db.cards.clear();
    await db.cards.bulkPut(restoredCards);
  });

  return {
    profileCount: restoredProfiles.length,
    cardCount: restoredCards.length
  };
}
