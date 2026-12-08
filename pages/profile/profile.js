const api = require('../../utils/api.js');
const { ACTIVE_STATUSES, decorateList } = require('../../utils/constants.js');
const { MEDIA_BASE } = require('../../utils/config.js');
const { withTimeout } = require('../../utils/util.js');

const CLOUD_INFO_TTL = 60000;
let cloudInfoFetchedAt = 0;

Page({
  data: {
    userInfo: null,
    isAdmin: false,
    bookingList: [],
    activeBooking: null,
    bookingLoading: true,
    bookingError: ''
  },
  onShow() {
    const app = getApp();
    const userInfo = app.globalData.userInfo;
    const isAdmin = app.globalData.isAdmin;
    if (userInfo !== this.data.userInfo || isAdmin !== this.data.isAdmin) {
      this.setData({ userInfo, isAdmin });
    }
    app.waitForOpenid()
      .then(() => {
        if (app.globalData.isAdmin !== this.data.isAdmin) {
          this.setData({ isAdmin: app.globalData.isAdmin });
        }
      })
      .catch(() => {});
    this.loadMyBookings();
    // 从云端同步头像昵称（跨设备一致，60 秒内不重复请求）
    this.loadCloudUserInfo();
  },
  // 读取云端用户信息并覆盖本地显示
  loadCloudUserInfo() {
    if (Date.now() - cloudInfoFetchedAt < CLOUD_INFO_TTL) return;
    cloudInfoFetchedAt = Date.now();
    withTimeout(api.get('/user/profile'), 8000)
      .then((res) => {
        if (!res || !res.success) return;
        const c = res.data || {};
        if (!c.avatarUrl && !c.nickName) return;
        const current = this.data.userInfo || {};
        const userInfo = Object.assign({}, current, {
          avatarUrl: c.avatarUrl || current.avatarUrl || '',
          nickName: c.nickName || current.nickName || ''
        });
        // 数据没变化时不触发渲染
        if (userInfo.avatarUrl === current.avatarUrl && userInfo.nickName === current.nickName) return;
        getApp().saveUserInfo(userInfo);
        this.setData({ userInfo });
      })
      .catch((err) => {
        cloudInfoFetchedAt = 0;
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
      this.setData({ userInfo });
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
    this.setData({ userInfo });
    this.syncCsUserInfo(userInfo, this._avatarPath);
  },
  // 同步头像昵称到云端（cs_users，按 openid 区分）
  syncCsUserInfo(userInfo, avatarPath) {
    withTimeout(api.put('/user/profile', {
      avatarUrl: avatarPath || (userInfo && userInfo.avatarUrl) || '',
      nickName: (userInfo && userInfo.nickName) || ''
    }), 8000).catch((err) => {
      console.error('同步用户信息失败', err);
    });
  },
  async loadMyBookings() {
    const hasList = this.data.bookingList.length > 0;
    // 已有列表时静默刷新，避免每次切 Tab 都闪“加载中”
    if (!hasList) this.setData({ bookingLoading: true, bookingError: '' });
    try {
      const result = await api.get('/bookings/mine');
      if (!result || !result.success) {
        throw new Error((result && result.message) || '加载失败');
      }
      const list = decorateList(result.data || []).map((item) => Object.assign({}, item, {
        itemTimeText: String(item.itemTime || '').slice(0, 10)
      }));
      const activeBooking = list.find((item) => ACTIVE_STATUSES.includes(item.status)) || null;
      this._bookingErrorShown = false;
      this.setData({
        bookingList: list,
        activeBooking,
        bookingLoading: false,
        bookingError: ''
      });
    } catch (err) {
      console.error('加载预约记录失败', err);
      if (hasList) {
        this.setData({ bookingLoading: false });
      } else {
        this.setData({
          bookingLoading: false,
          bookingError: '预约记录加载失败，请稍后重试'
        });
      }
      if (!this._bookingErrorShown) {
        this._bookingErrorShown = true;
        wx.showToast({ title: '预约记录加载失败', icon: 'none' });
      }
    }
  },
  goToContact() {
    wx.navigateTo({
      url: '/pages/contact/contact'
    });
  },
  goToCsChat() {
    wx.navigateTo({
      url: '/pages/csChat/csChat?mode=user'
    });
  },
  goToBooking() {
    wx.navigateTo({
      url: '/pages/booking/booking'
    });
  },
  goToAbout() {
    wx.navigateTo({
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
                cloudInfoFetchedAt = 0;
                this._avatarPath = '';
                getApp().logout();
                this.setData({
                  userInfo: null,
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
    const id = e.currentTarget.dataset.id;
    const booking = this.data.bookingList.find((item) => item._id === String(id));
    if (!booking) return;
    wx.setStorageSync('currentBooking', booking);
    wx.navigateTo({
      url: '/pages/bookingDetail/bookingDetail?mode=user&id=' + id
    });
  },
  logout() {
    wx.showModal({
      title: '清除本地登录状态',
      content: '将清除本机保存的登录状态，下次打开小程序会自动重新登录。确定继续吗？',
      success: (res) => {
        if (res.confirm) {
          cloudInfoFetchedAt = 0;
          this._avatarPath = '';
          getApp().logout();
          this.setData({
            userInfo: null,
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
      imageUrl: MEDIA_BASE + '/banner1.jpeg',
      query: ''
    };
  }
});