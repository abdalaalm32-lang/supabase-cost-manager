# Architecture rules

- Resolve page access and sign-in destinations through `userAccess.ts` using authenticated profile permissions, not job-title text; job-role templates materialize in company-scoped `job_roles` only on explicit save and never grant system roles.

- Keep contribution analysis read-only with paginated company-scoped activity; aggregate immutable sale/return `cost_snapshot` values through `historicalContributionCost.ts`, never current recipe costs, and retain independently tested allocation/BEP in `contributionAnalysis.ts`.
- Capture sale costs server-side with triggers for every sale-entry path, freeze finalized snapshots and copy original sale costs to returns; flag backdated or incomplete inputs rather than fabricating historical costs.
- Store semi-variable fixed parts inside existing period JSON (`expense_classifications.__semi_variable_fixed_parts` and custom expense `fixed_part`); derive the variable remainder and validate the split so existing expense totals remain unchanged without duplicate tables.

- Calculate the menu main-cost KPI with `src/lib/menuMainCost.ts` from the displayed analysis items so branch, section, and channel selections remain consistent and the ratio is independently testable.
- Derive purchase-invoice paid/remaining/payment status with `src/lib/purchasePaymentStatus.ts` (invoice `paid_amount` + linked `supplier_payments`) instead of storing it, so invoices list, invoice page, and supplier debts never double-count or drift.
- Calculate the variance-analysis cost-scope box with `src/lib/varianceCostScope.ts` over all items (before the department filter) so department, all-departments, and +packaging totals stay consistent and testable.
- Aggregate P&L department variances with `src/lib/departmentVarianceAggregation.ts`: a material appears in every department linked to it or its groups (same rule as variance analysis), and the double-counted part is a separate shared-materials row so the P&L total counts each material once.
- Calculate indirect-expense classification totals with `src/lib/indirectExpenseClassification.ts` so Fixed, Variable, Semi Variable, the grand total, and exports always count every expense once; missing classifications remain Fixed for backward compatibility.
- Calculate location WAC with `src/lib/branchCostUtils.ts` incrementally from actual on-hand quantity and the current location average (new purchases, invoice edits, archive/un-archive/delete, transfers, production), never by rebuilding from old purchase prices, so it always matches Inventory Balances.
- Supply-invoice debts per branch use `src/lib/branchReceivables.ts` (invoice = items + transport + loading rounded up; linked collections first, unlinked ones oldest-first) stored in `branch_collections`, so status is derived and never drifts.
- Purchase discounts (`src/lib/purchaseDiscounts.ts`): `total_amount` stores the net invoice after discounts (supplier debt) and `purchase_items.unit_cost` the net unit cost with the invoice discount allocated by line value (WAC); `purchase_items.total` stays gross so the form reopens unchanged.

- Compute warehouse P&L through `warehousePnl.ts` using the historical applied rate on snapshot raw/packaging costs, never residual selling-price premiums, so manual pricing cannot fabricate overhead.
- Hydrate company/location-scoped P&L local storage before persisting edits; keep storage keys paired with their loaded state so navigation cannot overwrite saved expenses.
- Periodic warehouse COGS already includes waste; deduct only unallocated expenses after periodic gross profit, and reconcile inventory against transfer stock costs without applied overhead to avoid double counting.
- Keep warehouse stocktake reporting read-only in `warehouseStocktakeReport.ts`, displayed inside the completed warehouse stocktake detail and scoped to that record ID; separate shortage/surplus counts and financial values without summing quantities or repeated stocktakes.

- Value editable stocktakes using site WAC via `stocktakeValuation.ts`; retain finalized stored costs and show current valuation separately, so historical P&L is not rewritten.
- Print purchase, stocktake and individual supply invoices through escaped `transactionPrint.ts` with paginated detail fetches; include discounts and financial-only totals so printed documents do not omit data.
- Cancel branch receivables in `branch_receivable_cancellations`, never delete transfers or payments; exclude cancelled invoices from debt allocation and retain linked payments without reallocating them so inventory and receipts remain intact.
- Price production ingredients with the selected site's WAC via `useBranchCosts` (fallback global) while editable; completed records keep stored costs, so production matches Inventory Balances.
- Save production records, ingredients, and output WAC atomically through `save_production_with_costs`; plan incoming/replaced contributions in `productionCostUpdates.ts` from the current location-wide ledger for save/archive/restore, so edits cannot leave stale costs or count output twice.

- Bundle brand logos as repo files via `src/lib/brand.ts` (and `public/logo.png` for print HTML), never CDN asset pointers, because the app is also deployed to external hosting where `/__l5e` URLs do not resolve.
- Resolve the POS service rate with `resolvePosServiceRate` in `posInvoiceCharges.ts` so service applies to dine-in invoices only on every sale path.
- Resolve POS invoice calendar days through `posSaleDate.ts` in the local timezone used by the date picker, never by slicing UTC timestamps; restore stored dates for held/archived invoices so reopening cannot replace the chosen day.
- Pick the stocktake baseline for location balances with `getStocktakeBaselineCutoff` (today when no as-of date), so a future-dated stocktake cannot freeze the current balance and hide later movements.
- Exclude future stocktake adjustments in `get_actual_global_stock` using the Egypt-local calendar date, so global WAC inputs cannot include counts before they take effect; leave all other movement terms unchanged.
- Periodic branch COGS adds transfers received and deducts transfers sent via `src/lib/periodicTransfers.ts` for a single selected branch only; all-branches counts zero because transfers are internal and the supplier purchase is already counted.
- Instant stock check manual closing lives in `src/lib/instantStocktakeManual.ts` and is saved in `stocktakes.manual_data`; it is an analysis layer only, so typed sales never write POS rows and stored `book_qty`/stock effects stay unchanged.
- Break shift sales down per sales channel and payment method with `src/lib/posChannelPayments.ts` (unknown/missing channel kept as its own row) so channel totals always equal the shift total in the close dialog, print, and shift detail.
- POS category panel groups `categories.menu_engineering_class` (kitchen/bar/other) sorted by code; the cash counter uses `src/lib/cashDenominations.ts` and is a display aid only, never written to the sale.
- Compute shift-report totals (expenses, net after expenses, drawer reconciliation, per-shift rows) with `src/lib/shiftReport.ts`, and sort coded master data with its `sortByCode`, so the report matches the shift-close drawer formula and pickers follow the user's coding order.

- Purchase and production report exports pass filtered per-item `ReportDetailSection` data through optional export/print sections; retain summary calculations and include details regardless of on-screen expansion so exports never depend on which row was clicked.
- Synchronize stock-item code prefixes from the primary inventory category's identifier with the `sync_stock_item_codes_on_category_identifier_change` trigger, preserving numeric suffixes and rejecting collisions atomically; additional categories and historical transaction code snapshots stay unchanged.
- Resequence `inventory_categories.code` by item-code prefix with the `resequence_inventory_category_codes` trigger only when the company's other groups already follow that order, so companies with a different coding convention are never renumbered.
- Plan bulk department changes for stock items with `src/lib/bulkDepartmentChange.ts` and apply add-links, remove-links, then main department in that order, so an interrupted save cannot leave an item without a department.
