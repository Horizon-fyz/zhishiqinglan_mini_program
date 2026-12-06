Page({
  data: {
    teamImage: '/pages/images/team.jpg',
    teachers: ['秦峰', '周茂华'],
    leaders: ['汤镕彰', '张昊然'],
    timeline: [
      { date: '2024.10', event: '项目立项' },
      { date: '2024.12', event: '1.0 技术验证机完成' },
      { date: '2025.04', event: '深圳景区实地调研' },
      { date: '2025.07', event: '2.0 分体式结构升级' },
      { date: '2026.03', event: '核心技术攻坚完成' },
      { date: '2026.04', event: '3.0 技术定型版发布' },
      { date: '2026.05', event: '深圳景区实测验证' },
      { date: '2026.07', event: '4.0 优化版已完成，进入测试阶段' }
    ],
    generations: [
      {
        no: '壹',
        title: '第一代（原理验证）',
        tag: '2025.09-2025.10 · 塑料水瓶浮体 · ESP32-S3 · WiFi 差速控制',
        paragraphs: [
          '团队完成分工（编程硬件、文宣结构、硬件维护）后，开始搭建第一代整体框架。核心目标是做出一款全水域、智能高效的打捞设备，填补小型打捞无专业设备、价格高昂的市场空白。',
          '结构上选用塑料水瓶做浮体、3D 打印件连接；程序用 Arduino 平台编写；主控用 ESP32-S3，动力用电调驱动的步进电机，夹子与绳索收放用直流电机、L298N 控制。调试中遇到电压不匹配、控制信号未正确输出的问题，通过移植 Arduino-UNO 控制电机的方案到 ESP32-S3 解决。',
          '通讯选用 ESP32 自带 WiFi，在热点上搭 web 页面实现控制；控制采用差速控制，靠两电机速度差实现推进与转向。随后遇到承重线与信号线无法同时收起的难题，决定先实现基础功能、留待后续迭代。',
          '实地测试（校内园中园）中，船能正常行驶，但出现 500ms 以上延迟和断连 —— 确认 WiFi 实时性不足以支撑船控，决定下版更换无线协议。同时发现水下打捞因光线折射和水面波动难以探测，开始验证 "摄像头 + 光源" 方案，并接触了 YOLOv8 视觉识别技术。',
          '后续搭载树莓派处理摄像头画面，成功通过摄像头观测并夹取目标，完成实验流程；但发现摄像头防水有问题、画面有延迟，决定升级防水工艺、换用更好的图传模块。'
        ],
        photos: [
          { src: '/pages/images/doclog/gen1_circuit.png', caption: '电路搭建草图' },
          { src: '/pages/images/doclog/gen1_assembly.jpg', caption: '组员认真组装第一代船体' },
          { src: '/pages/images/doclog/gen1_hull.jpg', caption: '第一代双瓶船体雏形' }
        ]
      },
      {
        no: '贰',
        title: '第二代（结构迭代）',
        tag: '2025.11 · PVC 管材 · ESP-IDF · 水上水下分体模块化',
        paragraphs: [
          '程序改用更专业的 ESP-IDF 编写，并在电脑上部署 YOLOv8 模型开始 AI 训练。结构改用 PVC 管做船体框架，更稳固牢靠。为解决信号线难回收的问题，采用模块化设计：水上主控与水下主控完全独立，仅用无线协议通讯，水下主控通过 5 米线缆连接抓取模块；控制改用天地飞接收机和遥控器。',
          '但下水验证时发现重大问题：船体设计过短，航行中极易侧翻，为保障安全放弃该版本。期间还解决了遥控读取问题 —— 接收机用的是 SBUS 协议而非传统 UART，加入电平反转宏后成功读到连续数据。'
        ],
        photos: [
          { src: '/pages/images/doclog/gen2_pvc1.jpg', caption: '组员使用 PVC 管材搭建框架' },
          { src: '/pages/images/doclog/gen2_pvc2.jpg', caption: 'PVC 框架与 3D 打印件' },
          { src: '/pages/images/doclog/gen2_pvc3.jpg', caption: '协作搭建第二代装置' }
        ]
      },
      {
        no: '叁',
        title: '第三代（技术突破）',
        tag: '2025.12-2026.04 · 双体船 · 卷扬滚筒 · PID 悬停 · YOLOv8',
        paragraphs: [
          '推出双体船设计，用模拟图传做水下监测，换 6S 航模电池做主电源。测试结果理想，图传和遥控延迟显著减小、控制范围大增。',
          '随后攻坚卷扬设备：测得船体排水量 20kg、自重 10kg、最大承重 10kg，据此选择 12V 大扭矩减速电机，配合 3D 打印连接件和齿轮完成初代滚筒。测试中滚筒无人帮助最长卷起 5 米线缆（极限 7 米），负重 3kg 正常，4kg 以上出现外壳变形和齿轮滑动。',
          '还给电机加了失电制动器，解决断电时滚筒自动下滑、损耗电机寿命的问题。AI 方面，先用网上图片训练但浑水效果差，后经假期户外调查采集真实水下私人物品照片做成大型训练集（存于组员搭建的网盘），开始训练 YOLOv8 并部署到树莓派 5B。',
          '实测中发现实际水域有约 0.3m/s 水流，设备无法定点悬停。放弃抛锚方案后，引入 GPS 北斗双模芯片 + 十轴 IMU 模块，通过位置 PID 算法用差速控制水下涡轮抵消水流冲击，抗水流能力已满足多数景区和湖泊。',
          '初代滚筒靠 3 个滚轮固定，提拉与承重功能混杂，常出现卡齿。后改为亚克力板承重结构、电机独立安装，新滚筒不再卡齿，速度更快更灵活。'
        ],
        photos: [
          { src: '/pages/images/doclog/gen3_hull.jpg', caption: '第三代双体船原型' },
          { src: '/pages/images/doclog/gen3_solder.jpg', caption: '摄像头封装与焊接调试' }
        ]
      },
      {
        no: '肆',
        title: '第四代（模块化与快拆）',
        tag: '2026.05 · 榫卯 + 弹簧卡扣 · 110mm 浮力管 · 整船快拆',
        paragraphs: [
          '因三代机一体化设计体积大、搬运难，开始做模块化快拆。最初设计榫卯结构并 3D 打印，被指导老师否决，改为在网络上购置航空箱常用的弹簧卡扣，最终采用 "榫卯 + 卡扣" 并用的方案。',
          '四代船体仍用 PVC 管，但明确分工：底部两根 110mm 浮力管，其余均为 75mm 支撑管，更轻便易搬运。用角磨机打磨浮力结构连接处，扣板材用在 90 度管、弹簧扣用在直筒上；同时设计了滚筒与船体的快拆连接件，最终实现整船快拆。',
          '目前第四代已进入测试阶段：YOLOv8 辅助识别完成真实水下环境验证，水下识别手机置信度达 92%；团队在校园水池持续开展实地测试。2026 年 9 月，深圳卫视《第一现场》对项目进行了采访报道，并在泳池完成了真实打捞演示。'
        ],
        photos: [
          { src: '/pages/images/doclog/gen4_ai.jpg', caption: 'AI 辅助识别 · 真实水下识别手机（置信度 92%）' },
          { src: '/pages/images/doclog/gen4_test.jpg', caption: '团队在校园水域开展实地测试' },
          { src: '/pages/images/doclog/gen4_news.jpg', caption: '深圳卫视《第一现场》泳池打捞演示画面' }
        ]
      }
    ],
    mission: '用科技守护水域安全，让每一次落水都不再是赌命。',
    // 发明历程卡片渐入状态（key 为卡片索引）
    genVisible: {}
  },
  onReady() {
    const that = this;
    this._genOffsets = null;
    this._scrollTop = 0;
    this._refreshGenOffsets();
    // 兜底：位置查询失败（异常机型）时强制全部显示，保证内容不消失
    setTimeout(() => {
      if (!that._genOffsets) {
        that.setData({ genVisible: { 0: true, 1: true, 2: true, 3: true } });
      }
    }, 3000);
  },
  // 滚动时判断哪些卡片进入视口，依次渐入
  onPageScroll(e) {
    if (!this._genOffsets) return;
    this._scrollTop = e.scrollTop;
    const winHeight = this._winHeight();
    const updates = {};
    for (let i = 0; i < this._genOffsets.length; i++) {
      if (!this.data.genVisible[i] && this._genOffsets[i] - e.scrollTop < winHeight) {
        updates['genVisible[' + i + ']'] = true;
      }
    }
    if (Object.keys(updates).length) this.setData(updates);
  },
  // 卡片内图片加载会改变卡片高度，加载完成后重查位置并点亮进入视口的卡片
  onGenPhotoLoad() {
    if (this._photoLoadTimer) clearTimeout(this._photoLoadTimer);
    this._photoLoadTimer = setTimeout(() => this._refreshGenOffsets(), 200);
  },
  _refreshGenOffsets() {
    const that = this;
    wx.createSelectorQuery().in(this).selectAll('.gen-card').boundingClientRect(rects => {
      if (!rects || !rects.length) return;
      const winHeight = that._winHeight();
      that._genOffsets = rects.map(r => r.top + (that._scrollTop || 0));
      const updates = {};
      for (let i = 0; i < rects.length; i++) {
        if (!that.data.genVisible[i] && that._genOffsets[i] - (that._scrollTop || 0) < winHeight) {
          updates['genVisible[' + i + ']'] = true;
        }
      }
      if (Object.keys(updates).length) that.setData(updates);
    }).exec();
  },
  _winHeight() {
    if (wx.getWindowInfo) return wx.getWindowInfo().windowHeight;
    return wx.getSystemInfoSync().windowHeight;
  },
  previewJourneyPhoto(e) {
    const gi = e.currentTarget.dataset.gen;
    const pi = e.currentTarget.dataset.index;
    const gen = this.data.generations[gi];
    wx.previewImage({
      current: gen.photos[pi].src,
      urls: gen.photos.map(function (p) { return p.src; })
    });
  },
  goToPaper() {
    wx.navigateTo({
      url: '/pages/paper/paper'
    });
  },
  onShareAppMessage() {
    return {
      title: '智拾清澜 - 了解我们',
      desc: '致力于用科技创新守护水域安全',
      path: '/pages/about/about'
    };
  },
  onShareTimeline() {
    return {
      title: '智拾清澜 - 了解我们',
      imageUrl: '/pages/images/team.jpg',
      query: ''
    };
  }
});