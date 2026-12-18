package com.shop.web;

import com.shop.model.Role;
import com.shop.model.User;
import com.shop.repo.UserRepository;
import java.util.Locale;
import java.util.Optional;
import java.util.function.BiConsumer;
import java.util.function.Function;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/**
 * Finds or makes the account for someone who proved who they are with Google or Facebook. An account whose email
 * was confirmed the same way is joined; anyone new gets a customer account with no password.
 */
@Component
class SocialAccounts {

    enum Provider {
        GOOGLE(UserRepository::findByGoogleId, User::setGoogleId),
        FACEBOOK(UserRepository::findByFacebookId, User::setFacebookId);

        final java.util.function.BiFunction<UserRepository, String, Optional<User>> find;
        final BiConsumer<User, String> link;

        Provider(java.util.function.BiFunction<UserRepository, String, Optional<User>> find, BiConsumer<User, String> link) {
            this.find = find;
            this.link = link;
        }
    }

    private final UserRepository users;

    SocialAccounts(UserRepository users) {
        this.users = users;
    }

    /** Call inside a transaction. email must be one the provider has confirmed. */
    User signIn(Provider provider, String id, String email, String name) {
        String address = email.trim().toLowerCase(Locale.ROOT);
        User user = provider.find.apply(users, id).orElse(null);
        if (user == null) {
            // Join an account with this email only if its email was itself confirmed by Google or Facebook.
            // Anyone can type any email when signing up, so otherwise they could be waiting in someone else's account.
            User sameEmail = users.findByEmail(address).orElse(null);
            if (sameEmail != null && !sameEmail.isEmailVerified()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "An account already uses this email. Sign in with its password or mobile number.");
            }
            user = sameEmail;
        }
        if (user == null) {
            String shown = name == null || name.isBlank() ? address.substring(0, address.indexOf('@')) : name.trim();
            user = new User(shown.length() > 100 ? shown.substring(0, 100) : shown, address, User.NO_PASSWORD, Role.CUSTOMER);
        }
        if (user.getRole() != Role.CUSTOMER) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The shop owner's account signs in with its password.");
        }
        provider.link.accept(user, id);
        if (address.equals(user.getEmail())) user.setEmailVerified(true);
        try {
            return users.saveAndFlush(user);
        } catch (DataIntegrityViolationException e) { // the same person signing in twice at the same moment
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Try signing in again.");
        }
    }
}
