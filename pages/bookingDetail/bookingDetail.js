const { getTempUrl } = require('../../utils/cloudFile.js');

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
      // 管理端查看的是用户上传的文件，客户端直连可能因存储权限失败，统一走带兜底的临时链接
      if (booking.video) {
        getTempUrl(booking.video)
          .then((url) => this.setData({ tempVideoUrl: url }))
          .catch((err) => console.error('视频地址解析失败', err));
      }
      if (booking.images.length > 0) {
        Promise.all(booking.images.map((src) => getTempUrl(src).catch(() => src)))
          .then((urls) => this.setData({ 'booking.images': urls }))
          .catch(() => {});
      }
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
      const result = await wx.cloud.callFunction({
        name: 'updateStatus',
        data: {
          bookingId: booking._id,
          status: currentStatus
        }
      });
      if (result.result.success) {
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
          title: result.result.message || '更新失败',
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
