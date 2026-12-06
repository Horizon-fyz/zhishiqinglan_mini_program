const express = require('express');
const { query } = require('../db');
const { requireAuth, requireAdmin, isAdmin } = require('../middleware/auth');
const { toSignedUrl } = require('../utils/media');
const { checkText } = require('../utils/wechat');

const router = express.Router();

function sanitize(str, max = 500) {
  if (typeof str !== 'string') return '';
  return str.replace(/[<>'"&]/g, '').substring(0, max);
}

function getAutoReply(content) {
  const rules = [
    { re: /价格|收费|多少钱|费用/, reply: '感谢咨询！我们的打捞服务不额外收取费用，具体以实际沟通为准。您可以在小程序中提交预约，我们会在24小时内联系您。' },
    { re: /预约/, reply: '预约很简单：在首页或预约页面填写落水地点、物品类型和落水时间即可提交，提交后我们会在24小时内与您确认打捞安排。' },
    { re: /打捞|捞/, reply: '我们提供手机、钥匙、无人机等小型物品的水下打捞服务，设备为AI辅助识别的分体式无人潜航器，安全高效，适用于社区公园、景区等浅水域。' },
    { re: /时间|多久|什么时候|几点/, reply: '我们通常会在24小时内与您联系并确认打捞安排，节假日可能顺延，请留意来电。' },
    { re: /人工|客服|人呢|在线/, reply: '当前客服不在线，您的留言已记录，客服上线后会第一时间回复您；您也可以拨打页面上的联系电话进行咨询。' }
  ];
  for (const r of rules) {
    if (r.re.test(content)) return r.reply;
  }
  return '客服暂时不在线，您的留言已记录，客服上线后会第一时间回复您。';
}

function getEggReply(content) {
  if (/(彩蛋|隐藏|秘密|悄悄)/.test(content)) {
    return '🎉 恭喜发现智拾清澜彩蛋！偷偷告诉你：我们正在让 4.0 潜航器学会 AI 自主巡航，以后能自己在水下搜索目标物哦~';
  }
  if (/(潜水艇|潜艇|水下机器人)/.test(content)) {
    return '🛸 嘘……检测到水下神秘信号！其实团队一直在训练 AI 识别算法，连水草和小鱼都能精准避开~';
  }
  if (/(鲸鱼|海豚)/.test(content)) {
    return '🐋 你唤醒了深海鲸鱼！收到神秘声呐回波：智拾清澜的使命，就是守护每一片水域的安全~';
  }
  return '';
}

async function getPresence() {
  const rows = await query("SELECT admin_last_active_at FROM cs_presence WHERE id = 'presence'");
  const lastActive = rows[0] && rows[0].admin_last_active_at;
  return {
    online: lastActive ? (Date.now() - new Date(lastActive).getTime() < 120000) : false,
    lastActive: lastActive || null
  };
}

function toMessage(row) {
  return {
    _id: String(row.id),
    conversationId: row.conversation_id,
    from: row.from_role,
    content: row.content,
    avatarUrl: toSignedUrl(row.avatar_url || ''),
    userNickName: row.user_nickname || '',
    egg: !!row.is_egg,
    createTime: row.created_at
  };
}

// 会话列表（管理员）
router.get('/conversations', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT c.openid, c.user_avatar, c.user_nickname, c.last_message, c.last_time,
              c.unread_user, c.unread_admin, c.created_at, c.updated_at,
              u.avatar_url AS account_avatar, u.nick_name AS account_nickname
       FROM cs_conversations c
       LEFT JOIN users u ON u.openid = c.openid
       ORDER BY c.last_time DESC
       LIMIT 50`
    );

    const list = rows.map((r) => ({
      _id: r.openid,
      userOpenid: r.openid,
      lastMessage: r.last_message || '',
      lastTime: r.last_time,
      unreadUser: r.unread_user,
      unreadAdmin: r.unread_admin,
      createTime: r.created_at,
      updateTime: r.updated_at,
      userAvatar: toSignedUrl(r.account_avatar || r.user_avatar || ''),
      userNickName: r.account_nickname || r.user_nickname || ''
    }));

    // 云端无头像昵称时，回退取最近一条用户消息携带的信息
    await Promise.all(list.map(async (c) => {
      if (c.userAvatar || c.userNickName) return;
      const latest = await query(
        `SELECT avatar_url, user_nickname FROM cs_messages
         WHERE conversation_id = ? AND from_role = 'user'
         ORDER BY created_at DESC LIMIT 1`,
        [c._id]
      );
      if (latest[0]) {
        c.userAvatar = toSignedUrl(latest[0].avatar_url || '');
        c.userNickName = latest[0].user_nickname || '';
      }
    }));

    res.json({ success: true, data: list });
  } catch (err) {
    next(err);
  }
});

// 拉取消息：普通用户只能看自己的会话，管理员可指定会话
router.get('/messages', requireAuth, async (req, res, next) => {
  try {
    const admin = isAdmin(req.openid);
    const convId = admin ? String(req.query.conversationId || '') : req.openid;
    if (!convId) {
      return res.status(400).json({ success: false, message: '缺少会话ID' });
    }

    const rows = await query(
      `SELECT id, conversation_id, from_role, content, avatar_url, user_nickname, is_egg, created_at
       FROM cs_messages WHERE conversation_id = ?
       ORDER BY created_at DESC LIMIT 100`,
      [convId]
    );
    rows.reverse();

    const unreadField = admin ? 'unread_admin' : 'unread_user';
    await query(`UPDATE cs_conversations SET ${unreadField} = 0 WHERE openid = ?`, [convId]);

    const presence = await getPresence();

    let userAvatar = '';
    let userNickName = '';
    const userRows = await query('SELECT avatar_url, nick_name FROM users WHERE openid = ?', [convId]);
    if (userRows[0]) {
      userAvatar = toSignedUrl(userRows[0].avatar_url || '');
      userNickName = userRows[0].nick_name || '';
    }
    if (!userAvatar && !userNickName) {
      const latest = await query(
        `SELECT avatar_url, user_nickname FROM cs_messages
         WHERE conversation_id = ? AND from_role = 'user'
         ORDER BY created_at DESC LIMIT 1`,
        [convId]
      );
      if (latest[0]) {
        userAvatar = toSignedUrl(latest[0].avatar_url || '');
        userNickName = latest[0].user_nickname || '';
      }
    }

    res.json({
      success: true,
      data: {
        messages: rows.map(toMessage),
        adminOnline: presence.online,
        adminLastActiveAt: presence.lastActive ? new Date(presence.lastActive).toISOString() : '',
        userAvatar,
        userNickName
      }
    });
  } catch (err) {
    next(err);
  }
});

// 发送消息：角色由服务端根据管理员白名单判定，客户端传的 role 不再生效
router.post('/messages', requireAuth, async (req, res, next) => {
  try {
    const admin = isAdmin(req.openid);
    const role = admin ? 'admin' : 'user';
    const text = sanitize(req.body && req.body.content, 500);
    if (!text) {
      return res.status(400).json({ success: false, message: '消息内容不能为空' });
    }

    const textCheck = await checkText(text, req.openid);
    if (!textCheck.pass) {
      return res.status(400).json({ success: false, message: '消息包含违规内容，请修改后重试' });
    }

    const convId = admin ? String((req.body && req.body.conversationId) || '') : req.openid;
    if (!convId) {
      return res.status(400).json({ success: false, message: '缺少会话ID' });
    }

    if (admin) {
      const exists = await query('SELECT openid FROM cs_conversations WHERE openid = ?', [convId]);
      if (!exists.length) {
        return res.status(404).json({ success: false, message: '会话不存在' });
      }
    }

    const avatarUrl = role === 'user' ? String((req.body && req.body.avatarUrl) || '').substring(0, 512) : '';
    const nickName = role === 'user' ? sanitize(req.body && req.body.nickName, 64) : '';

    await query(
      `INSERT INTO cs_messages (conversation_id, from_role, content, avatar_url, user_nickname)
       VALUES (?, ?, ?, ?, ?)`,
      [convId, role, text, avatarUrl, nickName]
    );

    const unreadUser = role === 'admin' ? 1 : 0;
    const unreadAdmin = role === 'user' ? 1 : 0;
    await query(
      `INSERT INTO cs_conversations
        (openid, user_avatar, user_nickname, last_message, last_time, unread_user, unread_admin)
       VALUES (?, ?, ?, ?, NOW(3), ?, ?)
       ON DUPLICATE KEY UPDATE
         last_message = VALUES(last_message),
         last_time = NOW(3),
         unread_user = unread_user + VALUES(unread_user),
         unread_admin = unread_admin + VALUES(unread_admin),
         user_avatar = IF(VALUES(user_avatar) <> '', VALUES(user_avatar), user_avatar),
         user_nickname = IF(VALUES(user_nickname) <> '', VALUES(user_nickname), user_nickname)`,
      [convId, avatarUrl, nickName, text, unreadUser, unreadAdmin]
    );

    let adminOnline = false;
    let autoReply = '';

    if (role === 'user') {
      const eggReply = getEggReply(text);
      if (eggReply) {
        await query(
          "INSERT INTO cs_messages (conversation_id, from_role, content, is_egg) VALUES (?, 'system', ?, 1)",
          [convId, eggReply]
        );
        autoReply = eggReply;
      } else {
        const presence = await getPresence();
        adminOnline = presence.online;
        if (!adminOnline) {
          autoReply = getAutoReply(text);
          await query(
            "INSERT INTO cs_messages (conversation_id, from_role, content) VALUES (?, 'system', ?)",
            [convId, autoReply]
          );
        }
      }
      if (autoReply) {
        await query(
          'UPDATE cs_conversations SET last_message = ?, last_time = NOW(3), unread_user = unread_user + 1 WHERE openid = ?',
          [autoReply, convId]
        );
      }
    } else {
      const presence = await getPresence();
      adminOnline = presence.online;
    }

    res.json({ success: true, data: { adminOnline, autoReply } });
  } catch (err) {
    next(err);
  }
});

// 管理员心跳（普通用户调用不会写入在线状态）
router.post('/heartbeat', requireAuth, async (req, res, next) => {
  try {
    if (isAdmin(req.openid)) {
      await query(
        "INSERT INTO cs_presence (id, admin_last_active_at) VALUES ('presence', NOW(3)) ON DUPLICATE KEY UPDATE admin_last_active_at = NOW(3)"
      );
    }
    const presence = await getPresence();
    res.json({
      success: true,
      data: {
        adminOnline: presence.online,
        adminLastActiveAt: presence.lastActive ? new Date(presence.lastActive).toISOString() : ''
      }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
