# Changes — Whistlewood added as a property (26 Nov 2026)

On top of CHANGES-application-checklist.md. SEED_VERSION 15 → 16 (preview data upgraded in place: the property and its units are added).

## Source
- Site plan: `Whistlewood_Final_SDP_15Sept26.dwg` (AutoCAD 2018 format, drawn in millimetres). The model space holds the plan twice,
  side by side; the lots are identical in both, and the left copy was used.
- Lots: the drawing has no closed lot shapes — the lots are the cells between the block outlines (layer `@Block (1B)`) and the
  dividing lines (layer `@Resultant (1B)`). They were rebuilt from that linework: 673 cells, each containing exactly one lot number
  (layer `$LOTNO`) and one lot area (layer `lot-area`); every rebuilt shape is within 0.4 sqm of its labelled area. Blocks come from
  the block outlines and their `BLOCK n` labels: 19 blocks.
- Open spaces, community facility, MRF, STP, creek: the remaining cells, named from the drawing's call-outs by area.
- Not carried over: the house footprints (their positions could not be read from the file) and the north arrow's exact bearing
  (shown pointing up, as drawn).

## Price list
- "WHISTLEWOOD" sheet of `Project Pricelist - For App_1.xlsx`: 673 rows, one for every lot on the drawing (same block and lot number).
- **HausTalk's decision (27 Nov 2026): follow the price list.** Every unit takes its lot area, unit type, lot price, house-and-lot
  total and sales status from its row: 673 units priced, 64 Open for Sale. The contract price the app suggests stays the sheet's
  TOTAL H&L (decided the same day; not TOTAL CONTRACT PRICE).
- The sheet gives each lot a standard area (70 sqm Single Attached, 50 sqm Townhouse); on 126 lots the drawing labels a different
  one — corner and end lots, and most of Block 8, where the sheet's townhouse lots (2–23) are drawn as 70-sqm lots and the
  drawing's 50-sqm lots are numbered 24–41. The drawing's area is kept on the unit as `planArea`, and the unit's page says
  "The site plan drawing labels this lot NN sqm". The lot shapes on the plan are the drawing's.
- The first version (26 Nov) held 124 of those units with no price. Units already saved that way are brought to the price list by
  Setup → Properties → Apply price list → Whistlewood (it now also writes lot area, unit type and `planArea` for this property);
  preview data is upgraded on load (SEED_VERSION 17).

## App
- `window.HT_GEO.whistlewood` in src/30-geometry.js.html (~100 KB); `WSW_PRICE` in src/42-pricelist.js; unit ids `l_wsw_<block>_<lot>`.
- `PLAN_PROJECTS` (src/40-constants.js): properties whose site plan ships with the app. On the shared database, Setup → Properties
  shows **Add Whistlewood (673 units on its site plan)** while no such property exists; it creates the property record (`j_wsw`,
  `plan:"whistlewood"`) and opens Inventory → Whistlewood, where **Load units from the CAD plan** saves the 673 units with their
  prices. Nothing else in the database is touched. Preview: part of the sample book.
- Site-plan renderer: new parcel kinds (STP, creek, easement); the frontage-road label under the plan is now per plan (`street`).
