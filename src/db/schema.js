import Dexie from 'dexie';

export const db = new Dexie('aac_viet_db');

/**
 * Schema IndexedDB (Chặng 1)
 * - profiles: id, name, gridSize, fontSize, textMode, reducedMotion
 * - cards:    id, text, spokenText, category, tier, priority, pinned, visible,
 *             visualType, imageUrl, imageBlob, audioUrl, audioBlob
 * - logs:     autoId (auto-increment), profileId, cardId, timestamp
 *
 * Lưu ý tối ưu Android RAM 2-3GB:
 * Chỉ đánh chỉ mục (index) cho các trường cần truy vấn/sắp xếp;
 * KHÔNG đánh index cho imageBlob/audioBlob để tránh phình RAM và chậm IndexedDB.
 */
db.version(1).stores({
  profiles: 'id',
  cards: 'id, tier, priority, category, pinned, visible',
  logs: '++autoId, profileId, cardId, timestamp'
});
