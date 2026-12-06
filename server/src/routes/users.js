const express = require('express');
const fs = require('fs');
const path = require('path');
const { query } = require('../db');
const { requireAuth } = require('../middleware/auth');
const config = require('../config');
const { toSignedUrl, normalizeMediaPath } = require('../utils/media');

const router = express.Router();

function sanitize(str, max = 500) {
  if (typeof str !== 'string') return '';
  return str.replace(/[<>'"&]/g, '').substring(0, max);
}

function parseImages(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }
  return [];
}

function removeUploadedFile(url) {
  if (typeof url !== 'string') return;
  const marker = '/uploads/';
  const index = url.indexOf(marker);
  if (index === -1) return;
  const relative = url.slice(index + marker.length).split('?')[0];
  if (!relative) return;
  const uploadRoot = path.resolve(config.uploadDir);
  const filePath = path.resolve(uploadRoot, relative);
  if (filePath !== uploadRoot && !filePath.startsWith(uploadRoot + path.sep)) return;
  try {
    fs.unlinkSync(filePath);
  } catch (e) {
    // 文件不存在或已删除时忽略
  }
}

router.get('/profile', requireAuth, async (req, res, next) => {
  try {
    const rows = await query(
      'SELECT nick_name, avatar_url FROM users WHERE openid = ?',
      [req.openid]
    );
    const user = rows[0] || {};
    res.json({
      success: true,
      data: {
        nickName: user.nick_name || '',
        avatarUrl: toSignedUrl(user.avatar_url || '')
      }
    });
  } catch (err) {
    next(err);
  }
});

router.put('/profile', requireAuth, async (req, res, next) => {
  try {
    const { nickName, avatarUrl } = req.body || {};
    const safeNick = sanitize(nickName, 64);
    const rawAvatar = typeof avatarUrl === 'string' ? avatarUrl.substring(0, 512) : '';
    const uploadPrefix = config.publicBaseUrl + '/uploads/';

    if (rawAvatar && !rawAvatar.startsWith(uploadPrefix)
      && !rawAvatar.startsWith('/uploads/') && !rawAvatar.startsWith('cloud://')) {
      return res.status(400).json({ success: false, message: '头像地址无效' });
    }
    const safeAvatar = normalizeMediaPath(rawAvatar);

    if (!safeNick && !safeAvatar) {
      return res.status(400).json({ success: false, message: '无更新内容' });
    }

    await query(
      `INSERT INTO users (openid, nick_name, avatar_url)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE
         nick_name = IF(VALUES(nick_name) <> '', VALUES(nick_name), nick_name),
         avatar_url = IF(VALUES(avatar_url) <> '', VALUES(avatar_url), avatar_url)`,
      [req.openid, safeNick, safeAvatar]
    );

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.delete('/profile', requireAuth, async (req, res, next) => {
  try {
    const bookings = await query('SELECT images, video FROM bookings WHERE openid = ?', [req.openid]);
    const users = await query('SELECT avatar_url FROM users WHERE openid = ?', [req.openid]);
    const avatarUrl = users[0] ? users[0].avatar_url : '';

    await query('DELETE FROM cs_messages WHERE conversation_id = ?', [req.openid]);
    await query('DELETE FROM cs_conversations WHERE openid = ?', [req.openid]);
    await query('DELETE FROM bookings WHERE openid = ?', [req.openid]);
    await query('DELETE FROM users WHERE openid = ?', [req.openid]);

    bookings.forEach((row) => {
      parseImages(row.images).forEach(removeUploadedFile);
      if (row.video) removeUploadedFile(row.video);
    });
    if (avatarUrl) removeUploadedFile(avatarUrl);

    res.json({ success: true, message: '账号数据已删除' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
