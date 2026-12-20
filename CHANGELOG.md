# Changelog

All notable changes to Cafe Manager are documented in this file.

## 1.2.2

### Currency Precision & Financial Calculations

- **Currency-Aware Precision:** Improved monetary calculations to support currencies with different decimal precision requirements.
- **USD Decimal Support:** USD amounts are displayed with two decimal places, while IRT (Toman) amounts are displayed as whole numbers.
- **Accurate Unit Pricing:** Prevented premature rounding during ingredient and recipe cost calculations. For example, an ingredient purchased at $100/kg is correctly calculated as $0.10/g.
- **Internal Calculation Precision:** Recipe costs, order totals, discounts, and profit calculations retain their precision internally. Rounding is applied only when formatting values for display.
- **Stored Values Preserved:** Changing the selected display currency does not convert or modify existing stored monetary values.

### User Interface & Interaction

- **Custom Unit Picker:** Replaced the native measurement unit selector with an application-styled picker consistent with the date and time pickers.
- **Non-Blocking Notifications:** Save and delete notifications now use non-blocking toasts instead of persistent dialogs.
- **Improved Order Workflow:** Improved handling of rapid order creation and repeated save operations without unnecessary interruptions.

### Testing

- Added automated tests for currency-specific precision and formatting.
- Added tests for accurate unit pricing, including USD cost calculations for weight and volume units.
- Added tests to verify that changing the display currency does not modify stored values.
- Added UI tests for the custom unit picker, notifications, and repeated user interactions.

## 1.2.1

### Currency Support (Display Only)

- Added ten supported currencies: USD ($), EUR (€), GBP (£), IRT (Toman), AED (د.إ), TRY (₺), CAD (C$), AUD (A$), CHF, and JPY (¥).
- Centralized the currency definitions in `src/lib/currency.ts`. Adding a currency requires a single central definition and its localized name in the translation dictionaries.
- IRT is the application's internal code for Toman. Iranian Rial (IRR) and automatic ×10 conversion are not supported.
- Added currency selection to application settings, displaying each currency's name, code, and symbol.
- **Display-only behavior:** Selecting a different currency changes the displayed currency label only. No exchange rates, automatic conversions, internet access, or database modifications are involved.
- All monetary values across the application use the centralized `money()` formatter, including dashboards, ingredients, unit prices, price history, products, orders, discounts, extras, reports, and chart tooltips.
- Price field labels now use the selected currency dynamically.
- Automated tests ensure that hardcoded currency symbols and names are not used in application code.
- **Fresh installations default to USD. Existing installations remain on Toman (IRT)** if no currency preference has previously been saved, including installations upgraded from version 1.2.0.
- Previously stored monetary values are never automatically relabeled as USD, and saved user preferences are never overwritten.
- Currency preferences are stored in the `meta` table under `setting.currency`.
- No database migration was required; the database schema version remains 3.

### Backup & Restore (Format 4)

- Added currency information to JSON backups and the Excel **File Information** sheet, alongside language and calendar settings.
- Older backup formats (1, 2, and 3) without currency information remain fully supported.
- Since older backups contain Toman amounts, restoring them automatically selects Toman (IRT) and informs the user in the confirmation message.
- Missing or invalid currency codes, such as IRR, safely fall back to Toman.
- Existing validation and atomic restore behavior remain unchanged.
- Excel price column headers no longer contain a currency label (`Purchase price` / `Purchase price` in English and the corresponding localized Persian label).
- Previous Excel headers, including `Purchase price (Toman)`, remain supported during restore.

### Imperial Weight Units

- Added pounds (`lb`) and ounces (`oz`) alongside kilograms and grams.
- Ounces represent **weight ounces**, not fluid ounces.
- Exact conversion factors:
  - 1 lb = 16 oz
  - 1 lb = 453.59237 g
  - 1 oz = 28.349523125 g
- All weight units are mutually compatible. Ingredients purchased in pounds can be used in grams and vice versa.
- Incompatible unit categories, such as weight, volume, and count-based units, continue to be rejected.
- Unit prices for pound- and ounce-based ingredients are calculated per ounce.
- Existing integer display rounding is preserved, and metric calculations remain unchanged.
- Automated tests verify that metric calculations remain consistent with the original version 1.0.0 formulas.
- Added localized unit labels: Pound / پوند and Ounce / اونس.
- No migration was required because measurement units are stored as text.

### Order Time Picker

