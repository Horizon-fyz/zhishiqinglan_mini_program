const api = require('../../utils/api.js');
const { withTimeout } = require('../../utils/util.js');

const POLL_INTERVAL = 3000;

Page({
  data: {
    mode: 'user',
    conversationId: '',
    messages: [],
    inputText: '',
    adminOnline: false,
    statusText: '连接中...',
    sending: false,
    sendingMedia: false,
    loading: true,
    loadingOlder: false,
    hasMoreOlder: false,
    scrollIntoView: '',
    hasNewMessage: false,
    showActions: false,
    userAvatar: '',
    userNickName: '',
    quickQuestions: ['怎么预约？', '价格怎么算？', '能捞哪些物品？', '客服在吗？'],
    quickReplies: [
      '您好，请问落水地点具体在哪里？',
      '大概什么时间落水的？',
      '物品类型和颜色方便描述一下吗？',
      '我们会在 24 小时内联系您确认。'
    ]
  },

  onLoad(options) {
    const mode = options.mode || 'user';
    const conversationId = options.conversationId || '';
    this.setData({ mode, conversationId });
    wx.setNavigationBarTitle({
      title: mode === 'admin' ? '用户咨询' : '在线客服'
    });
  },

  onShow() {
    this.refresh(true);
    this.startPolling();
  },
  onHide() {
    this.stopPolling();
  },
  onUnload() {
    this.stopPolling();
  },

  async onPullDownRefresh() {
    this.loadOlder().finally(() => wx.stopPullDownRefresh());
  },

  startPolling() {
    this.stopPolling();
    this.pollTimer = setInterval(() => this.refresh(false), POLL_INTERVAL);
  },
  stopPolling() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  },

  async refresh(initial) {
    if (this._refreshing) return;
    this._refreshing = true;
    try {
      const params = {
        conversationId: this.data.conversationId,
        limit: 30
      };
      if (!initial && this._lastId) params.afterId = this._lastId;

      const result = await withTimeout(api.get('/cs/messages', params));
      if (!result || !result.success) return;
      const data = result.data || {};

      const patch = {};
      const avatar = data.userAvatar || '';
      const nickName = data.userNickName || '';
      if (avatar !== this.data.userAvatar) patch.userAvatar = avatar;
      if (nickName !== this.data.userNickName) patch.userNickName = nickName;
      if (this.data.mode === 'user') {
        const online = !!data.adminOnline;
        const statusText = this.buildStatusText(data.adminOnline, data.adminLastActiveAt);
        if (online !== this.data.adminOnline) patch.adminOnline = online;
        if (statusText !== this.data.statusText) patch.statusText = statusText;
      }
      if (Object.keys(patch).length) this.setData(patch);

      if (initial) {
        this.setData({ hasMoreOlder: !!data.hasMore });
        this.mergeMessages(data.messages || [], true);
      } else if (Array.isArray(data.messages) && data.messages.length) {
        this.mergeMessages(data.messages, false);
      }
      this._refreshFailed = false;
    } catch (err) {
      console.error('刷新消息失败', err);
      if (!this._refreshFailed) {
        this._refreshFailed = true;
        if (this.data.mode === 'user') this.setData({ statusText: '网络异常，正在重试' });
        wx.showToast({ title: '网络异常，正在重试', icon: 'none', duration: 1500 });
      }
    } finally {
      this._refreshing = false;
      if (this.data.loading) this.setData({ loading: false });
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

  mergeMessages(list, replace) {
    const enriched = list.map((m) => this.enrich(m));
    if (replace) {
      this.updateLastId(enriched);
      this.setData({ messages: enriched }, () => this.scrollToBottom());
      return;
    }
    const existing = new Set(this.data.messages.map((m) => m._id));
    const fresh = enriched.filter((m) => !existing.has(m._id));
    if (!fresh.length) return;
    this.updateLastId(fresh);
    const shouldScroll = this._nearBottom === true || fresh.some((m) => m.mine);
    const messages = this.data.messages.concat(fresh);
    this.setData({
      messages,
      hasNewMessage: !shouldScroll
    }, () => {
      if (shouldScroll) this.scrollToBottom();
    });
  },

  updateLastId(list) {
    list.forEach((m) => {
      const n = Number(m._id);
      if (Number.isFinite(n) && n > (this._lastId || 0)) this._lastId = n;
    });
  },

  loadOlder() {
    if (this.data.loadingOlder || !this.data.hasMoreOlder) return Promise.resolve();
    const ids = this.data.messages
      .map((m) => Number(m._id))
      .filter((n) => Number.isFinite(n));
    if (!ids.length) return Promise.resolve();
    const anchorId = this.data.messages[0]._id;
    const beforeId = Math.min.apply(null, ids);
    this.setData({ loadingOlder: true });
    return withTimeout(api.get('/cs/messages', {
      conversationId: this.data.conversationId,
      beforeId,
      limit: 30
    })).then((result) => {
      if (!result || !result.success) return;
      const data = result.data || {};
      const older = (data.messages || []).map((m) => this.enrich(m));
      const existing = new Set(this.data.messages.map((m) => m._id));
      const unique = older.filter((m) => !existing.has(m._id));
      this.setData({
        messages: unique.concat(this.data.messages),
        hasMoreOlder: !!data.hasMore,
        loadingOlder: false
      }, () => {
        // 前插历史后定位到原来的首条消息，保持阅读位置不跳到底部
        if (anchorId) this.setData({ scrollIntoView: 'msg-' + anchorId });
      });
    }).catch(() => {
      this.setData({ loadingOlder: false });
    });
  },

  enrich(m) {
    let mine = false;
    if (m.from === 'system') mine = false;
    else if (this.data.mode === 'admin') mine = m.from === 'admin';
    else mine = m.from === 'user';

    let timeText = '';
    if (m.createTime) {
      const d = new Date(m.createTime);
      if (!Number.isNaN(d.getTime())) {
        const hh = String(d.getHours()).padStart(2, '0');
        const mm = String(d.getMinutes()).padStart(2, '0');
        timeText = hh + ':' + mm;
      }
    }

    let avatarUrl = m.avatarUrl || '';
    if (m.from === 'user') {
      if (this.data.userAvatar) avatarUrl = this.data.userAvatar;
      else if (this.data.mode === 'user') {
        const ui = getApp().globalData.userInfo;
        if (ui && ui.avatarUrl) avatarUrl = ui.avatarUrl;
      }
    }

    return Object.assign({}, m, {
      type: m.type || 'text',
      mine,
      timeText,
      avatarUrl,
      egg: m.from === 'system' && !!m.egg
    });
  },

  onScroll(e) {
    if ((e.detail.deltaY || 0) < 0) this._nearBottom = false;
  },
  onScrollToLower() {
    this._nearBottom = true;
    if (this.data.hasNewMessage) this.setData({ hasNewMessage: false });
  },

  scrollToBottom() {
    const msgs = this.data.messages;
    if (!msgs || !msgs.length) return;
    this.setData({
      scrollIntoView: 'msg-' + msgs[msgs.length - 1]._id,
      hasNewMessage: false
    });
    this._nearBottom = true;
  },

  toggleActions() {
    this.setData({ showActions: !this.data.showActions });
  },

  onInput(e) {
    this.setData({ inputText: e.detail.value });
  },

  sendMessage() {
    this.doSend(this.data.inputText);
  },

  sendQuick(e) {
    const text = e.currentTarget.dataset.text;
    if (text) this.doSend(text);
  },

  useQuickReply(e) {
    const text = e.currentTarget.dataset.text;
    if (text) this.setData({ inputText: text, showActions: false });
  },

  async doSend(rawText) {
    const text = (rawText || '').trim();
    if (!text || this.data.sending) return;
    this.setData({ sending: true, inputText: '', showActions: false });
    try {
      const result = await withTimeout(api.post('/cs/messages', {
        content: text,
        conversationId: this.data.conversationId,
        avatarUrl: (getApp().globalData.userInfo || {}).avatarUrl || '',
        nickName: (getApp().globalData.userInfo || {}).nickName || ''
      }));
      if (result && result.success) {
        this._nearBottom = true;
        await this.refresh(false);
      } else {
        this.setData({ inputText: text });
        wx.showToast({ title: (result && result.message) || '发送失败', icon: 'none' });
      }
    } catch (err) {
      this.setData({ inputText: text });
      wx.showToast({ title: '发送失败，请重试', icon: 'none' });
      console.error('发送消息失败', err);
    } finally {
      this.setData({ sending: false });
    }
  },

  sendImage() {
    if (this.data.sendingMedia) return;
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: async (res) => {
        const file = res.tempFiles && res.tempFiles[0];
        const tempPath = file && file.tempFilePath;
        if (!tempPath) return;
        this.setData({ sendingMedia: true, showActions: false });
        wx.showLoading({ title: '上传中...', mask: true });
        try {
          const uploaded = await api.uploadFile('cs-images', tempPath);
          wx.hideLoading();
          const userInfo = getApp().globalData.userInfo || {};
          const result = await api.post('/cs/messages', {
            type: 'image',
            mediaUrl: uploaded.path,
            conversationId: this.data.conversationId,
            avatarUrl: userInfo.avatarUrl || '',
            nickName: userInfo.nickName || ''
          });
          if (result && result.success) {
            this._nearBottom = true;
            await this.refresh(false);
          } else {
            wx.showToast({ title: (result && result.message) || '发送失败', icon: 'none' });
          }
        } catch (err) {
          wx.hideLoading();
          wx.showToast({ title: '图片发送失败', icon: 'none' });
          console.error('发送图片失败', err);
        } finally {
          this.setData({ sendingMedia: false });
        }
      }
    });
  },

  sendLocation() {
    wx.chooseLocation({
      success: async (res) => {
        this.setData({ showActions: false });
        wx.showLoading({ title: '发送中...', mask: true });
        try {
          const userInfo = getApp().globalData.userInfo || {};
          const result = await api.post('/cs/messages', {
            type: 'location',
            latitude: res.latitude,
            longitude: res.longitude,
            address: res.name || res.address,
            name: res.name || res.address,
            conversationId: this.data.conversationId,
            avatarUrl: userInfo.avatarUrl || '',
            nickName: userInfo.nickName || ''
          });
          wx.hideLoading();
          if (result && result.success) {
            this._nearBottom = true;
            await this.refresh(false);
          } else {
            wx.showToast({ title: (result && result.message) || '发送失败', icon: 'none' });
          }
        } catch (err) {
          wx.hideLoading();
          wx.showToast({ title: '位置发送失败', icon: 'none' });
          console.error('发送位置失败', err);
        }
      }
    });
  },

  previewMessageImage(e) {
    const url = e.currentTarget.dataset.url;
    if (!url) return;
    wx.previewImage({ current: url, urls: [url] });
  },

  openMessageLocation(e) {
    const { lat, lng, address } = e.currentTarget.dataset;
    if (!lat || !lng) return;
    wx.openLocation({
      latitude: Number(lat),
      longitude: Number(lng),
      name: address || '位置',
      scale: 18
    });
  }
});
