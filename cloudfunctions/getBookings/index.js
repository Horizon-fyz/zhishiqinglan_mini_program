const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { type } = event;
  const openid = wxContext.OPENID;

  try {
    let result;

    if (type === 'all') {
      result = await db.collection('bookings')
        .orderBy('createTime', 'desc')
        .get();
    } else if (type === 'my') {
      result = await db.collection('bookings')
        .where({
          openid: openid
        })
        .orderBy('createTime', 'desc')
        .get();
    } else {
      return { success: false, message: '无效的查询类型' };
    }

    return {
      success: true,
      data: result.data
    };
  } catch (err) {
    console.error('查询失败', err);
    return {
      success: false,
      message: '查询失败，请稍后重试'
    };
  }
};