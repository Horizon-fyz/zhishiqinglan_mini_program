const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { bookingId, status } = event;

  if (!bookingId || !status) {
    return { success: false, message: '参数不完整' };
  }

  try {
    await db.collection('bookings').doc(bookingId).update({
      data: { status }
    });
    return { success: true };
  } catch (err) {
    console.error('更新状态失败', err);
    return { success: false, message: '更新失败，请稍后重试' };
  }
};
