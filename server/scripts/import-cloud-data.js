/**
 * 把微信云开发导出的数据导入自建 MySQL。
 *
 * 用法：
 *   node scripts/import-cloud-data.js [导出目录，默认 ../exports]
 *
 * 导出目录中支持以下文件（JSON 数组或 JSONL 均可）：
 *   cs_users.json / users.json
 *   bookings.json
 *   cs_conversations.json
 *   cs_messages.json
 *   cs_presence.json
 */
const fs = require('fs');
const path = require('path');
const { pool, query } = require('../src/db');
const { normalizeStatus } = require('../src/constants');

const exportDir = process.argv[2] || path.join(__dirname, '..', 'exports');

function readRecords(file) {
  if (!fs.existsSync(file)) return [];
  const raw = fs.readFileSync(file, 'utf8').trim();
  if (!raw) return [];
  if (raw.startsWith('[')) return JSON.parse(raw);
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function toDate(value) {
  if (value === undefined || value === null || value === '') return null;
  if (value instanceof Date) return value;
  if (typeof value === 'number') return new Date(value);
  if (typeof value === 'string') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === 'object' && value.$date !== undefined) {
    const d = new Date(value.$date);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function toDateString(value) {
  const d = toDate(value);
  if (!d) return null;
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function normalizeImages(value) {
  if (Array.isArray(value)) return value.filter((v) => typeof v === 'string');
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : [];
    } catch (e) {
      return [];
    }
  }
  return [];
}

async function importUsers() {
  const file = ['cs_users.json', 'users.json']
    .map((name) => path.join(exportDir, name))
    .find((p) => fs.existsSync(p));
  const records = file ? readRecords(file) : [];
  for (const r of records) {
    const openid = r.openid || r._id;
    if (!openid) continue;
    await query(
      `INSERT INTO users (openid, nick_name, avatar_url, created_at, updated_at)
       VALUES (?, ?, ?, COALESCE(?, NOW()), COALESCE(?, NOW()))
       ON DUPLICATE KEY UPDATE
         nick_name = IF(VALUES(nick_name) <> '', VALUES(nick_name), nick_name),
         avatar_url = IF(VALUES(avatar_url) <> '', VALUES(avatar_url), avatar_url)`,
      [
        openid,
        r.nickName || r.nick_name || '',
        r.avatarUrl || r.avatar_url || '',
        toDate(r.createTime),
        toDate(r.updateTime)
      ]
    );
  }
  return records.length;
}

async function importBookings() {
  const records = readRecords(path.join(exportDir, 'bookings.json'));
  let count = 0;
  for (const r of records) {
    if (!r.name || !r.phone || !r.location || !r.itemType || !r.itemTime) continue;
    const itemTime = toDateString(r.itemTime);
    if (!itemTime) continue;
    const openid = r.openid || r._openid || '';
    // 源数据没有稳定唯一 ID，按业务关键字段去重，避免重复执行时重复插入
    const exists = await query(
      `SELECT id FROM bookings
       WHERE openid = ? AND phone = ? AND location = ? AND item_time = ? LIMIT 1`,
      [openid, r.phone, r.location, itemTime]
    );
    if (exists.length) continue;
    await query(
      `INSERT INTO bookings
        (openid, name, phone, location, item_type, item_time, item_desc, images, video, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, NOW()), COALESCE(?, NOW()))`,
      [
        openid,
        r.name,
        r.phone,
        r.location,
        r.itemType,
        itemTime,
        r.itemDesc || '',
        JSON.stringify(normalizeImages(r.images)),
        r.video || '',
        normalizeStatus(r.status),
        toDate(r.createTime),
        toDate(r.updateTime)
      ]
    );
    count++;
  }
  return count;
}

async function importConversations() {
  const records = readRecords(path.join(exportDir, 'cs_conversations.json'));
  for (const r of records) {
    const openid = r.openid || r.userOpenid || r._id;
    if (!openid) continue;
    await query(
      `INSERT INTO cs_conversations
        (openid, user_avatar, user_nickname, last_message, last_time, unread_user, unread_admin, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE(?, NOW()), COALESCE(?, NOW()))
       ON DUPLICATE KEY UPDATE
         user_avatar = VALUES(user_avatar),
         user_nickname = VALUES(user_nickname),
         last_message = VALUES(last_message),
         last_time = VALUES(last_time),
         unread_user = VALUES(unread_user),
         unread_admin = VALUES(unread_admin)`,
      [
        openid,
        r.userAvatar || '',
        r.userNickName || '',
        r.lastMessage || '',
        toDate(r.lastTime),
        Number(r.unreadUser || 0),
        Number(r.unreadAdmin || 0),
        toDate(r.createTime),
        toDate(r.updateTime)
      ]
    );
  }
  return records.length;
}

async function importMessages() {
  const records = readRecords(path.join(exportDir, 'cs_messages.json'));
  let count = 0;
  for (const r of records) {
    const conversationId = r.conversationId || r.conversation_id;
    const from = r.from || r.from_role;
    if (!conversationId || !from || !r.content) continue;
    await query(
      `INSERT INTO cs_messages
        (conversation_id, from_role, content, avatar_url, user_nickname, is_egg, created_at)
       VALUES (?, ?, ?, ?, ?, ?, COALESCE(?, NOW()))`,
      [
        conversationId,
        ['user', 'admin', 'system'].includes(from) ? from : 'system',
        String(r.content).substring(0, 500),
        r.avatarUrl || '',
        r.userNickName || '',
        r.egg ? 1 : 0,
        toDate(r.createTime)
      ]
    );
    count++;
  }
  return count;
}

async function importPresence() {
  const records = readRecords(path.join(exportDir, 'cs_presence.json'));
  for (const r of records) {
    if (r._id && r._id !== 'presence') continue;
    const lastActive = r.adminLastActiveAt || r.admin_last_active_at;
    if (!lastActive) continue;
    await query(
      `INSERT INTO cs_presence (id, admin_last_active_at) VALUES ('presence', ?)
       ON DUPLICATE KEY UPDATE admin_last_active_at = VALUES(admin_last_active_at)`,
      [toDate(lastActive)]
    );
  }
  return records.length;
}

async function main() {
  if (!fs.existsSync(exportDir)) {
    console.error(`导出目录不存在：${exportDir}`);
    process.exit(1);
  }
  console.log(`开始导入：${exportDir}`);
  console.log(`users: ${await importUsers()}`);
  console.log(`bookings: ${await importBookings()}`);
  console.log(`cs_conversations: ${await importConversations()}`);
  console.log(`cs_messages: ${await importMessages()}`);
  console.log(`cs_presence: ${await importPresence()}`);
  await pool.end();
}

main().catch(async (err) => {
  console.error('导入失败', err);
  await pool.end();
  process.exit(1);
});
