package com.shop.web;

import com.shop.model.Order;
import com.shop.model.OrderItem;
import com.shop.model.OrderStatus;
import com.shop.model.PaymentMethod;
import com.shop.repo.OrderRepository;
import com.shop.repo.ProductRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** The shop owner's sales overview. Only admins reach /api/admin (SecurityConfig). */
@RestController
@RequestMapping("/api/admin/dashboard")
class DashboardController {

    /** Days are counted in Indian time, so "today" starts at midnight in India. */
    static final ZoneId INDIA = ZoneId.of("Asia/Kolkata");
    /** Products at or below this many are listed as running low (the shop shows "Only N left" from here). */
    static final int LOW_STOCK = 5;
    /** Orders that count as sales: not cancelled and not waiting for an online payment. */
    private static final Set<OrderStatus> SOLD = EnumSet.of(OrderStatus.PLACED, OrderStatus.SHIPPED, OrderStatus.DELIVERED);

    record Totals(long orders, BigDecimal sales, BigDecimal averageOrder, BigDecimal online, BigDecimal cash) {}
    record Day(LocalDate day, long orders, BigDecimal sales) {}
    record Seller(Long productId, String name, long quantity, BigDecimal sales) {}
    record Low(Long id, String name, int stock) {}
    record ToDo(long toShip, long toDeliver, long awaitingPayment) {}
    record Dashboard(int days, Totals today, Totals period, Totals previous, List<Day> daily,
                     List<Seller> bestSellers, List<Low> lowStock, ToDo toDo) {}

    private final OrderRepository orders;
    private final ProductRepository products;
    private final Clock clock = Clock.system(INDIA);

    DashboardController(OrderRepository orders, ProductRepository products) {
        this.orders = orders;
        this.products = products;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public Dashboard dashboard(@RequestParam(defaultValue = "7") int days) {
        days = days <= 7 ? 7 : days <= 30 ? 30 : 90;
        LocalDate today = LocalDate.now(clock);
        LocalDate first = today.minusDays(days - 1L);
        LocalDate previousFirst = first.minusDays(days);

        List<Order> sold = orders.findByPlacedAtGreaterThanEqual(previousFirst.atStartOfDay(INDIA).toInstant()).stream()
                .filter(o -> SOLD.contains(o.getStatus()))
                .toList();
        List<Order> period = sold.stream().filter(o -> !day(o).isBefore(first)).toList();
        List<Order> previous = sold.stream().filter(o -> day(o).isBefore(first)).toList();

        Map<LocalDate, List<Order>> byDay = new LinkedHashMap<>();
        for (LocalDate d = first; !d.isAfter(today); d = d.plusDays(1)) byDay.put(d, new ArrayList<>());
        period.forEach(o -> byDay.get(day(o)).add(o));
        List<Day> daily = byDay.entrySet().stream()
                .map(e -> new Day(e.getKey(), e.getValue().size(), sum(e.getValue())))
                .toList();

        Map<String, Seller> sellers = new LinkedHashMap<>(); // each choice, such as a size, counts on its own
        for (Order o : period) {
            for (OrderItem i : o.getItems()) {
                sellers.merge(i.productId() + ":" + i.variantId(), new Seller(i.productId(), i.productName(), i.quantity(), i.amount()),
                        (a, b) -> new Seller(a.productId(), b.name(), a.quantity() + b.quantity(), a.sales().add(b.sales())));
            }
        }
        List<Seller> best = sellers.values().stream()
                .sorted(Comparator.comparing(Seller::sales).reversed().thenComparing(Seller::name))
                .limit(5)
                .toList();

        List<Low> low = products.findByActiveTrueAndStockLessThanEqualOrderByStockAscNameAsc(LOW_STOCK).stream()
                .map(p -> new Low(p.getId(), p.getName(), p.getStock()))
                .toList();

        return new Dashboard(days,
                totals(period.stream().filter(o -> day(o).equals(today)).toList()),
                totals(period), totals(previous), daily, best, low,
                new ToDo(orders.countByStatus(OrderStatus.PLACED), orders.countByStatus(OrderStatus.SHIPPED),
                        orders.countByStatus(OrderStatus.AWAITING_PAYMENT)));
    }

    private static LocalDate day(Order o) {
        return o.getPlacedAt().atZone(INDIA).toLocalDate();
    }

    private static BigDecimal sum(List<Order> list) {
        return list.stream().map(Order::getTotal).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static Totals totals(List<Order> list) {
        BigDecimal sales = sum(list);
        BigDecimal online = sum(list.stream().filter(o -> o.getPaymentMethod() == PaymentMethod.ONLINE).toList());
        BigDecimal average = list.isEmpty() ? BigDecimal.ZERO : sales.divide(BigDecimal.valueOf(list.size()), 2, RoundingMode.HALF_UP);
        return new Totals(list.size(), sales, average, online, sales.subtract(online));
    }
}
