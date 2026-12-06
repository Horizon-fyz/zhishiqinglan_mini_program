Page({
  data: {
    type: 'privacy'
  },
  onLoad(options) {
    if (options?.type) {
      this.setData({ type: options.type });
    }
  }
});