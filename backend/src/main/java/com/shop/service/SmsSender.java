package com.shop.service;

/**
 * Sends text messages: printed in the server window (shop.sms.mode log) or sent through MSG91 (msg91).
 * Indian SMS needs DLT-registered templates, so messages are sent as a template plus its values, never as free text.
 */
public interface SmsSender {
    /** Sign-in and sign-up codes can be sent. */
    boolean on();

    /** Order updates can be sent too. */
    boolean orderUpdates();

    /** phone is 10 digits, without +91. Throws if the message couldn't be sent. */
    void sendCode(String phone, String code);

    /** what: "is placed", "is on its way", "was delivered" or "is cancelled". */
    void sendOrderUpdate(String phone, long orderId, String what);
}
