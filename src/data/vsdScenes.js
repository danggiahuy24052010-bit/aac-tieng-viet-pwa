/**
 * 2 cảnh sinh hoạt mẫu cục bộ (SVG đơn nét) cho chế độ VSD ở Chặng 2.
 * - aspectRatio đọc chính xác từ viewBox="0 0 800 560" của cả 2 file SVG.
 * - Tọa độ (%) được tính trực tiếp từ bounding box thật của từng đồ vật trong viewBox 800x560.
 */
export const VSD_SCENES = [
  {
    id: 'ban_an',
    name: 'Góc bàn ăn',
    imageUrl: '/assets/vsd/scene_ban_an.svg',
    alt: 'Cảnh góc bàn ăn gồm ly nước và chén cơm',
    viewBoxWidth: 800,
    viewBoxHeight: 560,
    aspectRatio: 800 / 560,
    hotspots: [
      {
        // Ly nước: x=128..272, y=198..452 trên 800x560
        cardId: 'act_uong_nuoc',
        left: '16%',
        top: '35.4%',
        width: '18%',
        height: '45.4%'
      },
      {
        // Chén cơm + muỗng: x=418..700, y=242..482 trên 800x560
        cardId: 'act_an_com',
        left: '52.25%',
        top: '43.2%',
        width: '35.25%',
        height: '42.9%'
      }
    ]
  },
  {
    id: 'sinh_hoat',
    name: 'Góc sinh hoạt',
    imageUrl: '/assets/vsd/scene_sinh_hoat.svg',
    alt: 'Cảnh góc sinh hoạt gồm góc đồ chơi, giường ngủ và nhà vệ sinh',
    viewBoxWidth: 800,
    viewBoxHeight: 560,
    aspectRatio: 800 / 560,
    hotspots: [
      {
        // Góc đồ chơi (khối gỗ + xe + thảm): x=38..262, y=350..516 trên 800x560
        cardId: 'obj_do_choi',
        left: '4.75%',
        top: '62.5%',
        width: '28%',
        height: '29.6%'
      },
      {
        // Giường ngủ: x=298..566, y=236..458 trên 800x560
        cardId: 'act_di_ngu',
        left: '37.25%',
        top: '42.1%',
        width: '33.5%',
        height: '39.6%'
      },
      {
        // Cửa nhà vệ sinh + bồn cầu: x=600..768, y=138..454 trên 800x560
        cardId: 'emg_di_ve_sinh',
        left: '75%',
        top: '24.6%',
        width: '21%',
        height: '56.4%'
      }
    ]
  }
];

export function getVsdSceneById(sceneId) {
  return VSD_SCENES.find((s) => s.id === sceneId) || VSD_SCENES[0];
}
