<p align="center">
  <img src="artifacts/servis-live/public/masar-logo.png" alt="Masar logo" width="140">
</p>

<h1 align="center">مسار · Masar</h1>

<p align="center">
  <b>اعرف سرفيسك قبل ما يوصل، واحجز مقعدك من الموقف</b><br>
  Know your microbus before it arrives, and book your seat from the stop.
</p>

<p align="center">
  <a href="#ar">العربية</a> · <a href="#en">English</a> · <a href="docs/media/masar-demo.mp4">فيديو العرض · Demo video</a>
</p>

<p align="center">
  <img src="docs/screenshots/passenger-flow.png" alt="Passenger flow: incoming microbuses, location check, confirmed booking, boarded" width="100%">
</p>

---

<a id="ar"></a>

<div dir="rtl">

## نبذة

**مسار** تطبيق ويب عربي، مصمَّم للجوال أولاً، يحاكي خطوط السرافيس في دمشق. يرى الراكب السرافيس القادمة إلى موقفه وعدد المقاعد الفارغة فيها لحظة بلحظة، ويحجز مقعده، ويتحقق التطبيق من وجوده عند الموقف قبل أن يؤكد حجزه. السائق يرى من سيصعد في الموقف القادم، والإدارة ترى الشبكة كلها وتديرها.

النسخة الحالية **محاكاة حيّة**: سرافيس افتراضية تتحرك على خطّين حقيقيين في دمشق، ويمكن لركاب وسائقين حقيقيين أن يتفاعلوا معها في الوقت نفسه من أي هاتف أو متصفح.

## المشكلة

- لا أحد يعرف متى يصل السرفيس، ولا إن كان فيه مكان.
- لا يمكن حجز مقعد، فالأمر كله انتظار ونقود.
- لا يمكن التحقق من الصعود، ولا توجد صورة حيّة عن الشبكة لمن يديرها.

## الميزات

### الراكب
- خريطة حيّة لخطه فقط، والسرافيس عليها مع عدد المقاعد الفارغة.
- السرافيس القادمة إلى موقفه مرتبة حسب وقت الوصول.
- حجز مقعد أو مقعدين بضغطة، وإلغاء متاح قبل الصعود.
- إشعار داخل التطبيق قبل وصول السرفيس بموقفين، مع **رمز صعود من 4 أرقام**.
- زر «أنا بالموقف» للتحقق من الموقع قبل تأكيد الحجز.

### السائق
- لوحة مقاعد واضحة بنظرة واحدة: فارغ، ومحجوز، ومشغول.
- حجوزات الموقف القادم مع رمز كل راكب وحالة تحققه.
- أزرار كبيرة: «صعد» و«لم يحضر»، و«+1 / −1» لمن يصعد بلا حجز.

### الإدارة
- خريطة الشبكة كاملة، مع فلتر لكل خط.
- مؤشرات: الحجوزات، ونسبة عدم الحضور، ومتوسط الانتظار، والمواقف الأكثر ازدحاماً.
- التحكم بالمحاكاة: تشغيل وإيقاف، وسرعة ‎1× / 2× / 5×، وإعادة ضبط.
- تفاصيل أي سرفيس، وإخراجه من الخدمة أو إعادته، وفك ارتباط سائقه.
- إلغاء أي حجز، ورفع الإيقاف عن الركاب الموقوفين، وتوليد حجوزات افتراضية.
- مفتاح مصدر الموقع: GPS حقيقي، أو موقع افتراضي يحدده الراكب على الخريطة.

## كيف يعمل

- **المحاكاة:** الخادم يحرّك السرافيس كل ثانية بين المواقف، ويحسب وقت الوصول لكل موقف قادم. الشاشات تتحدث كل ثانية، فيرى الجميع الحالة نفسها.
- **المقاعد:** المقاعد الفارغة = السعة − المشغول − المحجوز. الحجز يتم داخل معاملة تقفل صف السرفيس، فلا يمكن أن يُحجز المقعد الأخير لراكبين معاً.
- **التحقق من الموقع:** يُقبل التأكيد إذا كان الراكب ضمن **150 متراً** من الموقف (مع هامش دقة الـ GPS، وحدّ أقصى 250 متراً). إن كان أبعد، يُرفض التأكيد وتظهر له المسافة.
- **السرفيس لا ينتظر أحداً:** من لم يؤكد عند وصول السرفيس يُسجَّل «لم يحضر». ومن يتكرر غيابه 3 مرات يُوقف عن الحجز 24 ساعة.
- **بلا سائق:** السرفيس الذي لا يقوده سائق حقيقي يؤكد صعود من تحقق من موقعه تلقائياً.
- **التتبع الحقيقي:** في وضع GPS يتحرك السرفيس حسب موقع هاتف السائق، ويرى الراكب موقعه على الخريطة.
- **الخصوصية:** لا يُخزَّن موقع الراكب أبداً. يُقرأ لحظة التحقق فقط، ويتوقف التطبيق عن قراءته لحظة صعوده.

