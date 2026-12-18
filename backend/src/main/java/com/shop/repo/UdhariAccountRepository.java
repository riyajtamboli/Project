package com.shop.repo;

import com.shop.model.UdhariAccount;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface UdhariAccountRepository extends JpaRepository<UdhariAccount, Long> {

    /** Each person with what they owe now, the day of their last entry, and how many entries they have. */
    @Query("""
            select a.id, a.name, a.phone, a.note,
                   coalesce(sum(case when e.gave = true then e.amount else -e.amount end), 0), max(e.day), count(e)
            from UdhariAccount a left join UdhariEntry e on e.account = a
            group by a.id, a.name, a.phone, a.note""")
    List<Object[]> summaries();
}
