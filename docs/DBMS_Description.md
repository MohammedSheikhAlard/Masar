# DBMS Description — مسار (اسم مؤقت)
### تصميم قاعدة البيانات و ERD — نسخة المحاكاة

| | |
|---|---|
| **المراجع** | MVP_Description.md · SRS.md |
| **قاعدة البيانات** | PostgreSQL (Replit) + Drizzle ORM |
| **التسمية** | جداول وحقول بالإنجليزية بصيغة `snake_case`، والقيم الظاهرة للمستخدم بالعربية |

---

## 1. مبادئ التصميم

1. **مصدر حقيقة واحد:** حالة المركبات والحجوزات في قاعدة البيانات، وحلقة المحاكاة على الخادم تقرأ منها وتكتب فيها.
2. **`held` لا يُخزَّن:** يُحسب دائماً من الحجوزات النشطة، حتى لا يختلف العدد المخزَّن عن الحجوزات الفعلية.
   `held = SUM(seats) WHERE vehicle_id = X AND status IN ('reserved','confirmed')`
3. **`occupied` يُخزَّن** في جدول المركبات، لأن غير الحاجزين لا سجلات لهم.
4. **منع تجاوز السعة:** كل عملية تغيّر المقاعد تعمل داخل transaction وتقفل صف المركبة (`SELECT ... FOR UPDATE`) قبل الحساب.
5. **الحقيقي والافتراضي في نفس الجدول:** الحجوزات الافتراضية تحمل `is_virtual = true` وبدون مستخدم.
6. **لا تخزين لموقع الراكب:** فقط المسافة المحسوبة ونتيجة التحقق.

---

## 2. الأنواع (Enums)

| الاسم | القيم |
|---|---|
| `user_role` | `passenger` · `driver` · `admin` |
| `reservation_status` | `reserved` · `confirmed` · `boarded` · `no_show` · `cancelled` |
| `vehicle_state` | `moving` · `dwelling` |
| `direction` | `forward` (من الموقف 1 إلى الأخير) · `backward` (بالعكس) |
| `location_source` | `real` · `virtual` |

---

## 3. الجداول

### 3.1 `users`
| الحقل | النوع | القيود | الملاحظة |
|---|---|---|---|
| `id` | serial | PK | |
| `name` | text | NOT NULL | الاسم المكتوب عند الدخول |
| `role` | user_role | NOT NULL | |
| `no_show_count` | integer | NOT NULL, DEFAULT 0 | يُصفَّر عند بدء المنع |
| `banned_until` | timestamptz | NULL | منع الحجز حتى هذا الوقت |
| `created_at` | timestamptz | NOT NULL, DEFAULT now() | |

### 3.2 `lines`
| الحقل | النوع | القيود | الملاحظة |
|---|---|---|---|
| `id` | serial | PK | |
| `name` | text | NOT NULL, UNIQUE | مثال: «المزة ↔ البرامكة» |
| `color` | text | NOT NULL | لون المسار على الخريطة (hex) |
| `fare_syp` | integer | NULL | التعرفة بالليرة الجديدة (S) |

### 3.3 `stops`
| الحقل | النوع | القيود | الملاحظة |
|---|---|---|---|
| `id` | serial | PK | |
| `line_id` | integer | FK → lines.id, NOT NULL | |
| `name` | text | NOT NULL | |
| `lat` | double precision | NOT NULL | |
| `lng` | double precision | NOT NULL | |
| `seq` | integer | NOT NULL | ترتيب الموقف على الخط، يبدأ من 1 |
| `seconds_to_next` | integer | NOT NULL, DEFAULT 30 | زمن المقطع إلى الموقف التالي بالسرعة ×1 (يُستعمل بالاتجاهين) |
| | | UNIQUE(`line_id`, `seq`) | |

