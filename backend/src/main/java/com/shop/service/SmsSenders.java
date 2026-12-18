package com.shop.service;

import com.shop.config.ShopProperties;

/** Picks the text message sender that shop.sms.mode names. */
public final class SmsSenders {
    private SmsSenders() {}

    public static SmsSender forSettings(ShopProperties shop) {
        return shop.sms().mode().equals("msg91") ? new Msg91SmsSender(shop.sms().msg91())
                : new LogSmsSender(shop.sms().on(), shop.name());
    }
}
