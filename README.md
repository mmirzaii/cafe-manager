# Cafe Manager

**An Offline-First Cafe Management Application**

Cafe Manager is an offline-first application designed to simplify daily cafe operations. It provides an integrated solution for managing orders, products, ingredients, costs, and financial performance through a clean and user-friendly interface.

Built with React, TypeScript, SQLite, and Capacitor, Cafe Manager supports both web and Android environments, with a strong focus on reliable data management and backward-compatible updates.

## Features

- **Order Management** — Create and manage orders with custom timestamps, individual discounts, and additional items.
- **Product Management** — Manage products, recipes, and pricing.
- **Ingredient & Inventory Management** — Manage ingredients and additional supplies such as cups, straws, and lids.
- **Flexible Measurement Units** — Support for kg/g, L/ml, lb/oz, and package/piece units.
- **Price History** — Each order uses the ingredient prices valid at the time the order was created.
- **Cost & Profit Calculation** — Calculate product costs and order profitability with accurate unit conversions.
- **Financial Reports** — Review sales and financial performance, including discounts.
- **Multi-Currency Display** — Choose from ten supported currencies without automatically converting stored amounts.
- **Precision-Aware Calculations** — Preserve calculation precision while applying currency-specific display formatting.
- **Numeric Input Formatting** — Three-digit separators with support for Persian and English numerals.
- **Backup & Restore** — Export and restore application data using JSON and Excel files.
- **Bilingual Interface** — Full Persian (RTL) and English (LTR) support.
- **Android Support** — Build and distribute signed Android APK releases.
- **Offline-First Architecture** — Core application data is stored locally.

## What's New

### Version 1.2.2

See [CHANGELOG.md](CHANGELOG.md) for the complete release history.

- **Improved Currency Precision:** Currency-aware decimal handling for accurate calculations.
- **Accurate Unit Pricing:** Small unit costs are calculated without premature rounding. For example, $100/kg is correctly calculated as $0.10/g.
- **Currency-Specific Formatting:** USD values support two decimal places, while Toman values are displayed as whole numbers.
- **Calculation Precision:** Recipe costs, order totals, and profit calculations retain their precision internally.
- **Custom Unit Picker:** Replaced the native unit selection interface with a consistent in-app picker.
- **Non-Blocking Notifications:** Save and delete notifications no longer interrupt the order workflow.
- **Improved Interaction:** Better handling of rapid order operations and repeated actions.
- **Backup Compatibility:** Continued support for existing backup formats and data migration.

### Version 1.2.1

See [CHANGELOG.md](CHANGELOG.md) for complete details.

- **Ten Supported Currencies:** USD, EUR, GBP, IRT (Toman), AED, TRY, CAD, AUD, CHF, and JPY.
- **Display-Only Currency Selection:** Changing the selected currency does not convert or modify stored monetary values.
- **Weight Units:** Added pounds (lb) and ounces (oz), with accurate conversions and cost calculations.
- **Custom Time Picker:** Added an application-styled time picker consistent with the custom date picker.
- **Extended Backup Support:** JSON and Excel backups now preserve currency settings, while older backup formats remain supported.

### Version 1.2.0

See [CHANGELOG.md](CHANGELOG.md) for migration details and known limitations.

- **Complete English and Persian Localization:** Full LTR and RTL layouts with dedicated fonts for each language.
- **Application Settings:** Language, calendar, and application information settings.
- **Gregorian and Jalali Calendars:** Custom date picker with ISO-based Gregorian date storage.
- **Improved Financial Reports:** Custom date ranges, quick filters for 7 days, 30 days, and the current month, plus month navigation.
- **Improved Charts:** Charts display actual dates and include zero-value days without sales.
- **Updated Icons:** New coffee bean and takeaway coffee cup icons.
- **Improved Price History:** More precise order timestamps and historical ingredient pricing.
- **UI Improvements:** Consistent dialogs, loading and error states, empty states, and accessibility improvements.

### Version 1.1.0

See [CHANGELOG.md](CHANGELOG.md) for complete details.

- **Ingredient Price History:** Existing orders retain the ingredient prices valid when they were created.
- **Package Management:** Automatically calculate per-piece prices based on the number of items in a package.
- **Additional Order Items:** Add supplies such as cups, straws, and lids to orders without creating separate orders.
- **Per-Order Discounts:** Apply individual discounts from 0% to 100%.
- **JSON and Excel Backup:** Export and restore data with validation and atomic restore operations.
- **Improved Numeric Formatting:** Three-digit separators across numeric inputs.

## Data Safety & Upgrades

Data integrity and backward compatibility are important design priorities.