### 3.4 `vehicles`
| الحقل | النوع | القيود | الملاحظة |
|---|---|---|---|
| `id` | serial | PK | |
| `code` | text | NOT NULL, UNIQUE | الاسم الظاهر، مثال: «سرفيس 1» |
| `line_id` | integer | FK → lines.id, NOT NULL | |
| `capacity` | integer | NOT NULL, DEFAULT 14, CHECK > 0 | |
| `occupied` | integer | NOT NULL, DEFAULT 0, CHECK (`occupied` BETWEEN 0 AND `capacity`) | |
| `direction` | direction | NOT NULL, DEFAULT 'forward' | |
| `state` | vehicle_state | NOT NULL, DEFAULT 'dwelling' | |
| `current_stop_seq` | integer | NOT NULL, DEFAULT 1 | آخر موقف وصلته أو تقف فيه |
| `progress` | real | NOT NULL, DEFAULT 0, CHECK 0..1 | نسبة المسافة بين الموقف الحالي والتالي أثناء الحركة |
| `state_remaining_ms` | integer | NOT NULL, DEFAULT 0 | الوقت المتبقي للتوقف أو المقطع الحالي. كل tick أثناء التشغيل يطرح `1000 × speed` (لا يقل عن 0)، ولا يطرح أثناء الإيقاف |
| `lat` | double precision | NOT NULL | الموقع الحالي المحسوب (للعرض) |
| `lng` | double precision | NOT NULL | |
| `driver_user_id` | integer | FK → users.id, NULL, UNIQUE | السائق الحقيقي إن وُجد |
| `driver_last_seen_at` | timestamptz | NULL | آخر heartbeat من شاشة السائق (كل 15 ثانية). بعد خمس دقائق بدونه تتحرر المركبة (`driver_user_id = NULL`) |
| `updated_at` | timestamptz | NOT NULL, DEFAULT now() | |

**الموقف التالي** يُحسب: `forward` ← `current_stop_seq + 1`، و`backward` ← `current_stop_seq − 1`. عند طرف الخط تتوقف المركبة ثم تعكس اتجاهها عند المغادرة. يعتمد الحجز في الطرف اتجاه المغادرة.

### 3.5 `reservations`
| الحقل | النوع | القيود | الملاحظة |
|---|---|---|---|
| `id` | serial | PK | |
| `user_id` | integer | FK → users.id, NULL | NULL للحجوزات الافتراضية |
| `is_virtual` | boolean | NOT NULL, DEFAULT false | |
| `virtual_name` | text | NULL | اسم وهمي للحجز الافتراضي (يظهر عند السائق) |
| `vehicle_id` | integer | FK → vehicles.id, NOT NULL | |
| `stop_id` | integer | FK → stops.id, NOT NULL | يجب أن يكون على نفس خط المركبة |
| `direction` | direction | NOT NULL | يُضبط تلقائياً من اتجاه المركبة نحو الموقف وقت الحجز، ولا يختاره الراكب. الحجز صالح فقط للوصول القادم لهذه المركبة إلى هذا الموقف بهذا الاتجاه |
| `seats` | integer | NOT NULL, CHECK (`seats` BETWEEN 1 AND 2) | |
| `status` | reservation_status | NOT NULL, DEFAULT 'reserved' | |
| `boarding_code` | char(4) | NULL | يُولَّد عند الإشعار |
| `notified_at` | timestamptz | NULL | وقت ظهور الإشعار |
| `confirmed_at` | timestamptz | NULL | |
| `location_verified` | boolean | NULL | NULL قبل التأكيد |
| `distance_m` | integer | NULL | المسافة عند محاولة التأكيد |
| `resolved_at` | timestamptz | NULL | وقت الوصول لحالة نهائية |
| `created_at` | timestamptz | NOT NULL, DEFAULT now() | |
| | | CHECK (`is_virtual` OR `user_id` IS NOT NULL) | الحجز الحقيقي يجب أن يكون له مستخدم |

**فهارس:**
- `UNIQUE (user_id) WHERE status IN ('reserved','confirmed') AND user_id IS NOT NULL` ← حجز نشط واحد لكل راكب.
- `INDEX (vehicle_id, status)` ← لحساب `held` بسرعة.
- `INDEX (stop_id, status)` ← لحجوزات الموقف عند السائق.

