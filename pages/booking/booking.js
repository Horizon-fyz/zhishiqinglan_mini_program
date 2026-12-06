const { validatePhone } = require('../../utils/util.js');

Page({
  data: {
    name: '',
    phone: '',
    location: '',
    itemType: '',
    itemTime: '',
    itemDesc: '',
    images: [],
    video: '',
    agreedPrivacy: false,
    itemTypes: ['手机', '金饰', '手表', '车钥匙', '无人机', '其他'],
    canSubmit: false,
    submitting: false,
    minDate: '',
    // 天气预警相关
    weatherWarning: null,
    weatherInfo: null,
    weatherChecked: false,
    weatherBlocked: false,
    // 彩蛋：预约成功水泡庆祝
    celebrate: false
  },
  onUnload() {
    if (this._celebrateTimer) clearTimeout(this._celebrateTimer);
  },
  onLoad() {
    this.checkCanSubmit();
    this.setMinDate();
    this.checkWeather();
  },
  async checkWeather() {
    this.setData({ weatherChecked: false });
    
    try {
      const weatherData = await this.getWeatherData();
      this.setData({ weatherInfo: weatherData });
      
      const warning = this.checkWeatherConditions(weatherData);
      this.setData({ 
        weatherWarning: warning,
        weatherBlocked: warning !== null,
        weatherChecked: true
      });
      
      this.checkCanSubmit();
    } catch (err) {
      console.error('获取天气失败', err);
      this.setData({ 
        weatherChecked: true,
        weatherWarning: null,
        weatherBlocked: false
      });
    }
  },
  async getWeatherData() {
    return new Promise((resolve, reject) => {
      wx.showLoading({ title: '获取天气中...' });
      
      wx.getFuzzyLocation({
        success: (locationRes) => {
          console.log('获取位置成功:', locationRes);
          
          wx.cloud.callFunction({
            name: 'getWeather',
            data: {
              latitude: locationRes.latitude,
              longitude: locationRes.longitude
            },
            success: (weatherRes) => {
              wx.hideLoading();
              console.log('获取天气成功:', weatherRes);
              
              if (weatherRes.result.success && weatherRes.result.data) {
                resolve(weatherRes.result.data);
              } else {
                resolve(getDefaultWeather());
              }
            },
            fail: (err) => {
              wx.hideLoading();
              console.error('调用天气云函数失败:', err);
              resolve(getDefaultWeather());
            }
          });
        },
        fail: (err) => {
          wx.hideLoading();
          console.error('获取位置失败:', err);
          resolve(getDefaultWeather());
        }
      });
    });
  },
  checkWeatherConditions(weather) {
    const windLevel = weather.windLevel || 0;
    const weatherText = weather.weather || '';
    
    if (windLevel > 4) {
      return `当前风力${windLevel}级，超过安全作业标准（4级），禁止作业`;
    }
    
    const rainLevels = ['小雨', '中雨', '大雨', '暴雨', '雷阵雨'];
    const isRainy = rainLevels.some(level => weatherText.includes(level));
    
    if (isRainy) {
      return `当前天气${weatherText}，禁止作业`;
    }
    
    return null;
  },
  setMinDate() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    this.setData({ minDate: `${year}-${month}-${day}` });
  },
  onNameChange(e) {
    this.setData({ name: e.detail.value.trim() });
    this.checkCanSubmit();
  },
  onPhoneChange(e) {
    this.setData({ phone: e.detail.value });
    this.checkCanSubmit();
  },
  onLocationChange(e) {
    this.setData({ location: e.detail.value.trim() });
    this.checkCanSubmit();
  },
  onItemTypeChange(e) {
    const index = e.detail.value;
    this.setData({ itemType: this.data.itemTypes[index] });
    this.checkCanSubmit();
  },
  onItemTimeChange(e) {
    this.setData({ itemTime: e.detail.value });
    this.checkCanSubmit();
  },
  onItemDescChange(e) {
    this.setData({ itemDesc: e.detail.value });
  },
  onPrivacyChange(e) {
    this.setData({ agreedPrivacy: e.detail.value.length > 0 });
    this.checkCanSubmit();
  },
  openAgreement() {
    wx.navigateTo({
      url: '/pages/privacy/privacy?type=agreement'
    });
  },
  openPrivacy() {
    wx.navigateTo({
      url: '/pages/privacy/privacy?type=privacy'
    });
  },
  chooseLocation() {
    wx.showLoading({ title: '获取位置中...' });
    wx.chooseLocation({
      success: (res) => {
        wx.hideLoading();
        console.log('选择位置成功:', res);
        const location = res.name || res.address;
        this.setData({ location: location });
        this.checkCanSubmit();
        
        console.log('位置经纬度:', res.latitude, res.longitude);
        if (res.latitude && res.longitude) {
          console.log('开始更新天气...');
          this.updateWeatherByLocation(res.latitude, res.longitude);
        } else {
          console.log('未获取到经纬度，跳过天气更新');
        }
      },
      fail: (err) => {
        wx.hideLoading();
        console.error('选择位置失败详情:', JSON.stringify(err));
        
        let errorMsg = '选择位置失败，请手动输入地址';
        if (err.errMsg) {
          if (err.errMsg.includes('auth deny')) {
            errorMsg = '未授权位置权限，请在手机设置中开启';
          } else if (err.errMsg.includes('cancel')) {
            errorMsg = '已取消选择位置';
          } else if (err.errMsg.includes('fail')) {
            errorMsg = '获取位置失败，请手动输入';
          }
        }
        
        wx.showToast({
          title: errorMsg,
          icon: 'none',
          duration: 2000
        });
      }
    });
  },
  async updateWeatherByLocation(latitude, longitude) {
    wx.showLoading({ title: '更新天气中...' });
    
    try {
      console.log('调用天气云函数，经纬度:', latitude, longitude);
      const result = await wx.cloud.callFunction({
        name: 'getWeather',
        data: { latitude, longitude }
      });
      
      wx.hideLoading();
      console.log('天气云函数返回:', result);
      
      if (result.result) {
        let weatherData = null;
        
        if (result.result.success && result.result.data) {
          weatherData = result.result.data;
        } else {
          weatherData = result.result;
        }
        
        console.log('天气数据:', weatherData);
        
        if (weatherData && weatherData.city) {
          this.setData({ weatherInfo: weatherData });
        
          const warning = this.checkWeatherConditions(weatherData);
          this.setData({ 
            weatherWarning: warning,
            weatherBlocked: warning !== null
          });
          
          this.checkCanSubmit();
          
          wx.showToast({
            title: '天气已更新',
            icon: 'success',
            duration: 1500
          });
        } else {
          console.error('天气数据为空');
          wx.showToast({
            title: '天气更新失败',
            icon: 'none'
          });
        }
      }
    } catch (err) {
      wx.hideLoading();
      console.error('更新天气失败:', err);
      wx.showToast({
        title: '天气更新失败',
        icon: 'none'
      });
    }
  },
  chooseImage() {
    if (this.data.images.length >= 3) {
      wx.showToast({
        title: '最多上传3张图片',
        icon: 'none'
      });
      return;
    }
    wx.chooseImage({
      count: 3 - this.data.images.length,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        this.setData({
          images: [...this.data.images, ...res.tempFilePaths]
        });
      }
    });
  },
  removeImage(e) {
    const index = e.currentTarget.dataset.index;
    const images = this.data.images.filter((_, i) => i !== index);
    this.setData({ images });
  },

  chooseVideo() {
    wx.chooseVideo({
      sourceType: ['album', 'camera'],
      maxDuration: 60,
      camera: 'back',
      success: (res) => {
        const videoSizeMB = res.size / (1024 * 1024);
        if (videoSizeMB > 100) {
          wx.showToast({
            title: '视频不能超过100MB',
            icon: 'none'
          });
          return;
        }
        this.setData({ video: res.tempFilePath });
      }
    });
  },

  removeVideo() {
    this.setData({ video: '' });
  },
  checkCanSubmit() {
    const { name, phone, location, itemType, itemTime, agreedPrivacy, submitting, weatherBlocked, weatherChecked } = this.data;
    const canSubmit = name && phone && location && itemType && itemTime && agreedPrivacy && !submitting && !weatherBlocked && weatherChecked;
    this.setData({ canSubmit });
  },
  async uploadImages() {
    const { images } = this.data;
    if (images.length === 0) return { success: true, fileIDs: [] };

    const fileIDs = [];
    let failCount = 0;

    for (let i = 0; i < images.length; i++) {
      const ext = images[i].split('.').pop() || 'jpg';
      const cloudPath = `booking-images/${Date.now()}-${Math.random().toString(36).substr(2)}.${ext}`;

      try {
        const result = await wx.cloud.uploadFile({
          cloudPath: cloudPath,
          filePath: images[i]
        });
        fileIDs.push(result.fileID);
      } catch (err) {
        console.error('图片上传失败', err);
        failCount++;
      }
    }

    if (failCount > 0) {
      return { 
        success: false, 
        message: `${failCount}张图片上传失败`,
        fileIDs 
      };
    }

    return { success: true, fileIDs };
  },

  async uploadVideo() {
    const { video } = this.data;
    if (!video) return { success: true, fileID: '' };

    const ext = video.split('.').pop() || 'mp4';
    const cloudPath = `booking-videos/${Date.now()}-${Math.random().toString(36).substr(2)}.${ext}`;

    try {
      const result = await wx.cloud.uploadFile({
        cloudPath: cloudPath,
        filePath: video
      });
      return { success: true, fileID: result.fileID };
    } catch (err) {
      console.error('视频上传失败', err);
      return { 
        success: false, 
        message: '视频上传失败'
      };
    }
  },
  async submitForm() {
    if (!this.data.canSubmit || this.data.submitting) {
      return;
    }
    
    if (!validatePhone(this.data.phone)) {
      wx.showToast({
        title: '请输入正确的手机号',
        icon: 'none'
      });
      return;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const selectedDate = new Date(this.data.itemTime);
    if (selectedDate < today) {
      wx.showToast({
        title: '请选择今天或未来的日期',
        icon: 'none'
      });
      return;
    }

    this.setData({ submitting: true });
    wx.showLoading({ title: '提交中...', mask: true });

    try {
      let cloudImages = [];
      let cloudVideo = '';
      
      if (this.data.images.length > 0) {
        const uploadResult = await this.uploadImages();
        cloudImages = uploadResult.fileIDs;
        
        if (!uploadResult.success) {
          wx.hideLoading();
          wx.showModal({
            title: '提示',
            content: uploadResult.message + '，是否继续提交？',
            success: (res) => {
              if (res.confirm) {
                this.doSubmit(cloudImages, cloudVideo);
              } else {
                this.setData({ submitting: false });
              }
            }
          });
          return;
        }
      }

      if (this.data.video) {
        const videoUploadResult = await this.uploadVideo();
        
        if (!videoUploadResult.success) {
          wx.hideLoading();
          wx.showModal({
            title: '提示',
            content: videoUploadResult.message + '，是否继续提交？',
            success: (res) => {
              if (res.confirm) {
                this.doSubmit(cloudImages, cloudVideo);
              } else {
                this.setData({ submitting: false });
              }
            }
          });
          return;
        }
        
        cloudVideo = videoUploadResult.fileID;
      }

      await this.doSubmit(cloudImages, cloudVideo);
    } catch (err) {
      wx.hideLoading();
      this.setData({ submitting: false });
      wx.showToast({
        title: '网络错误，请重试',
        icon: 'none'
      });
      console.error('预约提交失败', err);
    }
  },
  async doSubmit(cloudImages, cloudVideo) {
    try {
      const result = await wx.cloud.callFunction({
        name: 'addBooking',
        data: {
          name: this.data.name,
          phone: this.data.phone,
          location: this.data.location,
          itemType: this.data.itemType,
          itemTime: this.data.itemTime,
          itemDesc: this.data.itemDesc,
          images: cloudImages,
          video: cloudVideo
        }
      });

      wx.hideLoading();
      this.setData({ submitting: false });

      if (result.result.success) {
        // 彩蛋：全屏水泡庆祝动画，点击任意处返回（4秒后自动返回）
        this.setData({ celebrate: true });
        if (this._celebrateTimer) clearTimeout(this._celebrateTimer);
        this._celebrateTimer = setTimeout(() => {
          this.closeCelebrate();
        }, 4000);
      } else {
        wx.showToast({
          title: result.result.message || '提交失败',
          icon: 'none'
        });
      }
    } catch (err) {
      wx.hideLoading();
      this.setData({ submitting: false });
      wx.showToast({
        title: '网络错误，请重试',
        icon: 'none'
      });
      console.error('预约提交失败', err);
    }
  },
  // 关闭庆祝动画并返回上一页
  closeCelebrate() {
    if (this._celebrateTimer) clearTimeout(this._celebrateTimer);
    if (!this.data.celebrate) return;
    this.setData({ celebrate: false });
    wx.navigateBack();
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
    description: '晴朗'
  };
}