const { MEDIA_BASE } = require('../../utils/config.js');

Page({
  data: {
    report: {
      source: '深圳卫视 · 第一现场',
      date: '2026 年 9 月',
      title: '深圳高中生自创"水下打捞神器" 千元破局水域打捞难题',
      cover: MEDIA_BASE + '/media_anchor.jpg',
      desc: '近日，深圳都市频道《第一现场》栏目对智拾清澜创客团队进行了专题采访报道。团队成员汤镕彰、张昊然向记者介绍了水下打捞机器人的一键返航、一键定位等核心功能，以及通过低成本方案破解水域打捞难题的创新思路。',
      highlights: [
        '一键返航：水下失联自动浮出水面，杜绝"打捞神器变沉没神器"',
        '一键定位：GPS + 惯性导航，落水点 5 米内精准寻找',
        '千元级成本：相比传统打捞方案大幅降低资金门槛',
        '安全高效：全程无人下水，15-30 分钟完成打捞'
      ],
      url: 'https://www.sztv.com.cn/ysz/dsdb/dspd/dyxc/83894266.shtml'
    }
  },
  previewCover() {
    wx.previewImage({
      current: this.data.report.cover,
      urls: [this.data.report.cover]
    });
  },
  copyReportLink() {
    wx.setClipboardData({
      data: this.data.report.url,
      success: () => {
        wx.hideToast();
        wx.showToast({
          title: '链接已复制，请在浏览器中打开',
          icon: 'none'
        });
      }
    });
  },
  onShareAppMessage() {
    return {
      title: this.data.report.title,
      desc: this.data.report.source,
      path: '/pages/media/media'
    };
  },
  onShareTimeline() {
    return {
      title: this.data.report.title,
      imageUrl: this.data.report.cover,
      query: ''
    };
  }
});
