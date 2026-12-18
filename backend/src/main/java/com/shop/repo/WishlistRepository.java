package com.shop.repo;

import com.shop.model.Product;
import com.shop.model.WishlistItem;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface WishlistRepository extends JpaRepository<WishlistItem, Long> {
    @Query("""
            select p from Product p, WishlistItem w
            where w.userId = :userId and w.productId = p.id and p.active = true
            order by w.id desc
            """)
    List<Product> productsOf(Long userId);

    boolean existsByUserIdAndProductId(Long userId, Long productId);
    void deleteByUserIdAndProductId(Long userId, Long productId);

    void deleteByUserId(Long userId);
}
