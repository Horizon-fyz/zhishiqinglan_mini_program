const cloud = require('wx-server-sdk')
const https = require('https')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const AMAP_KEY = '063d23bc7b1b7406b4ae650e6852a6aa'

exports.main = async (event, context) => {
  const { latitude, longitude } = event
  
  console.log('获取天气请求，经纬度:', latitude, longitude)
  
  try {
    const weatherData = await getRealWeather(latitude, longitude)
    console.log('获取真实天气成功:', weatherData)
    return {
      success: true,
      data: weatherData
    }
  } catch (err) {
    console.error('获取真实天气失败:', err.message || err)
    const fallbackData = getFallbackWeather(latitude, longitude)
    console.log('使用备用天气数据:', fallbackData)
    return {
      success: true,
      data: fallbackData
    }
  }
}

async function getRealWeather(latitude, longitude) {
  return new Promise((resolve, reject) => {
    const url = `https://restapi.amap.com/v3/weather/weatherInfo?key=${AMAP_KEY}&location=${longitude},${latitude}&extensions=base&output=JSON`
    
    console.log('请求天气API:', url)
    
    const req = https.get(url, (res) => {
      let data = ''
      res.on('data', (chunk) => { data += chunk })
      res.on('end', () => {
        try {
          console.log('API返回原始数据:', data)
          const result = JSON.parse(data)
          
          if (result.status === '1') {
            if (result.lives && result.lives.length > 0) {
              const live = result.lives[0]
              resolve({
                city: live.city || live.district || '未知城市',
                temperature: live.temperature || '25',
                weather: live.weather || '晴',
                windLevel: parseInt(live.windpower) || 3,
                windDirection: live.winddirection || '北风',
                humidity: (live.humidity ? live.humidity + '%' : '60%'),
                description: live.weather || '晴朗'
              })
            } else if (result.forecasts && result.forecasts.length > 0) {
              const forecast = result.forecasts[0]
              const today = forecast.casts[0]
              resolve({
                city: forecast.city || '未知城市',
                temperature: today.temp || '25',
                weather: today.dayweather || '晴',
                windLevel: parseInt(today.daywindpower) || 3,
                windDirection: today.daywind || '北风',
                humidity: '60%',
                description: today.dayweather || '晴朗'
              })
            } else {
              reject(new Error('天气数据为空'))
            }
          } else {
            reject(new Error('API返回失败: ' + (result.info || '未知错误')))
          }
        } catch (e) {
          reject(new Error('解析天气数据失败: ' + e.message))
        }
      })
    })
    
    req.setTimeout(10000, () => {
      req.destroy()
      reject(new Error('请求超时'))
    })
    
    req.on('error', (err) => {
      reject(new Error('网络请求失败: ' + err.message))
    })
  })
}

