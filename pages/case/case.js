Page({
  data: {
    caseData: null
  },
  onLoad(options) {
    const caseData = {
      title: '深圳湾公园手机打捞',
      location: '深圳湾公园',
      date: '2025年5月',
      desc: '游客手机不慎落入水中，团队接到预约后30分钟内完成打捞，手机完好无损归还失主。',
      image: '/pages/images/case.jpg'
    };
    this.setData({ caseData });
  },
  goToBooking() {
    wx.navigateTo({
      url: '/pages/booking/booking'
    });
  }
});