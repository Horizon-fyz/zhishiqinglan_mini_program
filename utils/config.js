// 自建后端地址：改成你的备案域名（必须 HTTPS），末尾不要带 /
const BASE_URL = 'https://api.2gck.xyz';

module.exports = {
  BASE_URL,
  API_BASE: BASE_URL + '/api',
  // 静态图片/视频走服务端 CDN，避免占用小程序代码包体积
  MEDIA_BASE: BASE_URL + '/media/app'
};