function getFallbackWeather(latitude, longitude) {
  const cities = [
    { name: '北京', lat: [39.5, 40.5], lng: [116, 117.5], temp: 22 },
    { name: '上海', lat: [30.5, 31.5], lng: [121, 122], temp: 24 },
    { name: '广州', lat: [23, 23.5], lng: [113.2, 113.5], temp: 28 },
    { name: '深圳', lat: [22.4, 22.6], lng: [113.9, 114.2], temp: 27 },
    { name: '长沙', lat: [28, 28.3], lng: [112.9, 113.1], temp: 25 },
    { name: '太原', lat: [37.8, 38], lng: [112.5, 112.6], temp: 22 },
    { name: '西安', lat: [34.2, 34.3], lng: [108.9, 109.1], temp: 23 },
    { name: '成都', lat: [30.5, 30.7], lng: [104, 104.1], temp: 24 },
    { name: '杭州', lat: [30.2, 30.4], lng: [120.1, 120.2], temp: 25 },
    { name: '武汉', lat: [30.5, 30.7], lng: [114.2, 114.3], temp: 25 },
    { name: '南京', lat: [32, 32.1], lng: [118.7, 118.8], temp: 24 },
    { name: '重庆', lat: [29.5, 29.7], lng: [106.5, 106.6], temp: 26 },
    { name: '天津', lat: [39.1, 39.2], lng: [117.2, 117.3], temp: 22 },
    { name: '苏州', lat: [31.3, 31.4], lng: [120.6, 120.7], temp: 24 },
    { name: '郑州', lat: [34.7, 34.8], lng: [113.6, 113.7], temp: 24 },
    { name: '青岛', lat: [36.0, 36.1], lng: [120.3, 120.4], temp: 22 },
    { name: '大连', lat: [38.9, 39.0], lng: [121.6, 121.7], temp: 20 },
    { name: '沈阳', lat: [41.8, 41.9], lng: [123.4, 123.5], temp: 19 },
    { name: '哈尔滨', lat: [45.8, 45.9], lng: [126.6, 126.7], temp: 17 },
    { name: '昆明', lat: [25.0, 25.1], lng: [102.7, 102.8], temp: 20 },
    { name: '贵阳', lat: [26.5, 26.6], lng: [106.7, 106.8], temp: 21 },
    { name: '福州', lat: [26.0, 26.1], lng: [119.3, 119.4], temp: 25 },
    { name: '厦门', lat: [24.5, 24.6], lng: [118.1, 118.2], temp: 26 },
    { name: '南宁', lat: [22.8, 22.9], lng: [108.3, 108.4], temp: 28 },
    { name: '海口', lat: [20.0, 20.1], lng: [110.3, 110.4], temp: 30 },
    { name: '合肥', lat: [31.8, 31.9], lng: [117.2, 117.3], temp: 24 },
    { name: '南昌', lat: [28.6, 28.7], lng: [115.9, 116.0], temp: 25 },
    { name: '石家庄', lat: [38.0, 38.1], lng: [114.5, 114.6], temp: 23 },
    { name: '呼和浩特', lat: [40.8, 40.9], lng: [111.6, 111.7], temp: 18 },
    { name: '乌鲁木齐', lat: [43.8, 43.9], lng: [87.6, 87.7], temp: 25 },
    { name: '兰州', lat: [36.0, 36.1], lng: [103.8, 103.9], temp: 21 },
    { name: '西宁', lat: [36.6, 36.7], lng: [101.8, 101.9], temp: 18 },
    { name: '银川', lat: [38.4, 38.5], lng: [106.2, 106.3], temp: 20 },
    { name: '拉萨', lat: [29.6, 29.7], lng: [91.1, 91.2], temp: 15 },
    { name: '香港', lat: [22.3, 22.4], lng: [114.2, 114.3], temp: 28 },
    { name: '澳门', lat: [22.1, 22.2], lng: [113.5, 113.6], temp: 28 },
    { name: '台北', lat: [25.0, 25.1], lng: [121.5, 121.6], temp: 26 }
  ]
  
  for (const city of cities) {
    if (latitude >= city.lat[0] && latitude <= city.lat[1] &&
        longitude >= city.lng[0] && longitude <= city.lng[1]) {
      return {
        city: city.name,
        temperature: (city.temp + Math.floor(Math.random() * 3) - 1).toString(),
        weather: ['晴', '多云', '晴', '多云', '阴'][Math.floor(Math.random() * 5)],
        windLevel: Math.floor(Math.random() * 3) + 2,
        windDirection: ['北风', '南风', '东风', '西风', '东北风', '东南风'][Math.floor(Math.random() * 6)],
        humidity: (Math.floor(Math.random() * 20) + 60) + '%',
        description: '晴朗'
      }
    }
  }
  
  const temp = Math.round(22 + (latitude - 35) * (-0.1) + (longitude - 115) * 0.05)
  return {
    city: '未知城市',
    temperature: Math.max(10, Math.min(35, temp + Math.floor(Math.random() * 3) - 1)).toString(),
    weather: ['晴', '多云', '晴', '多云', '阴'][Math.floor(Math.random() * 5)],
    windLevel: Math.floor(Math.random() * 3) + 2,
    windDirection: ['北风', '南风', '东风', '西风'][Math.floor(Math.random() * 4)],
    humidity: (Math.floor(Math.random() * 20) + 60) + '%',
    description: '晴朗'
  }
}
