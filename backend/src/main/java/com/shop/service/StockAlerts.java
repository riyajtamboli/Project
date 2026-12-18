package com.shop.service;

import com.shop.model.Notification;
import com.shop.model.StockAlert;
import com.shop.repo.ProductRepository;
import com.shop.repo.StockAlertRepository;
import org.springframework.stereotype.Service;

/** "Tell me when it's back": when a product comes back into stock, everyone who asked gets a notification. */
@Service
public class StockAlerts {

    private final StockAlertRepository alerts;
    private final Notifier notifier;
    private final ProductRepository products;

    StockAlerts(StockAlertRepository alerts, Notifier notifier, ProductRepository products) {
        this.alerts = alerts;
        this.notifier = notifier;
        this.products = products;
    }

    /** Call inside the transaction that puts stock back, once the product went from none to some. */
    public void restocked(Long productId) {
        var product = products.findByIdAndActiveTrue(productId).orElse(null);
        if (product == null) return; // hidden products keep their waiting list for when they return
        String name = product.getName().length() > 150 ? product.getName().substring(0, 150) : product.getName();
        for (StockAlert alert : alerts.findByProductId(productId)) {
            notifier.tell(Notification.aboutProduct(alert.getUserId(), productId, name + " is back in stock."));
            alerts.delete(alert);
        }
    }
}
