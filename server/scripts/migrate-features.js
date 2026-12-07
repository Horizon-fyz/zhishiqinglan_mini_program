/**
 * 功能升级迁移脚本（可重复执行）
 * 运行：node scripts/migrate-features.js
 *
 * 变更内容：
 * 1. 预约增加坐标、地址名、紧急程度、内部备注、取消原因、取消时间
 * 2. 落水时间从 DATE 升级为 DATETIME
 * 3. 预约状态从中文文案迁移为状态码
 * 4. 新增预约状态历史表
 * 5. 客服消息增加消息类型、媒体、位置字段
 */
const { query, pool } = require('../src/db');

async function columnInfo(table, column) {
  const safeColumn = String(column).replace(/'/g, "''");
  const rows = await query(`SHOW COLUMNS FROM \`${table}\` LIKE '${safeColumn}'`);
  return rows[0] || null;
}

async function addColumn(table, column, definition) {
  const info = await columnInfo(table, column);
  if (info) return false;
  await query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
  console.log(`[add column] ${table}.${column}`);
  return true;
}

async function indexExists(table, indexName) {
  const safeName = String(indexName).replace(/'/g, "''");
  const rows = await query(`SHOW INDEX FROM \`${table}\` WHERE Key_name = '${safeName}'`);
  return rows.length > 0;
}

async function addIndex(table, indexName, definition) {
  if (await indexExists(table, indexName)) return;
  await query(`ALTER TABLE \`${table}\` ADD INDEX \`${indexName}\` (${definition})`);
  console.log(`[add index] ${table}.${indexName}`);
}

async function main() {
  // ===== 预约表 =====
  await addColumn('bookings', 'latitude', 'DECIMAL(10,7) NULL');
  await addColumn('bookings', 'longitude', 'DECIMAL(10,7) NULL');
  await addColumn('bookings', 'address_name', "VARCHAR(255) NOT NULL DEFAULT ''");
  await addColumn('bookings', 'urgency', "VARCHAR(20) NOT NULL DEFAULT 'today'");
  await addColumn('bookings', 'admin_remark', 'TEXT NULL');
  await addColumn('bookings', 'cancel_reason', "VARCHAR(200) NOT NULL DEFAULT ''");
  await addColumn('bookings', 'cancelled_at', 'DATETIME NULL');

  const itemTime = await columnInfo('bookings', 'item_time');
  if (itemTime && String(itemTime.Type).toLowerCase().startsWith('date')) {
    await query('ALTER TABLE `bookings` MODIFY `item_time` DATETIME NOT NULL');
    console.log('[alter] bookings.item_time -> DATETIME');
  }

  // 旧状态文案迁移为状态码
  await query("UPDATE `bookings` SET `status` = 'pending' WHERE `status` = '待联系'");
  await query("UPDATE `bookings` SET `status` = 'contacted' WHERE `status` = '已处理'");
  await query("UPDATE `bookings` SET `status` = 'completed' WHERE `status` = '已完成'");
  await query("UPDATE `bookings` SET `status` = 'cancelled' WHERE `status` = '已取消'");
  await query("ALTER TABLE `bookings` MODIFY `status` VARCHAR(20) NOT NULL DEFAULT 'pending'");

  await addIndex('bookings', 'idx_status_created', '`status`, `created_at`');

  // 状态历史表
  await query(`
    CREATE TABLE IF NOT EXISTS \`booking_status_history\` (
      \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      \`booking_id\` BIGINT UNSIGNED NOT NULL,
      \`status\` VARCHAR(20) NOT NULL,
      \`note\` VARCHAR(255) NOT NULL DEFAULT '',
      \`operator_openid\` VARCHAR(64) NOT NULL DEFAULT '',
      \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (\`id\`),
      KEY \`idx_booking_created\` (\`booking_id\`, \`created_at\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // 为历史预约补一条初始状态记录
  await query(`
    INSERT INTO \`booking_status_history\` (\`booking_id\`, \`status\`, \`note\`, \`operator_openid\`, \`created_at\`)
    SELECT b.\`id\`, b.\`status\`, '历史数据初始化', '', b.\`created_at\`
    FROM \`bookings\` b
    WHERE NOT EXISTS (
      SELECT 1 FROM \`booking_status_history\` h WHERE h.\`booking_id\` = b.\`id\`
    )
  `);

  // ===== 客服消息表 =====
  await addColumn('cs_messages', 'message_type', "VARCHAR(20) NOT NULL DEFAULT 'text'");
  await addColumn('cs_messages', 'media_url', "VARCHAR(512) NOT NULL DEFAULT ''");
  await addColumn('cs_messages', 'latitude', 'DECIMAL(10,7) NULL');
  await addColumn('cs_messages', 'longitude', 'DECIMAL(10,7) NULL');
  await addColumn('cs_messages', 'address', "VARCHAR(255) NOT NULL DEFAULT ''");
  await query("ALTER TABLE `cs_messages` MODIFY `content` VARCHAR(500) NOT NULL DEFAULT ''");
  await addIndex('cs_messages', 'idx_conv_id', '`conversation_id`, `id`');

  console.log('[migrate] done');
  await pool.end();
}

main().catch(async (err) => {
  console.error('[migrate] failed', err);
  try {
    await pool.end();
  } catch (e) {
    // ignore
  }
  process.exit(1);
});
