package com.shop.repo;

import com.shop.model.Order;
import com.shop.model.OrderStatus;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface OrderRepository extends JpaRepository<Order, Long> {

    @EntityGraph(attributePaths = "customer")
    List<Order> findByCustomerIdOrderByIdDesc(Long customerId);

    Optional<Order> findByIdAndCustomerId(Long id, Long customerId);

    boolean existsByCustomerIdAndStatusIn(Long customerId, java.util.Collection<com.shop.model.OrderStatus> statuses);

    @EntityGraph(attributePaths = "customer")
    Page<Order> findByStatus(OrderStatus status, Pageable page);

    @Override
    @EntityGraph(attributePaths = "customer")
    Page<Order> findAll(Pageable page);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from Order o where o.razorpayOrderId = :razorpayOrderId")
    Optional<Order> findLockedByRazorpayOrderId(String razorpayOrderId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from Order o where o.refundId = :refundId")
    Optional<Order> findLockedByRefundId(String refundId);

    @Query("select o.id from Order o where o.status = :status and o.placedAt < :before")
    List<Long> findIdsByStatusPlacedBefore(OrderStatus status, java.time.Instant before);

    @Query("select o.id from Order o where o.refundStatus = 'pending'")
    List<Long> findIdsWithPendingRefund();

    /** Orders since a moment, with their items, for the sales dashboard. */
    @EntityGraph(attributePaths = "items")
    List<Order> findByPlacedAtGreaterThanEqual(java.time.Instant since);

    long countByStatus(OrderStatus status);

    /** Whether the customer has received this product, so may review it. */
    @Query("""
            select count(o) > 0 from Order o join o.items i
            where o.customer.id = :customerId and o.status = com.shop.model.OrderStatus.DELIVERED and i.productId = :productId
            """)
    boolean hasReceived(Long customerId, Long productId);

    /** Locks the order while its status changes, so it cannot be cancelled twice at once. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from Order o where o.id = :id")
    Optional<Order> findLocked(Long id);
}
