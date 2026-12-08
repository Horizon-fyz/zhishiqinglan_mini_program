const { findCase, CASE_STEPS } = require('../../utils/cases.js');
const { MEDIA_BASE } = require('../../utils/config.js');

Page({
  data: {
    caseData: null,
    steps: CASE_STEPS
  },
  onLoad(options) {
    const id = options && options.id;
    this.setData({ caseData: findCase(id) });
  },
  goToBooking() {
    wx.navigateTo({ url: '/pages/booking/booking' });
  },
  onShareAppMessage() {
    const item = this.data.caseData;
    return {
      title: item ? '智拾清澜 - ' + item.title : '智拾清澜 - 服务案例',
      desc: item ? item.desc : '真实水域打捞案例',
      path: item
        ? '/pages/caseDetail/caseDetail?id=' + item.id
        : '/pages/case/case'
    };
  },
  onShareTimeline() {
    const item = this.data.caseData;
    return {
      title: item ? item.title : '智拾清澜 - 服务案例',
      imageUrl: item ? item.image : MEDIA_BASE + '/case.jpg',
      query: item ? 'id=' + item.id : ''
    };
  }
});
