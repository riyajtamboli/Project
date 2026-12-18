package com.shop.repo;

import com.shop.model.Product;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface ProductRepository extends JpaRepository<Product, Long> {

    @Query("""
            select p from Product p
            where p.active = true
              and (:category = '' or p.category = :category)
              and (lower(p.name) like :pattern or lower(p.description) like :pattern)
            """)
    Page<Product> search(String category, String pattern, Pageable page);

    Optional<Product> findByIdAndActiveTrue(Long id);

    List<Product> findByActiveTrueAndStockLessThanEqualOrderByStockAscNameAsc(int stock);

    List<Product> findByIdInAndActiveTrue(List<Long> ids);

    @Query("select distinct p.category from Product p where p.active = true order by p.category")
    List<String> categories();

    /** Checks and reduces stock in one step, so two buyers can never both get the last item. Returns 0 if short. */
    @Modifying
    @Query("""
            update Product p set p.stock = p.stock - :quantity, p.version = p.version + 1
            where p.id = :id and p.active = true and p.stock >= :quantity
            """)
    int takeStock(Long id, int quantity);

    @Modifying
    @Query("update Product p set p.stock = p.stock + :quantity, p.version = p.version + 1 where p.id = :id")
    void returnStock(Long id, int quantity);
}
