const express = require('express');
const { query } = require('../db');
const { requireAuth, requireAdmin, isAdmin } = require('../middleware/auth');
const { rateLimit } = require('../middleware/rateLimit');
const { checkText } = require('../utils/wechat');
const { toSignedUrl, normalizeMediaPath } = require('../utils/media');
const {
  ITEM_TYPES,
  ACTIVE_STATUSES,
  normalizeStatus,
  isValidStatus,
  isValidUrgency
} = require('../constants');
const config = require('../config');

const router = express.Router();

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

function normalizeItemTime(value) {
  const str = String(value || '').trim();
  const match = str.match(/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}))?$/);
  if (!match) return null;
  const date = match[1];
  if (date < todayString()) return null;
  return `${date} ${match[2] || '00:00'}:00`;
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
    latitude: row.latitude === null || row.latitude === undefined ? null : Number(row.latitude),
    longitude: row.longitude === null || row.longitude === undefined ? null : Number(row.longitude),
    addressName: row.address_name || '',
    itemType: row.item_type,
    itemTime: row.item_time,
    urgency: row.urgency || 'today',
    itemDesc: row.item_desc || '',
    images: parseImages(row.images).map(toSignedUrl),
    video: toSignedUrl(row.video || ''),
    status: normalizeStatus(row.status),
    adminRemark: row.admin_remark || '',
    cancelReason: row.cancel_reason || '',
    cancelledAt: row.cancelled_at || null,
    createTime: row.created_at,
    updateTime: row.updated_at
  };
}

const SELECT_FIELDS = `id, openid, name, phone, location, latitude, longitude, address_name,
  item_type, DATE_FORMAT(item_time, '%Y-%m-%d %H:%i') AS item_time, urgency, item_desc,
  images, video, status, admin_remark, cancel_reason, cancelled_at, created_at, updated_at`;

async function getHistory(bookingId) {
  const rows = await query(
    `SELECT id, status, note, operator_openid, created_at
     FROM booking_status_history WHERE booking_id = ? ORDER BY created_at ASC, id ASC`,
    [bookingId]
  );
  return rows.map((r) => ({
    id: String(r.id),
    status: normalizeStatus(r.status),
    note: r.note || '',
    operator: r.operator_openid || '',
    createTime: r.created_at
  }));
}

async function findBooking(id) {
  const rows = await query(`SELECT ${SELECT_FIELDS} FROM bookings WHERE id = ?`, [id]);
  return rows[0] || null;
}

// 用户提交预约
router.post('/', requireAuth, rateLimit({ windowMs: 10 * 60 * 1000, max: 10, keyPrefix: 'booking-create' }), async (req, res, next) => {
  try {
    const {
      name, phone, location, latitude, longitude, addressName,
      itemType, itemTime, urgency, itemDesc, images, video
    } = req.body || {};

    if (!name || !phone || !location || !itemType || !itemTime) {
      return res.status(400).json({ success: false, message: '缺少必填字段' });
    }
    if (!ITEM_TYPES.includes(itemType)) {
      return res.status(400).json({ success: false, message: '无效的物品类型' });
    }
    const sanitizedPhone = sanitizePhone(phone);
    if (sanitizedPhone.length !== 11) {
      return res.status(400).json({ success: false, message: '手机号格式不正确' });
    }
    const normalizedTime = normalizeItemTime(itemTime);
    if (!normalizedTime) {
      return res.status(400).json({ success: false, message: '请选择今天或未来的时间' });
    }

    const lat = latitude === undefined || latitude === null || latitude === '' ? null : Number(latitude);
    const lng = longitude === undefined || longitude === null || longitude === '' ? null : Number(longitude);
    if (lat !== null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) {
      return res.status(400).json({ success: false, message: '纬度无效' });
    }
    if (lng !== null && (!Number.isFinite(lng) || lng < -180 || lng > 180)) {
      return res.status(400).json({ success: false, message: '经度无效' });
    }

    const safeName = sanitize(name, 100);
    const safeLocation = sanitize(location, 500);
    const safeDesc = sanitize(itemDesc, 500);
    const textCheck = await checkText(`${safeName} ${safeLocation} ${safeDesc}`, req.openid);
    if (!textCheck.pass) {
      return res.status(400).json({ success: false, message: '预约内容包含违规信息，请修改后重试' });
    }

    const validImages = (Array.isArray(images) ? images : [])
      .filter(isValidUrl)
      .slice(0, 3)
      .map(normalizeMediaPath);
    const validVideo = isValidUrl(video) ? normalizeMediaPath(video) : '';
    const safeUrgency = isValidUrgency(urgency) ? urgency : 'today';

    const result = await query(
      `INSERT INTO bookings
        (openid, name, phone, location, latitude, longitude, address_name,
         item_type, item_time, urgency, item_desc, images, video, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        req.openid,
        safeName,
        sanitizedPhone,
        safeLocation,
        lat,
        lng,
        sanitize(addressName, 255),
        itemType,
        normalizedTime,
        safeUrgency,
        safeDesc,
        JSON.stringify(validImages),
        validVideo
      ]
    );

    await query(
      `INSERT INTO booking_status_history (booking_id, status, note, operator_openid)
       VALUES (?, 'pending', '用户提交预约', ?)`,
      [result.insertId, req.openid]
    );

    res.json({
      success: true,
      message: '预约提交成功',
      data: {
        _id: String(result.insertId),
        bookingNo: 'ZS' + String(result.insertId).padStart(6, '0')
      }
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

// 全部预约（管理员，支持状态、关键词、日期、分页）
router.get('/all', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize) || 20));
    const status = req.query.status && req.query.status !== 'all' ? String(req.query.status) : '';
    const keyword = sanitize(req.query.keyword, 50);
    const dateFrom = String(req.query.dateFrom || '');
    const dateTo = String(req.query.dateTo || '');

    const where = [];
    const params = [];
    if (status && isValidStatus(status)) {
      where.push('status = ?');
      params.push(status);
    }
    if (keyword) {
      where.push('(name LIKE ? OR phone LIKE ? OR location LIKE ?)');
      const like = `%${keyword}%`;
      params.push(like, like, like);
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) {
      where.push('created_at >= ?');
      params.push(dateFrom + ' 00:00:00');
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
      where.push('created_at <= ?');
      params.push(dateTo + ' 23:59:59');
    }
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';

    const countRows = await query(`SELECT COUNT(*) AS total FROM bookings ${whereSql}`, params);
    const total = countRows[0] ? Number(countRows[0].total) : 0;

    const rows = await query(
      `SELECT ${SELECT_FIELDS} FROM bookings ${whereSql}
       ORDER BY FIELD(status, 'pending', 'contacted', 'scheduled', 'in_progress', 'completed', 'cancelled'),
                created_at DESC
       LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
      params
    );

    const countAll = await query(
      `SELECT status, COUNT(*) AS total FROM bookings GROUP BY status`
    );
    const counts = { pending: 0, contacted: 0, scheduled: 0, in_progress: 0, completed: 0, cancelled: 0 };
    countAll.forEach((row) => {
      const code = normalizeStatus(row.status);
      counts[code] = (counts[code] || 0) + Number(row.total);
    });

    res.json({
      success: true,
      data: rows.map(toBooking),
      total,
      page,
      pageSize,
      hasMore: page * pageSize < total,
      counts
    });
  } catch (err) {
    next(err);
  }
});

