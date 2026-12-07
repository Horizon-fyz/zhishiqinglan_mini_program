const { API_BASE } = require('./config.js');

const TOKEN_KEY = 'authToken';
const USER_KEY = 'authUser';

let loginPromise = null;

function getToken() {
  return wx.getStorageSync(TOKEN_KEY) || '';
}

function getAuthUser() {
  return wx.getStorageSync(USER_KEY) || null;
}

function clearAuth() {
  wx.removeStorageSync(TOKEN_KEY);
  wx.removeStorageSync(USER_KEY);
}

function wxLoginCode() {
  return new Promise((resolve, reject) => {
    wx.login({
      success(res) {
        if (res.code) resolve(res.code);
        else reject(new Error('微信登录返回为空'));
      },
      fail(err) {
        reject(new Error((err && err.errMsg) || '微信登录失败'));
      }
    });
  });
}

function rawRequest(path, data, options) {
  const opts = options || {};
  const header = { 'Content-Type': 'application/json' };
  if (opts.auth !== false) {
    const token = getToken();
    if (token) header.Authorization = 'Bearer ' + token;
  }
  return new Promise((resolve, reject) => {
    wx.request({
      url: API_BASE + path,
      method: opts.method || 'GET',
      data,
      header,
      timeout: opts.timeout || 15000,
      success(res) {
        resolve({ statusCode: res.statusCode, body: res.data });
      },
      fail(err) {
        reject(new Error((err && err.errMsg) || '网络请求失败'));
      }
    });
  });
}

function doLogin() {
  return wxLoginCode()
    .then((code) => rawRequest('/login', { code }, { method: 'POST', auth: false }))
    .then(({ statusCode, body }) => {
      if (statusCode < 200 || statusCode >= 300 || !body || !body.success) {
        throw new Error((body && body.message) || '登录失败');
      }
      wx.setStorageSync(TOKEN_KEY, body.data.token);
      wx.setStorageSync(USER_KEY, {
        openid: body.data.openid,
        isAdmin: !!body.data.isAdmin
      });
      return body.data;
    });
}

function login() {
  if (!loginPromise) {
    loginPromise = doLogin().finally(() => {
      loginPromise = null;
    });
  }
  return loginPromise;
}

function ensureLogin() {
  return getToken() ? Promise.resolve(getAuthUser()) : login();
}

function request(path, options) {
  const opts = options || {};
  const auth = opts.auth !== false;

  const exec = (retried, forceLogin) => {
    const pre = forceLogin ? login() : (auth ? ensureLogin() : Promise.resolve());
    return pre
      .then(() => rawRequest(path, opts.data, { method: opts.method || 'GET', auth }))
      .then(({ statusCode, body }) => {
        if (statusCode === 401 && auth && !retried) {
          clearAuth();
          return exec(true, true);
        }
        if (statusCode < 200 || statusCode >= 300) {
          const err = new Error((body && body.message) || '请求失败');
          err.statusCode = statusCode;
          throw err;
        }
        return body;
      });
  };

  return exec(false, false);
}

function get(path, data) {
  return request(path, { method: 'GET', data });
}

function post(path, data) {
  return request(path, { method: 'POST', data });
}

function put(path, data) {
  return request(path, { method: 'PUT', data });
}

function patch(path, data) {
  return request(path, { method: 'PATCH', data });
}

function uploadFile(type, filePath) {
  return ensureLogin().then(() => new Promise((resolve, reject) => {
    const token = getToken();
    wx.uploadFile({
      url: API_BASE + '/upload?type=' + encodeURIComponent(type),
      filePath,
      name: 'file',
      header: token ? { Authorization: 'Bearer ' + token } : {},
      timeout: 300000,
      success(res) {
        let body = null;
        try {
          body = JSON.parse(res.data);
        } catch (e) {
          body = null;
        }
        if (res.statusCode === 401) {
          clearAuth();
          login().then(() => uploadFile(type, filePath)).then(resolve, reject);
          return;
        }
        if (res.statusCode < 200 || res.statusCode >= 300 || !body || !body.success) {
          reject(new Error((body && body.message) || '上传失败'));
          return;
        }
        resolve(body.data);
      },
      fail(err) {
        reject(new Error((err && err.errMsg) || '上传失败'));
      }
    });
  }));
}

module.exports = {
  getToken,
  getAuthUser,
  clearAuth,
  login,
  request,
  get,
  post,
  put,
  patch,
  uploadFile
};
