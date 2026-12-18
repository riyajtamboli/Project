package com.shop.repo;

import com.shop.model.SavedAddress;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SavedAddressRepository extends JpaRepository<SavedAddress, Long> {
    List<SavedAddress> findByUserIdOrderByIdDesc(Long userId);
    Optional<SavedAddress> findByIdAndUserId(Long id, Long userId);

    void deleteByUserId(Long userId);
}
