# Dynamic Specialty-Store (ASP.NET Core 8 + PostgreSQL + React/Vite/Tailwind)

Everything business-specific is **data, not code**: categories, products and their variants (250g, 1kg, Jar, Box, Piece…),
homepage banners, homepage product rows, payment/delivery settings, announcement text. Manage it all at `/admin`.

## Run locally
```bash
# 1. PostgreSQL (or use your own; edit ConnectionStrings:Default)
docker compose up -d

# 2. API  -> http://localhost:5080   (creates tables + demo data on first start)
cd backend/ShopApi && dotnet run

# 3. Storefront -> http://localhost:5173   (admin: /admin)
cd frontend && cp .env.example .env && npm install && npm run dev
```
Default admin: **admin / Admin@12345** (change via `Admin__Username` / `Admin__Password` *before first run*).

## Configuration (env vars — works for a custom .com deployment)
| Where | Variable | Example |
|---|---|---|
| API | `ConnectionStrings__Default` | `Host=…;Database=shopdb;Username=…;Password=…` |
| API | `AllowedOrigins` | `https://yourshop.com,https://www.yourshop.com` |
| API | `Jwt__Key` | random string, 32+ chars (**must change in production**) |
| API | `Admin__Username`, `Admin__Password` | initial admin account |
| Frontend (build time) | `VITE_API_BASE_URL` | `https://api.yourshop.com` |

Deploy notes: `npm run build` → serve `frontend/dist` as a static site with an SPA fallback to `index.html`.
Uploaded images are saved in `backend/ShopApi/wwwroot/uploads` — mount a persistent volume there.

## WhatsApp alerts for new orders
Uses Meta's WhatsApp Cloud API. It stays off until the first three values are set (use environment variables; do not commit the token).

1. In Meta for Developers create an app, add WhatsApp, and get a permanent access token and the Phone Number ID.
2. In WhatsApp Manager create a **Utility** template named `new_order` (language `en`) and wait for approval. Body:
   `New order {{1}} from {{2}} ({{3}}). Items: {{4}}. Total: {{5}} Tk. Payment: {{6}}. Please check the admin panel.`
3. Set `WhatsApp__Token`, `WhatsApp__PhoneNumberId`, `WhatsApp__To` (country code, digits only, e.g. `8801XXXXXXXXX`; comma separated for several) and restart the API.

Failures are logged as warnings and never block an order.

## Email (order updates and password reset)
Customers who give an email are told when an order is placed, when bKash payment is approved, and when it is delivered.
Set `Smtp__Host`, `Smtp__Port`, `Smtp__Username`, `Smtp__Password`, optionally `Smtp__From`, and `FrontendUrl`, then restart the API.
Without SMTP, emails are only written to the API log (localhost only).

## Android app (Play Store)
The app is the storefront wrapped with Capacitor (`frontend/android`). It needs the API live on HTTPS.

1. Install Android Studio (includes the Android SDK).
2. `cd frontend`, copy `.env.app.example` to `.env.app`, set your live API address.
3. Add `https://localhost` to the live server's `AllowedOrigins` (that is the app's origin).
4. `npm install && npm run app:sync && npm run app:open`
5. In Android Studio: run on a phone to test, then Build > Generate Signed App Bundle (`.aab`). Back up the signing key; never commit it.

Change `appId` (`com.khejurbazar.app`) before adding the first release: it cannot change after publishing.
After any website change, run `npm run app:sync` and release a new version (raise `versionCode` in `android/app/build.gradle`).

## Structure
```
backend/ShopApi
  Entities/    Category, Product, ProductVariant, Banner, HomeSection, StoreSetting, Order, OrderItem, PaymentTransaction, AdminUser
  Data/        AppDbContext (incl. filtered unique TrxID index), Seeder (demo data)
  Interfaces/  IPaymentProcessor
  Services/    OrderService, ManualBkashProcessor, CodProcessor, TokenService
  Controllers/ StoreController (public) · Admin/* (JWT)
  DTOs/
frontend/src   pages/ (storefront) · admin/ · components/ · lib/
```

## Key behaviours
- **Prices/totals are computed on the server** from the variant in the DB; the client's numbers are never trusted.
- **Duplicate TrxID protection:** PostgreSQL partial unique index on `PaymentTransactions.TransactionId`
  `WHERE TransactionId IS NOT NULL AND Status <> 'Rejected'`, plus a friendly pre-check. Rejecting a TrxID frees it.
- **Payments are pluggable:** `OrderService` picks the `IPaymentProcessor` whose `Method` matches the request.
  To add the official bKash PGW: implement `IPaymentProcessor` (`Method => "bkash-pgw"`) and register it in `Program.cs`.
- **bKash flow:** order → `PaymentStatus=VerificationPending` → admin *Approve* (→ `Paid` + order `Confirmed`) or *Reject*
  (customer can re-submit from `/track-order`). COD orders become `Paid` when marked *Delivered*.
- **Stock** is decremented when an order is placed and restored on cancellation.
- Order numbers look like `ORD-2026-1001`.

## Notes / next steps
- The schema is created with `EnsureCreated` for simplicity. For production schema evolution, switch to EF migrations
  (`dotnet ef migrations add Init` and replace `EnsureCreatedAsync` with `MigrateAsync` in `Seeder`).
- Demo products have no images — upload them in Admin → Products (placeholders are shown until then).
- Not yet runtime-tested against a live PostgreSQL in this environment (both projects compile/build cleanly).
