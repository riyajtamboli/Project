package com.shop.repo;

import com.shop.model.Review;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ReviewRepository extends JpaRepository<Review, Long> {
    Page<Review> findByProductId(Long productId, Pageable page);

    Optional<Review> findByProductIdAndUserId(Long productId, Long userId);

    List<Review> findByUserId(Long userId);

    /** [rating, how many] for each rating a product has. */
    @Query("select r.rating, count(r) from Review r where r.productId = :productId group by r.rating")
    List<Object[]> countByRating(Long productId);
}
