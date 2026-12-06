Page({
  data: {
    type: 'privacy'
  },
  onLoad(options) {
    const type = options && options.type === 'agreement' ? 'agreement' : 'privacy';
    this.setData({ type });
    wx.setNavigationBarTitle({
      title: type === 'agreement' ? '用户服务协议' : '隐私政策'
    });
  }
});