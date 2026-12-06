const POLL_INTERVAL = 3000;
const HEARTBEAT_INTERVAL = 30000;
const TIMEOUT = 8000;

function withTimeout(promise) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), TIMEOUT))
  ]);
}

Page({
  data: {
    mode: 'user',
    conversationId: '',
    messages: [],
    inputText: '',
    adminOnline: false,
    statusText: '连接中...',
    sending: false,
    scrollIntoView: '',
    userAvatar: '',
    userNickName: ''
  },
  onLoad(options) {
    const mode = options.mode || 'user';
    const conversationId = options.conversationId || '';
    this.setData({ mode, conversationId });
    // 管理端与用户端进入同一页面，标题随身份切换
    wx.setNavigationBarTitle({
      title: mode === 'admin' ? '用户咨询' : '在线客服'
    });
  },
  onShow() {
    this.refresh();
    this.startPolling();
    if (this.data.mode === 'admin') {
      this.heartbeat();
      this.startHeartbeat();
    }
  },
  onHide() {
    this.stopPolling();
    this.stopHeartbeat();
  },
  onUnload() {
    this.stopPolling();
    this.stopHeartbeat();
  },
  onPullDownRefresh() {
    this.refresh();
    wx.stopPullDownRefresh();
  },
  startPolling() {
    this.stopPolling();
    this.pollTimer = setInterval(() => this.refresh(), POLL_INTERVAL);
  },
  stopPolling() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  },
  startHeartbeat() {
    this.stopHeartbeat();
    this.beatTimer = setInterval(() => this.heartbeat(), HEARTBEAT_INTERVAL);
  },
  stopHeartbeat() {
    if (this.beatTimer) {
      clearInterval(this.beatTimer);
      this.beatTimer = null;
    }
  },
  heartbeat() {
    wx.cloud.callFunction({
      name: 'csHeartbeat',
      data: { role: 'admin' }
    }).catch(err => {
      console.error('心跳失败', err);
    });
  },
  async refresh() {
    try {
      const result = await withTimeout(wx.cloud.callFunction({
        name: 'csGetMessages',
        data: { mode: this.data.mode, conversationId: this.data.conversationId }
      }));
      if (result.result && result.result.success) {
        const data = result.result.data;
        this.updateMessages(data.messages || []);
        // 云端用户头像昵称（跨设备一致；用户端查自己，管理端查对端）
        this.setData({
          userAvatar: data.userAvatar || '',
          userNickName: data.userNickName || ''
        });
        if (this.data.mode === 'user') {
          this.setData({
            adminOnline: !!data.adminOnline,
            statusText: this.buildStatusText(data.adminOnline, data.adminLastActiveAt)
          });
        }
      }
    } catch (err) {
      console.error('刷新消息失败', err);
    }
  },
  buildStatusText(online, lastActive) {
    if (online) return '客服在线';
    if (!lastActive) return '客服离线';
    const mins = Math.floor((Date.now() - new Date(lastActive).getTime()) / 60000);
    if (mins <= 0) return '刚刚还在线';
    if (mins < 60) return mins + ' 分钟前在线';
    const hours = Math.floor(mins / 60);
    if (hours < 24) return hours + ' 小时前在线';
    return Math.floor(hours / 24) + ' 天前在线';
  },
  updateMessages(list) {
    if (!list || list.length === 0) return;
    const cur = this.data.messages;
    if (cur.length > 0) {
      const lastCur = cur[cur.length - 1];
      const lastNew = list[list.length - 1];
      if (lastCur._id === lastNew._id && lastCur.content === lastNew.content) return;
    }
    const enriched = list.map(m => this.enrich(m));
    this.setData({ messages: enriched }, () => this.scrollToBottom());
  },
  enrich(m) {
    let mine = false;
    if (m.from === 'system') mine = false;
    else if (this.data.mode === 'admin') mine = m.from === 'admin';
    else mine = m.from === 'user';
    let timeText = '';
    if (m.createTime) {
      const d = new Date(m.createTime);
      const hh = d.getHours().toString().padStart(2, '0');
      const mm = d.getMinutes().toString().padStart(2, '0');
      timeText = hh + ':' + mm;
    }
    // 头像：云端最新头像优先；仅用户端才用本地头像兜底，
    // 管理员端禁止用本地头像（本地是管理员自己的，会串成"所有用户都是管理员头像"）
    let avatarUrl = m.avatarUrl || '';
    if (m.from === 'user') {
      if (this.data.userAvatar) {
        avatarUrl = this.data.userAvatar;
      } else if (this.data.mode === 'user') {
        const ui = getApp().globalData.userInfo;
        if (ui && ui.avatarUrl) avatarUrl = ui.avatarUrl;
      }
    }
    return Object.assign({}, m, { mine, timeText, avatarUrl, egg: m.from === 'system' && !!m.egg });
  },
  scrollToBottom() {
    const msgs = this.data.messages;
    if (!msgs || msgs.length === 0) return;
    // 先清空再定位到底部锚点，确保每次触发滚动
    this.setData({ scrollIntoView: '' }, () => {
      setTimeout(() => {
        this.setData({ scrollIntoView: 'msg-end' });
      }, 30);
    });
  },
  isMine(from) {
    if (this.data.mode === 'admin') return from === 'admin';
    return from === 'user';
  },
  onInput(e) {
    this.setData({ inputText: e.detail.value });
  },
  async sendMessage() {
    const text = (this.data.inputText || '').trim();
    if (!text || this.data.sending) return;
    this.setData({ sending: true, inputText: '' });
    try {
      const result = await withTimeout(wx.cloud.callFunction({
        name: 'csSend',
        data: {
          content: text,
          role: this.data.mode === 'user' ? 'user' : 'admin',
          conversationId: this.data.conversationId,
          avatarUrl: (getApp().globalData.userInfo || {}).avatarUrl || '',
          nickName: (getApp().globalData.userInfo || {}).nickName || ''
        }
      }));
      if (result.result && result.result.success) {
        const now = Date.now();
        const own = this.enrich({
          _id: 'local-' + now,
          from: this.data.mode === 'user' ? 'user' : 'admin',
          content: text,
          createTime: ''
        });
        const list = [...this.data.messages, own];
        if (result.result.data.autoReply) {
          list.push(this.enrich({
            _id: 'local-' + (now + 1),
            from: 'system',
            content: result.result.data.autoReply,
            createTime: ''
          }));
        }
        this.setData({ messages: list }, () => this.scrollToBottom());
        if (this.data.mode === 'user' && result.result.data.adminOnline) {
          this.setData({ statusText: '客服在线' });
        }
        this.refresh();
      } else {
        this.setData({ inputText: text });
        wx.showToast({
          title: (result.result && result.result.message) || '发送失败',
          icon: 'none'
        });
      }
    } catch (err) {
      this.setData({ inputText: text });
      wx.showToast({
        title: '发送失败，请重试',
        icon: 'none'
      });
      console.error('发送消息失败', err);
    } finally {
      this.setData({ sending: false });
    }
  }
});
