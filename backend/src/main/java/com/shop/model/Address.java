package com.shop.model;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Delivery address. The phone and PIN code rules are for India; change them here if you sell elsewhere. */
@Embeddable
public record Address(
        @Column(name = "ship_name", nullable = false, length = 100)
        @NotBlank(message = "Enter the name of the person receiving the order") @Size(max = 100) String fullName,

        @Column(name = "ship_phone", nullable = false, length = 10)
        @NotBlank(message = "Enter a 10-digit mobile number")
        @Pattern(regexp = "^[6-9]\\d{9}$", message = "Enter a 10-digit mobile number") String phone,

        @Column(name = "ship_line", nullable = false, length = 300)
        @NotBlank(message = "Enter the house number and street") @Size(max = 300) String line,

        @Column(name = "ship_city", nullable = false, length = 100)
        @NotBlank(message = "Enter a city") @Size(max = 100) String city,

        @Column(name = "ship_state", nullable = false, length = 100)
        @NotBlank(message = "Choose a state")
        @Pattern(regexp = IndianStates.NAME_PATTERN, message = "Choose a state from the list") String state,

        @Column(name = "ship_pincode", nullable = false, length = 6)
        @NotBlank(message = "Enter a 6-digit PIN code")
        @Pattern(regexp = "^[1-9]\\d{5}$", message = "Enter a 6-digit PIN code") String pincode) {
}
