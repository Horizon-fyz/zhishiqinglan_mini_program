App({
  globalData: {
    userInfo: null,
    openid: null,
    isAdmin: false,
    openidReady: false
  },
  adminList: [
    'oW91W3XCOoiXZA0qavAYodyViIeg',
    'oW91W3eQkIZZZtyBdVd1n1hOfIa0'
  ],
  onLaunch() {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
    } else {
      wx.cloud.init({
        env: 'cloud1-d4gvqtrz26c2ac72a',
        traceUser: true,
      });
      this.getOpenid();
    }
    const savedUserInfo = wx.getStorageSync('userInfo');
    if (savedUserInfo) {
      this.globalData.userInfo = savedUserInfo;
    }
  },
  getOpenid() {
    return new Promise((resolve, reject) => {
      if (this.globalData.openidReady) {
        resolve(this.globalData.openid);
        return;
      }
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        console.warn('获取openid超时，跳过');
        this.globalData.openidReady = true;
        resolve(null);
      }, 8000);

      wx.cloud.callFunction({
        name: 'login',
        success: res => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          this.globalData.openid = res.result.openid;
          this.globalData.isAdmin = this.adminList.includes(res.result.openid);
          this.globalData.openidReady = true;
          resolve(res.result.openid);
        },
        fail: err => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          console.error('获取openid失败', err);
          this.globalData.openidReady = true;
          resolve(null);
        }
      });
    });
  },
  saveUserInfo(userInfo) {
    this.globalData.userInfo = userInfo;
    wx.setStorageSync('userInfo', userInfo);
  },
  checkIsAdmin() {
    return this.globalData.isAdmin;
  },
  async waitForOpenid() {
    if (this.globalData.openidReady) {
      return this.globalData.openid;
    }
    return await this.getOpenid();
  }
});