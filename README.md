# Riyaz General stores

An online shop: React website, Java (Spring Boot) server.

## Start it

Needs Java JDK 17+ and Node.js 20+. Run `start.cmd`, then open http://localhost:8080.

Sign in as the shop owner with `admin@shop.local`. The password is created on the first start and saved in
`backend/data/admin-password.txt`. Change it on the Account page, then delete that file.

## Make it yours

| What | Where |
| --- | --- |
| Shop name, currency, delivery fee, free-delivery limit | `backend/src/main/resources/application.yml`, then restart |
| Products, prices, stock, photos | Sign in as the owner, then Manage shop > Products |
| Colours | `frontend/src/theme.js` |
| Phone and PIN code rules (set up for India) | `Address.java` and `AddressFields.jsx` |
| Sign-up and sign-in by text code (MSG91), Google and Facebook sign-in, UPI and card payments (Razorpay), GST invoices | `application.yml`, under "Optional features". Each is off until filled in |

The eight sample products can be edited or hidden in Manage shop.

## Change the code

`start.cmd -Dev` also opens http://localhost:5173, which updates as you save frontend files.

- `frontend/src/pages`: one file per page, built with [Mantine](https://mantine.dev) components
- `backend/src/main/java/com/shop/web`: the API
- `backend/src/main/java/com/shop/service/OrderService.java`: ordering, stock and cancelling

Run the server tests from `backend` with `.\mvnw.cmd test` (`JAVA_HOME` must point to JDK 17 or newer).

## Data

Everything is in `backend/data`: the database, uploaded photos and the sign-in key. Back up this folder, and
keep it private.

To use MySQL instead of the built-in database, in PowerShell:

    $env:SPRING_PROFILES_ACTIVE = 'mysql'
    $env:DB_PASSWORD = 'your MySQL password'
    .\start.cmd

It starts empty; data is not copied across.

## Before going live

- Host it behind HTTPS.
- Limit repeated sign-in attempts (for example at the proxy or host).
- Add order emails and password reset. Neither exists yet.
- Text messages go through MSG91, which needs DLT registration in India.
- Publish your privacy, returns and contact pages.
