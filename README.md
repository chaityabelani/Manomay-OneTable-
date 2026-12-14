# Manomay — One Table, Every Kitchen.

Multi-vendor QR food-park ordering platform built from `MANOMAY_Blueprint.pdf`.

## Key Implemented Capabilities
- **Bazaar Broadsheet & KOT Design System**: Warm Limestone (`#F6F3EC`), Chalk Surface (`#FCFBF7`), Cast Iron Ink (`#1C1917`), Tandoor Terracotta (`#C84B31`), Cardamom Sage (`#2D5A43`), Turmeric Ochre (`#C98A1C`), Fraunces + IBM Plex Sans/Mono, hard-offset stamp physics, perforated ticket dividers, and FSSAI `DietMark` badges.
- **Table Context Binding & HMAC QR Sessions**: `GET /menu?table=X` or HMAC-signed QR tokens (`src/lib/table-session.ts`) with Shared Table Tab support (`/api/table-tab`).
- **Cross-Shop Cart & Atomic Split Kitchen Dispatch**: Persisted Zustand store (`src/store/useCartStore.ts`) + `createOrder()` server action splitting into a parent `OrderGroup` receipt (`#MNM-XXX`) and autonomous per-stall `Order` KOTs with **PrepSync** staggered fire timing.
- **Intent & Dietary Search**: `searchFoodCourt()` supports queries like `"spicy veg under ₹150"`, `"jain chaat"`, or `"quick under 8m"` alongside FSSAI Veg/Non-Veg filters.
- **Vendor KDS, 86'd Kill-Switches & Settlement Export**: `/vendor` with real-time SSE updates (`/api/events/stream`), rush-hour ETA throttling, and SheetJS `.xlsx` export (`/api/vendor/export`).
- **AI Menu Board Enricher ("Verify & Stamp")**: `/vendor/scan` calling Gemini 2.5 Flash (`/api/scan-menu`) with a human-in-the-loop verification table before publishing.
- **TV Queue Token Board & Park Admin**: `/park/park-indiranagar-01/board` and `/admin` with signed QR generator.

## Deploying to Vercel
1. Push this repository to GitHub/GitLab/Bitbucket and import it in **Vercel**.
2. Framework Preset is **Next.js** (Node.js 20.9+ / 22.x).
3. Optional Environment Variables (the app also runs cleanly in zero-config Demo Park mode if unset):
   - `MONGODB_URI` — MongoDB Atlas connection string for persistent `FoodPark`, `Shop`, `Product`, `OrderGroup`, `Order`, `TableSession`, and `Notification` collections.
   - `GEMINI_API_KEY` — Google Gemini API key for live Gemini 2.5 Flash menu-board photo extraction.
   - `TABLE_QR_SECRET` & `JWT_SECRET` — Strong random secrets for production QR/session signing.
   - `RAZORPAY_WEBHOOK_SECRET` — Razorpay webhook signature verification on `/api/webhooks/razorpay`.
