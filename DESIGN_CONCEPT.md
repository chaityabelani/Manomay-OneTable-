# Manomay Design Concept: Bazaar Broadsheet & KOT

## Design Thesis
Manomay rejects generic dark-glass SaaS templates (`slate-950`, glowing gradient orbs, `backdrop-blur-xl`, soft `shadow-lg`). Designed for sunlit Indian food courts and outdoor food parks, the interface adopts **sunlight-readable Indian food-hall craft**:

- **Warm Limestone (`#F6F3EC`)**: Daylight paper canvas that cuts outdoor glare.
- **Chalk Surface (`#FCFBF7`)**: Elevated kitchen slips, order cards, and receipt sheets.
- **Cast Iron Ink (`#1C1917`)**: Primary typography, `1px` architectural rules, and hard-offset stamp shadows.
- **Tandoor Terracotta (`#C84B31`)**: Primary CTAs, urgent KDS states, and FSSAI Non-Veg mark.
- **Cardamom Sage (`#2D5A43`)**: Ready states, verified table tokens, and FSSAI Veg mark.
- **Turmeric Ochre (`#C98A1C`)**: Issue tags, PrepSync hold notices, and preparing badges.

## Typography
- **Display Serif**: `Fraunces` (soft optical expression) for broadsheet mastheads, stall banners, and dish titles.
- **UI Sans**: `IBM Plex Sans` (400 / 500 / 600) for compact, crisp descriptions on 6-inch mobile screens.
- **Data Mono**: `IBM Plex Mono` (`tabular-nums`) exclusively for currency math (`₹140`), table codes (`TBL-08`), prep timers (`EST 09M`), and KOT IDs (`#MNM-409`).

## Tactile Affordance & Geometry
- **Crisp 4px Geometry**: Standardized `rounded-[4px]` across buttons, cards, and inputs.
- **Zero Soft Drop Shadows**: Resting `1px solid #D6CFC2` borders sharpen to `#1C1917` on hover/focus.
- **Hard-Offset Stamp Physics**: Primary actions carry `box-shadow: 2px 2px 0 #1C1917` and depress (`translate(2px, 2px)`, shadow removed) in `75ms` on `:active`.
- **Perforated Ticket Separators**: Multi-stall carts and split receipts divide vendor sub-orders with `1px dashed #9C9488` tear lines.
- **FSSAI Dietary Badges**: Authentic square dietary marks (`DietMark`) instead of emojis.
