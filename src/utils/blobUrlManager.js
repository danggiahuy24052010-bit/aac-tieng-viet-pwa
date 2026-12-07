/**
 * Quản lý tập trung URL.createObjectURL() cho Blob ảnh hiển thị trên DOM.
 * Gọi revokeAll() mỗi khi re-render hoặc rời trang để tránh rò rỉ RAM trên Android 2-3GB.
 */
export function createBlobUrlManager() {
  const activeUrls = new Set();

  return {
    create(blob) {
      if (!(blob instanceof Blob)) return '';
      const url = URL.createObjectURL(blob);
      activeUrls.add(url);
      return url;
    },

    revoke(url) {
      if (!url || !activeUrls.has(url)) return;
      URL.revokeObjectURL(url);
      activeUrls.delete(url);
    },

    revokeAll() {
      activeUrls.forEach((url) => {
        URL.revokeObjectURL(url);
      });
      activeUrls.clear();
    }
  };
}
