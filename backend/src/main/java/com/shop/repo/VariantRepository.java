package com.shop.repo;

import com.shop.model.Variant;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface VariantRepository extends JpaRepository<Variant, Long> {

    @Query("select v from Variant v join fetch v.product p where v.id = :id and p.id = :productId and p.active = true")
    Optional<Variant> findSold(Long id, Long productId);

    /** Like ProductRepository.takeStock: checks and reduces in one step. Returns 0 if short. */
    @Modifying
    @Query("update Variant v set v.stock = v.stock - :quantity where v.id = :id and v.stock >= :quantity")
    int takeStock(Long id, int quantity);

    @Modifying
    @Query("update Variant v set v.stock = v.stock + :quantity where v.id = :id")
    int returnStock(Long id, int quantity);
}
