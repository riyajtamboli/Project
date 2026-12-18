package com.shop.repo;

import com.shop.model.PointsEntry;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PointsEntryRepository extends JpaRepository<PointsEntry, Long> {
    List<PointsEntry> findTop50ByUserIdOrderByIdDesc(Long userId);

    void deleteByUserId(Long userId);
}
