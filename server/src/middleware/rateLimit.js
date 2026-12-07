// 简单内存限流：按用户 openid + 路由维度限制短时间内的请求次数
const buckets = new Map();

function rateLimit(options) {
  const opts = options || {};
  const windowMs = opts.windowMs || 60 * 1000;
  const max = opts.max || 30;
  const keyPrefix = opts.keyPrefix || 'default';
  const message = opts.message || '操作过于频繁，请稍后再试';

  return function limit(req, res, next) {
    const identity = req.openid || req.ip || 'anonymous';
    const key = keyPrefix + ':' + identity;
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    if (bucket.count > max) {
      return res.status(429).json({ success: false, message });
    }
    next();
  };
}

// 定期清理过期桶，避免内存持续增长
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  buckets.forEach((bucket, key) => {
    if (bucket.resetAt <= now) buckets.delete(key);
  });
}, 5 * 60 * 1000);
if (cleanupTimer.unref) cleanupTimer.unref();

module.exports = { rateLimit };
