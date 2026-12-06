Page({
  data: {
    contactInfo: {
      leader: '汤镕彰、张昊然',
      phone: '19874336610',
      email: '2104540676@qq.com',
      address: '广东省深圳市南山区深圳市第二高级中学'
    },
    qrCode: '/pages/images/erweima.png'
  },
  callLeader() {
    wx.makePhoneCall({
      phoneNumber: this.data.contactInfo.phone
    });
  },
  openMap() {
    const latitude = 22.5869;
    const longitude = 113.9545;
    const name = '深圳市第二高级中学';
    wx.openLocation({
      latitude,
      longitude,
      name,
      scale: 18
    });
  }
});