const api = require('../../utils/api.js');

function maskPhone(phone) {
  if (!phone || typeof phone !== 'string' || phone.length !== 11) {
    return '****';
  }
  return phone.substring(0, 3) + '****' + phone.substring(7);
}

Page({
  data: {
    booking: null,
    mode: 'user',
    statusOptions: ['待联系', '已处理', '已完成'],
    currentStatus: '',
    showStatusPicker: false,
    tempVideoUrl: ''
  },
  onLoad(options) {
    const mode = options.mode || 'user';
    const rawBooking = wx.getStorageSync('currentBooking') || null;
    // 兼容历史数据：images 缺失时补空数组，避免模板访问 length 报错
    const booking = rawBooking
      ? Object.assign({}, rawBooking, {
          images: Array.isArray(rawBooking.images) ? rawBooking.images : []
        })
      : null;
    this.setData({
      mode,
      booking,
      currentStatus: booking ? booking.status : ''
    });
    if (booking) {
      this.setData({
        tempVideoUrl: booking.video || ''
      });
    }
    // 管理端入口可能被手动打开，校验服务端管理员身份，避免普通用户看到完整手机号
    if (mode === 'admin') {
      const app = getApp();
      app.waitForOpenid().then(() => {
        if (app.globalData.isAdmin) return;
        wx.removeStorageSync('currentBooking');
        const b = this.data.booking;
        this.setData({
          mode: 'user',
          booking: b ? Object.assign({}, b, { phone: maskPhone(b.phone) }) : b
        });
        wx.showToast({ title: '无管理员权限', icon: 'none' });
      }).catch(() => {});
    }
    if (!booking) {
      wx.showToast({
        title: '未找到预约信息',
        icon: 'none'
      });
    }
  },
  previewImages(e) {
    const index = e.currentTarget.dataset.index;
    const images = this.data.booking.images || [];
    if (images.length === 0) return;
    wx.previewImage({
      current: images[index],
      urls: images
    });
  },
  playVideoFullscreen() {
    const url = this.data.tempVideoUrl;
    if (!url) {
      wx.showToast({
        title: '视频加载中，请稍候',
        icon: 'none'
      });
      return;
    }
    // 预览式播放：居中播放，带全屏/关闭按钮，可随时退出
    wx.previewMedia({
      sources: [{ type: 'video', url }],
      current: 0
    });
  },
  callCustomer() {
    // 仅管理端可拨打完整号码；用户端展示的是脱敏号码
    if (this.data.mode !== 'admin' || !this.data.booking) return;
    wx.makePhoneCall({
      phoneNumber: this.data.booking.phone
    });
  },
  openStatusPicker() {
    this.setData({ showStatusPicker: true });
  },
  closeStatusPicker() {
    this.setData({ showStatusPicker: false });
  },
  onStatusChange(e) {
    this.setData({
      currentStatus: this.data.statusOptions[e.detail.value]
    });
  },
  async updateStatus() {
    const { booking, currentStatus } = this.data;
    if (!booking || !currentStatus) return;
    try {
      const result = await api.patch('/bookings/' + booking._id + '/status', {
        status: currentStatus
      });
      if (result.success) {
        wx.showToast({
          title: '状态更新成功',
          icon: 'success'
        });
        const updated = { ...booking, status: currentStatus };
        this.setData({
          booking: updated,
          showStatusPicker: false
        });
        wx.setStorageSync('currentBooking', updated);
      } else {
        wx.showToast({
          title: result.message || '更新失败',
          icon: 'none'
        });
      }
    } catch (err) {
      wx.showToast({
        title: '网络错误',
        icon: 'none'
      });
      console.error('更新状态失败', err);
    }
  },
  onShareAppMessage() {
    return {
      title: '智拾清澜 - 预约详情',
      desc: '专业水下打捞服务',
      path: '/pages/bookingDetail/bookingDetail?mode=' + this.data.mode
    };
  }
});
