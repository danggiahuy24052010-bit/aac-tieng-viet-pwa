const DEFAULT_MAX_SIZE = 400;
const DEFAULT_QUALITY = 0.78;
const TARGET_MAX_BYTES = 150 * 1024;

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Không thể đọc file ảnh đã chọn.'));
    };

    img.src = objectUrl;
  });
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Nén và resize ảnh phía client bằng HTML <canvas>.
 * - Kích thước tối đa: 400x400px (giữ tỷ lệ hoặc crop vuông gọn).
 * - Định dạng xuất: ưu tiên image/webp, tự động fallback image/jpeg.
 * - Mục tiêu dung lượng < 150KB để nhẹ RAM/bộ nhớ Android cấu hình thấp.
 *
 * @param {File|Blob} file
 * @param {{ maxSize?: number, quality?: number, mode?: 'contain'|'cover', maxBytes?: number }} [options]
 * @returns {Promise<Blob>}
 */
export async function compressImage(file, options = {}) {
  if (!file || !(file instanceof Blob)) {
    throw new TypeError('compressImage yêu cầu đầu vào là File hoặc Blob ảnh hợp lệ.');
  }

  const maxSize = options.maxSize ?? DEFAULT_MAX_SIZE;
  const initialQuality = options.quality ?? DEFAULT_QUALITY;
  const mode = options.mode === 'cover' ? 'cover' : 'contain';
  const maxBytes = options.maxBytes ?? TARGET_MAX_BYTES;

  const img = await loadImageFromFile(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  if (!srcW || !srcH) {
    throw new Error('Ảnh có kích thước không hợp lệ.');
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ Canvas 2D.');
  }

  try {
    if (mode === 'cover') {
      // Crop vuông chính giữa, tối đa maxSize x maxSize
      const side = Math.min(maxSize, Math.min(srcW, srcH));
      const cropSrcSide = Math.min(srcW, srcH);
      const sx = Math.floor((srcW - cropSrcSide) / 2);
      const sy = Math.floor((srcH - cropSrcSide) / 2);

      canvas.width = side;
      canvas.height = side;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, side, side);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, cropSrcSide, cropSrcSide, 0, 0, side, side);
    } else {
      // Giữ nguyên tỷ lệ, vừa khít trong khung maxSize x maxSize (không phóng to ảnh nhỏ)
      const scale = Math.min(1, maxSize / Math.max(srcW, srcH));
      const targetW = Math.max(1, Math.round(srcW * scale));
      const targetH = Math.max(1, Math.round(srcH * scale));

      canvas.width = targetW;
      canvas.height = targetH;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, targetW, targetH);
    }

    // Ưu tiên WebP; nếu trình duyệt không hỗ trợ WebP thì fallback sang JPEG
    let mimeType = 'image/webp';
    let blob = await canvasToBlob(canvas, mimeType, initialQuality);

    if (!blob || blob.type !== 'image/webp') {
      mimeType = 'image/jpeg';
      blob = await canvasToBlob(canvas, mimeType, initialQuality);
    }

    // Nếu ảnh vẫn vượt ngưỡng 150KB, giảm dần chất lượng nhẹ để đạt mục tiêu
    const fallbackQualities = [0.65, 0.55];
    for (const q of fallbackQualities) {
      if (blob && blob.size <= maxBytes) break;
      const smaller = await canvasToBlob(canvas, mimeType, q);
      if (smaller) {
        blob = smaller;
      }
    }

    if (!blob) {
      throw new Error('Không thể xuất Blob ảnh từ Canvas.');
    }

    return blob;
  } finally {
    // Giải phóng bộ nhớ bitmap canvas ngay sau khi nén
    canvas.width = 0;
    canvas.height = 0;
  }
}