Cafe Manager uses versioned database migrations to update existing installations while preserving user data.

- Database migrations are performed transactionally.
- Existing records are preserved during supported upgrades.
- Automatic safety backups are created before applicable migrations.
- Older JSON and Excel backup formats remain supported.
- Changing language, calendar, or display currency does not rewrite existing transaction records.

**Important:** When upgrading an existing Android installation, install the new APK over the previous version. Do not uninstall the existing application.

For Android upgrades, use the same application ID and signing key as the previously installed release.

It is strongly recommended to create a backup before upgrading.

## Tech Stack

| Technology   | Purpose                                  |
| ------------ | ---------------------------------------- |
| React        | User interface                           |
| TypeScript   | Type-safe application development        |
| Vite         | Development server and production builds |
| Tailwind CSS | Styling and responsive UI                |
| Capacitor    | Native Android integration               |
| SQLite       | Local data storage                       |
| Gradle       | Android build system                     |

## Requirements

To develop and run the project locally, you need:

- Node.js 18 or later
- npm
- JDK 17
- Android Studio (required for Android development and builds)

**Note:** Running the database tests requires Node.js 22.5 or later because they use the built-in `node:sqlite` module.

## Installation & Development

Clone the repository:

```bash
git clone https://github.com/mmirzaii/cafe-manager.git
```

Navigate to the project directory:

```bash
cd cafe-manager
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open the following address in your browser:

```text
http://localhost:5173
```

Keep the terminal running while using the development server.

## Testing

Run the automated test suite:

```bash
npm test
```

Run tests across multiple time zones:

```bash
npm run test:tz
```

Run TypeScript checks:

```bash
npm run typecheck
```

Run browser-based UI tests (optional):

```bash
npm run test:ui
```

The UI test suite requires Puppeteer and Chromium:

```bash
npm install --save-dev puppeteer
```

The automated tests cover application logic, currency formatting, pricing precision, unit conversions, database migrations, backup and restore, and other core functionality.

## Android Build

First, build the web application:

```bash
npm run build
```

Sync the web assets with the Android project:

```bash
npx cap sync android
```

### Release APK

A valid `android/key.properties` file containing the release keystore configuration is required. This file is intentionally excluded from Git.

**Windows (PowerShell):**

```powershell
cd android
.\gradlew.bat assembleRelease
```

**Linux / macOS:**

```bash
cd android
./gradlew assembleRelease
```

The signed APK will be generated at:

```text
android/app/build/outputs/apk/release/app-release.apk
```

### Debug APK

```bash
cd android
./gradlew assembleDebug
```

On Windows:

```powershell
.\gradlew.bat assembleDebug
```

The Debug APK will be available at:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

**Note:** Debug and Release APKs use different signing keys. A Debug build cannot directly update an installation signed with the Release key, and vice versa.

## Project Structure

```text
cafe-manager/
│
├── android/                 # Native Android project
├── assets/                  # Application assets and icons
├── src/
│   ├── lib/                 # Database, migrations, pricing, dates, backups
│   ├── i18n/                # English and Persian translations
│   ├── theme/               # Colors and typography
│   ├── screens/              # Application screens
│   ├── fonts/                # Application fonts
│   └── index.css             # Global styles
│
├── tests/                    # Automated tests
├── CHANGELOG.md
├── README.md
├── LICENSE
└── package.json
```

## Application Icon

The main application icon is located at:

```text
assets/icon.png
```

To generate Android application icons:

```bash
npx @capacitor/assets generate --android
```

## Screenshots

\<div align="center">   \<table>     \<tr>       \<td align="center">         \<img src="docs/screenshots/dashboard-en.jpg" width="300" alt="Dashboard" />         \<br />         \<b>Dashboard\</b>       \</td>       \<td align="center">         \<img src="docs/screenshots/inventory-en.jpg" width="300" alt="Inventory" />         \<br />         \<b>Inventory\</b>       \</td>     \</tr>     \<tr>       \<td align="center">         \<img src="docs/screenshots/orders-en.jpg" width="300" alt="Orders" />         \<br />         \<b>Orders\</b>       \</td>       \<td align="center">         \<img src="docs/screenshots/reports-en.jpg" width="300" alt="Reports" />         \<br />         \<b>Reports\</b>       \</td>     \</tr>   \</table> \</div>

## Fonts & Licenses

- **Persian:** Shabnam.
- **English:** [Inter](https://rsms.me/inter/) — licensed under SIL Open Font License 1.1.
- The Inter license is included in `src/fonts/Inter-LICENSE.txt`.

## License

This project is licensed under the **MIT License**.

See the [LICENSE](LICENSE) file for details.
