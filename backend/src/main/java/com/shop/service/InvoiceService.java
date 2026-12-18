package com.shop.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shop.config.ShopProperties;
import com.shop.config.ShopProperties.Gst;
import com.shop.model.Address;
import com.shop.model.IndianStates;
import com.shop.model.InvoiceCounter;
import com.shop.model.Order;
import com.shop.model.OrderItem;
import com.shop.model.Product;
import com.shop.repo.InvoiceCounterRepository;
import com.shop.repo.ProductRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/**
 * Makes the GST invoice for an order when it is delivered, while shop.gst.gstin is filled in. Prices on the website
 * include GST, so the tax is worked out backwards from each price and the invoice total always equals what the
 * customer paid.
 *
 * Choices an accountant should confirm for your shop:
 * - A coupon discount is shared between the items in proportion to their price, before tax is worked out.
 * - Delivery is charged as part of the order, so it takes the HSN code and GST rate of the order's biggest item.
 * - CGST and SGST (or UTGST) apply when the delivery state is the shop's own state; IGST otherwise.
 */
@Service
public class InvoiceService {
    private static final Logger log = LoggerFactory.getLogger(InvoiceService.class);
    private static final ZoneId INDIA = ZoneId.of("Asia/Kolkata");
    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    public record Party(String name, String gstin, String address, String state, String stateCode) {}

    public record Line(String description, String hsnCode, Integer quantity, BigDecimal unitPrice, BigDecimal discount,
                       BigDecimal gstRate, BigDecimal taxableValue, BigDecimal cgst, BigDecimal sgst, BigDecimal igst,
                       BigDecimal amount) {}

    public record Totals(BigDecimal discount, BigDecimal taxableValue, BigDecimal cgst, BigDecimal sgst, BigDecimal igst,
                         BigDecimal total) {}

    /** title is "Tax invoice", or "Bill of supply" under the composition scheme, which shows no tax. */
    public record Invoice(String title, String number, LocalDate date, Long orderId, Party seller, Party buyer,
                          boolean interState, String stateTax, List<Line> lines, Totals totals, String note,
                          boolean paidOnline, String paidWith) {}

    private final ShopProperties shop;
    private final InvoiceCounterRepository counters;
    private final ProductRepository products;
    private final ObjectMapper json;

    InvoiceService(ShopProperties shop, InvoiceCounterRepository counters, ProductRepository products, ObjectMapper json) {
        this.shop = shop;
        this.counters = counters;
        this.products = products;
        this.json = json;
    }

