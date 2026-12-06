const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

// 读取当前用户云端信息（_id = openid），供任意设备展示一致的头像昵称
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  try {
    const res = await db.collection('cs_users').doc(openid).get();
    const u = res.data || {};
    return {
      success: true,
      data: {
        avatarUrl: u.avatarUrl || '',
        nickName: u.nickName || ''
      }
    };
  } catch (err) {
    // 未设置过用户信息则返回空，不视为错误
    return { success: true, data: { avatarUrl: '', nickName: '' } };
  }
};
