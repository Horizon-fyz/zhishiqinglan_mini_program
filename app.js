const api = require('./utils/api.js');

App({
  globalData: {
    userInfo: null,
    openid: null,
    isAdmin: false,
    openidReady: false,
    privacyShow: false,
    privacyResolve: null
  },
  privacyListeners: [],
  onLaunch() {
    this.initPrivacy();

    const savedUserInfo = wx.getStorageSync('userInfo');
    if (savedUserInfo) {
      this.globalData.userInfo = savedUserInfo;
    }

    const cached = api.getAuthUser();
    if (cached) {
      this.applyAuth(cached);
    }

    api.login()
      .then((data) => this.applyAuth(data))
      .catch((err) => {
        console.error('登录失败', err);
        this.globalData.openidReady = true;
      });
  },
  applyAuth(data) {
    this.globalData.openid = data.openid;
    this.globalData.isAdmin = !!data.isAdmin;
    this.globalData.openidReady = true;
    if (this.globalData.isAdmin) this.startAdminHeartbeat();
  },
  onShow() {
    if (this.globalData.isAdmin) this.startAdminHeartbeat();
  },
  onHide() {
    this.stopAdminHeartbeat();
  },
  startAdminHeartbeat() {
    if (this._adminHeartbeatTimer) return;
    const adminRoutes = ['pages/admin/admin', 'pages/csList/csList', 'pages/csChat/csChat'];
    const beat = () => {
      if (!this.globalData.isAdmin) return;
      const pages = getCurrentPages();
      const route = pages.length ? pages[pages.length - 1].route : '';
      // 只有管理员停留在后台相关页面时才标记在线，避免在普通页面误显示“客服在线”
      if (!adminRoutes.includes(route)) return;
      api.post('/cs/heartbeat').catch(() => {});
    };
    beat();
    this._adminHeartbeatTimer = setInterval(beat, 30000);
  },
  stopAdminHeartbeat() {
    if (this._adminHeartbeatTimer) {
      clearInterval(this._adminHeartbeatTimer);
      this._adminHeartbeatTimer = null;
    }
  },
  initPrivacy() {
    if (!wx.onNeedPrivacyAuthorization) return;
    wx.onNeedPrivacyAuthorization((resolve) => {
      this.globalData.privacyResolve = resolve;
      this.globalData.privacyShow = true;
      this.notifyPrivacy(true);
    });
  },
  onPrivacyChange(cb) {
    if (typeof cb === 'function') {
      this.privacyListeners.push(cb);
    }
  },
  offPrivacyChange(cb) {
    this.privacyListeners = this.privacyListeners.filter((fn) => fn !== cb);
  },
  notifyPrivacy(show) {
    this.privacyListeners.forEach((fn) => {
      try {
        fn(show);
      } catch (e) {
        console.error('隐私弹窗通知失败', e);
      }
    });
  },
  resolvePrivacy(event) {
    const resolve = this.globalData.privacyResolve;
    this.globalData.privacyResolve = null;
    this.globalData.privacyShow = false;
    this.notifyPrivacy(false);
    if (resolve) {
      resolve(event === 'agree'
        ? { event: 'agree', buttonId: 'privacy-agree' }
        : { event: 'disagree' });
    }
  },
  getOpenid() {
    return api.login()
      .then((data) => {
        this.applyAuth(data);
        return data.openid;
      })
      .catch((err) => {
        console.error('获取openid失败', err);
        this.globalData.openidReady = true;
        return this.globalData.openid;
      });
  },
  waitForOpenid() {
    if (this.globalData.openidReady && this.globalData.openid) {
      return Promise.resolve(this.globalData.openid);
    }
    return this.getOpenid();
  },
  saveUserInfo(userInfo) {
    this.globalData.userInfo = userInfo;
    wx.setStorageSync('userInfo', userInfo);
  },
  checkIsAdmin() {
    return this.globalData.isAdmin;
  },
  logout() {
    api.clearAuth();
    wx.removeStorageSync('userInfo');
    wx.removeStorageSync('currentBooking');
    this.stopAdminHeartbeat();
    this.globalData.userInfo = null;
    this.globalData.openid = null;
    this.globalData.isAdmin = false;
    this.globalData.openidReady = false;
  }
});