- Replaced the native Android `<input type="time">` with a custom `TimePicker`.
- The new picker follows the same modal design, colors, rounded cells, buttons, and interaction patterns as the custom `DatePicker`.
- Uses the application's 24-hour time format.
- Supports separate hour and minute selection, five-minute intervals, and one-minute adjustments using −/+ controls.
- Includes confirmation and cancellation actions. Cancel, Escape, and clicking outside the modal discard pending changes.
- Supports Persian RTL and English LTR layouts, while time values are always displayed in LTR direction.
- Added a custom date picker to the order form.
- Changing an order's time does not modify its date, and changing its date does not modify its time.
- If the user does not manually change the date or time, the original order timestamp, including seconds and milliseconds, is preserved.
- The underlying storage format (`ts` + `day`) remains unchanged.
- Escape now closes only the topmost modal instead of closing multiple nested dialogs simultaneously.

## 1.2.0 — Additional Updates

- **Fresh Installation Defaults:** New installations now default to English and the Gregorian calendar (LTR layout).
- Existing installations, including users upgrading from versions 1.0.0 and 1.1.0 without previously saved preferences, retain their original Persian and Jalali settings.
- Previously saved user preferences are never overwritten, regardless of the selected language and calendar combination.
- Existing-installation detection takes place before database table creation, without requiring an additional migration.
- **Simplified Settings:** The settings page now contains only Language, Calendar, and About.
- Appearance, typography, and date preview controls were removed from the interface, while the underlying theme and settings logic remain intact.
- **Toggleable Settings:** Clicking the settings gear icon again closes the settings page and returns to the previously active page without resetting its state.
- Selecting any bottom navigation tab also closes the settings page.
- **Consistent Navigation Colors:** The settings gear icon now uses the same active and inactive colors as the bottom navigation items. The separate light-brown accent color was removed.
- The initial loading screen no longer displays text before the user's language preference has been loaded, preventing incorrect-language messages during startup.

## 1.2.0

### Features

- **Complete Persian and English Localization:** Introduced a centralized translation system in `src/i18n`, covering application text, errors, and validation messages.
- Automatically switches between RTL and LTR layouts and language-specific typography.
- User language preferences are persistent.
- Automated tests verify matching translation keys and parameters across both dictionaries, ensure that English translations contain no Persian characters, and prevent Persian UI text from being placed outside `src/i18n`.
- **Application Settings:** Added language, calendar, appearance, typography, and About settings. Preferences are stored in the `meta` table and included in backups.
- **Jalali and Gregorian Calendars:** Added a custom date picker without additional runtime dependencies. Supports month/year navigation, today selection, calendar-specific week starts, and minimum/maximum date constraints.
- No native Android Gregorian date picker is opened when using the Jalali calendar.
- **Gregorian Date Storage:** Dates are now stored internally using Gregorian dates, regardless of the selected display calendar.
- Added `orders.day` using ISO `YYYY-MM-DD` format for the local business day, alongside the existing order timestamp in `orders.ts`.
- The legacy `orders.date` Jalali text field is retained for compatibility with older backup formats. Reports now use `orders.day`.
- **Financial Reports:** Added two custom date pickers, date-range validation, quick filters, and month navigation. Invalid date ranges are never executed.
- **Charts:** Compact day/month labels (e.g. `07/09`) with full dates in tooltips (`1405/09/07` or `2026/09/07`). Days without sales are represented with zero values. Month and year boundaries are handled correctly.
- **Updated Icons:** Introduced coffee bean and takeaway coffee cup icons using Lucide-style 2px outlined designs.
- **UI Improvements:** Replaced native system alerts and confirmation dialogs with application-styled, localized dialogs and notifications.
- Added loading, error, and empty states, touch targets of at least 44px, accessibility attributes, and logical CSS properties for RTL/LTR layouts.
- **Price History:** Verified the price history implementation introduced in version 1.1.0 and added a unique index on `(item_type, item_id, effective_at)`.

### Fixes

- Fixed order timestamps being truncated to the minute, which could cause orders created shortly after an ingredient price change to use the previous price.
- Editing older orders now preserves their original timestamp, including seconds and milliseconds.
- Manually changing an order's time applies the selected minute.
- Changing language or calendar no longer closes the currently active page.
- Product and recipe saving is now atomic, ensuring that both are saved together.

### Database Migration (2 → 3)

The database is automatically and atomically migrated from schema version 2 to version 3.

