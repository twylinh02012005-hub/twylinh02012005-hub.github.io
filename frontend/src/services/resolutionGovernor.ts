/** Số khung hình của một lần đo. */
const WINDOW = 30;
/** Bỏ qua các khung đầu: trình duyệt còn biên dịch shader và dựng cảnh. */
const WARM_UP = 45;
/** Trung bình trên mức này là không giữ được 60 khung/giây (ms). */
const SLOW_MS = 18.5;
const STEP = 0.85;
const MIN_SCALE = 0.55;

/**
 * Giữ hình 3D đều nhịp trên máy có card đồ họa yếu: khung hình đến chậm thì hạ dần độ phân giải.
 * Lúc 60 lúc 30 khung/giây nhìn giật hơn nhiều so với hình hơi mềm mà đều.
 */
export class ResolutionGovernor {
  /** Phần độ phân giải đang dùng so với mức nét nhất (0–1). */
  scale = 1;
  private frames: number[] = [];
  private skip = WARM_UP;
  /** Nhịp trung bình lúc còn ở độ nét cao nhất. */
  private baseline = 0;
  private givenUp = false;

  /** Khung 3D đổi kích thước: đo lại từ độ nét cao nhất. */
  reset(): void {
    this.scale = 1;
    this.baseline = 0;
    this.givenUp = false;
    this.rest();
  }

  /** Vừa có việc nặng không liên quan tới độ phân giải (dựng thêm khu cảng): không tính các khung quanh đó. */
  rest(): void {
    this.frames = [];
    this.skip = WARM_UP;
  }

  /** Ghi nhận một khung hình (ms). Trả về true khi `scale` vừa đổi. */
  sample(interval: number): boolean {
    if (this.givenUp) return false;
    if (this.skip > 0) {
      this.skip -= 1;
      return false;
    }
    this.frames.push(interval);
    if (this.frames.length < WINDOW) return false;
    // Bỏ một phần tư chậm nhất: đó là lúc trang bận việc khác. Card đồ họa không kịp thì quá nửa số khung bị chậm.
    const kept = this.frames.sort((a, b) => a - b).slice(0, Math.floor(WINDOW * 0.75));
    this.frames = [];
    const mean = kept.reduce((sum, value) => sum + value, 0) / kept.length;
    if (mean <= SLOW_MS) return false;
    this.baseline ||= mean;
    if (this.scale > MIN_SCALE) {
      this.scale = Math.max(MIN_SCALE, this.scale * STEP);
      this.skip = 6;
      return true;
    }
    this.givenUp = true;
    // Hạ hết mức mà không nhanh hơn thì nguyên nhân không nằm ở card đồ họa: trả lại hình nét.
    if (mean < this.baseline * 0.9) return false;
    this.scale = 1;
    return true;
  }
}
