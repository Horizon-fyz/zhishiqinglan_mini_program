const api = require('../../utils/api.js');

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
    isAdmin: false,
    bookingList: []
  },
  onShow() {
    this.loadMyBookings();
    const app = getApp();
    const userInfo = app.globalData.userInfo;
    this.setData({
      userInfo: userInfo,
      hasUserInfo: !!userInfo,
      isAdmin: app.globalData.isAdmin
    });
    app.waitForOpenid().then(() => {
      this.setData({ isAdmin: app.globalData.isAdmin });
    }).catch(() => {});
    // 从云端同步头像昵称（跨设备一致）
    this.loadCloudUserInfo();
  },
  // 读取云端用户信息并覆盖本地显示
  loadCloudUserInfo() {
    const withTimeout = (p, ms) => Promise.race([
      p,
      new Promise((resolve) => setTimeout(() => resolve({ timeout: true }), ms))
    ]);
    withTimeout(api.get('/user/profile'), 8000)
      .then((res) => {
        if (res && res.success) {
          const c = res.data;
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
      const uploaded = await api.uploadFile('avatars', tempPath);
      const avatarUrl = uploaded.url;
      this._avatarPath = uploaded.path;
      const userInfo = Object.assign({}, this.data.userInfo || {}, { avatarUrl });
      getApp().saveUserInfo(userInfo);
      this.setData({ userInfo, hasUserInfo: true });
      // 同步云端，保证任意设备看到一致头像
      this.syncCsUserInfo(userInfo, uploaded.path);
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
    this.syncCsUserInfo(userInfo, this._avatarPath);
  },
  // 同步头像昵称到云端（cs_users，按 openid 区分）
  syncCsUserInfo(userInfo, avatarPath) {
    const withTimeout = (p, ms) => Promise.race([
      p,
      new Promise((resolve) => setTimeout(() => resolve({ timeout: true }), ms))
    ]);
    withTimeout(api.put('/user/profile', {
      avatarUrl: avatarPath || (userInfo && userInfo.avatarUrl) || '',
      nickName: (userInfo && userInfo.nickName) || ''
    }), 8000).catch((err) => {
      console.error('同步用户信息失败', err);
    });
  },
  async loadMyBookings() {
    try {
      const result = await api.get('/bookings/mine');

      if (result.success) {
        const maskedList = result.data.map(item => ({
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
  goToPrivacy() {
    wx.navigateTo({
      url: '/pages/privacy/privacy?type=privacy'
    });
  },
  goToAgreement() {
    wx.navigateTo({
      url: '/pages/privacy/privacy?type=agreement'
    });
  },
  deleteAccount() {
    wx.showModal({
      title: '注销账号',
      content: '将删除你的预约记录、聊天记录、头像昵称等全部数据，且无法恢复。确定继续吗？',
      confirmText: '继续',
      confirmColor: '#E64340',
      success: (res) => {
        if (!res.confirm) return;
        wx.showModal({
          title: '再次确认',
          content: '删除后不可恢复，确定注销吗？',
          confirmText: '确认注销',
          confirmColor: '#E64340',
          success: (res2) => {
            if (!res2.confirm) return;
            wx.showLoading({ title: '删除中...', mask: true });
            api.request('/user/profile', { method: 'DELETE' })
              .then(() => {
                wx.hideLoading();
                getApp().logout();
                this.setData({
                  userInfo: null,
                  hasUserInfo: false,
                  isAdmin: false,
                  bookingList: []
                });
                wx.showToast({ title: '已注销', icon: 'success' });
                setTimeout(() => {
                  wx.switchTab({ url: '/pages/home/home' });
                }, 800);
              })
              .catch((err) => {
                wx.hideLoading();
                wx.showToast({
                  title: (err && err.message) || '注销失败',
                  icon: 'none'
                });
              });
          }
        });
      }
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
      title: '清除本地登录状态',
      content: '将清除本机保存的登录状态，下次打开小程序会自动重新登录。确定继续吗？',
      success: (res) => {
        if (res.confirm) {
          getApp().logout();
          this.setData({
            userInfo: null,
            hasUserInfo: false,
            isAdmin: false,
            bookingList: []
          });
          wx.showToast({ title: '已清除', icon: 'success' });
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