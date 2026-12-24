// Máy yếu hụt khung hình thì hạ độ phân giải 3D từng nấc. Hạ mà không nhanh hơn thì trả lại như cũ và thôi.
// shortcut: không tự nâng lại trong lúc chơi, chỉ đổi cỡ cửa sổ mới tính lại từ đầu; thêm nếu có người thấy hình mờ mãi.
export function tuner(apply) {
  let q = 1, n = -120, sum = 0, before = 0, off = false
  return {
    get q() { return q },
    reset() { q = 1; n = -30; sum = before = 0; off = false },
    tick(ms) {
      if (off || ms > 250 || ++n <= 0) return // tab vừa mở lại, hoặc đang khởi động
      sum += Math.min(ms, 100) // vài cú khựng lẻ không tính là máy yếu
      if (n < 90) return
      const avg = sum / n
      n = -10; sum = 0
      if (before && avg > before * .92) { off = true; q = 1; apply(); return }
      if (avg <= 21 || q < .65) { before = 0; return }
      before = avg; q -= .2; apply()
    }
  }
}
