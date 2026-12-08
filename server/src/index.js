const path = require('path');
const fs = require('fs');
const http = require('http');
const https = require('https');
const express = require('express');
const config = require('./config');
const { pool } = require('./db');
const { verifySignature } = require('./utils/media');

const authRoutes = require('./routes/auth');
const bookingRoutes = require('./routes/bookings');
const userRoutes = require('./routes/users');
const weatherRoutes = require('./routes/weather');
const uploadRoutes = require('./routes/upload');
const csRoutes = require('./routes/cs');

function ensureDirs() {
  const dirs = [
    config.uploadDir,
    path.join(config.uploadDir, 'avatars'),
    path.join(config.uploadDir, 'booking-images'),
    path.join(config.uploadDir, 'booking-videos'),
    path.join(config.uploadDir, 'cs-images'),
    path.join(config.uploadDir, 'cloud'),
    config.mediaDir
  ];
  dirs.forEach((dir) => fs.mkdirSync(dir, { recursive: true }));
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 'loopback');
app.use(express.json({ limit: '1mb' }));

app.use('/media', express.static(config.mediaDir, { maxAge: '7d' }));

app.get('/uploads/*', (req, res) => {
  const relative = req.params[0];
  if (!verifySignature('/uploads/' + relative, req.query.exp, req.query.sig)) {
    return res.status(403).json({ success: false, message: '文件链接无效或已过期' });
  }
  const uploadRoot = path.resolve(config.uploadDir);
  const filePath = path.resolve(uploadRoot, relative);
  if (!filePath.startsWith(uploadRoot + path.sep)) {
    return res.status(403).json({ success: false, message: '文件路径无效' });
  }
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.sendFile(filePath, (err) => {
    if (err && !res.headersSent) {
      res.status(404).json({ success: false, message: '文件不存在' });
    }
  });
});

app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ success: true, message: 'ok' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'database unavailable' });
  }
});

app.use('/api', authRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/user', userRoutes);
app.use('/api/weather', weatherRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/cs', csRoutes);

app.use((req, res) => {
  res.status(404).json({ success: false, message: '接口不存在' });
});

app.use((err, req, res, next) => {
  console.error('[server error]', err);
  const status = err.statusCode || 500;
  res.status(status).json({
    success: false,
    message: status === 500 ? '服务器内部错误' : err.message
  });
});

ensureDirs();

const hasCert = config.sslCertPath && config.sslKeyPath
  && fs.existsSync(config.sslCertPath) && fs.existsSync(config.sslKeyPath);

const server = hasCert
  ? https.createServer({
      cert: fs.readFileSync(config.sslCertPath),
      key: fs.readFileSync(config.sslKeyPath)
    }, app).listen(config.port, '127.0.0.1', () => {
      console.log(`[server] https listening on 127.0.0.1:${config.port}, public base url: ${config.publicBaseUrl}`);
    })
  : http.createServer(app).listen(config.port, '127.0.0.1', () => {
      console.log(`[server] http listening on 127.0.0.1:${config.port}, public base url: ${config.publicBaseUrl}`);
    });

async function shutdown() {
  server.close(async () => {
    try {
      await pool.end();
    } finally {
      process.exit(0);
    }
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