- Adds `orders.day` and the `ix_o_day` index.
- Each order's Gregorian business day is derived from its originally stored Jalali date. If that date cannot be parsed, the local day is derived from its timestamp.
- Adds the unique `ux_ph` index on `price_history(item_type, item_id, effective_at)`.
- If duplicate effective timestamps already exist in user data, subsequent records are shifted by 1 millisecond before the unique index is created. No records are deleted.
- The `schema_version = 3` update is the final operation within the migration transaction.
- If migration is interrupted, it can safely be retried on the next launch.
- A safety backup is created in `Directory.Data/safety/` before migration.
- After migration, verification checks ensure that record counts and the total `net`, `cost`, and `gross` order amounts remain exactly unchanged, and every order has a valid `day`.
- The database name (`cafe`), application ID (`com.mycafe.manager`), and storage location remain unchanged.

### Backup & Restore

- Introduced backup format 3, including the `day` field in orders and application settings.
- JSON and Excel backups from versions 1.0.0 (format 1) and 1.1.0 (format 2) are automatically detected and migrated without data loss.
- Excel files are generated using the application's selected language, including localized sheet names and column headers.
- Restore accepts both Persian and English headers, as well as technical field names.
- Backup file errors are displayed in the selected application language.

### Dependencies

- No new runtime dependencies were introduced.
- Added a subset of the Inter font for Latin characters (approximately 77 KB), licensed under SIL Open Font License (OFL).

### Known Limitations

- Jalali weekday and month calculations use an algorithmic implementation covering Solar Hijri years 1200–1700 rather than an official calendar lookup table. It matches the official calendar for current years.
- Charts always display time from left to right, regardless of the selected language.
- The installed Android launcher application name is defined in `strings.xml` and does not change with the in-app language setting.
- **Product selling-price and recipe history are not maintained.** Editing an older order uses the current recipe and current product selling price, while ingredient costs are calculated using the ingredient prices valid at the original order timestamp.
- Manual product cost overrides always use their current saved value.
- Native Android system messages, such as file selection dialogs, follow the device language.

## 1.1.0

### Features

- **Ingredient & Extra Price History:** Tracks price, purchase quantity, unit, package size, and effective start timestamp. Each order uses the historical prices valid at its own timestamp. Multiple price changes on the same day, including changes within the same moment, are correctly ordered.
- **Individual Orders:** Replaced the daily sales counter with separate timestamped orders, enabling time-based pricing and per-order discounts.
- Each order stores snapshots of product selling prices and costs at creation time.
- **Additional Items:** Added creation, editing, deletion, and selection of extras. Items such as cups, straws, and lids can be added directly to orders, with their costs included in profit calculations and stored as order snapshots.
- **Per-Order Discounts:** Supports whole-number discounts from 0% to 100%. Each order records its original amount, discount amount, and final amount. Ingredient costs are not affected by discounts. Dashboards and reports use the final order amount.
- **Package Units:** Added unit relationships for kg/g, L/ml, package/piece, and independent piece units. Package-based ingredients support an item count per package with an automatic per-piece price preview.
- **Backup & Restore:** Added JSON and Excel (`.xlsx`) export and restore with separate worksheets, versioned backup formats, automatic detection and conversion of version 1.0.0 backups, full validation including monetary consistency checks, and atomic restore with a safety backup.
- **Numeric Input Formatting:** Added three-digit separators to numeric inputs, supporting Persian and English digits, cursor preservation, and storage of actual numeric values.
- Per-gram and per-milliliter prices are displayed without decimal places while internal calculations retain their precision.

### Database Migration (1 → 2)

The database is automatically and atomically migrated from schema version 1 to version 2.

- Added tables: `extras`, `price_history`, `orders`, `order_items`, `order_extras`, and `meta`.
- Added `ingredients.pack_size`. Existing ingredients retain `NULL`; no package size is guessed or generated.
- Created an initial price history record for every existing ingredient using its current price.
- Each version 1.0.0 daily sales record is converted into a legacy order with a default time of 12:00 and a 0% discount, preserving its original prices and recorded costs.
- The original `sales` and `sale_items` tables remain untouched for data safety.
- A safety JSON backup (format 1) is created in `Directory.Data/safety/` before migration.

### Technical Changes

- Application version: `1.1.0` (`versionCode 2`).
- Application ID remains unchanged: `com.mycafe.manager`.
- Added `jszip` for Excel file generation and reading.
- Added automated tests using `npm test` and TypeScript checks using `npm run typecheck`.
