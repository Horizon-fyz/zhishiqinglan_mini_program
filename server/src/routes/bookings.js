const express = require('express');
const { query } = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const config = require('../config');
const { toSignedUrl, normalizeMediaPath } = require('../utils/media');

const router = express.Router();

const VALID_ITEM_TYPES = ['手机', '金饰', '手表', '车钥匙', '无人机', '其他'];
const VALID_STATUSES = ['待联系', '已处理', '已完成'];

function sanitize(str, max = 500) {
  if (typeof str !== 'string') return '';
  return str.replace(/[<>'"&]/g, '').substring(0, max);
}

function sanitizePhone(phone) {
  if (typeof phone !== 'string') return '';
  return phone.replace(/[^0-9]/g, '').substring(0, 11);
}

function todayString() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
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

function isValidUrl(value) {
  if (typeof value !== 'string' || value.length > 512) return false;
  const uploadPrefix = config.publicBaseUrl + '/uploads/';
  return value.startsWith(uploadPrefix) || value.startsWith('/uploads/') || value.startsWith('cloud://');
}

function toBooking(row) {
  return {
    _id: String(row.id),
    name: row.name,
    phone: row.phone,
    location: row.location,
    itemType: row.item_type,
    itemTime: row.item_time,
    itemDesc: row.item_desc || '',
    images: parseImages(row.images).map(toSignedUrl),
    video: toSignedUrl(row.video || ''),
    status: row.status,
    createTime: row.created_at,
    updateTime: row.updated_at
  };
}

const SELECT_FIELDS = `id, openid, name, phone, location, item_type,
  DATE_FORMAT(item_time, '%Y-%m-%d') AS item_time, item_desc, images, video,
  status, created_at, updated_at`;

// 用户提交预约
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { name, phone, location, itemType, itemTime, itemDesc, images, video } = req.body || {};

    if (!name || !phone || !location || !itemType || !itemTime) {
      return res.status(400).json({ success: false, message: '缺少必填字段' });
    }
    if (!VALID_ITEM_TYPES.includes(itemType)) {
      return res.status(400).json({ success: false, message: '无效的物品类型' });
    }
    const sanitizedPhone = sanitizePhone(phone);
    if (sanitizedPhone.length !== 11) {
      return res.status(400).json({ success: false, message: '手机号格式不正确' });
    }
    const timeStr = String(itemTime);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(timeStr) || timeStr < todayString()) {
      return res.status(400).json({ success: false, message: '请选择今天或未来的日期' });
    }

    const validImages = (Array.isArray(images) ? images : [])
      .filter(isValidUrl)
      .slice(0, 3)
      .map(normalizeMediaPath);
    const validVideo = isValidUrl(video) ? normalizeMediaPath(video) : '';

    const result = await query(
      `INSERT INTO bookings
        (openid, name, phone, location, item_type, item_time, item_desc, images, video, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '待联系')`,
      [
        req.openid,
        sanitize(name, 100),
        sanitizedPhone,
        sanitize(location, 500),
        itemType,
        timeStr,
        sanitize(itemDesc, 500),
        JSON.stringify(validImages),
        validVideo
      ]
    );

    res.json({
      success: true,
      message: '预约提交成功',
      data: { _id: String(result.insertId) }
    });
  } catch (err) {
    next(err);
  }
});

// 我的预约
router.get('/mine', requireAuth, async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT ${SELECT_FIELDS} FROM bookings WHERE openid = ? ORDER BY created_at DESC LIMIT 100`,
      [req.openid]
    );
    res.json({ success: true, data: rows.map(toBooking) });
  } catch (err) {
    next(err);
  }
});

// 全部预约（管理员）
router.get('/all', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT ${SELECT_FIELDS} FROM bookings ORDER BY created_at DESC LIMIT 500`
    );
    res.json({ success: true, data: rows.map(toBooking) });
  } catch (err) {
    next(err);
  }
});

// 更新预约状态（管理员）
router.patch('/:id/status', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};
    if (!/^\d+$/.test(id)) {
      return res.status(400).json({ success: false, message: '参数错误' });
    }
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: '无效的状态值' });
    }
    const result = await query('UPDATE bookings SET status = ? WHERE id = ?', [status, id]);
    if (!result.affectedRows) {
      return res.status(404).json({ success: false, message: '预约不存在' });
    }
    res.json({ success: true, message: '状态更新成功' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