## لقطات من التطبيق

**التحقق من الموقع:** موقع بعيد يُرفض مع المسافة، وموقع عند الموقف يؤكد الحجز.

<p align="center"><img src="docs/screenshots/location-check.png" alt="التحقق من الموقع" width="80%"></p>

**السائق والراكب:** السائق يرى الحجز متحققاً مع رمز الصعود نفسه.

<p align="center"><img src="docs/screenshots/driver-passenger.png" alt="السائق والراكب" width="80%"></p>

**لوحة الإدارة:**

<p align="center"><img src="docs/screenshots/admin-dashboard.jpg" alt="لوحة الإدارة" width="100%"></p>

**تفاصيل سرفيس وإدارته:**

<p align="center"><img src="docs/screenshots/admin-vehicle.jpg" alt="تفاصيل سرفيس" width="100%"></p>

## التقنيات

| الجزء | التقنية |
|---|---|
| الواجهة | React، وVite، وTypeScript، وTailwind CSS |
| الخريطة | Leaflet وOpenStreetMap |
| الخادم | Node.js 24 وExpress 5 |
| قاعدة البيانات | PostgreSQL وDrizzle ORM |
| عقد الواجهة البرمجية | OpenAPI، مع توليد الكود بـ Orval، والتحقق بـ Zod |
| مدير الحزم | pnpm workspaces |

## بنية المشروع

```
artifacts/servis-live/   واجهة الويب (الراكب، السائق، الإدارة)
artifacts/api-server/    الخادم وحلقة المحاكاة
lib/db/                  مخطط قاعدة البيانات (Drizzle)
lib/api-spec/            عقد الواجهة البرمجية (OpenAPI)
lib/api-zod/             مخططات Zod المولَّدة
lib/api-client-react/    عميل React المولَّد
scripts/                 تعبئة البيانات الأولية (seed)
docs/                    المتطلبات والتصميم والتقارير
```

## الوثائق

- [وصف المنتج (MVP)](docs/MVP_Description.md)
- [المتطلبات (SRS)](docs/SRS.md)
- [تصميم قاعدة البيانات](docs/DBMS_Description.md)
- [وصف الواجهات](docs/UI_Description.md) و[ملفات التصميم المرجعية](docs/ui-reference/)
- [تقارير مراحل البناء](docs/REPORTS.md)

## التشغيل

المشروع مبني ليعمل على **Replit**، فـ Replit يخدم الواجهة على `/` والخادم على `/api` من العنوان نفسه.

1. استورد المستودع في Replit (Import from GitHub).
2. أضف قاعدة بيانات PostgreSQL، وأضف السر `SESSION_SECRET` بأي قيمة عشوائية طويلة.
3. جهّز قاعدة البيانات:
   ```
   pnpm install
   pnpm --filter @workspace/db run push
   pnpm --filter @workspace/scripts run seed
   ```
4. اضغط **Run**.

لتشغيله خارج Replit تحتاج Node.js 24 وpnpm وPostgreSQL، ومتغيرات البيئة `DATABASE_URL` و`SESSION_SECRET` و`PORT` (و`BASE_PATH` للواجهة)، وخادماً وسيطاً يوجّه `/api` إلى الخادم و`/` إلى الواجهة.

> الدخول تجريبي بلا كلمة مرور: اكتب اسماً واختر دورك (راكب، سائق، إدارة).

</div>

---

<a id="en"></a>

## Overview

**Masar** (Arabic for *route*) is an Arabic, mobile-first web app that simulates Damascus microbus (*servis*) lines. Passengers see the microbuses heading to their stop and how many seats are free, live. They book a seat, and the app checks that they are actually at the stop before confirming. Drivers see who boards at the next stop, and admins see and manage the whole network.

This version is a **live simulation**: virtual microbuses move along two real Damascus lines, and real passengers and drivers can interact with them at the same time from any phone or browser.

