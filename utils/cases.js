// 服务案例数据：列表页与详情页共用
const { MEDIA_BASE } = require('./config.js');

const CASES = [
  {
    id: 'shenzhen-bay',
    title: '深圳湾公园手机打捞',
    location: '深圳湾公园',
    date: '2025 年 5 月',
    tag: '手机',
    image: MEDIA_BASE + '/case.jpg',
    desc: '游客手机不慎落入水中，团队接到预约后 30 分钟内完成打捞，手机完好无损归还失主。'
  },
  {
    id: 'lianhuashan-drone',
    title: '潜航器湖试记录',
    location: '莲花山公园',
    date: '2025 年 6 月',
    tag: '设备测试',
    image: MEDIA_BASE + '/banner1.jpeg',
    desc: '团队在公园湖泊对 4.0 样机进行水下搜寻、悬停与操控测试，记录不同水深下的设备表现。'
  },
  {
    id: 'bijiashan-key',
    title: '河道车钥匙打捞',
    location: '笔架山公园',
    date: '2025 年 7 月',
    tag: '车钥匙',
    image: MEDIA_BASE + '/banner2.jpg',
    desc: '游客车钥匙落入河道，团队通过定位与水下影像确认位置，完成打捞并现场归还。'
  }
];

const CASE_STEPS = [
  { title: '预约下单', desc: '用户通过小程序提交预约申请' },
  { title: '快速响应', desc: '客服联系确认并约定到达时间' },
  { title: '专业打捞', desc: '使用专业设备进行水下搜索与打捞' },
  { title: '完璧归赵', desc: '物品确认后当面归还用户' }
];

function findCase(id) {
  return CASES.find((item) => item.id === id) || null;
}

module.exports = { CASES, CASE_STEPS, findCase };
