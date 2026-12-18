package com.shop.repo;

import com.shop.model.UdhariEntry;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface UdhariEntryRepository extends JpaRepository<UdhariEntry, Long> {
    List<UdhariEntry> findByAccountIdOrderByDayDescIdDesc(Long accountId);

    Optional<UdhariEntry> findByIdAndAccountId(Long id, Long accountId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("delete from UdhariEntry e where e.account.id = :accountId")
    void deleteByAccountId(Long accountId);
}
