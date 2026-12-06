const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

/**
 * 云函数侧获取云存储临时链接
 * 云函数以管理员身份访问存储，不受客户端安全规则（仅创建者可读）限制
 */
exports.main = async (event, context) => {
  const fileList = Array.isArray(event.fileList) ? event.fileList.filter(Boolean) : [];
  if (!fileList.length) {
    return { success: false, message: 'fileList 不能为空' };
  }
  try {
    const res = await cloud.getTempFileURL({ fileList });
    const list = (res && res.fileList) || [];
    const okList = list.filter((item) => item.status === 0 && item.tempFileURL);
    if (!okList.length) {
      return { success: false, message: '解析失败', detail: list };
    }
    return { success: true, fileList: list };
  } catch (err) {
    return { success: false, message: (err && err.message) || '解析异常' };
  }
};
