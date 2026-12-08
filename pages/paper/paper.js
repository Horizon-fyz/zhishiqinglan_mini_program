const { MEDIA_BASE } = require('../../utils/config.js');

Page({
  data: {
    paper: {
      id: 'CA647',
      titleEn: 'An Unmanned Underwater Salvage Robot with Split-Type Design, PID Hovering System and Full-IP IoT Networking Architecture',
      titleZh: '一种采用分体式设计、PID 悬停系统与全 IP 物联网架构的无人水下打捞机器人',
      authors: ['汤镕彰', '史金祺', '张昊然', '冯毅哲', '龙再松', '陈欣航', '蔡程浩'],
      authorsText: '汤镕彰、史金祺、张昊然、冯毅哲、龙再松、陈欣航、蔡程浩',
      accepted: true
    },
    conference: {
      nameEn: '2026 10th International Conference on Automation, Control and Robotics (ICACR 2026)',
      nameZh: '第十届自动化、控制和机器人国际会议',
      date: '2026 年 10 月 16 - 18 日',
      location: '中国 · 南京',
      sponsors: '东南大学 & IEEE 联合主办',
      website: 'https://www.icacr.org'
    },
    indexed: [
      { name: 'IEEE Xplore', desc: '论文集收录归档' },
      { name: 'EI Compendex', desc: '工程索引收录' },
      { name: 'Scopus', desc: '全球学术文摘索引' }
    ],
    photo: MEDIA_BASE + '/icacr_team.jpg'
  },
  copyWebsite() {
    wx.setClipboardData({
      data: this.data.conference.website,
      success: () => {
        wx.hideToast();
        wx.showToast({
          title: '会议官网已复制',
          icon: 'none'
        });
      }
    });
  },
  previewPhoto() {
    wx.previewImage({
      current: this.data.photo,
      urls: [this.data.photo]
    });
  },
  onShareAppMessage() {
    return {
      title: '智拾清澜团队论文获 IEEE ICACR 2026 录用',
      desc: '无人水下打捞机器人论文被国际会议录用',
      path: '/pages/paper/paper'
    };
  },
  onShareTimeline() {
    return {
      title: '智拾清澜团队论文获 IEEE ICACR 2026 录用',
      imageUrl: MEDIA_BASE + '/icacr_team.jpg',
      query: ''
    };
  }
});
