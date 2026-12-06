Page({
  data: {
    faqs: [
      {
        question: '你们的服务范围是哪些？',
        answer: '我们主要在深圳市内的景区、河道、公园等水域提供服务。目前服务覆盖深圳湾公园、莲花山公园、笔架山公园等10+景区。'
      },
      {
        question: '多久能响应？',
        answer: '接到预约后，我们会在30分钟内与您联系确认，并尽快安排人员前往现场。通常情况下，市区内1小时内可到达。'
      },
      {
        question: '打捞成功率如何？',
        answer: '目前打捞成功率在89%。我们使用专业设备和AI辅助识别技术，大大提高了打捞效率和成功率。'
      },
      {
        question: '服务费用是多少？',
        answer: '贵重物品打捞699元起，普通物品打捞499元起。具体费用根据打捞难度和物品类型有所不同。'
      },
      {
        question: '如果打捞失败怎么办？',
        answer: '如果因客观原因打捞失败，我们将全额退还服务费用。我们承诺尽力而为，但无法保证100%成功。'
      },
      {
        question: '如何预约服务？',
        answer: '您可以通过小程序首页点击"立即预约打捞"按钮，填写相关信息后提交即可。我们会尽快与您联系。'
      },
      {
        question: '支持哪些支付方式？',
        answer: '目前支持微信支付。服务完成后，我们会通过小程序发送支付链接，您可以在线完成支付。'
      },
      {
        question: '物品打捞后如何领取？',
        answer: '打捞成功后，我们会第一时间与您联系，当面归还物品。您也可以选择快递邮寄（邮费到付）。'
      }
    ],
    contactInfo: {
      phone: '19874336610',
      email: '2104540676@qq.com',
      workingHours: '周一至周日 9:00-21:00'
    },
    // 当前展开的 FAQ 索引，-1 表示全部收起
    openFaq: 0
  },
  toggleFaq(e) {
    const index = Number(e.currentTarget.dataset.index);
    this.setData({ openFaq: this.data.openFaq === index ? -1 : index });
  },
  callUs() {
    wx.makePhoneCall({
      phoneNumber: this.data.contactInfo.phone
    });
  },
  goToBooking() {
    wx.navigateTo({
      url: '/pages/booking/booking'
    });
  }
});