### 3.6 `sim_settings` (صف واحد فقط، `id = 1`)
| الحقل | النوع | الافتراضي | الملاحظة |
|---|---|---|---|
| `id` | integer | 1 | PK, CHECK (`id` = 1) |
| `running` | boolean | true | |
| `speed` | integer | 1 | CHECK IN (1, 2, 5) |
| `location_source` | location_source | 'virtual' | |
| `dwell_seconds` | integer | 8 | مدة التوقف في الموقف بالسرعة ×1 |
| `notify_stops_ahead` | integer | 2 | |
| `verify_radius_m` | integer | 150 | |
| `verify_max_radius_m` | integer | 250 | الحد الأقصى بعد إضافة دقة الموقع |
| `virtual_reservation_rate` | real | 0.3 | احتمال توليد حجز افتراضي لكل مركبة في كل توقف |
| `no_show_limit` | integer | 3 | |
| `ban_hours` | integer | 24 | |
| `updated_at` | timestamptz | now() | |

### 3.7 `fare_reports` (S — إضافي)
| الحقل | النوع | القيود |
|---|---|---|
| `id` | serial | PK |
| `user_id` | integer | FK → users.id, NOT NULL |
| `line_id` | integer | FK → lines.id, NOT NULL |
| `vehicle_id` | integer | FK → vehicles.id, NULL |
| `paid_fare` | integer | NOT NULL |
| `note` | text | NULL |
| `created_at` | timestamptz | NOT NULL, DEFAULT now() |

---

## 4. ERD

```mermaid
erDiagram
    users ||--o{ reservations : "يحجز"
    users |o--o| vehicles : "يقود (driver_user_id)"
    lines ||--|{ stops : "تضم"
    lines ||--|{ vehicles : "تعمل عليها"
    vehicles ||--o{ reservations : "تُحجز عليها"
    stops ||--o{ reservations : "موقف الصعود"
    users ||--o{ fare_reports : "يبلّغ"
    lines ||--o{ fare_reports : "عن خط"
    vehicles |o--o{ fare_reports : "عن مركبة"

    users { int id PK; text name; user_role role; int no_show_count; timestamptz banned_until }
    lines { int id PK; text name; text color; int fare_syp }
    stops { int id PK; int line_id FK; text name; float lat; float lng; int seq; int seconds_to_next }
    vehicles { int id PK; text code; int line_id FK; int capacity; int occupied; direction direction; vehicle_state state; int current_stop_seq; float progress; int state_remaining_ms; float lat; float lng; int driver_user_id FK; timestamptz driver_last_seen_at }
    reservations { int id PK; int user_id FK; bool is_virtual; int vehicle_id FK; int stop_id FK; direction direction; int seats; reservation_status status; char boarding_code; bool location_verified; int distance_m }
    sim_settings { int id PK; bool running; int speed; location_source location_source; int dwell_seconds }
    fare_reports { int id PK; int user_id FK; int line_id FK; int vehicle_id FK; int paid_fare }
```

---

## 5. العمليات الأساسية (كلها على الخادم، داخل transaction)

