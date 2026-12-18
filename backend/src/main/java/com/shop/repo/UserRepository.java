package com.shop.repo;

import com.shop.model.Role;
import com.shop.model.User;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);
    boolean existsByEmail(String email);

    boolean existsByPhone(String phone);
    Optional<User> findByPhone(String phone);
    Optional<User> findByGoogleId(String googleId);
    Optional<User> findByFacebookId(String facebookId);
    boolean existsByRole(Role role);

    /** A customer with what they have bought: orders not cancelled and not waiting for payment. */
    interface CustomerRow {
        Long getId();
        String getName();
        String getEmail();
        String getPhone();
        Long getOrders();
        java.math.BigDecimal getSpent();
        java.time.Instant getFirstOrder();
        java.time.Instant getLastOrder();
    }

    @org.springframework.data.jpa.repository.Query(value = """
            select u.id as id, u.name as name, u.email as email, u.phone as phone, count(o.id) as orders,
                   coalesce(sum(o.subtotal - coalesce(o.discount, 0) - coalesce(o.pointsUsed, 0) + o.deliveryFee), 0) as spent,
                   min(o.placedAt) as firstOrder, max(o.placedAt) as lastOrder
            from User u left join Order o on o.customer = u and o.status in (
                com.shop.model.OrderStatus.PLACED, com.shop.model.OrderStatus.SHIPPED, com.shop.model.OrderStatus.DELIVERED)
            where u.role = com.shop.model.Role.CUSTOMER and u.deletedAt is null
              and (:pattern = '' or lower(u.name) like :pattern or lower(coalesce(u.email, '')) like :pattern or coalesce(u.phone, '') like :pattern)
            group by u.id, u.name, u.email, u.phone
            order by coalesce(sum(o.subtotal - coalesce(o.discount, 0) - coalesce(o.pointsUsed, 0) + o.deliveryFee), 0) desc, max(o.placedAt) desc, u.id desc
            """, countQuery = """
            select count(u) from User u
            where u.role = com.shop.model.Role.CUSTOMER and u.deletedAt is null
              and (:pattern = '' or lower(u.name) like :pattern or lower(coalesce(u.email, '')) like :pattern or coalesce(u.phone, '') like :pattern)
            """)
    org.springframework.data.domain.Page<CustomerRow> customers(String pattern, org.springframework.data.domain.Pageable page);

    /** Spends points only if there are enough, in one step. Returns 0 if not. */
    @org.springframework.data.jpa.repository.Modifying
    @Query("update User u set u.points = u.points - :points where u.id = :id and u.points >= :points")
    int takePoints(Long id, int points);

    @org.springframework.data.jpa.repository.Modifying
    @Query("update User u set u.points = u.points + :points where u.id = :id")
    int addPoints(Long id, int points);

    /** Points customers hold and could still spend: [customers with points, total points]. */
    @Query("select count(u), coalesce(sum(u.points), 0) from User u where u.points > 0 and u.deletedAt is null")
    List<Object[]> pointsHeld();

    @Query("select u.points from User u where u.id = :id")
    Integer pointsOf(Long id);
}