## The problem

- Nobody knows when the next microbus will arrive, or whether it has a free seat.
- Seats cannot be reserved: it is all waiting and cash.
- Boarding cannot be verified, and operators have no live view of the network.

## Features

### Passenger
- A live map of their line only, with each microbus and its free seats.
- Incoming microbuses for their stop, sorted by arrival time.
- Book one or two seats in one tap; cancel any time before boarding.
- In-app alert two stops before arrival, with a **4-digit boarding code**.
- An "I'm at the stop" button that checks their location before confirming.

### Driver
- A glanceable seat board: free, reserved and occupied.
- Next-stop bookings with each passenger's code and verification status.
- Big buttons: *Boarded*, *No-show*, and *+1 / −1* for walk-on passengers.

### Admin
- The full network map, with a filter per line.
- KPIs: bookings, no-show rate, average waiting time and busiest stops.
- Simulation controls: play/pause, 1× / 2× / 5× speed, reset.
- Vehicle details: take a microbus out of service or back, release its driver.
- Cancel any booking, lift passenger bans, and generate virtual bookings.
- Location source switch: real GPS, or a virtual "I am here" point on the map.

## How it works

- **Simulation:** the server moves every microbus once per second between stops and computes the ETA to each upcoming stop. All screens refresh every second, so everyone sees the same state.
- **Seats:** free = capacity − occupied − reserved. Bookings run in a transaction that locks the vehicle row, so the last seat can never be booked twice.
- **Location check:** a confirmation is accepted within **150 m** of the stop (plus GPS accuracy, capped at 250 m). Farther away, it is refused and the distance is shown.
- **The microbus never waits:** a passenger who has not confirmed when it arrives is marked *no-show*. Three no-shows block booking for 24 hours.
- **Without a driver:** a microbus with no real driver boards verified passengers automatically.
- **Real tracking:** in GPS mode, the microbus follows the driver's phone and passengers see their own position.
- **Privacy:** passenger locations are never stored. The location is read only at the moment of the check, and tracking stops as soon as the passenger boards.

## Screenshots

| Location check | Driver and passenger |
|---|---|
| ![Location check](docs/screenshots/location-check.png) | ![Driver and passenger](docs/screenshots/driver-passenger.png) |

![Admin dashboard](docs/screenshots/admin-dashboard.jpg)

![Vehicle details](docs/screenshots/admin-vehicle.jpg)

A two-minute walkthrough is in [`docs/media/masar-demo.mp4`](docs/media/masar-demo.mp4).

## Tech stack

| Part | Technology |
|---|---|
| Web | React, Vite, TypeScript, Tailwind CSS |
| Map | Leaflet + OpenStreetMap |
| Server | Node.js 24, Express 5 |
| Database | PostgreSQL + Drizzle ORM |
| API contract | OpenAPI, Orval code generation, Zod validation |
| Packages | pnpm workspaces |

## Project structure

```
artifacts/servis-live/   Web app (passenger, driver, admin)
artifacts/api-server/    API server and simulation loop
lib/db/                  Database schema (Drizzle)
lib/api-spec/            API contract (OpenAPI)
lib/api-zod/             Generated Zod schemas
lib/api-client-react/    Generated React client
scripts/                 Seed data
docs/                    Requirements, design and build reports
```

## Documentation

- [Product description (MVP)](docs/MVP_Description.md)
- [Requirements (SRS)](docs/SRS.md)
- [Database design](docs/DBMS_Description.md)
- [UI description](docs/UI_Description.md) and [reference designs](docs/ui-reference/)
- [Build stage reports](docs/REPORTS.md)

All documents are in Arabic.

## Running

The project is built to run on **Replit**, which serves the web app on `/` and the API on `/api` from the same origin.

1. Import the repository into Replit (*Import from GitHub*).
2. Add a PostgreSQL database and a `SESSION_SECRET` secret with any long random value.
3. Set up the database:
   ```
   pnpm install
   pnpm --filter @workspace/db run push
   pnpm --filter @workspace/scripts run seed
   ```
4. Press **Run**.

To run it elsewhere you need Node.js 24, pnpm and PostgreSQL; the environment variables `DATABASE_URL`, `SESSION_SECRET` and `PORT` (plus `BASE_PATH` for the web app); and a reverse proxy that routes `/api` to the server and `/` to the web app.

> Demo login has no password: enter a name and pick a role (passenger, driver or admin).
