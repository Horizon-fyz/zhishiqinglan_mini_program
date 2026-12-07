// 全局业务常量：物品类型、预约状态、紧急程度、联系方式与服务承诺
const ITEM_TYPES = ['手机', '金饰', '手表', '车钥匙', '无人机', '证件', '眼镜', '其他'];

const URGENCY_OPTIONS = [
  { value: 'just_now', label: '刚刚落水', desc: '最紧急，优先处理' },
  { value: 'within_hour', label: '1 小时内', desc: '尽快安排' },
  { value: 'today', label: '今天', desc: '当日处理' },
  { value: 'earlier', label: '更早', desc: '非紧急，可预约时间' }
];

const STATUS = {
  pending: { label: '待联系', step: 0, color: '#d97706', bg: 'rgba(250, 140, 22, 0.12)' },
  contacted: { label: '已联系', step: 1, color: '#0E6E9E', bg: 'rgba(14, 110, 158, 0.12)' },
  scheduled: { label: '已排期', step: 2, color: '#0E6E9E', bg: 'rgba(14, 110, 158, 0.12)' },
  in_progress: { label: '打捞中', step: 3, color: '#00A88A', bg: 'rgba(0, 194, 178, 0.14)' },
  completed: { label: '已完成', step: 4, color: '#00A88A', bg: 'rgba(0, 168, 138, 0.12)' },
  cancelled: { label: '已取消', step: 5, color: '#8a94a6', bg: 'rgba(138, 148, 166, 0.14)' }
};

const STATUS_FLOW = ['pending', 'contacted', 'scheduled', 'in_progress', 'completed'];
const ACTIVE_STATUSES = ['pending', 'contacted', 'scheduled', 'in_progress'];

const TIMELINE_STEPS = [
  { key: 'pending', label: '已提交', desc: '等待客服联系' },
  { key: 'contacted', label: '已联系', desc: '客服已确认需求' },
  { key: 'scheduled', label: '已排期', desc: '约定打捞时间' },
  { key: 'in_progress', label: '打捞中', desc: '现场作业进行中' },
  { key: 'completed', label: '已完成', desc: '物品已归还' }
];

const LEGACY_STATUS = {
  '待联系': 'pending',
  '已处理': 'contacted',
  '已完成': 'completed',
  '已取消': 'cancelled'
};

const CONTACT = {
  leader: '汤镕彰、张昊然',
  phone: '19874336610',
  email: '2104540676@qq.com',
  workingHours: '周一至周日 9:00-21:00',
  address: '广东省深圳市南山区深圳市第二高级中学'
};

const SERVICE = {
  response: '24 小时内联系确认',
  arrival: '深圳市内约 30 分钟到达',
  operation: '15-30 分钟完成打捞',
  successRate: '89%',
  priceNote: '贵重物品 699 元起，普通物品 499 元起；小程序内不直接收费，服务完成后线下结算。',
  cancellation: '打捞前可随时取消；如已到达现场，请与客服沟通后取消。'
};

function normalizeStatus(status) {
  if (!status) return 'pending';
  if (STATUS[status]) return status;
  return LEGACY_STATUS[status] || 'pending';
}

function statusMeta(status) {
  return STATUS[normalizeStatus(status)];
}

function urgencyLabel(value) {
  const item = URGENCY_OPTIONS.find((u) => u.value === value);
  return item ? item.label : '今天';
}

function decorateBooking(booking) {
  if (!booking) return booking;
  const code = normalizeStatus(booking.status);
  const meta = STATUS[code];
  return Object.assign({}, booking, {
    status: code,
    statusLabel: meta.label,
    statusClass: 'status-' + code,
    statusColor: meta.color,
    statusBg: meta.bg,
    urgencyLabel: urgencyLabel(booking.urgency)
  });
}

function decorateList(list) {
  return (Array.isArray(list) ? list : []).map(decorateBooking);
}

module.exports = {
  ITEM_TYPES,
  URGENCY_OPTIONS,
  STATUS,
  STATUS_FLOW,
  ACTIVE_STATUSES,
  TIMELINE_STEPS,
  CONTACT,
  SERVICE,
  normalizeStatus,
  statusMeta,
  urgencyLabel,
  decorateBooking,
  decorateList
};
