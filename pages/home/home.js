const { getTempUrlSafe } = require('../../utils/cloudFile.js');

// 云端项目宣传片（moov 已前置，可边下边播；文件名含中文与空格，须经 getTempFileURL 转临时链接）
const PROMO_VIDEO = 'cloud://cloud1-d4gvqtrz26c2ac72a.636c-cloud1-d4gvqtrz26c2ac72a-1436540937/项目宣传片 Vibe版本_faststart.mp4';

Page({
  data: {
    bannerList: [
      { id: 1, image: '/pages/images/banner1.jpeg', title: '产品实拍图' },
      { id: 2, image: '/pages/images/banner2.jpg', title: '团队测试图' },
      { id: 3, image: '/pages/images/banner3.jpg', title: '项目宣传图' }
    ],
    currentBanner: 0,
    videoShow: false,
    promoVideoUrl: '',
    promoShow: false,
    promoError: '',
    underwaterShow: false,
    underwaterLeaving: false,
    statsList: [
      { label: '服务覆盖', value: '10+', unit: '景区' },
      { label: '打捞效率', value: '15-30', unit: '分钟完成' },
      { label: '安全保障', value: '0', unit: '人员下水' }
    ],
    // 数字滚动动画状态（与 statsList 同 index；from→target 滚动）
    statsNums: [
      { pre: '', n: 0, from: 0, post: '+', target: 10 },
      { pre: '15-', n: 0, from: 0, post: '', target: 30 },
      { pre: '', n: 5, from: 5, post: '', target: 0 }
    ],
    caseStudy: {
      title: '深圳湾公园手机打捞',
      desc: '游客手机不慎落入水中，团队接到预约后30分钟内完成打捞，手机完好无损归还失主。',
      image: '/pages/images/case.jpg'
    },
    mediaReport: {
      source: '深圳卫视 · 第一现场',
      title: '深圳高中生自创"水下打捞神器" 千元破局水域打捞难题',
      desc: '近日，深圳都市频道《第一现场》栏目对智拾清澜创客团队进行了专题采访报道。团队成员汤镕彰、张昊然向记者介绍了水下打捞机器人的一键返航、一键定位等核心功能，以及通过低成本方案破解水域打捞难题的创新思路。',
      coverImage: '/pages/images/media_anchor.jpg',
      url: 'https://www.sztv.com.cn/ysz/dsdb/dspd/dyxc/83894266.shtml'
    },
    paperEntry: {
      title: '学术成果',
      desc: '团队论文获 IEEE ICACR 2026 国际会议录用',
      badge: 'IEEE Xplore 收录'
    }
  },
  onLoad() {
    this.loadPromoVideo();
  },
  // 预解析宣传片临时链接，点击即可播放
  loadPromoVideo() {
    getTempUrlSafe(PROMO_VIDEO)
      .then((url) => this.setData({ promoVideoUrl: url }))
      .catch((err) => console.error('宣传片地址解析失败', err));
  },
  playPromoVideo() {
    if (this.data.promoShow) return;
    if (this.data.promoVideoUrl) {
      this.setData({ promoShow: true, promoError: '' });
      return;
    }
    wx.showLoading({ title: '加载中...', mask: true });
    getTempUrlSafe(PROMO_VIDEO)
      .then((url) => {
        wx.hideLoading();
        this.setData({ promoVideoUrl: url, promoShow: true, promoError: '' });
      })
      .catch((err) => {
        wx.hideLoading();
        console.error('宣传片加载失败', err);
        wx.showToast({ title: '视频加载失败', icon: 'none' });
      });
  },
  closePromoVideo() {
    this.setData({ promoShow: false });
  },
  onPromoVideoError(e) {
    console.error('宣传片播放失败', e.detail && e.detail.errMsg);
    this.setData({ promoError: '视频加载失败，请检查云存储权限' });
  },
  onBannerChange(e) {
    this.setData({
      currentBanner: e.detail.current
    });
  },
  onReady() {
    // 统计数字滚动：从 from 滚到 target（含 5→0 的回落效果）
    const total = 20; // 20 次 tick × 50ms ≈ 1 秒
    let tick = 0;
    const timer = this._statsTimer = setInterval(() => {
      tick++;
      const nums = this.data.statsNums.map(item => ({
        pre: item.pre,
        post: item.post,
        from: item.from,
        target: item.target,
        n: item.target + Math.round((item.from - item.target) * (total - tick) / total)
      }));
      this.setData({ statsNums: nums });
      if (tick >= total) {
        clearInterval(timer);
        this._statsTimer = null;
        this.setData({
          statsNums: this.data.statsNums.map(item => ({
            pre: item.pre, post: item.post, from: item.from, target: item.target, n: item.target
          }))
        });
      }
    }, 50);
  },
  // 彩蛋：按住标语 3 秒触发隐藏视频播放（播放完自动退出）
  triggerSonarStart() {
    if (this.data.videoShow) return;
    if (this._sonarTimer) clearTimeout(this._sonarTimer);
    this._sonarTimer = setTimeout(() => {
      this._sonarTimer = null;
      this.setData({ videoShow: true });
    }, 3000);
  },
  triggerSonarEnd() {
    if (this._sonarTimer) {
      clearTimeout(this._sonarTimer);
      this._sonarTimer = null;
    }
  },
  // 关闭彩蛋视频（播放完自动调用，或点遮罩关闭）
  closeEggVideo() {
    if (this._eggCloseTimer) clearTimeout(this._eggCloseTimer);
    if (this._eggVideoCtx) this._eggVideoCtx.stop();
    this.setData({ videoShow: false });
  },
  // 视频加载失败：不自动关闭，便于排查
  onEggVideoError(e) {
    console.error('彩蛋视频加载失败', e.detail.errMsg);
  },
  // 彩蛋：1.5 秒内连点标语 5 次触发水下世界（动画期间点击不退出，播放完自动淡出）
  onSloganTap() {
    const now = Date.now();
    if (now - (this._lastTapTime || 0) > 1500) this._tapCount = 0;
    this._lastTapTime = now;
    this._tapCount = (this._tapCount || 0) + 1;
    if (this._tapCount >= 5) {
      this._tapCount = 0;
      if (this.data.underwaterShow || this.data.underwaterLeaving) return;
      this.setData({ underwaterShow: true, underwaterLeaving: false });
      if (this._underwaterTimer) clearTimeout(this._underwaterTimer);
      if (this._underwaterHideTimer) clearTimeout(this._underwaterHideTimer);
      this._underwaterTimer = setTimeout(() => {
        this._underwaterTimer = null;
        // 先淡出，再移除遮罩
        this.setData({ underwaterLeaving: true });
        this._underwaterHideTimer = setTimeout(() => {
          this._underwaterHideTimer = null;
          this.setData({ underwaterShow: false, underwaterLeaving: false });
        }, 600);
      }, 3200);
    }
  },
  onUnload() {
    if (this._statsTimer) clearInterval(this._statsTimer);
    if (this._underwaterTimer) clearTimeout(this._underwaterTimer);
    if (this._underwaterHideTimer) clearTimeout(this._underwaterHideTimer);
    if (this._sonarTimer) clearTimeout(this._sonarTimer);
    if (this._eggCloseTimer) clearTimeout(this._eggCloseTimer);
  },
  goToBooking() {
    wx.navigateTo({
      url: '/pages/booking/booking'
    });
  },
  goToPaper() {
    wx.navigateTo({
      url: '/pages/paper/paper'
    });
  },
  callUs() {
    wx.makePhoneCall({
      phoneNumber: '19874336610'
    });
  },
  viewCaseDetail() {
    wx.navigateTo({
      url: '/pages/case/case'
    });
  },
  previewMediaImage() {
    wx.previewImage({
      current: this.data.mediaReport.coverImage,
      urls: [this.data.mediaReport.coverImage]
    });
  },
  openMediaReport() {
    wx.navigateTo({
      url: '/pages/media/media'
    });
  },
  onShareAppMessage() {
    return {
      title: '智拾清澜 - 专业水下打捞服务',
      desc: '采用AI技术，快速定位打捞，安全高效',
      path: '/pages/home/home'
    };
  },
  onShareTimeline() {
    return {
      title: '智拾清澜 - 专业水下打捞服务',
      imageUrl: '/pages/images/banner1.jpeg',
      query: ''
    };
  }
});