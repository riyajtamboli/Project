package com.shop.web;

import com.shop.model.UdhariAccount;
import com.shop.model.UdhariEntry;
import com.shop.repo.UdhariAccountRepository;
import com.shop.repo.UdhariEntryRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * The udhari (credit) book for the counter: who took goods on credit, who paid back, and who still owes what.
 * Only the owner can reach it (SecurityConfig guards /api/admin).
 */
@RestController
@RequestMapping("/api/admin/udhari")
class UdhariController {
    private static final ZoneId INDIA = ZoneId.of("Asia/Kolkata");

    record PersonRequest(@NotBlank @Size(max = 100) String name, @Size(max = 20) String phone, @Size(max = 200) String note) {}

    record EntryRequest(@NotNull Boolean gave,
                        @NotNull @DecimalMin("0.01") @DecimalMax("1000000") @Digits(integer = 7, fraction = 2) BigDecimal amount,
                        @Size(max = 200) String note, LocalDate day) {}

    record Person(Long id, String name, String phone, String note, BigDecimal balance, LocalDate lastDay, long entries) {}

    record Entry(Long id, boolean gave, BigDecimal amount, String note, LocalDate day, BigDecimal balanceAfter) {}

    record Book(Person person, List<Entry> entries) {}

    private final UdhariAccountRepository accounts;
    private final UdhariEntryRepository entries;

    UdhariController(UdhariAccountRepository accounts, UdhariEntryRepository entries) {
        this.accounts = accounts;
        this.entries = entries;
    }

    /** Everyone, those who owe the most first. */
    @GetMapping
    @Transactional(readOnly = true)
    public List<Person> people() {
        return accounts.summaries().stream()
                .map(r -> new Person((Long) r[0], (String) r[1], (String) r[2], (String) r[3], money(r[4]), (LocalDate) r[5],
                        ((Number) r[6]).longValue()))
                .sorted(Comparator.comparing(Person::balance).reversed().thenComparing(Person::name, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Book add(@Valid @RequestBody PersonRequest r) {
        UdhariAccount a = accounts.save(new UdhariAccount(r.name().strip(), phone(r.phone()), blankToNull(r.note())));
        return book(a.getId());
    }

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public Book book(@PathVariable Long id) {
        UdhariAccount a = find(id);
        // Oldest first to work out the balance after each line, then newest first to show.
        List<UdhariEntry> list = new ArrayList<>(entries.findByAccountIdOrderByDayDescIdDesc(id));
        Collections.reverse(list);
        BigDecimal balance = BigDecimal.ZERO;
        List<Entry> shown = new ArrayList<>();
        for (UdhariEntry e : list) {
            balance = e.isGave() ? balance.add(e.getAmount()) : balance.subtract(e.getAmount());
            shown.add(new Entry(e.getId(), e.isGave(), e.getAmount(), e.getNote(), e.getDay(), balance));
        }
        Collections.reverse(shown);
        LocalDate last = list.isEmpty() ? null : list.stream().map(UdhariEntry::getDay).max(Comparator.naturalOrder()).orElse(null);
        return new Book(new Person(a.getId(), a.getName(), a.getPhone(), a.getNote(), money(balance), last, list.size()), shown);
    }

    @PutMapping("/{id}")
    @Transactional
    public Book change(@PathVariable Long id, @Valid @RequestBody PersonRequest r) {
        find(id).set(r.name().strip(), phone(r.phone()), blankToNull(r.note()));
        return book(id);
    }

    /** Someone who still owes is removed only when the owner confirms it (evenIfOwing), so no debt disappears by mistake. */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void remove(@PathVariable Long id, @RequestParam(defaultValue = "false") boolean evenIfOwing) {
        Book b = book(id);
        if (b.person().balance().signum() != 0 && !evenIfOwing) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    b.person().name() + " still has ₹" + b.person().balance().toPlainString() + " in the book. Write down the payment first.");
        }
        entries.deleteByAccountId(id);
        accounts.deleteById(id);
    }

    @PostMapping("/{id}/entries")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Book write(@PathVariable Long id, @Valid @RequestBody EntryRequest r) {
        UdhariAccount a = find(id);
        LocalDate today = LocalDate.now(INDIA);
        LocalDate day = r.day() == null ? today : r.day();
        if (day.isAfter(today)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That day hasn't come yet. Choose today or an earlier day.");
        if (day.isBefore(today.minusYears(5))) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a day in the last 5 years.");
        entries.save(new UdhariEntry(a, r.gave(), r.amount(), blankToNull(r.note()), day));
        return book(id);
    }

    /** For a line written by mistake. */
    @DeleteMapping("/{id}/entries/{entryId}")
    @Transactional
    public Book erase(@PathVariable Long id, @PathVariable Long entryId) {
        UdhariEntry e = entries.findByIdAndAccountId(entryId, id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "That line isn't in this book."));
        entries.delete(e);
        entries.flush();
        return book(id);
    }

    private UdhariAccount find(Long id) {
        return accounts.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Not in the udhari book."));
    }

    /** Accepts 98765 43210, +91 98765 43210 or 098765 43210; keeps the 10 digits. */
    static String phone(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String digits = raw.replaceAll("\\D", "");
        if (digits.length() == 12 && digits.startsWith("91")) digits = digits.substring(2);
        if (digits.length() == 11 && digits.startsWith("0")) digits = digits.substring(1);
        if (!digits.matches("[6-9]\\d{9}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Write a 10-digit mobile number, or leave it empty.");
        }
        return digits;
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.strip();
    }

    private static BigDecimal money(Object o) {
        BigDecimal b = o instanceof BigDecimal d ? d : new BigDecimal(String.valueOf(o));
        return b.setScale(2, java.math.RoundingMode.HALF_UP);
    }
}
