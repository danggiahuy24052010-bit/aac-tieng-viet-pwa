import colourData from '../../colour.json';
import { db } from './schema.js';

export const DEFAULT_PROFILE = Object.freeze({
  id: 'default',
  name: 'Bé',
  gridSize: 6,
  fontSize: 'medium',
  textMode: 'always',
  reducedMotion: false,
  viewMode: 'grid',
  activeVsdScene: 'ban_an',
  childLockMode: 'hold3s',
  practiceDirection: 'image_to_text',
  practiceChoices: 2,
  hasSeenGuide: false
});

/**
 * Hợp nhất hồ sơ đọc từ IndexedDB với DEFAULT_PROFILE để tương thích ngược
 * với máy đã seed dữ liệu từ Chặng 1 (tránh undefined ở các trường mới).
 */
export function normalizeProfile(savedProfile) {
  return {
    ...DEFAULT_PROFILE,
    ...(savedProfile || {})
  };
}

export const CATEGORIES_BY_ID = Object.freeze(
  colourData.categories.reduce((acc, cat) => {
    acc[cat.id] = cat;
    return acc;
  }, {})
);

function mapWordToCard(word) {
  return {
    id: word.id,
    text: word.text,
    spokenText: word.spoken_text,
    category: word.category,
    tier: word.tier,
    priority: word.priority,
    pinned: Boolean(word.pinned),
    visible: word.tier === 1,
    visualType: word.visual_type,
    imageUrl: word.image_placeholder || '',
    imageBlob: null,
    audioUrl: word.audio_placeholder || '',
    audioBlob: null
  };
}

let inFlightSeedPromise = null;

/**
 * Nạp dữ liệu khởi tạo từ colour.json vào IndexedDB (idempotent 100%).
 * - Kiểm tra existingIds và CHỈ dùng bulkAdd cho thẻ chưa tồn tại.
 * - Tuyệt đối không dùng bulkPut để không ghi đè ảnh/giọng ghi âm của phụ huynh.
 */
export function seedDatabase() {
  if (inFlightSeedPromise) {
    return inFlightSeedPromise;
  }

  inFlightSeedPromise = (async () => {
    try {
      const result = await db.transaction('rw', db.profiles, db.cards, async () => {
        let addedProfile = false;
        const existingProfile = await db.profiles.get(DEFAULT_PROFILE.id);
        if (!existingProfile) {
          await db.profiles.add({ ...DEFAULT_PROFILE });
          addedProfile = true;
        }

        const existingKeys = await db.cards.toCollection().primaryKeys();
        const existingIds = new Set(existingKeys);

        const missingCards = colourData.words
          .filter((word) => !existingIds.has(word.id))
          .map(mapWordToCard);

        if (missingCards.length > 0) {
          await db.cards.bulkAdd(missingCards);
        }

        const totalCards = existingIds.size + missingCards.length;
        return {
          addedProfile,
          addedCards: missingCards.length,
          totalCards
        };
      });

      return result;
    } finally {
      inFlightSeedPromise = null;
    }
  })();

  return inFlightSeedPromise;
}
