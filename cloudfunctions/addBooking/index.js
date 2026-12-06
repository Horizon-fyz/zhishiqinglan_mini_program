const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

function sanitize(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/[<>'"&]/g, '').substring(0, 500);
}

function sanitizePhone(phone) {
  if (typeof phone !== 'string') return '';
  return phone.replace(/[^0-9]/g, '').substring(0, 11);
}

function validateFileID(fileID) {
  if (typeof fileID !== 'string') return false;
  return /^cloud:\/\/[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_\-/.\s]+$/.test(fileID);
}

function validateDate(dateStr) {
  if (typeof dateStr !== 'string') return false;
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return date >= today;
}

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { name, phone, location, itemType, itemTime, itemDesc, images, video } = event;

  if (!name || !phone || !location || !itemType || !itemTime) {
    return { success: false, message: '缺少必填字段' };
  }

  const validItemTypes = ['手机', '金饰', '手表', '车钥匙', '无人机', '其他'];
  if (!validItemTypes.includes(itemType)) {
    return { success: false, message: '无效的物品类型' };
  }

  const sanitizedPhone = sanitizePhone(phone);
  if (sanitizedPhone.length !== 11) {
    return { success: false, message: '手机号格式不正确' };
  }

  if (!validateDate(itemTime)) {
    return { success: false, message: '请选择今天或未来的日期' };
  }

  let validImages = [];
  if (Array.isArray(images)) {
    validImages = images
      .filter(img => validateFileID(img))
      .slice(0, 3);
  }

  let validVideo = '';
  if (video && validateFileID(video)) {
    validVideo = video;
  }

  try {
    const result = await db.collection('bookings').add({
      data: {
        name: sanitize(name),
        phone: sanitizedPhone,
        location: sanitize(location),
        itemType: itemType,
        itemTime: itemTime,
        itemDesc: sanitize(itemDesc) || '',
        images: validImages,
        video: validVideo,
        status: '待联系',
        openid: wxContext.OPENID,
        createTime: db.serverDate(),
        updateTime: db.serverDate()
      }
    });

    return {
      success: true,
      message: '预约提交成功'
    };
  } catch (err) {
    console.error('预约提交失败', err);
    return {
      success: false,
      message: '提交失败，请稍后重试'
    };
  }
};