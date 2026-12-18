package com.shop.service;

import com.shop.config.ShopProperties;
import com.shop.model.Notification;
import com.shop.repo.NotificationRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/** Saves a notification for the customer's Notifications page, and pops it up on their phone if they turned that on. */
@Service
public class Notifier {
    private static final Logger log = LoggerFactory.getLogger(Notifier.class);

    private final NotificationRepository notifications;
    private final WebPush push;
    private final String shopName;

    Notifier(NotificationRepository notifications, WebPush push, ShopProperties shop) {
        this.notifications = notifications;
        this.push = push;
        this.shopName = shop.name();
    }

    public void tell(Notification n) {
        notifications.save(n);
        String url = n.getOrderId() != null ? "/orders/" + n.getOrderId()
                : n.getProductId() != null ? "/product/" + n.getProductId() : "/notifications";
        afterCommit(() -> push.send(n.getUserId(), shopName, n.getMessage(), url));
    }

    /** Only once the change is saved, and a message that fails never undoes it. */
    public static void afterCommit(Runnable send) {
        Runnable safe = () -> {
            try {
                send.run();
            } catch (RuntimeException e) {
                log.warn("Couldn't send a message to a customer", e);
            }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    safe.run();
                }
            });
        } else {
            safe.run();
        }
    }
}
