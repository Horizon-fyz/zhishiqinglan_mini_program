const api = require('../../utils/api.js');
const { withTimeout } = require('../../utils/util.js');

const POLL_INTERVAL = 10000;

Page({
  data: {
    conversations: [],
    loading: true,
    keyword: '',
    onlyUnread: false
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
    if (this._searchTimer) clearTimeout(this._searchTimer);
  },
  onSearchInput(e) {
    this.setData({ keyword: e.detail.value.trim() });
    if (this._searchTimer) clearTimeout(this._searchTimer);
    this._searchTimer = setTimeout(() => this.load(), 400);
  },
  clearKeyword() {
    this.setData({ keyword: '' });
    this.load();
  },
  toggleUnread() {
    this.setData({ onlyUnread: !this.data.onlyUnread });
    this.load();
  },
  async onPullDownRefresh() {
    await this.load();
    wx.stopPullDownRefresh();
  },
  async refresh() {
    this.setData({ loading: true });
    const ok = await this.load();
    wx.showToast({
      title: ok
        ? (this.data.conversations.length ? '已刷新' : '暂无咨询')
        : '刷新失败，请重试',
      icon: 'none'
    });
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
    if (this._loading) return false;
    this._loading = true;
    // 列表为空时展示加载态，避免首屏先闪出“暂无用户咨询”
    if (this.data.conversations.length === 0 && !this.data.loading) {
      this.setData({ loading: true });
    }
    try {
      const result = await withTimeout(api.get('/cs/conversations', {
        onlyUnread: this.data.onlyUnread ? '1' : '',
        keyword: this.data.keyword
      }));
      if (!result || !result.success) {
        if (this.data.loading) this.setData({ loading: false });
        return false;
      }
      const enriched = (result.data || []).map(c => this.enrich(c));
      // 轮询数据未变化时跳过 setData，避免整表重复渲染
      const signature = enriched
        .map(c => [c._id, c.lastTime, c.timeText, c.unreadAdmin, c.userAvatar, c.userNickName].join('|'))
        .join('||');
      if (signature !== this._signature) {
        this._signature = signature;
        this.setData({ conversations: enriched });
      }
      this._loadFailed = false;
      if (this.data.loading) this.setData({ loading: false });
      return true;
    } catch (err) {
      if (this.data.loading) this.setData({ loading: false });
      console.error('加载会话列表失败', err);
      if (!this._loadFailed) {
        this._loadFailed = true;
        wx.showToast({ title: '网络异常，正在重试', icon: 'none', duration: 1500 });
      }
      return false;
    } finally {
      this._loading = false;
    }
  },
  enrich(c) {
    const id = c._id || c.userOpenid || '';
    const short = id.length > 10 ? id.slice(-6) : id;
    const userName = c.userNickName || ('用户' + short);
    return Object.assign({}, c, {
      userName,
      initial: userName.slice(0, 1),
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
