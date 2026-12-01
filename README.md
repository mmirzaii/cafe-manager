
# مدیریت کافه (Cafe Manager)

اپلیکیشن مدیریت کافه برای ثبت فروش، مدیریت محصولات و مواد اولیه، محاسبه هزینه‌ها و مشاهده گزارش‌های مالی.

## پیش‌نیازها

- Node.js 18 یا بالاتر
- JDK 17
- Android Studio

## اجرای پروژه در مرورگر

ابتدا وابستگی‌های پروژه را نصب کنید:

```bash
npm install
```

سپس پروژه را اجرا کنید:

```bash
npm run dev
```

آدرس زیر را در مرورگر باز کنید:

```text
http://localhost:5173
```

برای ادامه اجرای برنامه، ترمینال باید باز بماند.

## ساخت نسخه اندروید (APK)

ابتدا نسخه وب پروژه را Build کنید:

```bash
npm run build
```

سپس فایل‌های ساخته‌شده را به پروژه اندروید منتقل کنید:

```bash
npx cap sync android
```

برای ساخت APK در ویندوز، دستورات زیر را اجرا کنید:

```powershell
cd android
.\gradlew.bat assembleDebug
```

در لینوکس و macOS:

```bash
cd android
./gradlew assembleDebug
```

مسیر خروجی APK:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

## ساختار و تنظیمات پروژه

- `src/` : کدهای اصلی برنامه
- `src/screens/` : صفحات برنامه
- `src/theme/theme.ts` : تنظیمات رنگ‌بندی و تم
- `src/index.css` : استایل‌های عمومی
- `src/fonts/` : فونت‌های برنامه
- `android/` : پروژه بومی اندروید
- `assets/` : فایل‌های گرافیکی و آیکون

## آیکون برنامه

فایل آیکون اصلی در مسیر زیر قرار دارد:

```text
assets/icon.png
```

برای تولید آیکون‌های اندروید می‌توانید از دستور زیر استفاده کنید:

```bash
npx @capacitor/assets generate --android
```

## مجوز استفاده

مجوز استفاده از پروژه هنوز مشخص نشده است.
