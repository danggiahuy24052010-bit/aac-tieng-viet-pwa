import { VSD_SCENES } from '../data/vsdScenes.js';
import { exportBoardBackup, importBoardBackup } from '../utils/backupTransfer.js';

/**
 * Tab (b) Cài đặt bé trong Khu vực Phụ huynh:
 * - Toàn bộ thiết lập Chặng 2 (Lưới/VSD, cảnh VSD, 6/9/12, cỡ chữ, hiện chữ, Giảm kích thích)
 * - Tùy chọn kiểu Khóa trẻ em (Nhấn giữ 3 giây / Phép cộng 1 chữ số)
 * - Sao lưu cục bộ: Xuất bảng (Export JSON) & Nhập bảng (Import JSON)
 */
export function createParentSettingsTab({
  containerEl,
  onUpdateProfile,
  onBackupImported,
  onOpenPractice
}) {
  const vsdSceneGroup = containerEl.querySelector('#parentVsdSceneButtons');
  const gridSection = containerEl.querySelector('#parentGridSection');
  const vsdSection = containerEl.querySelector('#parentVsdSection');
  const openPracticeBtn = containerEl.querySelector('#openPracticeModeBtn');

  const exportBtn = containerEl.querySelector('#exportBackupBtn');
  const importBtn = containerEl.querySelector('#importBackupBtn');
  const importInput = containerEl.querySelector('#importBackupInput');
  const backupStatusEl = containerEl.querySelector('#backupStatusMsg');

  function setBackupStatus(text, isError = false) {
    backupStatusEl.textContent = text || '';
    backupStatusEl.hidden = !text;
    backupStatusEl.classList.toggle('is-error', isError);
  }

  if (vsdSceneGroup) {
    vsdSceneGroup.textContent = '';
    VSD_SCENES.forEach((scene) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'opt-btn';
      btn.dataset.setting = 'activeVsdScene';
      btn.dataset.value = scene.id;
      btn.textContent = scene.name;
      vsdSceneGroup.appendChild(btn);
    });
  }

  containerEl.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-setting]');
    if (!btn) return;

    const key = btn.dataset.setting;
    const rawVal = btn.dataset.value;

    let value = rawVal;
    if (key === 'gridSize' || key === 'practiceChoices') {
      value = Number(rawVal);
    } else if (key === 'reducedMotion') {
      value = rawVal === 'true';
    }

    onUpdateProfile({ [key]: value });
  });

  if (openPracticeBtn) {
    openPracticeBtn.addEventListener('click', () => {
      onOpenPractice?.();
    });
  }

  exportBtn.addEventListener('click', async () => {
    exportBtn.disabled = true;
    setBackupStatus('Đang đóng gói dữ liệu cục bộ...');
    try {
      const info = await exportBoardBackup();
      setBackupStatus(
        `Đã xuất file "${info.fileName}" (${info.cardCount} thẻ · ${info.sizeKB} KB). Có thể gửi qua Zalo/USB.`
      );
    } catch (err) {
      setBackupStatus(
        `Xuất bảng thất bại: ${err instanceof Error ? err.message : 'lỗi không xác định'}`,
        true
      );
    } finally {
      exportBtn.disabled = false;
    }
  });

  importBtn.addEventListener('click', () => {
    importInput.value = '';
    importInput.click();
  });

  importInput.addEventListener('change', async (ev) => {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;

    importBtn.disabled = true;
    setBackupStatus('Đang kiểm tra và nhập dữ liệu từ file...');
    try {
      const info = await importBoardBackup(file);
      await onBackupImported();
      setBackupStatus(
        `Nhập bảng thành công: đã khôi phục ${info.cardCount} thẻ và ${info.profileCount} hồ sơ.`
      );
    } catch (err) {
      setBackupStatus(
        `Nhập bảng thất bại: ${err instanceof Error ? err.message : 'file không hợp lệ'}`,
        true
      );
    } finally {
      importInput.value = '';
      importBtn.disabled = false;
    }
  });

  return {
    sync(profile) {
      const isVsd = profile.viewMode === 'vsd';
      if (gridSection) gridSection.hidden = isVsd;
      if (vsdSection) vsdSection.hidden = !isVsd;

      containerEl.querySelectorAll('[data-setting]').forEach((btn) => {
        const key = btn.dataset.setting;
        const val = btn.dataset.value;
        const active = String(profile[key]) === val;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    }
  };
}
