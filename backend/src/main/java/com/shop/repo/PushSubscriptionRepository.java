package com.shop.repo;

import com.shop.model.PushSubscription;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

public interface PushSubscriptionRepository extends JpaRepository<PushSubscription, Long> {
    List<PushSubscription> findByUserIdOrderByIdDesc(Long userId);

    Optional<PushSubscription> findByEndpoint(String endpoint);

    @Transactional
    @Modifying
    @Query("delete from PushSubscription s where s.endpoint = ?1")
    int deleteByEndpoint(String endpoint);

    @Transactional
    @Modifying
    @Query("delete from PushSubscription s where s.endpoint = ?1 and s.userId = ?2")
    int deleteByEndpointAndUserId(String endpoint, Long userId);

    @Transactional
    @Modifying
    @Query("delete from PushSubscription s where s.userId = ?1")
    int deleteByUserId(Long userId);
}
