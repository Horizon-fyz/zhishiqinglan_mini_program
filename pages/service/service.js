const { SERVICE } = require('../../utils/constants.js');
const { MEDIA_BASE } = require('../../utils/config.js');

Page({
  data: {
    promise: SERVICE,
    productImage: MEDIA_BASE + '/banner1.jpeg',
    advantages: [
      { icon: 'safe', title: '安全无忧', desc: '人员无需下水，从源头规避溺水风险' },
      { icon: 'efficient', title: '高效精准', desc: 'AI辅助识别，15-30分钟完成打捞' },
      { icon: 'cost', title: '性价比高', desc: '填补中端市场空白，比传统打捞更划算' },
      { icon: 'adapt', title: '全水域适配', desc: '景区、河道、公园都能使用' }
    ],
    services: [
      { name: '贵重物品打捞', price: '699元' },
      { name: '普通物品打捞', price: '499元' },
      { name: '水下环境检测', price: '面议' },
      { name: '水面清洁服务', price: '面议' }
    ]
  },
  goToBooking() {
    wx.navigateTo({
      url: '/pages/booking/booking'
    });
  },
  onShareAppMessage() {
    return {
      title: '智拾清澜 - 专业水下打捞服务',
      desc: '分体式全水域无人打捞潜航器，AI识别，GPS定位',
      path: '/pages/service/service'
    };
  },
  onShareTimeline() {
    return {
      title: '智拾清澜 - 专业水下打捞服务',
      imageUrl: MEDIA_BASE + '/product.png',
      query: ''
    };
  }
});