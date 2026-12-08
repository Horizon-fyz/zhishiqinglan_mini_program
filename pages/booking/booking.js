const { validatePhone } = require('../../utils/util.js');
const api = require('../../utils/api.js');
const { ITEM_TYPES, URGENCY_OPTIONS } = require('../../utils/constants.js');

const DRAFT_KEY = 'booking_draft_v1';

Page({
  data: {
    name: '',
    phone: '',
    location: '',
    latitude: null,
    longitude: null,
    addressName: '',
    itemType: '',
    itemTime: '',
    urgency: 'just_now',
    itemDesc: '',
    images: [],
    video: null,
    agreedPrivacy: false,
    itemTypes: ITEM_TYPES,
    urgencyOptions: URGENCY_OPTIONS,
    canSubmit: false,
    submitHint: '',
    submitting: false,
    minDate: '',
    // 天气状态：unknown / safe / danger
    weatherState: 'unknown',
    weatherWarning: null,
    weatherInfo: null,
    weatherChecked: false,
    weatherLoading: false,
    weatherAcknowledged: false,
    weatherOverride: false,
    // 提交成功
    successBooking: null,
    celebrate: false
  },

  onLoad() {
    const patch = Object.assign({ minDate: this.getMinDate() }, this.getDraftPatch());
    const next = Object.assign({}, this.data, patch);
    this.setData(Object.assign(patch, this.computeSubmitState(next)));
  },

  onUnload() {
    if (this._draftTimer) clearTimeout(this._draftTimer);
  },

  getMinDate() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },

  // ===== 草稿 =====
  getDraftPatch() {
    const draft = wx.getStorageSync(DRAFT_KEY);
    if (!draft || typeof draft !== 'object') return {};
    // 隐私协议勾选不持久化，避免用户不知情地沿用上次授权
    const fields = [
      'name', 'phone', 'location', 'latitude', 'longitude', 'addressName',
      'itemType', 'itemTime', 'urgency', 'itemDesc'
    ];
    const patch = {};
    fields.forEach((key) => {
      if (draft[key] !== undefined) patch[key] = draft[key];
    });
    return patch;
  },

  saveDraft() {
    if (this._draftTimer) clearTimeout(this._draftTimer);
    this._draftTimer = setTimeout(() => {
      const {
        name, phone, location, latitude, longitude, addressName,
        itemType, itemTime, urgency, itemDesc
      } = this.data;
      wx.setStorageSync(DRAFT_KEY, {
        name, phone, location, latitude, longitude, addressName,
        itemType, itemTime, urgency, itemDesc
      });
    }, 300);
  },

  // ===== 基础字段 =====
  onNameChange(e) {
    this.syncForm({ name: e.detail.value.trim() });
  },
  onPhoneChange(e) {
    this.syncForm({ phone: e.detail.value });
  },
  onLocationChange(e) {
    // 手动修改地址后，之前选择的坐标不再可信，清空坐标避免导航到错误位置
    this.syncForm({
      location: e.detail.value.trim(),
      latitude: null,
      longitude: null,
      addressName: ''
    });
  },
  onItemTypeChange(e) {
    this.syncForm({ itemType: this.data.itemTypes[e.detail.value] });
  },
  onItemTimeChange(e) {
    this.syncForm({ itemTime: e.detail.value });
  },
  onUrgencyChange(e) {
    this.syncForm({ urgency: e.currentTarget.dataset.value });
  },
  onItemDescChange(e) {
    this.syncForm({ itemDesc: e.detail.value });
  },
  onPrivacyChange(e) {
    this.syncForm({ agreedPrivacy: e.detail.value.length > 0 });
  },
  openAgreement() {
    wx.navigateTo({ url: '/pages/privacy/privacy?type=agreement' });
  },
  openPrivacy() {
    wx.navigateTo({ url: '/pages/privacy/privacy?type=privacy' });
  },

  // ===== 位置与天气 =====
  chooseLocation() {
    wx.showLoading({ title: '获取位置中...' });
    wx.chooseLocation({
      success: (res) => {
        wx.hideLoading();
        const name = res.name || res.address || '';
        this.syncForm({
          location: name,
          addressName: name,
          latitude: res.latitude || null,
          longitude: res.longitude || null
        });
        if (res.latitude && res.longitude) {
          this.updateWeatherByLocation(res.latitude, res.longitude);
        }
      },
      fail: (err) => {
        wx.hideLoading();
        let errorMsg = '选择位置失败，请手动输入地址';
        if (err.errMsg) {
          if (err.errMsg.includes('auth deny')) errorMsg = '未授权位置权限，请在手机设置中开启';
          else if (err.errMsg.includes('cancel')) errorMsg = '已取消选择位置';
        }
        wx.showToast({ title: errorMsg, icon: 'none', duration: 2000 });
      }
    });
  },

  onGetWeather() {
    if (this.data.weatherLoading) return;
    this.checkWeather();
  },

  async checkWeather() {
    this.setData({ weatherLoading: true });
    try {
      const weatherData = await this.getWeatherData();
      this.applyWeather(weatherData);
    } catch (err) {
      console.error('获取天气失败', err);
      this.setData({
        weatherState: 'unknown',
        weatherChecked: true,
        weatherWarning: null
      }, () => this.checkCanSubmit());
    } finally {
      this.setData({ weatherLoading: false });
    }
  },

  async getWeatherData() {
    wx.showLoading({ title: '获取天气中...' });
    try {
      const locationRes = await new Promise((resolve, reject) => {
        wx.getFuzzyLocation({ success: resolve, fail: reject });
      });
      const result = await api.get('/weather', {
        latitude: locationRes.latitude,
        longitude: locationRes.longitude
      });
      wx.hideLoading();
      return result.success && result.data ? result.data : getDefaultWeather();
    } catch (err) {
      wx.hideLoading();
      console.error('获取位置或天气失败', err);
      return getDefaultWeather();
    }
  },

  applyWeather(weatherData) {
    const fallback = !!(weatherData && weatherData.fallback);
    const warning = fallback ? null : this.checkWeatherConditions(weatherData);
    const state = fallback ? 'unknown' : (warning ? 'danger' : 'safe');
    this.setData({
      weatherInfo: weatherData,
      weatherWarning: warning,
      weatherState: state,
      weatherChecked: true,
      weatherAcknowledged: state === 'unknown' ? this.data.weatherAcknowledged : false,
      weatherOverride: state === 'danger' ? this.data.weatherOverride : false
    }, () => this.checkCanSubmit());
  },

  checkWeatherConditions(weather) {
    const windLevel = weather.windLevel || 0;
    const weatherText = weather.weather || '';
    if (windLevel > 4) {
      return `当前风力${windLevel}级，超过安全作业标准（4级），建议改天预约`;
    }
    const rainLevels = ['小雨', '中雨', '大雨', '暴雨', '雷阵雨'];
    if (rainLevels.some((level) => weatherText.includes(level))) {
      return `当前天气${weatherText}，暂时不适合下水作业`;
    }
    return null;
  },

  async updateWeatherByLocation(latitude, longitude) {
    wx.showLoading({ title: '更新天气中...' });
    try {
      const result = await api.get('/weather', { latitude, longitude });
      wx.hideLoading();
      const weatherData = result && result.success && result.data ? result.data : result;
      if (weatherData && weatherData.city) {
        this.applyWeather(weatherData);
        wx.showToast({ title: '天气已更新', icon: 'success', duration: 1500 });
      }
    } catch (err) {
      wx.hideLoading();
      this.applyWeather(getDefaultWeather());
      console.error('更新天气失败', err);
    }
  },

  onWeatherAcknowledgeChange(e) {
    this.syncForm({ weatherAcknowledged: e.detail.value.length > 0 });
  },
  onWeatherOverrideChange(e) {
    this.syncForm({ weatherOverride: e.detail.value.length > 0 });
  },

  // ===== 图片与视频：选中即上传 =====
  uid() {
    return 'f' + Date.now() + Math.random().toString(36).slice(2, 6);
  },

  chooseImage() {
    if (this.data.images.length >= 3) {
      wx.showToast({ title: '最多上传3张图片', icon: 'none' });
      return;
    }
    wx.chooseMedia({
      count: 3 - this.data.images.length,
      mediaType: ['image'],
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const items = (res.tempFiles || []).map((file) => ({
          id: this.uid(),
          tempPath: file.tempFilePath,
          url: file.tempFilePath,
          path: '',
          status: 'uploading'
        }));
        if (!items.length) return;
        this.setData({ images: [...this.data.images, ...items] }, () => {
          items.forEach((item) => this.uploadImageItem(item));
          this.checkCanSubmit();
        });
      }
    });
  },

  uploadImageItem(item) {
    api.uploadFile('booking-images', item.tempPath)
      .then((uploaded) => {
        this.updateImageItem(item.id, {
          url: uploaded.url || item.tempPath,
          path: uploaded.path || '',
          status: 'done'
        });
      })
      .catch((err) => {
        console.error('图片上传失败', err);
        this.updateImageItem(item.id, { status: 'failed' });
      });
  },

  updateImageItem(id, patch) {
    const images = this.data.images.map((item) => (
      item.id === id ? Object.assign({}, item, patch) : item
    ));
    this.setData({ images }, () => this.checkCanSubmit());
  },

  retryImage(e) {
    const id = e.currentTarget.dataset.id;
    const item = this.data.images.find((img) => img.id === id);
    if (!item) return;
    this.updateImageItem(id, { status: 'uploading' });
    this.uploadImageItem(Object.assign({}, item, { status: 'uploading' }));
  },

  removeImage(e) {
    const id = e.currentTarget.dataset.id;
    this.setData({
      images: this.data.images.filter((item) => item.id !== id)
    }, () => this.checkCanSubmit());
  },

  previewImages(e) {
    const id = e.currentTarget.dataset.id;
    const done = this.data.images.filter((item) => item.status === 'done');
    const current = this.data.images.find((item) => item.id === id);
    if (!current || current.status !== 'done' || !done.length) return;
    wx.previewImage({
      current: current.url,
      urls: done.map((item) => item.url)
    });
  },

  chooseVideo() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['video'],
      sourceType: ['album', 'camera'],
      maxDuration: 60,
      camera: 'back',
      success: (res) => {
        const file = res.tempFiles && res.tempFiles[0];
        if (!file) return;
        const sizeMB = file.size / (1024 * 1024);
        if (sizeMB > 100) {
          wx.showToast({ title: '视频不能超过100MB', icon: 'none' });
          return;
        }
        const item = {
          id: this.uid(),
          tempPath: file.tempFilePath,
          path: '',
          status: 'uploading'
        };
        this.setData({ video: item }, () => {
          this.uploadVideoItem(item);
          this.checkCanSubmit();
        });
      }
    });
  },

  uploadVideoItem(item) {
    // 上传期间用户可能已删除或替换视频，回调时校验 id，避免写回坏节点
    const isCurrent = () => this.data.video && this.data.video.id === item.id;
    api.uploadFile('booking-videos', item.tempPath)
      .then((uploaded) => {
        if (!isCurrent()) return;
        this.setData({
          video: Object.assign({}, this.data.video, {
            path: uploaded.path || '',
            status: 'done'
          })
        }, () => this.checkCanSubmit());
      })
      .catch((err) => {
        console.error('视频上传失败', err);
        if (!isCurrent()) return;
        this.setData({
          video: Object.assign({}, this.data.video, { status: 'failed' })
        }, () => this.checkCanSubmit());
      });
  },

  retryVideo() {
    const video = this.data.video;
    if (!video || video.status !== 'failed') return;
    this.setData({ video: Object.assign({}, video, { status: 'uploading' }) }, () => {
      this.uploadVideoItem(this.data.video);
      this.checkCanSubmit();
    });
  },

  removeVideo() {
    this.setData({ video: null }, () => this.checkCanSubmit());
  },

  // ===== 提交 =====
  computeSubmitState(data) {
    const {
      name, phone, location, itemType, itemTime, agreedPrivacy,
      submitting, images, video, weatherState, weatherAcknowledged, weatherOverride
    } = data;

    const uploadsOk = images.every((item) => item.status === 'done')
      && (!video || video.status === 'done');
    const weatherOk = weatherState === 'safe'
      || weatherAcknowledged
      || (weatherState === 'danger' && weatherOverride);

    const canSubmit = !!(name && phone && location && itemType && itemTime
      && agreedPrivacy && !submitting && uploadsOk && weatherOk);

    let submitHint = '';
    if (weatherState === 'danger' && !weatherOverride) {
      submitHint = '当前天气不适合下水，请改天预约或勾选仍提交';
    } else if (!name) {
      submitHint = '请填写姓名';
    } else if (!phone) {
      submitHint = '请填写联系电话';
    } else if (!validatePhone(phone)) {
      submitHint = '手机号格式不正确';
    } else if (!location) {
      submitHint = '请填写落水地点';
    } else if (!itemType) {
      submitHint = '请选择物品类型';
    } else if (!itemTime) {
      submitHint = '请选择落水时间';
    } else if (!agreedPrivacy) {
      submitHint = '请阅读并同意用户服务协议和隐私政策';
    } else if (images.some((item) => item.status === 'uploading') || (video && video.status === 'uploading')) {
      submitHint = '文件上传中，请稍候';
    } else if (!uploadsOk) {
      submitHint = '有文件上传失败，请重试';
    } else if (!weatherOk) {
      submitHint = '请获取天气，或勾选自行确认现场安全';
    }

    return { canSubmit, submitHint };
  },

  checkCanSubmit() {
    this.setData(this.computeSubmitState(this.data));
  },

  // 表单输入统一入口：一次 setData 完成字段、可提交状态与草稿保存
  syncForm(patch) {
    const next = Object.assign({}, this.data, patch);
    this.setData(Object.assign({}, patch, this.computeSubmitState(next)));
    this.saveDraft();
  },

  async submitForm() {
    if (!this.data.canSubmit || this.data.submitting) return;

    if (!validatePhone(this.data.phone)) {
      wx.showToast({ title: '请输入正确的手机号', icon: 'none' });
      return;
    }
    if (this.data.images.some((item) => item.status !== 'done')) {
      wx.showToast({ title: '请等待图片上传完成或重试失败图片', icon: 'none' });
      return;
    }
    if (this.data.video && this.data.video.status !== 'done') {
      wx.showToast({ title: '请等待视频上传完成或重试', icon: 'none' });
      return;
    }

    this.setData({ submitting: true });
    wx.showLoading({ title: '提交中...', mask: true });

    try {
      const result = await api.post('/bookings', {
        name: this.data.name,
        phone: this.data.phone,
        location: this.data.location,
        latitude: this.data.latitude,
        longitude: this.data.longitude,
        addressName: this.data.addressName,
        itemType: this.data.itemType,
        itemTime: this.data.itemTime,
        urgency: this.data.urgency,
        itemDesc: this.data.itemDesc,
        images: this.data.images.map((item) => item.path).filter(Boolean),
        video: this.data.video ? this.data.video.path : ''
      });

      wx.hideLoading();
      this.setData({ submitting: false });

      if (result.success) {
        // 先停掉草稿定时器，避免删除后又被延迟写回
        if (this._draftTimer) {
          clearTimeout(this._draftTimer);
          this._draftTimer = null;
        }
        wx.removeStorageSync(DRAFT_KEY);
        this.setData({
          celebrate: true,
          successBooking: {
            id: result.data && result.data._id,
            bookingNo: (result.data && result.data.bookingNo) || result.data._id
          }
        });
        this.resetForm();
      } else {
        wx.showToast({ title: result.message || '提交失败', icon: 'none' });
      }
    } catch (err) {
      wx.hideLoading();
      this.setData({ submitting: false });
      wx.showToast({
        title: (err && err.message) || '网络错误，请重试',
        icon: 'none'
      });
      console.error('预约提交失败', err);
    }
  },

  closeCelebrate() {
    this.setData({ celebrate: false });
  },
  // 提交成功后清空表单，避免返回页面时重复提交
  resetForm() {
    this.setData({
      name: '', phone: '', location: '', latitude: null, longitude: null, addressName: '',
      itemType: '', itemTime: '', urgency: 'just_now', itemDesc: '', images: [], video: null,
      agreedPrivacy: false, weatherState: 'unknown', weatherWarning: null, weatherInfo: null,
      weatherChecked: false, weatherAcknowledged: false, weatherOverride: false,
      canSubmit: false, submitHint: ''
    });
  },
  noop() {},
  viewMyBookings() {
    this.setData({ celebrate: false });
    wx.switchTab({ url: '/pages/profile/profile' });
  },
  goHome() {
    this.setData({ celebrate: false });
    wx.switchTab({ url: '/pages/home/home' });
  }
});

function getDefaultWeather() {
  return {
    city: '深圳',
    temperature: '28',
    weather: '晴',
    windLevel: 3,
    windDirection: '东北风',
    humidity: '65%',
    description: '晴朗',
    // 标记为兜底数据，前端不再把它当作真实安全天气
    fallback: true
  };
}
