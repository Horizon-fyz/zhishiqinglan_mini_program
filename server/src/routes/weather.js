const express = require('express');
const config = require('../config');

const router = express.Router();

function fallbackWeather() {
  return {
    city: '深圳',
    temperature: '28',
    weather: '晴',
    windLevel: 3,
    windDirection: '东北风',
    humidity: '65%',
    description: '晴朗',
    fallback: true
  };
}

router.get('/', async (req, res) => {
  const latitude = Number(req.query.latitude);
  const longitude = Number(req.query.longitude);

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return res.status(400).json({ success: false, message: '缺少经纬度' });
  }
  if (!config.amapKey) {
    return res.json({ success: true, data: fallbackWeather() });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const url = 'https://restapi.amap.com/v3/weather/weatherInfo'
      + `?key=${encodeURIComponent(config.amapKey)}`
      + `&location=${longitude},${latitude}`
      + '&extensions=base&output=JSON';
    const resp = await fetch(url, { signal: controller.signal });
    const result = await resp.json();

    if (result.status !== '1' || !Array.isArray(result.lives) || !result.lives.length) {
      return res.json({ success: true, data: fallbackWeather() });
    }

    const live = result.lives[0];
    res.json({
      success: true,
      data: {
        city: live.city || live.district || '未知城市',
        temperature: live.temperature || '25',
        weather: live.weather || '晴',
        windLevel: parseInt(live.windpower, 10) || 3,
        windDirection: live.winddirection || '北风',
        humidity: live.humidity ? `${live.humidity}%` : '60%',
        description: live.weather || '晴朗'
      }
    });
  } catch (err) {
    res.json({ success: true, data: fallbackWeather() });
  } finally {
    clearTimeout(timer);
  }
});

module.exports = router;
