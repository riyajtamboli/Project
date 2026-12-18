package com.shop.web;

import com.shop.service.PaymentService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

/**
 * Razorpay tells the shop here about payments and refunds, even when the customer's browser closed mid-payment.
 * Add https://YOUR-SITE/api/payments/razorpay/webhook in Razorpay's dashboard with events order.paid,
 * refund.processed and refund.failed, and put its secret in RAZORPAY_WEBHOOK_SECRET.
 */
@RestController
class PaymentWebhookController {
    private final PaymentService payments;

    PaymentWebhookController(PaymentService payments) {
        this.payments = payments;
    }

    @PostMapping("/api/payments/razorpay/webhook")
    ResponseEntity<Void> razorpay(@RequestBody String body,
                                  @RequestHeader(name = "X-Razorpay-Signature", required = false) String signature) {
        return payments.webhook(body, signature) ? ResponseEntity.ok().build() : ResponseEntity.badRequest().build();
    }
}
