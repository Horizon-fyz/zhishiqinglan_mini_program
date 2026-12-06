/**
 * 云文件临时链接工具
 * 图片可直接用 cloud:// 给 image 组件；视频 / 预览图片必须先转 https 临时链接
 * 客户端直连失败时自动回落到云函数 getAssetUrl（管理员身份，不受存储读权限限制）
 */
const CACHE_KEY = 'cloud_temp_urls';
const CACHE_TTL = 100 * 60 * 1000;

function readCache() {
  return wx.getStorageSync(CACHE_KEY) || {};
}

function saveCache(fileID, url) {
  const cache = readCache();
  cache[fileID] = { url: url, expireAt: Date.now() + CACHE_TTL };
  wx.setStorageSync(CACHE_KEY, cache);
}

// 客户端直连：免费、快，但受云存储安全规则限制
function fetchByClient(fileID) {
  return new Promise((resolve, reject) => {
    wx.cloud.getTempFileURL({
      fileList: [fileID],
      success: (res) => {
        console.log('getTempFileURL 返回', JSON.stringify(res.fileList));
        const item = (res.fileList || [])[0];
        if (item && item.status === 0 && item.tempFileURL) {
          resolve(item.tempFileURL);
        } else {
          const detail = item ? 'status=' + item.status + ' errMsg=' + (item.errMsg || '无') : '返回列表为空';
          reject(new Error('客户端解析失败 ' + detail));
        }
      },
      fail: (err) => reject(new Error('客户端调用失败 ' + JSON.stringify(err)))
    });
  });
}

// 云函数兜底：以管理员身份访问存储，绕过"仅创建者可读"限制；带 8 秒超时保护
function fetchByFunction(fileID) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('getAssetUrl 调用超时')), 8000);
    wx.cloud.callFunction({
      name: 'getAssetUrl',
      data: { fileList: [fileID] },
      success: (res) => {
        clearTimeout(timer);
        const r = res.result || {};
        const item = (r.fileList || [])[0];
        if (r.success && item && item.tempFileURL) {
          resolve(item.tempFileURL);
        } else {
          reject(new Error('云函数解析失败 ' + JSON.stringify(r)));
        }
      },
      fail: (err) => {
        clearTimeout(timer);
        reject(new Error('云函数调用失败 ' + JSON.stringify(err)));
      }
    });
  });
}

function getTempUrl(fileID) {
  const now = Date.now();
  const cache = readCache();
  if (cache[fileID] && cache[fileID].expireAt > now) {
    return Promise.resolve(cache[fileID].url);
  }
  return fetchByClient(fileID)
    .catch((err) => {
      console.warn('客户端解析失败，改用云函数兜底', err.message);
      return fetchByFunction(fileID);
    })
    .then((url) => {
      saveCache(fileID, url);
      return url;
    });
}

/**
 * 带容错：文件名含空格时，部分情况下需要编码为 %20 才能被云 API 识别
 */
function getTempUrlSafe(fileID) {
  return getTempUrl(fileID).catch((err) => {
    const encoded = fileID.replace(/ /g, '%20');
    if (encoded === fileID) throw err;
    console.warn('原始 fileID 解析失败，尝试编码后重试', encoded);
    return getTempUrl(encoded);
  });
}

module.exports = { getTempUrl, getTempUrlSafe };
