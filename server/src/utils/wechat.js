const fs = require('fs');
const path = require('path');
const config = require('../config');

let tokenCache = { token: '', expiresAt: 0 };

async function fetchJson(url, options, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, Object.assign({}, options, { signal: controller.signal }));
    return await resp.json();
  } finally {
    clearTimeout(timer);
  }
}

async function getAccessToken() {
  if (tokenCache.token && Date.now() < tokenCache.expiresAt) {
    return tokenCache.token;
  }
  if (!config.wxAppId || !config.wxSecret) {
    throw new Error('服务端未配置 WX_APPID / WX_SECRET');
  }
  const url = 'https://api.weixin.qq.com/cgi-bin/token'
    + `?grant_type=client_credential&appid=${encodeURIComponent(config.wxAppId)}`
    + `&secret=${encodeURIComponent(config.wxSecret)}`;
  const data = await fetchJson(url);
  if (!data || !data.access_token) {
    throw new Error((data && data.errmsg) || '获取微信 access_token 失败');
  }
  tokenCache = {
    token: data.access_token,
    expiresAt: Date.now() + Math.max(60, (data.expires_in || 7200) - 300) * 1000
  };
  return tokenCache.token;
}

async function checkText(content, openid) {
  if (!content) return { pass: true };
  try {
    const token = await getAccessToken();
    const data = await fetchJson(
      `https://api.weixin.qq.com/wxa/msg_sec_check?access_token=${encodeURIComponent(token)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, version: 2, scene: 1, openid })
      }
    );
    if (data && data.errcode === 87014) return { pass: false };
    if (data && data.errcode) {
      console.warn('[wechat] msg_sec_check error', data.errcode, data.errmsg);
      return { pass: true };
    }
    const suggest = data && data.result && data.result.suggest;
    return { pass: !suggest || suggest === 'pass' };
  } catch (err) {
    console.warn('[wechat] msg_sec_check failed', err.message);
    return { pass: true };
  }
}

async function checkImage(filePath, openid) {
  try {
    const stat = fs.statSync(filePath);
    if (stat.size > 1024 * 1024) return { pass: true };
    const buffer = fs.readFileSync(filePath);
    const form = new FormData();
    form.append('media', new Blob([buffer]), path.basename(filePath));
    const token = await getAccessToken();
    const data = await fetchJson(
      `https://api.weixin.qq.com/wxa/img_sec_check?access_token=${encodeURIComponent(token)}`,
      { method: 'POST', body: form }
    );
    if (data && data.errcode === 87014) return { pass: false };
    if (data && data.errcode) {
      console.warn('[wechat] img_sec_check error', data.errcode, data.errmsg);
    }
    return { pass: true };
  } catch (err) {
    console.warn('[wechat] img_sec_check failed', err.message);
    return { pass: true };
  }
}

async function code2Session(code) {
  if (!config.wxAppId || !config.wxSecret) {
    const err = new Error('服务端未配置 WX_APPID / WX_SECRET');
    err.statusCode = 500;
    throw err;
  }
  const url = 'https://api.weixin.qq.com/sns/jscode2session'
    + `?appid=${encodeURIComponent(config.wxAppId)}`
    + `&secret=${encodeURIComponent(config.wxSecret)}`
    + `&js_code=${encodeURIComponent(code)}`
    + '&grant_type=authorization_code';

  const data = await fetchJson(url);
  if (!data || data.errcode) {
    const err = new Error((data && data.errmsg) || '微信登录失败');
    err.statusCode = 401;
    throw err;
  }
  return data;
}

module.exports = { code2Session, getAccessToken, checkText, checkImage };