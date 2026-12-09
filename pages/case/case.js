const { CASES, findCase } = require('../../utils/cases.js');
const { MEDIA_BASE } = require('../../utils/config.js');

Page({
  data: {
    cases: CASES
  },
  goToDetail(e) {
    const id = e.currentTarget.dataset.id;
    const item = findCase(id);
    if (!item) {
      wx.showToast({ title: '案例不存在', icon: 'none' });
      return;
    }
    wx.navigateTo({ url: '/pages/caseDetail/caseDetail?id=' + item.id });
  },
  goToBooking() {
    wx.navigateTo({ url: '/pages/booking/booking' });
  },
  onShareAppMessage() {
    return {
      title: '智拾清澜 - 服务与测试记录',
      desc: '景区、公园、河道水域打捞与设备测试记录',
      path: '/pages/case/case'
    };
  },
  onShareTimeline() {
    return {
      title: '智拾清澜 - 服务与测试记录',
      imageUrl: MEDIA_BASE + '/case.jpg',
      query: ''
    };
  }
});
