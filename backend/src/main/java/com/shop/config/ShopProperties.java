package com.shop.config;

import com.shop.model.IndianStates;
import java.math.BigDecimal;
import java.nio.file.Path;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** The "shop:" section of application.yml. */
@ConfigurationProperties("shop")
public record ShopProperties(
        String name,
        String currency,
        BigDecimal deliveryFee,
        BigDecimal freeDeliveryAbove,
        String adminEmail,
        String adminPassword,
        boolean sampleProducts,
        Path dataDir,
        @DefaultValue("disk") String photoStorage,
        String jwtSecret,
        @DefaultValue Sms sms,
        String googleClientId,
        @DefaultValue Facebook facebook,
        @DefaultValue Razorpay razorpay,
        @DefaultValue Gst gst,
        @DefaultValue WhatsApp whatsapp) {

    public Path uploadDir() {
        return dataDir.resolve("uploads").toAbsolutePath().normalize();
    }

    public boolean photosInDatabase() {
        return "database".equalsIgnoreCase(photoStorage);
    }

    public boolean googleLogin() {
        return googleClientId != null && !googleClientId.isBlank();
    }

    /**
     * none: no text messages. log: print them in the server window instead of sending, to try things out.
     * msg91: send them through MSG91. dailyLimit caps the codes sent in a day, so nobody can run up your SMS bill.
     */
    public record Sms(@DefaultValue("none") String mode, @DefaultValue("300") int dailyLimit, @DefaultValue Msg91 msg91) {
        public Sms {
            if (!mode.equals("none") && !mode.equals("log") && !mode.equals("msg91")) {
                throw new IllegalStateException("shop.sms.mode must be none, log or msg91, not " + mode);
            }
            if (mode.equals("msg91") && (blank(msg91.authKey()) || blank(msg91.codeTemplateId()))) {
                throw new IllegalStateException("For shop.sms.mode msg91, fill in shop.sms.msg91.auth-key and code-template-id");
            }
        }

        public boolean on() {
            return !mode.equals("none");
        }
    }

    /** codeTemplateId must use the variable ##code##; orderTemplateId (optional) uses ##order## and ##status##. */
    public record Msg91(String authKey, String codeTemplateId, String orderTemplateId) {}

    /** Card and UPI payments. On once keyId and keySecret are filled in; webhookSecret makes payments sure to be seen. */
    public record Razorpay(String keyId, String keySecret, String webhookSecret) {
        public boolean on() {
            return !blank(keyId) && !blank(keySecret);
        }

        public boolean webhook() {
            return !blank(webhookSecret);
        }
    }

    /**
     * Order updates on WhatsApp. none: off. log: print them in the server window instead, to try it out.
     * meta: send them through Meta's WhatsApp Cloud API, which needs phoneNumberId, accessToken and an approved template.
     */
    public record WhatsApp(@DefaultValue("none") String mode, String phoneNumberId, String accessToken,
                           @DefaultValue("order_update") String template, @DefaultValue("en") String language,
                           @DefaultValue("v23.0") String apiVersion) {
        public WhatsApp {
            if (!mode.equals("none") && !mode.equals("log") && !mode.equals("meta")) {
                throw new IllegalStateException("shop.whatsapp.mode must be none, log or meta, not " + mode);
            }
            if (mode.equals("meta") && (blank(phoneNumberId) || blank(accessToken) || blank(template))) {
                throw new IllegalStateException("For shop.whatsapp.mode meta, fill in shop.whatsapp.phone-number-id, access-token and template");
            }
        }

        public boolean on() {
            return !mode.equals("none");
        }
    }

    private static boolean blank(String s) {
        return s == null || s.isBlank();
    }

    /** "Continue with Facebook" works once both are filled in, from the app at developers.facebook.com. */
    public record Facebook(String appId, String appSecret) {
        public boolean on() {
            return appId != null && !appId.isBlank() && appSecret != null && !appSecret.isBlank();
        }
    }

    /** Invoices are made only once gstin is filled in. */
    public record Gst(String gstin, String legalName, String address, @DefaultValue("regular") String scheme) {
        private static final String GSTIN = "^\\d{2}[A-Z]{5}\\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$";

        public Gst {
            gstin = gstin == null ? "" : gstin.trim().toUpperCase();
            if (!gstin.isEmpty()) {
                if (!gstin.matches(GSTIN) || IndianStates.nameOf(gstin.substring(0, 2)) == null) {
                    throw new IllegalStateException("shop.gst.gstin doesn't look like a GSTIN: " + gstin);
                }
                if (legalName == null || legalName.isBlank() || address == null || address.isBlank()) {
                    throw new IllegalStateException("Fill in shop.gst.legal-name and shop.gst.address as well as the GSTIN");
                }
            }
            if (!scheme.equals("regular") && !scheme.equals("composition")) {
                throw new IllegalStateException("shop.gst.scheme must be regular or composition, not " + scheme);
            }
        }

        public boolean on() {
            return !gstin.isEmpty();
        }

        /** The first two digits of a GSTIN are the state's GST code. */
        public String stateCode() {
            return gstin.substring(0, 2);
        }

        public boolean composition() {
            return scheme.equals("composition");
        }
    }
}
