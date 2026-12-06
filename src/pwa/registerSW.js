import { registerSW } from 'virtual:pwa-register';

/**
 * Đăng ký Service Worker (Cache-First) và theo dõi trạng thái Offline/PWA.
 * @param {(info: { swState: string, swDetail: string, isOnline: boolean }) => void} onStatus
 */
export function initPwaStatus(onStatus) {
  let swState = 'Đang kiểm tra';
  let swDetail = 'Khởi tạo Service Worker...';

  const emit = () => {
    onStatus({
      swState,
      swDetail,
      isOnline: navigator.onLine
    });
  };

  window.addEventListener('online', emit);
  window.addEventListener('offline', emit);

  if (!('serviceWorker' in navigator)) {
    swState = 'Không hỗ trợ SW';
    swDetail = 'Trình duyệt hiện tại không hỗ trợ Service Worker.';
    emit();
    return;
  }

  if (import.meta.env.DEV) {
    swState = 'Chế độ Dev (chưa bật SW)';
    swDetail = 'Chạy "npm run build" rồi "npm run preview" để kiểm thử Cache-First Service Worker đầy đủ.';
    emit();
    return;
  }

  emit();

  registerSW({
    immediate: true,
    onOfflineReady() {
      swState = 'Sẵn sàng Offline (Cache-First)';
      swDetail = 'Toàn bộ shell ứng dụng đã được lưu cache cục bộ, có thể bật Chế độ máy bay.';
      emit();
    },
    onNeedRefresh() {
      swState = 'Đã có bản cập nhật mới';
      swDetail = 'Tải lại trang để áp dụng phiên bản PWA mới nhất.';
      emit();
    },
    onRegisteredSW(swUrl, registration) {
      if (registration && registration.active) {
        swState = 'Sẵn sàng Offline (Cache-First)';
        swDetail = `Service Worker đang hoạt động (${swUrl}).`;
      } else {
        swState = 'Đã đăng ký Service Worker';
        swDetail = `Đang tải cache ngoại tuyến (${swUrl}).`;
      }
      emit();
    },
    onRegisterError(err) {
      swState = 'Lỗi đăng ký SW';
      swDetail = err instanceof Error ? err.message : String(err);
      emit();
    }
  });
}
