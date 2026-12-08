const api = require('../../utils/api.js');
const { maskPhone } = require('../../utils/util.js');
const {
  STATUS,
  STATUS_FLOW,
  TIMELINE_STEPS,
  ACTIVE_STATUSES,
  normalizeStatus,
  decorateBooking
} = require('../../utils/constants.js');

function formatTime(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 16);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

Page({
  data: {
    booking: null,
    mode: 'user',
    loading: true,
    errorText: '',
    history: [],
    timeline: [],
    statusLabels: [],
    statusCodes: [],
    currentStatus: '',
    currentStatusLabel: '',
    showStatusPicker: false,
    tempVideoUrl: '',
    nextStatuses: [],
    canCancel: false
  },

  onLoad(options) {
    const mode = options.mode || 'user';
    this.setData({ mode });

    if (options.id) {
      this._bookingId = options.id;
      this.loadBooking(options.id, mode);
      return;
    }

    // 兼容旧入口：没有 id 时从本地缓存读取
    const raw = wx.getStorageSync('currentBooking') || null;
    if (!raw) {
      this.setData({ loading: false, errorText: '未找到预约信息' });
      return;
    }
    this.applyBooking(raw, mode, true);
  },

  async loadBooking(id, mode) {
    this._bookingId = id;
    this.setData({ loading: true, errorText: '' });
    try {
      const result = await api.get('/bookings/' + id);
      if (!result || !result.success) {
        throw new Error((result && result.message) || '加载失败');
      }
      this.applyBooking(result.data, mode, false);
    } catch (err) {
      this.setData({
        loading: false,
        errorText: (err && err.message) || '加载失败，请稍后重试'
      });
    }
  },

  applyBooking(raw, mode, fromCache) {
    const booking = decorateBooking(Object.assign({}, raw, {
      images: Array.isArray(raw.images) ? raw.images : []
    }));
    booking.createTimeText = formatTime(raw.createTime);
    booking.itemTimeText = String(raw.itemTime || '').slice(0, 10);
    booking.cancelledAtText = formatTime(raw.cancelledAt);
    const history = Array.isArray(raw.history) ? raw.history : [];
    const statusCodes = STATUS_FLOW.concat(['cancelled']);
    const statusLabels = statusCodes.map((code) => STATUS[code].label);
    const nextStatuses = this.buildNextStatuses(booking.status);
    const canCancel = (mode === 'user' || this.data.mode === 'user')
      && ACTIVE_STATUSES.includes(booking.status);

    this.setData({
      booking,
      history,
      timeline: this.buildTimeline(booking, history),
      statusCodes,
      statusLabels,
      currentStatus: booking.status,
      currentStatusLabel: STATUS[booking.status].label,
      tempVideoUrl: booking.video || '',
      nextStatuses,
      canCancel,
      loading: false,
      errorText: ''
    });

    if (fromCache) wx.setStorageSync('currentBooking', raw);

    if (mode === 'admin' || this.data.mode === 'admin') {
      // 管理端入口需等待登录态就绪后再判断，避免冷启动时误判为普通用户并脱敏手机号
      const app = getApp();
      app.waitForOpenid().then(() => {
        if (app.globalData.isAdmin) return;
        const current = this.data.booking;
        this.setData({
          mode: 'user',
          booking: current
            ? Object.assign({}, current, { phone: maskPhone(current.phone) })
            : current,
          canCancel: current ? ACTIVE_STATUSES.includes(current.status) : false
        });
      }).catch(() => {});
    }
  },

  buildNextStatuses(status) {
    const map = {
      pending: ['contacted', 'cancelled'],
      contacted: ['scheduled', 'in_progress', 'cancelled'],
      scheduled: ['in_progress', 'completed', 'cancelled'],
      in_progress: ['completed', 'cancelled'],
      completed: [],
      cancelled: []
    };
    return (map[status] || []).map((code) => ({
      code,
      label: STATUS[code].label,
      danger: code === 'cancelled'
    }));
  },

  buildTimeline(booking, history) {
    const cancelled = booking.status === 'cancelled';
    const currentStep = STATUS[normalizeStatus(booking.status)].step;
    const list = TIMELINE_STEPS.map((step) => {
      const record = history.find((h) => normalizeStatus(h.status) === step.key);
      return Object.assign({}, step, {
        time: record ? formatTime(record.createTime) : '',
        done: cancelled ? !!record : currentStep > step.step,
        active: !cancelled && currentStep === step.step
      });
    });
    if (cancelled) {
      const record = history.find((h) => normalizeStatus(h.status) === 'cancelled');
      list.push({
        key: 'cancelled',
        label: '已取消',
        desc: booking.cancelReason ? '原因：' + booking.cancelReason : '预约已取消',
        time: record ? formatTime(record.createTime) : '',
        done: false,
        active: true,
        danger: true
      });
    }
    return list;
  },

  noop() {},

  previewImages(e) {
    const index = e.currentTarget.dataset.index;
    const images = (this.data.booking && this.data.booking.images) || [];
    if (!images.length) return;
    wx.previewImage({ current: images[index], urls: images });
  },

  playVideoFullscreen() {
    const url = this.data.tempVideoUrl;
    if (!url) {
      wx.showToast({ title: '视频加载中，请稍候', icon: 'none' });
      return;
    }
    wx.previewMedia({ sources: [{ type: 'video', url }], current: 0 });
  },

  callCustomer() {
    if (this.data.mode !== 'admin' || !this.data.booking) return;
    wx.makePhoneCall({ phoneNumber: this.data.booking.phone });
  },

  copyAddress() {
    const b = this.data.booking;
    if (!b) return;
    const address = b.addressName || b.location || '';
    if (!address) return;
    wx.setClipboardData({
      data: address,
      success: () => {
        wx.hideToast();
        wx.showToast({ title: '地址已复制', icon: 'none' });
      }
    });
  },

  openMap() {
    const b = this.data.booking;
    if (!b) return;
    if (b.latitude && b.longitude) {
      wx.openLocation({
        latitude: Number(b.latitude),
        longitude: Number(b.longitude),
        name: b.addressName || b.location || '落水点',
        scale: 18
      });
      return;
    }
    wx.showToast({ title: '该预约没有坐标，请复制地址导航', icon: 'none' });
  },

  contactService() {
    wx.navigateTo({ url: '/pages/csChat/csChat?mode=user' });
  },

  openStatusPicker() {
    const booking = this.data.booking;
    this.setData({
      showStatusPicker: true,
      currentStatus: booking.status,
      currentStatusLabel: STATUS[booking.status] ? STATUS[booking.status].label : booking.status
    });
  },
  closeStatusPicker() {
    this.setData({ showStatusPicker: false });
  },
  onStatusChange(e) {
    const index = Number(e.detail.value);
    const code = this.data.statusCodes[index];
    this.setData({
      currentStatus: code,
      currentStatusLabel: STATUS[code] ? STATUS[code].label : code
    });
  },

  async updateStatus() {
    const { booking, currentStatus } = this.data;
    if (!booking || !currentStatus || currentStatus === booking.status) {
      this.setData({ showStatusPicker: false });
      return;
    }
    await this.patchStatus(currentStatus);
  },

  async quickStatus(e) {
    const code = e.currentTarget.dataset.code;
    if (!code || code === this.data.booking.status) return;
    if (code === 'cancelled') {
      const res = await this.confirmModal('确认取消该预约？', '取消后用户会看到“已取消”状态。');
      if (!res) return;
    }
    await this.patchStatus(code);
  },

  async patchStatus(status) {
    const booking = this.data.booking;
    wx.showLoading({ title: '更新中...', mask: true });
    try {
      const result = await api.patch('/bookings/' + booking._id + '/status', { status });
      wx.hideLoading();
      if (result && result.success) {
        const updated = decorateBooking(result.data);
        this.setData({
          booking: updated,
          currentStatus: updated.status,
          currentStatusLabel: STATUS[updated.status].label,
          history: updated.history || [],
          timeline: this.buildTimeline(updated, updated.history || []),
          nextStatuses: this.buildNextStatuses(updated.status),
          canCancel: this.data.mode === 'user' && ACTIVE_STATUSES.includes(updated.status),
          showStatusPicker: false
        });
        wx.setStorageSync('currentBooking', updated);
        wx.showToast({ title: '状态已更新', icon: 'success' });
      } else {
        wx.showToast({ title: (result && result.message) || '更新失败', icon: 'none' });
      }
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: (err && err.message) || '网络错误', icon: 'none' });
    }
  },

  async editRemark() {
    const booking = this.data.booking;
    if (!booking) return;
    const res = await this.editableModal('内部备注', booking.adminRemark || '', '例如：电话沟通结果、报价、约定时间');
    if (res === null) return;
    wx.showLoading({ title: '保存中...', mask: true });
    try {
      const result = await api.patch('/bookings/' + booking._id + '/remark', { remark: res });
      wx.hideLoading();
      if (result && result.success) {
        this.setData({
          booking: Object.assign({}, booking, { adminRemark: result.data.adminRemark })
        });
        wx.showToast({ title: '备注已保存', icon: 'success' });
      } else {
        wx.showToast({ title: (result && result.message) || '保存失败', icon: 'none' });
      }
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: (err && err.message) || '保存失败', icon: 'none' });
    }
  },

  async cancelBooking() {
    const booking = this.data.booking;
    if (!booking) return;
    if (!ACTIVE_STATUSES.includes(booking.status)) {
      wx.showToast({ title: '当前状态不能取消', icon: 'none' });
      return;
    }
    const res = await this.editableModal('取消预约', '', '请填写取消原因（选填）');
    if (res === null) return;
    wx.showLoading({ title: '取消中...', mask: true });
    try {
      const result = await api.post('/bookings/' + booking._id + '/cancel', { reason: res });
      wx.hideLoading();
      if (result && result.success) {
        const updated = decorateBooking(result.data);
        this.setData({
          booking: updated,
          history: updated.history || [],
          timeline: this.buildTimeline(updated, updated.history || []),
          nextStatuses: this.buildNextStatuses(updated.status),
          currentStatus: updated.status,
          currentStatusLabel: STATUS[updated.status].label,
          canCancel: this.data.mode === 'user' && ACTIVE_STATUSES.includes(updated.status)
        });
        wx.setStorageSync('currentBooking', updated);
        wx.showToast({ title: '预约已取消', icon: 'none' });
      } else {
        wx.showToast({ title: (result && result.message) || '取消失败', icon: 'none' });
      }
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: (err && err.message) || '取消失败', icon: 'none' });
    }
  },

  confirmModal(title, content) {
    return new Promise((resolve) => {
      wx.showModal({
        title,
        content,
        success: (res) => resolve(!!res.confirm),
        fail: () => resolve(false)
      });
    });
  },

  editableModal(title, content, placeholder) {
    return new Promise((resolve) => {
      wx.showModal({
        title,
        content: content || '',
        editable: true,
        placeholderText: placeholder || '',
        success: (res) => {
          if (!res.confirm) return resolve(null);
          resolve((res.content || '').trim());
        },
        fail: () => resolve(null)
      });
    });
  },

  retry() {
    const id = (this.data.booking && this.data.booking._id) || this._bookingId;
    if (!id) {
      wx.showToast({ title: '请返回重新进入', icon: 'none' });
      return;
    }
    this.loadBooking(id, this.data.mode);
  },

  onShareAppMessage() {
    const id = this.data.booking && this.data.booking._id;
    return {
      title: id ? '智拾清澜 - 预约 #' + id : '智拾清澜 - 预约详情',
      desc: '专业水下打捞服务',
      path: id
        ? '/pages/bookingDetail/bookingDetail?id=' + id
        : '/pages/home/home'
    };
  }
});
