const POLL_INTERVAL = 10000;
const TIMEOUT = 8000;

function withTimeout(promise) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), TIMEOUT))
  ]);
}

Page({
  data: {
    conversations: [],
    loading: true
  },
  onShow() {
    this.load();
    this.startPolling();
  },
  onHide() {
    this.stopPolling();
  },
  onUnload() {
    this.stopPolling();
  },
  onPullDownRefresh() {
    this.load();
    wx.stopPullDownRefresh();
  },
  startPolling() {
    this.stopPolling();
    this.pollTimer = setInterval(() => this.load(), POLL_INTERVAL);
  },
  stopPolling() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  },
  async load() {
    // 列表为空时展示加载态，避免首屏先闪出“暂无用户咨询”
    if (this.data.conversations.length === 0) {
      this.setData({ loading: true });
    }
    try {
      const result = await withTimeout(wx.cloud.callFunction({
        name: 'csGetConversations',
        data: {}
      }));
      if (result.result && result.result.success) {
        this.setData({ conversations: (result.result.data || []).map(c => this.enrich(c)) });
      }
      this.setData({ loading: false });
    } catch (err) {
      this.setData({ loading: false });
      console.error('加载会话列表失败', err);
    }
  },
  enrich(c) {
    const id = c._id || c.userOpenid || '';
    const short = id.length > 10 ? id.slice(-6) : id;
    return Object.assign({}, c, {
      userName: c.userNickName || ('用户' + short),
      timeText: this.formatTime(c.lastTime),
      avatarUrl: c.userAvatar || ''
    });
  },
  formatTime(t) {
    if (!t) return '';
    const now = Date.now();
    const ts = new Date(t).getTime();
    const mins = Math.floor((now - ts) / 60000);
    if (mins < 1) return '刚刚';
    if (mins < 60) return mins + '分钟前';
    const hours = Math.floor(mins / 60);
    if (hours < 24) return hours + '小时前';
    const d = new Date(ts);
    return (d.getMonth() + 1) + '/' + d.getDate();
  },
  openChat(e) {
    const index = e.currentTarget.dataset.index;
    const item = this.data.conversations[index];
    if (!item) return;
    wx.navigateTo({
      url: '/pages/csChat/csChat?mode=admin&conversationId=' + (item._id || item.userOpenid)
    });
  }
});
