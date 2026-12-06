const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { role } = event;

  try {
    if (role === 'admin') {
      await db.collection('cs_presence').doc('presence').set({
        data: { adminLastActiveAt: db.serverDate() }
      });
    }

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

    return {
      success: true,
      data: {
        adminOnline,
        adminLastActiveAt: adminLastActiveAt ? adminLastActiveAt.toISOString() : ''
      }
    };
  } catch (err) {
    console.error('csHeartbeat 失败', err);
    return { success: false, message: '心跳失败' };
  }
};
