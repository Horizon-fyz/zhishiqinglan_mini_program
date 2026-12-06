const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

function clean(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/[<>'"&]/g, '').substring(0, 500);
}

function getAutoReply(content) {
  const rules = [
    { re: /价格|收费|多少钱|费用/, reply: '感谢咨询！我们的打捞服务不额外收取费用，具体以实际沟通为准。您可以在小程序中提交预约，我们会在24小时内联系您。' },
    { re: /预约/, reply: '预约很简单：在首页或预约页面填写落水地点、物品类型和落水时间即可提交，提交后我们会在24小时内与您确认打捞安排。' },
    { re: /打捞|捞/, reply: '我们提供手机、钥匙、无人机等小型物品的水下打捞服务，设备为AI辅助识别的分体式无人潜航器，安全高效，适用于社区公园、景区等浅水域。' },
    { re: /时间|多久|什么时候|几点/, reply: '我们通常会在24小时内与您联系并确认打捞安排，节假日可能顺延，请留意来电。' },
    { re: /人工|客服|人呢|在线/, reply: '当前客服不在线，您的留言已记录，客服上线后会第一时间回复您；您也可以拨打页面上的联系电话进行咨询。' }
  ];
  for (const r of rules) {
    if (r.re.test(content)) return r.reply;
  }
  return '客服暂时不在线，您的留言已记录，客服上线后会第一时间回复您。';
}

// 隐藏彩蛋：命中关键词则始终回复（在线/离线都会触发）
function getEggReply(content) {
  if (/(彩蛋|隐藏|秘密|悄悄)/.test(content)) {
    return '🎉 恭喜发现智拾清澜彩蛋！偷偷告诉你：我们正在让 4.0 潜航器学会 AI 自主巡航，以后能自己在水下搜索目标物哦~';
  }
  if (/(潜水艇|潜艇|水下机器人)/.test(content)) {
    return '🛸 嘘……检测到水下神秘信号！其实团队一直在训练 AI 识别算法，连水草和小鱼都能精准避开~';
  }
  if (/(鲸鱼|海豚)/.test(content)) {
    return '🐋 你唤醒了深海鲸鱼！收到神秘声呐回波：智拾清澜的使命，就是守护每一片水域的安全~';
  }
  return '';
}

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const { content, role, conversationId, avatarUrl, nickName } = event;
  const text = clean(content);

  if (!text) return { success: false, message: '消息内容不能为空' };
  if (role !== 'user' && role !== 'admin') return { success: false, message: '无效角色' };

  // 会话 _id 使用用户 openid；管理员发送时由前端传入目标会话ID
  const convId = role === 'user' ? openid : (conversationId || '');
  if (!convId) return { success: false, message: '缺少会话ID' };
  const from = role === 'user' ? 'user' : 'admin';
  const userAvatar = role === 'user' ? (avatarUrl || '') : '';
  const userNick = role === 'user' ? (nickName || '') : '';

  try {
    // 写消息（用户消息附带头像昵称，供管理端展示）
    await db.collection('cs_messages').add({
      data: {
        conversationId: convId,
        from,
        content: text,
        avatarUrl: userAvatar,
        userNickName: userNick,
        createTime: db.serverDate()
      }
    });

    // 会话 upsert
    const convRef = db.collection('cs_conversations').doc(convId);
    let convExists = false;
    try {
      await convRef.get();
      convExists = true;
    } catch (e) {
      convExists = false;
    }

    const unreadField = role === 'user' ? 'unreadAdmin' : 'unreadUser';

    if (convExists) {
      const updateData = {
        lastMessage: text,
        lastTime: db.serverDate(),
        updateTime: db.serverDate(),
        [unreadField]: _.inc(1)
      };
      if (role === 'user') {
        updateData.userAvatar = userAvatar;
        if (userNick) updateData.userNickName = userNick;
      }
      await convRef.update({ data: updateData });
    } else {
      await db.collection('cs_conversations').add({
        data: {
          _id: convId,
          userOpenid: convId,
          userAvatar,
          userNickName: userNick,
          lastMessage: text,
          lastTime: db.serverDate(),
          unreadUser: role === 'admin' ? 1 : 0,
          unreadAdmin: role === 'user' ? 1 : 0,
          createTime: db.serverDate(),
          updateTime: db.serverDate()
        }
      });
    }

    // 离线自动回复（仅用户发消息时判定）
    let adminOnline = false;
    let autoReply = '';
    if (role === 'user') {
      // 彩蛋关键词：始终触发隐藏回复（在线/离线都触发）
      const eggReply = getEggReply(text);
      if (eggReply) {
        await db.collection('cs_messages').add({
          data: { conversationId: convId, from: 'system', content: eggReply, egg: true, createTime: db.serverDate() }
        });
        autoReply = eggReply;
      } else {
        try {
          const pres = await db.collection('cs_presence').doc('presence').get();
          if (pres.data && pres.data.adminLastActiveAt) {
            adminOnline = (Date.now() - new Date(pres.data.adminLastActiveAt).getTime()) < 120000;
          }
        } catch (e) {
          adminOnline = false;
        }

        if (!adminOnline) {
          autoReply = getAutoReply(text);
          await db.collection('cs_messages').add({
            data: { conversationId: convId, from: 'system', content: autoReply, createTime: db.serverDate() }
          });
          try {
            await convRef.update({
              data: {
                lastMessage: autoReply,
                lastTime: db.serverDate(),
                updateTime: db.serverDate(),
                unreadUser: _.inc(1)
              }
            });
          } catch (e) {
            // 会话刚创建时不存在，忽略
          }
        }
      }
    }

    return { success: true, data: { adminOnline, autoReply } };
  } catch (err) {
    console.error('csSend 失败', err);
    return { success: false, message: '发送失败，请稍后重试' };
  }
};
