
const TelegramApp = {
    app: window.Telegram?.WebApp || null,

    isAvailable() {
        return Boolean(this.app?.initData);
    },

    init() {
        if (!this.isAvailable()) return;

        this.app.ready();
        this.app.expand();

        document.body.classList.add("telegram-app");
    },

    notify(type = "success") {
        if (!this.isAvailable()) return;

        this.app.HapticFeedback
            ?.notificationOccurred(type);
    }
};

TelegramApp.init();
