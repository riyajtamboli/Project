package com.shop.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/** Prints text messages in the server window, or drops them when shop.sms.mode is none. */
class LogSmsSender implements SmsSender {
    private static final Logger log = LoggerFactory.getLogger(LogSmsSender.class);

    private final boolean on;
    private final String shopName;

    LogSmsSender(boolean on, String shopName) {
        this.on = on;
        this.shopName = shopName;
        if (on) log.warn("Text messages are printed here, not sent (shop.sms.mode: log). Don't use this for real customers.");
    }

    @Override
    public boolean on() {
        return on;
    }

    @Override
    public boolean orderUpdates() {
        return on;
    }

    @Override
    public void sendCode(String phone, String code) {
        if (on) log.info("Text message to {}: {} is your {} code. It works for 5 minutes. Don't share it with anyone.", phone, code, shopName);
    }

    @Override
    public void sendOrderUpdate(String phone, long orderId, String what) {
        if (on) log.info("Text message to {}: {}: Order {} {}.", phone, shopName, orderId, what);
    }
}
