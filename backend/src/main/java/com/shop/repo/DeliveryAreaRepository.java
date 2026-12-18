package com.shop.repo;

import com.shop.model.DeliveryArea;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DeliveryAreaRepository extends JpaRepository<DeliveryArea, Long> {
    boolean existsByCode(String code);
}
