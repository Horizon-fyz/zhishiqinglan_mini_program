const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const { mode, conversationId } = event;

  let convId;
  if (mode === 'user') {
    convId = openid;
  } else if (mode === 'admin') {
    convId = conversationId;
    if (!convId) return { success: false, message: '缺少会话ID' };
  } else {
    return { success: false, message: '无效模式' };
  }

  try {
    // 清已读
    try {
      const unreadField = mode === 'user' ? 'unreadUser' : 'unreadAdmin';
      await db.collection('cs_conversations').doc(convId).update({
        data: { [unreadField]: 0 }
      });
    } catch (e) {
      // 会话不存在则忽略
    }

    // 拉取最近 100 条消息（desc 取最新，再反转为正序展示）
    const msgs = await db.collection('cs_messages')
      .where({ conversationId: convId })
      .orderBy('createTime', 'desc')
      .limit(100)
      .get();
    msgs.data.reverse();

    // 客服在线状态
    let adminLastActiveAt = null;
    let adminOnline = false;
    try {
      const pres = await db.collection('cs_presence').doc('presence').get();
      if (pres.data && pres.data.adminLastActiveAt) {
        adminLastActiveAt = new Date(pres.data.adminLastActiveAt);
        adminOnline = (Date.now() - adminLastActiveAt.getTime()) < 120000;
      }
    } catch (e) {
      adminOnline = false;
    }

    // 返回云端最新用户头像昵称（跨设备一致；用户端查自己，管理端查对端）
    let userAvatar = '';
    let userNickName = '';
    try {
      const ur = await db.collection('cs_users').doc(convId).get();
      if (ur.data) {
        userAvatar = ur.data.avatarUrl || '';
        userNickName = ur.data.nickName || '';
      }
    } catch (e) {
      // 未设置用户信息则忽略
    }
    // 兜底：云端无头像昵称时，取最近一条用户消息携带的信息
    if (!userAvatar && !userNickName) {
      try {
        const msgRes = await db.collection('cs_messages')
          .where({ conversationId: convId, from: 'user' })
          .orderBy('createTime', 'desc')
          .limit(1)
          .get();
        const latest = msgRes.data && msgRes.data[0];
        if (latest) {
          if (latest.avatarUrl) userAvatar = latest.avatarUrl;
          if (latest.userNickName) userNickName = latest.userNickName;
        }
      } catch (e) {
        // 兜底失败忽略
      }
    }

    return {
      success: true,
      data: {
        messages: msgs.data,
        adminOnline,
        adminLastActiveAt: adminLastActiveAt ? adminLastActiveAt.toISOString() : '',
        userAvatar,
        userNickName
      }
    };
  } catch (err) {
    console.error('csGetMessages 失败', err);
    return { success: false, message: '获取消息失败' };
  }
};
