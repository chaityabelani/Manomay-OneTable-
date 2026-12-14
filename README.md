# Manomay — One Table, Every Kitchen.

Multi-vendor QR food-park ordering platform built from `MANOMAY_Blueprint.pdf` using Next.js 16 App Router, TypeScript, Tailwind CSS v3, Zustand, Gemini 2.5 Flash, and **Supabase PostgreSQL**.

## Key Implemented Capabilities
- **Bazaar Broadsheet & KOT Design System**: Warm Limestone (`#F6F3EC`), Chalk Surface (`#FCFBF7`), Cast Iron Ink (`#1C1917`), Tandoor Terracotta (`#C84B31`), Cardamom Sage (`#2D5A43`), Turmeric Ochre (`#C98A1C`), Fraunces + IBM Plex Sans/Mono, hard-offset stamp physics, perforated ticket dividers, and FSSAI `DietMark` badges.
- **Table Context Binding & HMAC QR Sessions**: `GET /menu?table=X` or HMAC-signed QR tokens (`src/lib/table-session.ts`) with Shared Table Tab support (`/api/table-tab`).
- **Cross-Shop Cart & Atomic Split Kitchen Dispatch**: Persisted Zustand store (`src/store/useCartStore.ts`) + `createOrder()` server action splitting into a parent `OrderGroup` receipt (`#MNM-XXX`) and autonomous per-stall `Order` KOTs with **PrepSync** staggered fire timing.
- **Intent & Dietary Search**: `searchFoodCourt()` supports queries like `"spicy veg under ₹150"`, `"jain chaat"`, or `"quick under 8m"` alongside FSSAI Veg/Non-Veg filters.
- **Vendor KDS, 86'd Kill-Switches & Settlement Export**: `/vendor` with real-time SSE updates (`/api/events/stream`), rush-hour ETA throttling, and SheetJS `.xlsx` export (`/api/vendor/export`).
- **AI Menu Board Enricher ("Verify & Stamp")**: `/vendor/scan` calling Gemini 2.5 Flash (`/api/scan-menu`) with a human-in-the-loop verification table before publishing.
- **TV Queue Token Board & Park Admin**: `/park/park-indiranagar-01/board` and `/admin` with signed QR generator.

## Deploying to Vercel + Supabase
1. Push this repository to GitHub and import it into **Vercel**.
2. Set **`DATABASE_URL`** to your Supabase PostgreSQL connection string (tables and initial food-park seed rows are auto-created on first request, or you can run `supabase/schema.sql` in the Supabase SQL Editor).
3. Set **`GEMINI_API_KEY`** for live Gemini 2.5 Flash menu-board photo extraction.
4. Optionally set **`TABLE_QR_SECRET`**, **`JWT_SECRET`**, and **`RAZORPAY_WEBHOOK_SECRET`**.
