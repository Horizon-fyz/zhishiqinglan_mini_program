const ADMIN_PASSWORD = 'ZSQL';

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
    password: '',
    showPwd: false,
    hasPermission: false,
    checking: false,
    csUnreadCount: 0
  },
  onShow() {
    if (this.data.hasPermission) {
      this.loadAllBookings();
      this.loadCsUnread();
    }
  },
  togglePwd() {
    this.setData({ showPwd: !this.data.showPwd });
  },
  onPasswordInput(e) {
    this.setData({ password: e.detail.value });
  },
  verifyPassword() {
    const pwd = (this.data.password || '').trim();
    if (pwd === ADMIN_PASSWORD) {
      this.setData({ hasPermission: true, checking: false });
      this.loadAllBookings();
      this.loadCsUnread();
    } else {
      wx.showToast({
        title: '密码错误',
        icon: 'none'
      });
      this.setData({ password: '' });
    }
  },
  async loadAllBookings() {
    this.setData({ loading: true });
    try {
      const result = await wx.cloud.callFunction({
        name: 'getAllBookings',
        data: { type: 'all' }
      });

      if (result.result.success) {
        const list = result.result.data;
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
        const msg = result.result.message || '';
        wx.showToast({
          title: msg.includes('无权限') ? '云函数未更新，请重新部署 getAllBookings' : (msg || '加载失败'),
          icon: 'none',
          duration: 2500
        });
      }
    } catch (err) {
      this.setData({ loading: false });
      wx.showToast({
        title: '加载失败',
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
    try {
      const result = await wx.cloud.callFunction({
        name: 'csGetConversations',
        data: {}
      });
      if (result.result && result.result.success) {
        const list = result.result.data || [];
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
    await this.loadAllBookings();
    wx.stopPullDownRefresh();
  }
});
