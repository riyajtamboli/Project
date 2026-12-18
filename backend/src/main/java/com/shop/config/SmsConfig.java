package com.shop.config;

import com.shop.service.SmsSenders;
import com.shop.service.SmsSender;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
class SmsConfig {
    @Bean
    SmsSender smsSender(ShopProperties shop) {
        return SmsSenders.forSettings(shop);
    }
}
