function maskPhone(phone) {
  if (!phone || typeof phone !== 'string' || phone.length !== 11) {
    return '****';
  }
  return phone.substring(0, 3) + '****' + phone.substring(7);
}

Page({
  data: {
    userInfo: null,
    hasUserInfo: false,
    bookingList: [],
    defaultAvatar: 'cloud://cloud1-d4gvqtrz26c2ac72a.636c-cloud1-d4gvqtrz26c2ac72a-1436540937/images/default-avatar.png'
  },
  onShow() {
    this.loadMyBookings();
    const userInfo = getApp().globalData.userInfo;
    this.setData({
      userInfo: userInfo,
      hasUserInfo: !!userInfo
    });
    // 从云端同步头像昵称（跨设备一致）
    this.loadCloudUserInfo();
  },
  // 读取云端用户信息并覆盖本地显示
  loadCloudUserInfo() {
    const withTimeout = (p, ms) => Promise.race([
      p,
      new Promise((resolve) => setTimeout(() => resolve({ timeout: true }), ms))
    ]);
    withTimeout(wx.cloud.callFunction({ name: 'csGetUserInfo' }), 8000)
      .then((res) => {
        if (res && res.result && res.result.success) {
          const c = res.result.data;
          if (c.avatarUrl || c.nickName) {
            const userInfo = Object.assign({}, this.data.userInfo || {}, {
              avatarUrl: c.avatarUrl || (this.data.userInfo || {}).avatarUrl || '',
              nickName: c.nickName || (this.data.userInfo || {}).nickName || ''
            });
            getApp().saveUserInfo(userInfo);
            this.setData({ userInfo, hasUserInfo: true });
          }
        }
      })
      .catch((err) => {
        console.error('读取云端用户信息失败', err);
      });
  },
  // 头像昵称填写能力：弹出微信头像选择器，用户可选用自己的微信头像
  async onChooseAvatar(e) {
    const tempPath = e.detail.avatarUrl;
    if (!tempPath) return;
    wx.showLoading({ title: '上传中...', mask: true });
    try {
      const ext = (tempPath.split('.').pop() || 'png').toLowerCase();
      const res = await wx.cloud.uploadFile({
        cloudPath: 'avatars/' + Date.now() + '-' + Math.floor(Math.random() * 1000) + '.' + ext,
        filePath: tempPath
      });
      const userInfo = Object.assign({}, this.data.userInfo || {}, { avatarUrl: res.fileID });
      getApp().saveUserInfo(userInfo);
      this.setData({ userInfo, hasUserInfo: true });
      // 同步云端，保证任意设备看到一致头像
      this.syncCsUserInfo(userInfo);
      wx.hideLoading();
      wx.showToast({ title: '头像已更新', icon: 'success' });
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: '头像上传失败', icon: 'none' });
      console.error('头像上传失败', err);
    }
  },
  onNicknameInput(e) {
    const nickName = (e.detail.value || '').trim();
    if (!nickName) return;
    const userInfo = Object.assign({}, this.data.userInfo || {}, { nickName });
    getApp().saveUserInfo(userInfo);
    this.setData({ userInfo, hasUserInfo: true });
    this.syncCsUserInfo(userInfo);
  },
  // 同步头像昵称到云端（cs_users，按 openid 区分）
  syncCsUserInfo(userInfo) {
    const withTimeout = (p, ms) => Promise.race([
      p,
      new Promise((resolve) => setTimeout(() => resolve({ timeout: true }), ms))
    ]);
    withTimeout(wx.cloud.callFunction({
      name: 'csUpdateUserInfo',
      data: {
        avatarUrl: (userInfo && userInfo.avatarUrl) || '',
        nickName: (userInfo && userInfo.nickName) || ''
      }
    }), 8000).catch((err) => {
      console.error('同步用户信息失败', err);
    });
  },
  async loadMyBookings() {
    try {
      const result = await wx.cloud.callFunction({
        name: 'getBookings',
        data: { type: 'my' }
      });

      if (result.result.success) {
        const maskedList = result.result.data.map(item => ({
          ...item,
          phone: maskPhone(item.phone)
        }));
        this.setData({
          bookingList: maskedList
        });
      }
    } catch (err) {
      console.error('加载预约记录失败', err);
    }
  },
  goToContact() {
    wx.navigateTo({
      url: '/pages/contact/contact'
    });
  },
  goToAbout() {
    wx.switchTab({
      url: '/pages/about/about'
    });
  },
  goToAdmin() {
    wx.navigateTo({
      url: '/pages/admin/admin'
    });
  },
  goToHelp() {
    wx.navigateTo({
      url: '/pages/help/help'
    });
  },
  viewBookingDetail(e) {
    const index = e.currentTarget.dataset.index;
    const booking = this.data.bookingList[index];
    if (!booking) return;
    wx.setStorageSync('currentBooking', booking);
    wx.navigateTo({
      url: '/pages/bookingDetail/bookingDetail?mode=user'
    });
  },
  logout() {
    wx.showModal({
      title: '提示',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          getApp().globalData.userInfo = null;
          wx.removeStorageSync('userInfo');
          this.setData({
            userInfo: null,
            hasUserInfo: false,
            bookingList: []
          });
        }
      }
    });
  },
  showOpenid() {
    const app = getApp();
    app.waitForOpenid().then(openid => {
      if (!openid) {
        wx.showToast({
          title: '获取失败，请稍后重试',
          icon: 'none'
        });
        return;
      }
      wx.showModal({
        title: '您的OpenID',
        content: openid,
        showCancel: false,
        confirmText: '复制',
        success: (res) => {
          if (res.confirm) {
            wx.setClipboardData({
              data: openid,
              success: () => {
                wx.showToast({
                  title: '已复制',
                  icon: 'success'
                });
              }
            });
          }
        }
      });
    }).catch(err => {
      wx.showToast({
        title: '获取失败',
        icon: 'none'
      });
    });
  },
  onShareAppMessage() {
    return {
      title: '智拾清澜 - 我的',
      desc: '专业水下打捞服务，预约下单更便捷',
      path: '/pages/profile/profile'
    };
  },
  onShareTimeline() {
    return {
      title: '智拾清澜 - 专业水下打捞服务',
      imageUrl: '/pages/images/banner1.jpeg',
      query: ''
    };
  }
});