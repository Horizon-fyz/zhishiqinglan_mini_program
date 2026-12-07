const TRAIL_MAX_AGE = 500;   // 拖尾粒子最长存活时间(ms)
const TRAIL_MAX = 12;        // 最大粒子数量
const TRAIL_THROTTLE = 60;   // 记录轨迹的最小间隔(ms)

Component({
  data: {
    x: 30,
    y: 400,
    ready: false,
    trails: []
  },
  lifetimes: {
    attached() {
      let sys = null;
      try {
        sys = wx.getWindowInfo();
      } catch (e) {
        sys = null;
      }
      const winW = (sys && sys.windowWidth) || 375;
      const winH = (sys && sys.windowHeight) || 667;
      const rpx = winW / 750;
      const ball = 120 * rpx; // 与 cs-ball 尺寸保持一致
      const margin = 20 * rpx;
      const maxY = Math.max(margin, winH - ball - margin);

      // 记录边界，拖动结束后用于贴边吸附与位置校正
      this._bounds = {
        ball,
        centerX: winW / 2,
        maxX: Math.max(0, winW - ball),
        maxY,
        snapLeft: margin,
        snapRight: Math.max(margin, winW - ball - margin)
      };

      let x = this._bounds.snapRight;
      let y = maxY;

      // 记忆上次拖动位置，跨页面保持一致（微信悬浮球行为）
      const saved = wx.getStorageSync('cs_float_pos_v2');
      if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
        x = Math.min(Math.max(saved.x, 0), this._bounds.maxX);
        y = Math.min(Math.max(saved.y, 0), maxY);
        // 旧版本球体更大，历史位置可能贴边不齐，统一校正到最近的侧边
        const center = x + ball / 2;
        x = center < winW / 2 ? this._bounds.snapLeft : this._bounds.snapRight;
      }
      this.setData({ x, y, ready: true });
    },
    detached() {
      this.stopFadeTimer();
    }
  },
  methods: {
    onMove(e) {
      const x = e.detail.x;
      const y = e.detail.y;
      this._lastPos = { x, y };

      // 拖动过程中只记录最终位置，落点在 onTouchEnd 统一持久化，避免拖动中同步写 Storage
      const now = Date.now();

      // 拖尾：节流记录轨迹点（球心坐标）
      if (this._lastTrail && now - this._lastTrail < TRAIL_THROTTLE) return;
      this._lastTrail = now;
      const trails = this.data.trails.slice();
      trails.push({ x: x + this._ballRadius(), y: y + this._ballRadius(), born: now, opacity: 1 });
      if (trails.length > TRAIL_MAX) trails.shift();
      this.setData({ trails });
      if (!this._fadeTimer) this.startFadeTimer();
    },
    // 拖动结束：左右贴边吸附并保存最终位置，避免悬浮球长期停在屏幕中间遮挡内容
    onTouchEnd() {
      if (!this._lastPos) return;
      const b = this._bounds || {};
      const x = this._lastPos.x;
      const y = this._lastPos.y;
      const snappedX = x + (b.ball || 0) / 2 < (b.centerX || 0) ? b.snapLeft : b.snapRight;
      const next = {
        x: typeof snappedX === 'number' ? snappedX : x,
        y: Math.min(Math.max(y, 0), typeof b.maxY === 'number' ? b.maxY : y)
      };
      this.setData(next);
      wx.setStorageSync('cs_float_pos_v2', next);
    },
    _ballRadius() {
      return this._bounds ? this._bounds.ball / 2 : 30;
    },
    // 拖尾自动淡出（无粒子时自动停止定时器，避免空转）
    startFadeTimer() {
      if (this._fadeTimer) return;
      this._fadeTimer = setInterval(() => {
        const now = Date.now();
        const trails = this.data.trails;
        if (!trails.length) {
          this.stopFadeTimer();
          return;
        }
        const next = [];
        let changed = false;
        for (let i = 0; i < trails.length; i++) {
          const t = trails[i];
          const age = now - t.born;
          if (age >= TRAIL_MAX_AGE) {
            changed = true;
            continue;
          }
          const opacity = Math.max(0, 1 - age / TRAIL_MAX_AGE);
          if (Math.abs(opacity - t.opacity) > 0.01) {
            t.opacity = opacity;
            changed = true;
          }
          next.push(t);
        }
        if (changed) this.setData({ trails: next });
        if (next.length === 0) this.stopFadeTimer();
      }, 80);
    },
    stopFadeTimer() {
      if (this._fadeTimer) {
        clearInterval(this._fadeTimer);
        this._fadeTimer = null;
      }
    },
    onTap() {
      wx.navigateTo({
        url: '/pages/csChat/csChat?mode=user'
      });
    }
  }
});
