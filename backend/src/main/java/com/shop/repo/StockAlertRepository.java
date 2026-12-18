package com.shop.repo;

import com.shop.model.StockAlert;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StockAlertRepository extends JpaRepository<StockAlert, Long> {
    List<StockAlert> findByProductId(Long productId);

    List<StockAlert> findByUserId(Long userId);

    boolean existsByProductIdAndUserId(Long productId, Long userId);

    long deleteByProductIdAndUserId(Long productId, Long userId);

    long deleteByUserId(Long userId);
}
