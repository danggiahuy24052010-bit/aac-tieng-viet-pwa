/**
 * Module thu giọng người thân cục bộ bằng MediaRecorder (tối đa 5 giây/nút).
 * - Tự chọn mimeType được trình duyệt hỗ trợ:
 *   audio/webm;codecs=opus -> audio/webm -> audio/mp4 -> mặc định trình duyệt.
 * - Chặn lưu file rỗng / quá ngắn (< 400ms hoặc blob.size === 0).
 * - Luôn giải phóng micro (stream.getTracks().forEach(t => t.stop())) ở mọi nhánh dừng/hủy/lỗi.
 */

export const MAX_RECORD_MS = 5000;
const MIN_RECORD_MS = 400;

const PREFERRED_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4'
];

export function pickSupportedAudioMimeType() {
  if (typeof window === 'undefined' || typeof window.MediaRecorder === 'undefined') {
    return '';
  }
  if (typeof window.MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  for (const mime of PREFERRED_MIME_TYPES) {
    if (window.MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

function mapMediaErrorToVietnamese(err) {
  const name = err && err.name ? err.name : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Trình duyệt đang chặn quyền Micro. Vui lòng cho phép quyền Micro trong cài đặt trình duyệt rồi thử lại.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'Không tìm thấy micro trên thiết bị này.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Micro đang được ứng dụng khác sử dụng. Hãy đóng ứng dụng kia rồi thử lại.';
  }
  if (name === 'SecurityError') {
    return 'Thu âm yêu cầu mở ứng dụng qua HTTPS hoặc localhost.';
  }
  return `Không thể bắt đầu thu âm (${err instanceof Error ? err.message : 'lỗi không xác định'}).`;
}

function stopMediaStream(stream) {
  if (!stream) return;
  try {
    stream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch (_e) {
        // Bỏ qua lỗi khi track đã dừng
      }
    });
  } catch (_e) {
    // Bỏ qua
  }
}

/**
 * Tạo phiên quản lý thu âm 1 chạm (bấm để thu, bấm lại để dừng, tự dừng ở giây thứ 5).
 */
export function createAudioRecorderSession({ onTick, onFinish, onError } = {}) {
  let mediaStream = null;
  let recorder = null;
  let chunks = [];
  let startedAt = 0;
  let tickTimer = null;
  let autoStopTimer = null;
  let isCancelled = false;
  let active = false;

  function clearTimers() {
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
    if (autoStopTimer) {
      clearTimeout(autoStopTimer);
      autoStopTimer = null;
    }
  }

  function releaseHardware() {
    clearTimers();
    stopMediaStream(mediaStream);
    mediaStream = null;
    recorder = null;
    active = false;
  }

  async function start() {
    if (active) return false;

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      typeof window.MediaRecorder === 'undefined'
    ) {
      onError?.('Trình duyệt trên máy này không hỗ trợ ghi âm trực tiếp (MediaRecorder).');
      return false;
    }

    isCancelled = false;
    chunks = [];

    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
    } catch (err) {
      releaseHardware();
      onError?.(mapMediaErrorToVietnamese(err));
      return false;
    }

    try {
      const mimeType = pickSupportedAudioMimeType();
      const options = mimeType ? { mimeType } : undefined;
      recorder = options ? new MediaRecorder(mediaStream, options) : new MediaRecorder(mediaStream);
    } catch (err) {
      releaseHardware();
      onError?.(mapMediaErrorToVietnamese(err));
      return false;
    }

    active = true;
    startedAt = Date.now();

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunks.push(ev.data);
      }
    };

    recorder.onerror = () => {
      const wasCancelled = isCancelled;
      releaseHardware();
      if (!wasCancelled) {
        onError?.('Đã xảy ra lỗi khi thu âm. Vui lòng thử thu lại.');
      }
    };

    recorder.onstop = () => {
      const elapsedMs = Date.now() - startedAt;
      const recordedMime = recorder?.mimeType || pickSupportedAudioMimeType() || 'audio/webm';
      const recordedChunks = chunks.slice();
      const wasCancelled = isCancelled;

      chunks = [];
      releaseHardware();

      if (wasCancelled) return;

      const blob = new Blob(recordedChunks, { type: recordedMime });

      if (elapsedMs < MIN_RECORD_MS || blob.size === 0) {
        onError?.(
          'Bản thu quá ngắn hoặc chưa có tiếng (dưới 0,4 giây). Vui lòng giữ rõ giọng và thử thu lại.'
        );
        return;
      }

      onFinish?.({
        blob,
        durationMs: Math.min(elapsedMs, MAX_RECORD_MS),
        mimeType: blob.type || recordedMime
      });
    };

    try {
      recorder.start();
    } catch (err) {
      releaseHardware();
      onError?.(mapMediaErrorToVietnamese(err));
      return false;
    }

    onTick?.(0, MAX_RECORD_MS);
    tickTimer = setInterval(() => {
      const elapsed = Math.min(Date.now() - startedAt, MAX_RECORD_MS);
      onTick?.(elapsed, MAX_RECORD_MS);
    }, 100);

    autoStopTimer = setTimeout(() => {
      stop();
    }, MAX_RECORD_MS);

    return true;
  }

  function stop() {
    if (!active || !recorder) return;
    clearTimers();
    if (recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch (_err) {
        releaseHardware();
      }
    } else {
      releaseHardware();
    }
  }

  function cancel() {
    isCancelled = true;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch (_err) {
        // Bỏ qua
      }
    }
    chunks = [];
    releaseHardware();
  }

  return {
    start,
    stop,
    cancel,
    isRecording() {
      return active;
    }
  };
}
