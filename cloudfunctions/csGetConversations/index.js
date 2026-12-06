const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  try {
    const result = await db.collection('cs_conversations')
      .orderBy('lastTime', 'desc')
      .limit(50)
      .get();

    const list = result.data || [];

    // 来源1：云端用户信息（_id = openid，用户设置头像后即时同步，跨设备一致）
    const convIds = list.map((c) => c._id);
    let userMap = {};
    if (convIds.length > 0) {
      try {
        const ur = await db.collection('cs_users')
          .where({ _id: db.command.in(convIds) })
          .get();
        ur.data.forEach((u) => { userMap[u._id] = u; });
      } catch (e) {
        // 查询失败不影响会话列表
      }
    }
    list.forEach((c) => {
      const u = userMap[c._id];
      if (u) {
        if (u.avatarUrl) c.userAvatar = u.avatarUrl;
        if (u.nickName) c.userNickName = u.nickName;
      }
    });

    // 来源2：云端无头像信息的会话，回退取最近一条用户消息携带的头像昵称
    const needFallback = list.filter((c) => !c.userAvatar && !c.userNickName);
    if (needFallback.length > 0) {
      await Promise.all(needFallback.map(async (c) => {
        try {
          const msgRes = await db.collection('cs_messages')
            .where({ conversationId: c._id, from: 'user' })
            .orderBy('createTime', 'desc')
            .limit(1)
            .get();
          const latest = msgRes.data && msgRes.data[0];
          if (latest) {
            if (latest.avatarUrl) c.userAvatar = latest.avatarUrl;
            if (latest.userNickName) c.userNickName = latest.userNickName;
          }
        } catch (e) {
          // 单会话兜底失败不影响整体
        }
      }));
    }

    return { success: true, data: list };
  } catch (err) {
    console.error('csGetConversations 失败', err);
    return { success: false, message: '获取会话失败' };
  }
};
