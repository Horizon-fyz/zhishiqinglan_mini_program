const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

// 用户设置头像/昵称后写入云端，_id = openid，任意设备均可读取一致信息
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const { avatarUrl, nickName } = event;

  if (!avatarUrl && !nickName) {
    return { success: false, message: '无更新内容' };
  }

  try {
    await db.collection('cs_users').doc(openid).set({
      data: {
        avatarUrl: avatarUrl || '',
        nickName: nickName || '',
        updateTime: db.serverDate()
      }
    });
    return { success: true };
  } catch (err) {
    console.error('csUpdateUserInfo 失败', err);
    return { success: false, message: '保存用户信息失败' };
  }
};
