# Cafe Manager | مدیریت کافه

اپلیکیشن مدیریت کافه برای ثبت فروش، مدیریت محصولات و مواد اولیه، محاسبه هزینه‌ها و مشاهده گزارش‌های مالی.

Cafe Manager با هدف ساده‌سازی مدیریت روزانه کافه طراحی شده و امکان مدیریت اطلاعات و بررسی وضعیت مالی کسب‌وکار را فراهم می‌کند.

## امکانات برنامه

- ثبت و مدیریت فروش
- مدیریت محصولات و قیمت‌ها
- مدیریت مواد اولیه
- محاسبه هزینه‌ها
- مشاهده گزارش‌های مالی
- رابط کاربری فارسی
- پشتیبانی از نسخه اندروید

## فناوری‌های استفاده‌شده

| فناوری       | کاربرد                             |
| ------------ | ---------------------------------- |
| React        | ساخت رابط کاربری                   |
| TypeScript   | توسعه ساختاریافته                  |
| Vite         | ابزار Build و توسعه                |
| Tailwind CSS | طراحی و استایل‌دهی                 |
| Capacitor    | تبدیل پروژه وب به اپلیکیشن اندروید |
| SQLite       | ذخیره‌سازی اطلاعات                 |
| Gradle       | ساخت نسخه اندروید                  |

## پیش‌نیازها

برای اجرای پروژه به ابزارهای زیر نیاز دارید:

- Node.js نسخه 18 یا بالاتر
- npm
- JDK 17
- Android Studio (برای ساخت نسخه اندروید)

## نصب و اجرای پروژه

ابتدا Repository را دریافت کنید:

```bash
git clone https://github.com/mmirzaii/cafe-manager.git
```

وارد پوشه پروژه شوید:

```bash
cd cafe-manager
```

وابستگی‌های پروژه را نصب کنید:

```bash
npm install
```

سپس پروژه را در حالت توسعه اجرا کنید:

```bash
npm run dev
```

آدرس زیر را در مرورگر باز کنید:

```text
http://localhost:5173
```

برای ادامه اجرای برنامه، ترمینال باید باز بماند.

## ساخت نسخه اندروید (APK)

ابتدا در مسیر اصلی پروژه، نسخه وب را Build کنید:

```bash
npm run build
```

سپس فایل‌های ساخته‌شده را به پروژه اندروید منتقل کنید:

```bash
npx cap sync android
```

### ساخت APK در ویندوز

در PowerShell اجرا کنید:

```powershell
cd android
.\gradlew.bat assembleDebug
```

### ساخت APK در Linux و macOS

```bash
cd android
./gradlew assembleDebug
```

### مسیر فایل خروجی

پس از موفقیت Build، فایل APK در مسیر زیر قرار می‌گیرد:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

**توجه:** این دستور نسخه Debug تولید می‌کند. نسخه نهایی قابل انتشار عمومی باید با امضای Release ساخته شود.

## ساختار پروژه

```text
cafe-manager/
│
├── android/                 # پروژه بومی اندروید
├── assets/                  # تصاویر و آیکون‌ها
├── src/
│   ├── screens/             # صفحات برنامه
│   ├── theme/
│   │   └── theme.ts         # تنظیمات رنگ‌بندی و تم
│   ├── fonts/               # فونت‌های برنامه
│   └── index.css            # استایل‌های عمومی
│
├── .gitignore
├── README.md
├── LICENSE
└── package.json
```

## آیکون برنامه

فایل آیکون اصلی برنامه:

```text
assets/icon.png
```

برای تولید آیکون‌های اندروید می‌توانید از دستور زیر استفاده کنید:

```bash
npx @capacitor/assets generate --android
```

## مجوز استفاده (License)

این پروژه تحت مجوز **MIT License** منتشر شده است.

برای اطلاعات بیشتر، فایل [LICENSE](LICENSE) را مشاهده کنید.

## Screenshots

<div align="center">
  <table>
    <tr>
      <td align="center">
        <img src="docs/screenshots/dashboard.jpg" width="300" alt="Dashboard" />
        <br />
        <b>Dashboard</b>
      </td>
      <td align="center">
        <img src="docs/screenshots/products.jpg" width="300" alt="Products" />
        <br />
        <b>Products</b>
      </td>
    </tr>
    <tr>
      <td align="center">
        <img src="docs/screenshots/inventory.jpg" width="300" alt="Inventory" />
        <br />
        <b>Inventory</b>
      </td>
      <td align="center">
        <img src="docs/screenshots/reports.jpg" width="300" alt="Reports" />
        <br />
        <b>Reports</b>
      </td>
    </tr>
  </table>
</div>
