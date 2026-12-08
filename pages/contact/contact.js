const { CONTACT } = require('../../utils/constants.js');
const { MEDIA_BASE } = require('../../utils/config.js');

Page({
  data: {
    contactInfo: CONTACT,
    qrCode: MEDIA_BASE + '/erweima.png'
  },
  callLeader() {
    wx.makePhoneCall({
      phoneNumber: this.data.contactInfo.phone
    });
  },
  copyEmail() {
    wx.setClipboardData({
      data: this.data.contactInfo.email,
      success: () => {
        wx.hideToast();
        wx.showToast({
          title: '邮箱已复制',
          icon: 'none'
        });
      }
    });
  },
  goToCsChat() {
    wx.navigateTo({
      url: '/pages/csChat/csChat?mode=user'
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