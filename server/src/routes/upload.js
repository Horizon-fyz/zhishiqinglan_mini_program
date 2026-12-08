const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const config = require('../config');
const { requireAuth } = require('../middleware/auth');
const { rateLimit } = require('../middleware/rateLimit');
const { signPath } = require('../utils/media');
const { checkImage } = require('../utils/wechat');

const router = express.Router();

const ALLOWED_TYPES = new Set(['avatars', 'booking-images', 'booking-videos', 'cs-images']);
const EXT_MAP = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/x-msvideo': 'avi'
};

function resolveType(req) {
  const type = String(req.query.type || 'booking-images');
  return ALLOWED_TYPES.has(type) ? type : 'booking-images';
}

const storage = multer.diskStorage({
  destination(req, file, cb) {
    const dir = path.join(config.uploadDir, resolveType(req));
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename(req, file, cb) {
    const ext = EXT_MAP[file.mimetype]
      || (path.extname(file.originalname || '').slice(1).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5))
      || 'bin';
    const name = `${Date.now()}-${Math.floor(Math.random() * 1000000)}.${ext}`;
    cb(null, name);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter(req, file, cb) {
    const type = resolveType(req);
    const imageOnly = type === 'avatars' || type === 'cs-images';
    const ok = imageOnly
      ? file.mimetype.startsWith('image/')
      : (file.mimetype.startsWith('image/') || file.mimetype.startsWith('video/'));
    if (!ok) {
      return cb(new Error('不支持的文件类型'));
    }
    cb(null, true);
  }
});

router.post('/', requireAuth, rateLimit({ windowMs: 10 * 60 * 1000, max: 30, keyPrefix: 'upload' }), (req, res, next) => {
  upload.single('file')(req, res, async (err) => {
    if (err) {
      const message = err.code === 'LIMIT_FILE_SIZE' ? '文件不能超过 100MB' : err.message;
      return res.status(400).json({ success: false, message });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, message: '未收到文件' });
    }
    const type = resolveType(req);
    if (req.file.mimetype.startsWith('image/')) {
      const imageCheck = await checkImage(req.file.path, req.openid);
      if (!imageCheck.pass) {
        try {
          fs.unlinkSync(req.file.path);
        } catch (e) {
          // 忽略删除失败
        }
        return res.status(400).json({ success: false, message: '图片内容不合规，请更换后重试' });
      }
    }
    const relative = `/uploads/${type}/${req.file.filename}`;
    res.json({
      success: true,
      data: {
        url: signPath(relative),
        path: relative,
        size: req.file.size
      }
    });
  });
});

module.exports = router;
