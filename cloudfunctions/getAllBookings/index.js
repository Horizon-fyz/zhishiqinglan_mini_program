const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { type } = event;

  try {
    if (type === 'all') {
      const result = await db.collection('bookings')
        .orderBy('createTime', 'desc')
        .get();
      return {
        success: true,
        data: result.data
      };
    }

    return { success: false, message: '无效的查询类型' };
  } catch (err) {
    console.error('查询失败', err);
    return {
      success: false,
      message: '查询失败，请稍后重试'
    };
  }
};
