Component({
  data: {
    show: false
  },
  lifetimes: {
    attached() {
      this._onPrivacyChange = (show) => {
        this.setData({ show: !!show });
      };
      const app = getApp();
      if (app && app.onPrivacyChange) {
        app.onPrivacyChange(this._onPrivacyChange);
        if (app.globalData.privacyShow) {
          this.setData({ show: true });
        }
      }
    },
    detached() {
      const app = getApp();
      if (app && app.offPrivacyChange) {
        app.offPrivacyChange(this._onPrivacyChange);
      }
    }
  },
  methods: {
    noop() {},
    handleAgree() {
      const app = getApp();
      if (app && app.resolvePrivacy) {
        app.resolvePrivacy('agree');
      }
      this.setData({ show: false });
    },
    handleDisagree() {
      const app = getApp();
      if (app && app.resolvePrivacy) {
        app.resolvePrivacy('disagree');
      }
      this.setData({ show: false });
    },
    openPrivacy() {
      wx.navigateTo({
        url: '/pages/privacy/privacy?type=privacy'
      });
    },
    openAgreement() {
      wx.navigateTo({
        url: '/pages/privacy/privacy?type=agreement'
      });
    }
  }
});
