// 服务端业务常量：与小程序端 utils/constants.js 保持一致
const ITEM_TYPES = ['手机', '金饰', '手表', '车钥匙', '无人机', '证件', '眼镜', '其他'];

const URGENCY_VALUES = ['just_now', 'within_hour', 'today', 'earlier'];

const STATUS = {
  pending: { label: '待联系', step: 0 },
  contacted: { label: '已联系', step: 1 },
  scheduled: { label: '已排期', step: 2 },
  in_progress: { label: '打捞中', step: 3 },
  completed: { label: '已完成', step: 4 },
  cancelled: { label: '已取消', step: 5 }
};

const STATUS_CODES = Object.keys(STATUS);
const ACTIVE_STATUSES = ['pending', 'contacted', 'scheduled', 'in_progress'];

const LEGACY_STATUS = {
  '待联系': 'pending',
  '已处理': 'contacted',
  '已完成': 'completed',
  '已取消': 'cancelled'
};

function normalizeStatus(status) {
  if (!status) return 'pending';
  if (STATUS[status]) return status;
  return LEGACY_STATUS[status] || 'pending';
}

function isValidStatus(status) {
  return STATUS_CODES.includes(status);
}

function isValidUrgency(value) {
  return URGENCY_VALUES.includes(value);
}

module.exports = {
  ITEM_TYPES,
  URGENCY_VALUES,
  STATUS,
  STATUS_CODES,
  ACTIVE_STATUSES,
  normalizeStatus,
  isValidStatus,
  isValidUrgency
};
