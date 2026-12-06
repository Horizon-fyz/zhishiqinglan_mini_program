const api = require('../../utils/api.js');

Page({
  data: {
    bookingList: [],
    filteredList: [],
    loading: false,
    filterStatus: '全部',
    filterOptions: ['全部', '待联系', '已处理', '已完成'],
    pendingCount: 0,
    processedCount: 0,
    doneCount: 0,
    hasPermission: false,
    csUnreadCount: 0
  },
  onShow() {
    this.checkPermission();
  },
  checkPermission() {
    const app = getApp();
    app.waitForOpenid()
      .then(() => {
        const isAdmin = !!app.globalData.isAdmin;
        this.setData({ hasPermission: isAdmin });
        if (isAdmin) {
          this.loadAllBookings();
          this.loadCsUnread();
        }
      })
      .catch(() => {
        this.setData({ hasPermission: false });
      });
  },
  goBack() {
    wx.navigateBack({
      fail() {
        wx.switchTab({ url: '/pages/profile/profile' });
      }
    });
  },
  async loadAllBookings() {
    if (!this.data.hasPermission) return;
    this.setData({ loading: true });
    try {
      const result = await api.get('/bookings/all');
      if (result.success) {
        const list = result.data || [];
        this.setData({
          bookingList: list,
          loading: false,
          pendingCount: list.filter(item => item.status === '待联系').length,
          processedCount: list.filter(item => item.status === '已处理').length,
          doneCount: list.filter(item => item.status === '已完成').length
        });
        this.applyFilter();
      } else {
        this.setData({ loading: false });
        wx.showToast({
          title: result.message || '加载失败',
          icon: 'none'
        });
      }
    } catch (err) {
      this.setData({ loading: false });
      wx.showToast({
        title: err.statusCode === 403 ? '无管理员权限' : '加载失败',
        icon: 'none'
      });
      console.error('加载预约列表失败', err);
    }
  },
  onFilterChange(e) {
    const index = e.detail.value;
    this.setData({ filterStatus: this.data.filterOptions[index] });
    this.applyFilter();
  },
  applyFilter() {
    const { bookingList, filterStatus } = this.data;
    if (filterStatus === '全部') {
      this.setData({ filteredList: bookingList });
    } else {
      this.setData({
        filteredList: bookingList.filter(item => item.status === filterStatus)
      });
    }
  },
  viewDetail(e) {
    const index = e.currentTarget.dataset.index;
    const list = this.data.filteredList;
    if (index < 0 || index >= list.length) return;
    wx.setStorageSync('currentBooking', list[index]);
    wx.navigateTo({
      url: '/pages/bookingDetail/bookingDetail?mode=admin'
    });
  },
  async loadCsUnread() {
    if (!this.data.hasPermission) return;
    try {
      const result = await api.get('/cs/conversations');
      if (result.success) {
        const list = result.data || [];
        const total = list.reduce((sum, c) => sum + (c.unreadAdmin || 0), 0);
        this.setData({ csUnreadCount: total });
      }
    } catch (err) {
      console.error('加载咨询未读数失败', err);
    }
  },
  goToCsList() {
    wx.navigateTo({
      url: '/pages/csList/csList'
    });
  },
  async onPullDownRefresh() {
    if (this.data.hasPermission) {
      await this.loadAllBookings();
    }
    wx.stopPullDownRefresh();
  }
});
