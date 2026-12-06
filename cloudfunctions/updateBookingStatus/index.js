const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { bookingId, status } = event;

  if (!bookingId || !status) {
    return { success: false, message: '缺少必要参数' };
  }

  const validStatuses = ['待联系', '已处理', '已完成'];
  if (!validStatuses.includes(status)) {
    return { success: false, message: '无效的状态值' };
  }

  if (typeof bookingId !== 'string' || bookingId.length > 64) {
    return { success: false, message: '参数错误' };
  }

  try {
    const result = await db.collection('bookings').doc(bookingId).update({
      data: {
        status,
        updateTime: db.serverDate()
      }
    });

    return {
      success: true,
      message: '状态更新成功'
    };
  } catch (err) {
    console.error('更新失败', err);
    return {
      success: false,
      message: '更新失败，请稍后重试'
    };
  }
};