    /** Call inside the transaction that marks the order delivered. */
    public void issue(Order order) {
        Gst gst = shop.gst();
        if (!gst.on() || order.getInvoiceNo() != null) return;
        String buyerState = IndianStates.codeOf(order.getAddress().state());
        if (buyerState == null) { // only addresses saved before the state list existed
            log.warn("No invoice for order {}: its delivery state \"{}\" isn't on the list", order.getId(), order.getAddress().state());
            return;
        }
        boolean composition = gst.composition();
        boolean interState = !buyerState.equals(gst.stateCode());

        // Each item's HSN and rate as at purchase, or the product's current ones for orders placed before they were set.
        var items = new ArrayList<OrderItem>();
        for (OrderItem i : order.getItems()) {
            Product p = products.findById(i.productId()).orElse(null);
            String hsn = i.hsnCode() != null ? i.hsnCode() : p == null ? null : p.getHsnCode();
            BigDecimal rate = i.gstRate() != null ? i.gstRate() : p == null ? null : p.getGstRate();
            if (rate == null && !composition) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Add the GST rate for " + i.productName()
                        + " in Products first, so this order's invoice can be made. Then mark it delivered again.");
            }
            items.add(new OrderItem(i.productId(), i.productName(), i.unitPrice(), i.quantity(), hsn, rate, i.variantId()));
        }

        var lines = new ArrayList<Line>();
        BigDecimal discountLeft = order.getPriceCut(); // the coupon and any loyalty points, shared out like one discount
        for (int n = 0; n < items.size(); n++) {
            OrderItem i = items.get(n);
            BigDecimal share = n == items.size() - 1 ? discountLeft
                    : order.getPriceCut().multiply(i.amount()).divide(order.getSubtotal(), 2, RoundingMode.HALF_UP);
            discountLeft = discountLeft.subtract(share);
            lines.add(line(i.productName(), i.hsnCode(), i.quantity(), i.unitPrice(), share, i.gstRate(), composition, interState));
        }
        if (order.getDeliveryFee().signum() > 0) {
            OrderItem main = items.stream().max(Comparator.comparing(OrderItem::amount)).orElseThrow();
            lines.add(line("Delivery", main.hsnCode(), null, order.getDeliveryFee(), BigDecimal.ZERO, main.gstRate(),
                    composition, interState));
        }

        var totals = new Totals(order.getPriceCut(), sum(lines, Line::taxableValue), sum(lines, Line::cgst),
                sum(lines, Line::sgst), sum(lines, Line::igst), sum(lines, Line::amount));
        if (totals.total().compareTo(order.getTotal()) != 0) {
            throw new IllegalStateException("Invoice total " + totals.total() + " differs from order total " + order.getTotal());
        }

        LocalDate today = LocalDate.now(INDIA);
        String year = financialYear(today);
        InvoiceCounter counter = counters.findLocked(year).orElseGet(() -> counters.save(new InvoiceCounter(year)));
        String number = "INV/" + year + "/" + String.format("%05d", counter.next());

        Address a = order.getAddress();
        var seller = new Party(gst.legalName().trim(), gst.gstin(), gst.address().trim(), IndianStates.nameOf(gst.stateCode()), gst.stateCode());
        var buyer = new Party(a.fullName(), null, a.line() + "\n" + a.city() + " " + a.pincode(), IndianStates.nameOf(buyerState), buyerState);
        var invoice = new Invoice(composition ? "Bill of supply" : "Tax invoice", number, today, order.getId(), seller, buyer,
                interState, IndianStates.chargesUtgst(gst.stateCode()) ? "UTGST" : "SGST", lines, totals,
                composition ? "Composition taxable person, not eligible to collect tax on supplies." : null,
                order.isPaid(), order.getPaidWith());
        try {
            order.attachInvoice(number, json.writeValueAsString(invoice));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }

    /** The price includes tax: taxable value = price x 100 / (100 + rate), and the tax is the rest. */
    private static Line line(String description, String hsn, Integer quantity, BigDecimal unitPrice, BigDecimal discount,
                             BigDecimal rate, boolean composition, boolean interState) {
        BigDecimal amount = unitPrice.multiply(BigDecimal.valueOf(quantity == null ? 1 : quantity)).subtract(discount);
        if (composition) {
            return new Line(description, hsn, quantity, unitPrice, discount, null, amount, null, null, null, amount);
        }
        BigDecimal taxable = amount.multiply(HUNDRED).divide(HUNDRED.add(rate), 2, RoundingMode.HALF_UP);
        BigDecimal tax = amount.subtract(taxable);
        BigDecimal half = tax.divide(BigDecimal.valueOf(2), 2, RoundingMode.HALF_UP);
        return interState
                ? new Line(description, hsn, quantity, unitPrice, discount, rate, taxable, null, null, tax, amount)
                : new Line(description, hsn, quantity, unitPrice, discount, rate, taxable, half, tax.subtract(half), null, amount);
    }

    private static BigDecimal sum(List<Line> lines, java.util.function.Function<Line, BigDecimal> part) {
        return lines.stream().map(part).filter(java.util.Objects::nonNull).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    /** India's financial year runs April to March: 18 Dec 2026 is in "26-27". */
    static String financialYear(LocalDate day) {
        int start = day.getMonthValue() >= 4 ? day.getYear() : day.getYear() - 1;
        return String.format("%02d-%02d", start % 100, (start + 1) % 100);
    }
}
