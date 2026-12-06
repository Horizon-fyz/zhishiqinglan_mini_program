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
      // 记忆上次拖动位置，跨页面保持一致（微信悬浮球行为）
      const saved = wx.getStorageSync('cs_float_pos');
      let x = 30;
      let y = 400;
      if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
        x = saved.x;
        y = saved.y;
      } else {
        try {
          const sys = wx.getWindowInfo();
          x = sys.windowWidth - 96;
          y = sys.windowHeight - 220;
        } catch (e) {
          x = 30;
          y = 400;
        }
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

      // 位置持久化节流 300ms，避免拖动时高频同步写 Storage
      const now = Date.now();
      if (!this._lastSave || now - this._lastSave >= 300) {
        this._lastSave = now;
        wx.setStorageSync('cs_float_pos', { x, y });
      }

      // 拖尾：节流记录轨迹点（球心坐标，球宽约 70px）
      if (this._lastTrail && now - this._lastTrail < TRAIL_THROTTLE) return;
      this._lastTrail = now;
      const trails = this.data.trails.slice();
      trails.push({ x: x + 35, y: y + 35, born: now, opacity: 1 });
      if (trails.length > TRAIL_MAX) trails.shift();
      this.setData({ trails });
      if (!this._fadeTimer) this.startFadeTimer();
    },
    // 拖动结束时补存最终位置，避免节流丢失落点
    onTouchEnd() {
      if (this._lastPos) {
        wx.setStorageSync('cs_float_pos', this._lastPos);
      }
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
