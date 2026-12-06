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
    this.globalData.userInfo = null;
    this.globalData.openid = null;
    this.globalData.isAdmin = false;
    this.globalData.openidReady = false;
  }
});
