const api = require('../../utils/api.js');
const { STATUS, STATUS_FLOW, decorateList, decorateBooking } = require('../../utils/constants.js');

const ADVANCE = {
  pending: 'contacted',
  contacted: 'scheduled',
  scheduled: 'in_progress',
  in_progress: 'completed'
};

Page({
  data: {
    bookingList: [],
    loading: false,
    loadingMore: false,
    hasPermission: null,
    permissionReady: false,
    statusTabs: [],
    activeStatus: 'all',
    keyword: '',
    dateFrom: '',
    dateTo: '',
    page: 1,
    pageSize: 20,
    total: 0,
    hasMore: false,
    counts: {},
    csUnreadCount: 0
  },

  onShow() {
    this.checkPermission();
    this.startCsPolling();
  },
  onHide() {
    this.stopCsPolling();
  },
  onUnload() {
    this.stopCsPolling();
    if (this._searchTimer) clearTimeout(this._searchTimer);
  },

  async checkPermission() {
    const app = getApp();
    try {
      await app.waitForOpenid();
      const isAdmin = !!app.globalData.isAdmin;
      this.setData({ hasPermission: isAdmin, permissionReady: true });
      if (isAdmin) {
        this.loadBookings(true);
        this.loadCsUnread();
      }
    } catch (err) {
      this.setData({ hasPermission: false, permissionReady: true });
    }
  },

  buildTabs(counts) {
    const safeCounts = counts || {};
    const all = Object.keys(safeCounts).reduce((sum, key) => sum + Number(safeCounts[key] || 0), 0);
    return [{ code: 'all', label: '全部', count: all }].concat(
      STATUS_FLOW.concat(['cancelled']).map((code) => ({
        code,
        label: STATUS[code].label,
        count: Number(safeCounts[code] || 0)
      }))
    );
  },

  async loadBookings(reset) {
    if (!this.data.hasPermission) return;
    // reset 与加载更多互斥，避免同一时刻叠加请求
    if (!reset && (this.data.loading || this.data.loadingMore)) return;
    const seq = (this._loadSeq || 0) + 1;
    this._loadSeq = seq;
    const page = reset ? 1 : this.data.page + 1;
    if (reset) this.setData({ loading: true });
    else this.setData({ loadingMore: true });

    try {
      const result = await api.get('/bookings/all', {
        status: this.data.activeStatus === 'all' ? 'all' : this.data.activeStatus,
        keyword: this.data.keyword,
        dateFrom: this.data.dateFrom,
        dateTo: this.data.dateTo,
        page,
        pageSize: this.data.pageSize
      });
      // 已有更新的请求时丢弃过期响应，避免旧结果覆盖新筛选
      if (seq !== this._loadSeq) return;
      const list = decorateList(result.data || []).map((item) => {
        const next = ADVANCE[item.status];
        return Object.assign({}, item, {
          itemTimeText: String(item.itemTime || '').slice(0, 10),
          nextLabel: next ? STATUS[next].label : ''
        });
      });
      const merged = reset ? list : this.data.bookingList.concat(list);
      const counts = result.counts || {};
      this.setData({
        bookingList: merged,
        counts,
        statusTabs: this.buildTabs(counts),
        total: Number(result.total || 0),
        hasMore: !!result.hasMore,
        page,
        loading: false,
        loadingMore: false
      });
    } catch (err) {
      if (seq !== this._loadSeq) return;
      this.setData({ loading: false, loadingMore: false });
      wx.showToast({
        title: err.statusCode === 403 ? '无管理员权限' : (err.message || '加载失败'),
        icon: 'none'
      });
      console.error('加载预约列表失败', err);
    }
  },

  refresh() {
    this.loadBookings(true);
    this.loadCsUnread();
  },

  onPullDownRefresh() {
    if (!this.data.hasPermission) {
      wx.stopPullDownRefresh();
      return;
    }
    this.loadBookings(true).finally(() => wx.stopPullDownRefresh());
  },
  onReachBottom() {
    if (this.data.hasMore && !this.data.loading && !this.data.loadingMore) {
      this.loadBookings(false);
    }
  },

  onStatusTab(e) {
    const code = e.currentTarget.dataset.code;
    if (code === this.data.activeStatus) return;
    this.setData({ activeStatus: code });
    this.loadBookings(true);
  },

  onSearchInput(e) {
    this.setData({ keyword: e.detail.value.trim() });
    if (this._searchTimer) clearTimeout(this._searchTimer);
    this._searchTimer = setTimeout(() => this.loadBookings(true), 400);
  },
  onSearchConfirm() {
    if (this._searchTimer) clearTimeout(this._searchTimer);
    this.loadBookings(true);
  },
  clearSearch() {
    this.setData({ keyword: '' });
    this.loadBookings(true);
  },
  onDateFromChange(e) {
    const value = e.detail.value;
    if (value && this.data.dateTo && value > this.data.dateTo) {
      wx.showToast({ title: '开始日期不能晚于结束日期', icon: 'none' });
      return;
    }
    this.setData({ dateFrom: value });
    this.loadBookings(true);
  },
  onDateToChange(e) {
    const value = e.detail.value;
    if (value && this.data.dateFrom && value < this.data.dateFrom) {
      wx.showToast({ title: '结束日期不能早于开始日期', icon: 'none' });
      return;
    }
    this.setData({ dateTo: value });
    this.loadBookings(true);
  },
  clearDates() {
    this.setData({ dateFrom: '', dateTo: '' });
    this.loadBookings(true);
  },

  viewDetail(e) {
    const id = e.currentTarget.dataset.id;
    const booking = this.data.bookingList.find((item) => item._id === String(id));
    if (!booking) return;
    wx.setStorageSync('currentBooking', booking);
    wx.navigateTo({
      url: '/pages/bookingDetail/bookingDetail?mode=admin&id=' + id
    });
  },

  callCustomer(e) {
    const phone = e.currentTarget.dataset.phone;
    if (!phone) return;
    wx.makePhoneCall({ phoneNumber: phone });
  },

  copyAddress(e) {
    const address = e.currentTarget.dataset.address;
    if (!address) return;
    wx.setClipboardData({
      data: address,
      success: () => {
        wx.hideToast();
        wx.showToast({ title: '地址已复制', icon: 'none' });
      }
    });
  },

  openMap(e) {
    const { lat, lng, address } = e.currentTarget.dataset;
    if (!lat || !lng) {
      wx.showToast({ title: '该预约没有坐标，请复制地址', icon: 'none' });
      return;
    }
    wx.openLocation({
      latitude: Number(lat),
      longitude: Number(lng),
      name: address || '落水点',
      scale: 18
    });
  },

  quickAdvance(e) {
    const { id, status } = e.currentTarget.dataset;
    const next = ADVANCE[status];
    if (!id || !next) return;
    wx.showModal({
      title: '更新状态',
      content: '将预约状态更新为「' + STATUS[next].label + '」？',
      success: (res) => {
        if (!res.confirm) return;
        this.patchStatus(id, next);
      }
    });
  },

  async patchStatus(id, status) {
    wx.showLoading({ title: '更新中...', mask: true });
    try {
      const result = await api.patch('/bookings/' + id + '/status', { status });
      wx.hideLoading();
      if (result && result.success) {
        const updated = decorateBooking(result.data);
        const list = this.data.bookingList.map((item) => (item._id === updated._id ? updated : item));
        this.setData({ bookingList: list });
        wx.showToast({ title: '状态已更新', icon: 'success' });
        this.loadBookings(true);
      } else {
        wx.showToast({ title: (result && result.message) || '更新失败', icon: 'none' });
      }
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: (err && err.message) || '更新失败', icon: 'none' });
    }
  },

  async loadCsUnread() {
    if (!this.data.hasPermission) return;
    try {
      const result = await api.get('/cs/conversations');
      if (result && result.success) {
        const total = (result.data || []).reduce((sum, c) => sum + (c.unreadAdmin || 0), 0);
        if (total !== this.data.csUnreadCount) this.setData({ csUnreadCount: total });
      }
    } catch (err) {
      console.error('加载咨询未读数失败', err);
    }
  },

  startCsPolling() {
    this.stopCsPolling();
    this._csTimer = setInterval(() => this.loadCsUnread(), 15000);
  },
  stopCsPolling() {
    if (this._csTimer) {
      clearInterval(this._csTimer);
      this._csTimer = null;
    }
  },

  goToCsList() {
    wx.navigateTo({ url: '/pages/csList/csList' });
  },

  goBack() {
    wx.navigateBack({
      fail() {
        wx.switchTab({ url: '/pages/profile/profile' });
      }
    });
  }
});
