const express = require('express');
const { query } = require('../db');
const { requireAuth, isAdmin } = require('../middleware/auth');
const { rateLimit } = require('../middleware/rateLimit');
const { code2Session } = require('../utils/wechat');
const jwt = require('jsonwebtoken');
const config = require('../config');

const router = express.Router();

router.post('/login', rateLimit({ windowMs: 60 * 1000, max: 20, keyPrefix: 'login' }), async (req, res, next) => {
  try {
    const code = req.body && req.body.code;
    if (!code || typeof code !== 'string') {
      return res.status(400).json({ success: false, message: '缺少登录 code' });
    }
    const session = await code2Session(code);
    const openid = session.openid;
    await query(
      'INSERT INTO users (openid) VALUES (?) ON DUPLICATE KEY UPDATE openid = openid',
      [openid]
    );
    const token = jwt.sign({ openid }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
    res.json({
      success: true,
      data: {
        token,
        openid,
        isAdmin: isAdmin(openid)
      }
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({
    success: true,
    data: {
      openid: req.openid,
      isAdmin: isAdmin(req.openid)
    }
  });
});

module.exports = router;
