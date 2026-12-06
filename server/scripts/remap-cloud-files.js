/**
 * 把数据库里的 cloud:// 文件 ID 重映射为自建服务器的 /uploads/cloud 地址。
 *
 * 使用前：
 *   1. 在云开发控制台把云存储文件批量下载到本地目录；
 *   2. 运行 node scripts/remap-cloud-files.js <云文件目录>；
 *   3. 脚本会把文件复制到 server/uploads/cloud 并更新数据库中的地址。
 */
const fs = require('fs');
const path = require('path');
const { pool, query } = require('../src/db');
const config = require('../src/config');

const sourceDir = process.argv[2] || path.join(__dirname, '..', 'exports', 'files');
const destDir = path.join(config.uploadDir, 'cloud');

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

function cloudFileName(fileId) {
  if (typeof fileId !== 'string' || !fileId.startsWith('cloud://')) return '';
  const slash = fileId.indexOf('/');
  if (slash === -1) return '';
  return path.posix.basename(fileId.slice(slash + 1));
}

function copyIfExists(name) {
  const src = path.join(sourceDir, name);
  if (!fs.existsSync(src)) return false;
  fs.copyFileSync(src, path.join(destDir, name));
  return true;
}

function toUrl(name) {
  return `${config.publicBaseUrl}/uploads/cloud/${encodeURIComponent(name)}`;
}

function remapOne(fileId) {
  const name = cloudFileName(fileId);
  if (!name) return fileId;
  if (!copyIfExists(name)) {
    console.warn(`  文件缺失，保留原值：${name}`);
    return fileId;
  }
  return toUrl(name);
}

async function main() {
  if (!fs.existsSync(sourceDir)) {
    console.error(`云文件目录不存在：${sourceDir}`);
    process.exit(1);
  }
  fs.mkdirSync(destDir, { recursive: true });

  console.log('处理预约图片/视频...');
  const bookings = await query('SELECT id, images, video FROM bookings');
  for (const row of bookings) {
    const images = parseImages(row.images).map(remapOne);
    const video = row.video ? remapOne(row.video) : '';
    await query('UPDATE bookings SET images = ?, video = ? WHERE id = ?', [
      JSON.stringify(images),
      video,
      row.id
    ]);
  }

  console.log('处理用户头像...');
  const users = await query('SELECT openid, avatar_url FROM users WHERE avatar_url LIKE ?', ['cloud://%']);
  for (const row of users) {
    await query('UPDATE users SET avatar_url = ? WHERE openid = ?', [
      remapOne(row.avatar_url),
      row.openid
    ]);
  }

  console.log('处理会话头像...');
  const convs = await query('SELECT openid, user_avatar FROM cs_conversations WHERE user_avatar LIKE ?', ['cloud://%']);
  for (const row of convs) {
    await query('UPDATE cs_conversations SET user_avatar = ? WHERE openid = ?', [
      remapOne(row.user_avatar),
      row.openid
    ]);
  }

  console.log('处理消息头像...');
  const msgs = await query('SELECT id, avatar_url FROM cs_messages WHERE avatar_url LIKE ?', ['cloud://%']);
  for (const row of msgs) {
    await query('UPDATE cs_messages SET avatar_url = ? WHERE id = ?', [
      remapOne(row.avatar_url),
      row.id
    ]);
  }

  console.log('完成');
  await pool.end();
}

main().catch(async (err) => {
  console.error('重映射失败', err);
  await pool.end();
  process.exit(1);
});