| العملية | الشروط | التغيير |
|---|---|---|
| **إنشاء حجز** | قفل صف المركبة · الراكب غير ممنوع · لا حجز نشط له · المركبة قادمة للموقف ولم تتجاوزه · `capacity − occupied − held ≥ seats` | INSERT حجز `reserved` مع `direction` |
| **إطلاق الإشعار** (حلقة المحاكاة) | الحجز `reserved` · المركبة على بعد ≤ `notify_stops_ahead` مواقف · `notified_at` فارغ | توليد `boarding_code` + `notified_at = now()` |
| **تأكيد «أنا بالموقف»** | الحجز `reserved` ولصاحبه | حساب `distance_m` ← إذا ضمن النطاق: `confirmed` + `location_verified = true` · رفض الإذن: `confirmed` + `false` · خارج النطاق: لا تغيير في الحالة، فقط `distance_m` |
| **إلغاء** | `reserved` أو `confirmed` | `cancelled` + `resolved_at` |
| **صعد ✓** | المركبة في موقف الحجز · قفل صف المركبة | الحجز `boarded` + `occupied += seats` |
| **لم يحضر** | الحجز نشط في الموقف الحالي | `no_show` + زيادة `no_show_count` للراكب الحقيقي، وإذا بلغ الحد: `banned_until = now() + ban_hours` و`no_show_count = 0` |
| **+1** | `capacity − occupied − held ≥ 1` | `occupied += 1` |
| **−1** | `occupied ≥ 1` | `occupied −= 1` |
| **مغادرة الموقف** (حلقة المحاكاة) | المركبة تنتقل من `dwelling` إلى `moving` | كل حجز حقيقي نشط **على المركبة المغادِرة** في هذا الموقف ← `no_show` |
| **وصول مركبة بلا سائق حقيقي** | `driver_user_id IS NULL` | الحجز الحقيقي `confirmed` ← `boarded` (+ `occupied`) · `reserved` ← `no_show` |
| **الحجوزات الافتراضية** (حلقة المحاكاة) | عند الوصول | تُحسم عشوائياً بنسب ثابتة في الكود: 65% `boarded`، و20% `no_show`، و15% تُلغى قبل الوصول |

---

## 6. استعلامات لوحة الإدارة

| المؤشر | التعريف |
|---|---|
| المركبات النشطة | عدد المركبات (الكل يتحرك في المحاكاة) مع عدد من لها سائق حقيقي |
| حجوزات اليوم | عدد الحجوزات منذ بداية اليوم، مجمّعة حسب `status` |
| نسبة عدم الحضور | `no_show ÷ (boarded + no_show)` لحجوزات اليوم |
| متوسط الانتظار | متوسط (`resolved_at − created_at`) للحجوزات `boarded` اليوم |
| أكثر المواقف ضغطاً | أعلى 3 مواقف بعدد الحجوزات اليوم |

---

## 7. البيانات الأولية (Seed)

> الإحداثيات **تقريبية** للمحاكاة، ويمكن تعديلها.

### الخطوط
| id | name | color |
|---|---|---|
| 1 | المزة ↔ البرامكة | `#234C3A` |
| 2 | جرمانا ↔ باب توما | `#C1652F` |

### المواقف
| line | seq | name | lat | lng |
|---|---|---|---|---|
| 1 | 1 | المزة – الفيلات الغربية | 33.5005 | 36.2437 |
| 1 | 2 | المزة – الجلاء | 33.5038 | 36.2560 |
| 1 | 3 | الجامعة – المزة | 33.5069 | 36.2685 |
| 1 | 4 | ساحة الأمويين | 33.5138 | 36.2765 |
| 1 | 5 | البرامكة | 33.5116 | 36.2911 |
| 2 | 1 | جرمانا – الساحة | 33.4862 | 36.3466 |
| 2 | 2 | جرمانا – المدخل | 33.4930 | 36.3360 |
| 2 | 3 | الدويلعة | 33.5010 | 36.3280 |
| 2 | 4 | ساحة العباسيين | 33.5197 | 36.3247 |
| 2 | 5 | باب توما | 33.5132 | 36.3157 |

`seconds_to_next = 30` لكل المواقف.

### المركبات
| code | line | direction | current_stop_seq | occupied |
|---|---|---|---|---|
| سرفيس 1 | 1 | forward | 1 | 6 |
| سرفيس 2 | 1 | backward | 5 | 10 |
| سرفيس 3 | 2 | forward | 1 | 4 |
| سرفيس 4 | 2 | backward | 5 | 12 |

كلها `capacity = 14`، والموقع الابتدائي = إحداثيات موقفها.

### الإعدادات
صف واحد في `sim_settings` بالقيم الافتراضية.

---

*هذه الوثيقة تحدد **بنية البيانات وقواعد سلامتها**. الشاشات في UI Description.*
