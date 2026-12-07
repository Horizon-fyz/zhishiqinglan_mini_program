const validatePhone = phone => {
  return /^1[3-9]\d{9}$/.test(phone);
};

const maskPhone = phone => {
  if (!phone || typeof phone !== 'string' || phone.length !== 11) {
    return '****';
  }
  return phone.substring(0, 3) + '****' + phone.substring(7);
};

// 通用超时控制：超时后拒绝，成功/失败时清理定时器，避免残留计时器
const withTimeout = (promise, ms) => {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms || 8000);
    promise.then(
      value => {
        clearTimeout(timer);
        resolve(value);
      },
      err => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
};

module.exports = {
  validatePhone,
  maskPhone,
  withTimeout
};