// 预约详情：本人或管理员可看
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!/^\d+$/.test(id)) {
      return res.status(400).json({ success: false, message: '参数错误' });
    }
    const row = await findBooking(id);
    if (!row) {
      return res.status(404).json({ success: false, message: '预约不存在' });
    }
    if (row.openid !== req.openid && !isAdmin(req.openid)) {
      return res.status(403).json({ success: false, message: '无权限查看该预约' });
    }
    const history = await getHistory(id);
    res.json({ success: true, data: Object.assign(toBooking(row), { history }) });
  } catch (err) {
    next(err);
  }
});

// 更新预约状态（管理员）
router.patch('/:id/status', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, note } = req.body || {};
    if (!/^\d+$/.test(id)) {
      return res.status(400).json({ success: false, message: '参数错误' });
    }
    if (!isValidStatus(status)) {
      return res.status(400).json({ success: false, message: '无效的状态值' });
    }
    let result;
    if (status === 'cancelled') {
      const reason = sanitize(note || '管理员取消', 200);
      result = await query(
        `UPDATE bookings SET status = 'cancelled', cancel_reason = ?, cancelled_at = NOW() WHERE id = ?`,
        [reason, id]
      );
    } else {
      result = await query('UPDATE bookings SET status = ? WHERE id = ?', [status, id]);
    }
    if (!result.affectedRows) {
      return res.status(404).json({ success: false, message: '预约不存在' });
    }
    await query(
      `INSERT INTO booking_status_history (booking_id, status, note, operator_openid)
       VALUES (?, ?, ?, ?)`,
      [id, status, sanitize(note || '管理员更新状态', 255), req.openid]
    );
    const row = await findBooking(id);
    res.json({
      success: true,
      message: '状态更新成功',
      data: Object.assign(toBooking(row), { history: await getHistory(id) })
    });
  } catch (err) {
    next(err);
  }
});

// 更新内部备注（管理员）
router.patch('/:id/remark', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!/^\d+$/.test(id)) {
      return res.status(400).json({ success: false, message: '参数错误' });
    }
    const remark = sanitize(req.body && req.body.remark, 1000);
    const result = await query('UPDATE bookings SET admin_remark = ? WHERE id = ?', [remark, id]);
    if (!result.affectedRows) {
      return res.status(404).json({ success: false, message: '预约不存在' });
    }
    res.json({ success: true, message: '备注已保存', data: { adminRemark: remark } });
  } catch (err) {
    next(err);
  }
});

// 用户取消预约
router.post('/:id/cancel', requireAuth, rateLimit({ windowMs: 10 * 60 * 1000, max: 10, keyPrefix: 'booking-cancel' }), async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!/^\d+$/.test(id)) {
      return res.status(400).json({ success: false, message: '参数错误' });
    }
    const row = await findBooking(id);
    if (!row) {
      return res.status(404).json({ success: false, message: '预约不存在' });
    }
    if (row.openid !== req.openid) {
      return res.status(403).json({ success: false, message: '无权限操作该预约' });
    }
    if (!ACTIVE_STATUSES.includes(row.status)) {
      return res.status(400).json({ success: false, message: '当前状态不能取消' });
    }
    const reason = sanitize(req.body && req.body.reason, 200);
    await query(
      `UPDATE bookings SET status = 'cancelled', cancel_reason = ?, cancelled_at = NOW() WHERE id = ?`,
      [reason, id]
    );
    await query(
      `INSERT INTO booking_status_history (booking_id, status, note, operator_openid)
       VALUES (?, 'cancelled', ?, ?)`,
      [id, reason ? '用户取消：' + reason : '用户取消预约', req.openid]
    );
    const updated = await findBooking(id);
    res.json({
      success: true,
      message: '预约已取消',
      data: Object.assign(toBooking(updated), { history: await getHistory(id) })
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
