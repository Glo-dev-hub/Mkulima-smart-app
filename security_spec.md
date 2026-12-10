# Security Specification — Mkulima Smart

## 1. Data Invariants
1. **Privilege & Role Integrity**: No user may create or mutate a `users/{userId}` document with `role == 'admin'` or create `/admins/{uid}` unless already verified as an administrator (`isAdmin()`).
2. **PII Isolation**: `users/{userId}`, `farmerProfiles/{userId}`, and `buyerProfiles/{userId}` contain PII (`email`, `phone`) and are readable only by the document owner (`request.auth.uid == userId`) or an administrator.
3. **Produce Ownership**: Only the listing's owner (`sellerId == request.auth.uid`) or an administrator can edit or delete a produce listing in `products/{productId}`. A farmer cannot change `sellerId` or inject shadow fields.
4. **Enquiry Privacy**: Purchase enquiries in `enquiries/{enquiryId}` contain buyer contact info and are readable/listable only by the buyer (`buyerId == request.auth.uid`), the receiving farmer (`sellerId == request.auth.uid`), or an administrator.
5. **Consultation Privacy & State Flow**: Consultations in `consultations/{consultationId}` are readable/listable only by the submitting farmer (`farmerId == request.auth.uid`), the assigned verified expert (`assignedExpertId == request.auth.uid`), or an administrator. Responses in `consultationResponses` enforce parent `consultations/{consultationId}` existence and participant membership. Once a consultation reaches `Closed`, only an administrator can reopen or modify it.
6. **Market Price & Announcement Authority**: Only administrators can create, verify, update, or delete `marketPrices` and `announcements`.
7. **Expert Verification**: An applicant may register an `expertProfiles/{uid}` document only with `verified == false`; only administrators may set `verified: true`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Admin Escalation on Signup**: `POST /users/{uid}` with `{ role: 'admin', status: 'active' }` by a regular user -> **DENIED**.
2. **Role Tampering on Profile Update**: `PATCH /users/{uid}` changing `role` from `'farmer'` to `'admin'` -> **DENIED**.
3. **Shadow Field Injection on Product**: `POST /products/{id}` adding `{ isFeatured: true, verified: true }` -> **DENIED** (`hasOnly` rejects unknown keys).
4. **Seller Spoofing on Product**: `POST /products/{id}` with `sellerId: 'other-farmer-uid'` -> **DENIED** (`sellerId == request.auth.uid`).
5. **Cross-User Product Mutation**: Farmer B attempting `PATCH /products/{farmerAProduct}` to mark it `sold` -> **DENIED**.
6. **PII Scraping on Users**: Authenticated Buyer calling `list /users` or `get /users/{farmerId}` -> **DENIED**.
7. **Unverified Expert Self-Verification**: User creating `expertProfiles/{uid}` with `{ verified: true }` -> **DENIED**.
8. **Fake Market Price Fabrication**: Non-admin user creating `marketPrices/{id}` with `{ verified: true, priceKsh: 100 }` -> **DENIED**.
9. **Unauthorized Enquiry Read**: Third-party user calling `get /enquiries/{id}` where they are neither `buyerId` nor `sellerId` -> **DENIED**.
10. **Closed Consultation Tampering**: Farmer or expert attempting to post/edit a `Closed` consultation -> **DENIED**.
11. **Oversized Array / ID Poisoning**: Creating a product with `imageUrls` length > 5 or a doc ID > 128 chars (`'a'.repeat(200)`) -> **DENIED**.
12. **Client Timestamp Forgery**: Creating a listing with a backdated `createdAt` instead of `serverTimestamp()` (`request.time`) -> **DENIED**.
