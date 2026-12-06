const jwt = require('jsonwebtoken');
const config = require('../config');

function isAdmin(openid) {
  return !!openid && config.adminOpenids.includes(openid);
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({ success: false, message: '未登录' });
  }
  try {
    const payload = jwt.verify(match[1], config.jwtSecret);
    if (!payload || !payload.openid) {
      return res.status(401).json({ success: false, message: '登录状态无效' });
    }
    req.openid = payload.openid;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: '登录状态已过期' });
  }
}

function requireAdmin(req, res, next) {
  if (!isAdmin(req.openid)) {
    return res.status(403).json({ success: false, message: '无权限' });
  }
  next();
}

module.exports = { requireAuth, requireAdmin, isAdmin };
