# 🏥 بوت واتساب الطبي - دليل الإعداد

## المتطلبات

- Node.js v16 أو أحدث
- حساب Twilio
- استضافة (Heroku, Railway, أو VPS)

## خطوات الإعداد

### 1. إنشاء حساب Twilio

1. اذهب إلى [twilio.com/try-twilio](https://www.twilio.com/try-twilio)
2. أنشئ حساب جديد وأكد بريدك الإلكتروني
3. من لوحة التحكم، احصل على:
   - **Account SID**
   - **Auth Token**

### 2. تفعيل WhatsApp Sandbox

1. من Twilio Console، اذهب إلى:
   **Messaging** → **Try it out** → **Send a WhatsApp message**

2. سترى رقم Sandbox (مثل: +1 415 523 8886)

3. أرسل رسالة "join <كلمة-سر>" من واتساب إلى هذا الرقم

### 3. إعداد الخادم

```bash
# تثبيت الحزم
npm install

# نسخ ملف الإعدادات
cp .env.example .env

# تعديل الإعدادات
nano .env
```

### 4. تشغيل الخادم محلياً

```bash
npm start
```

### 5. استخدام ngrok للاختبار المحلي

```bash
# تثبيت ngrok
npm install -g ngrok

# تشغيل ngrok
ngrok http 3000
```

ستحصل على رابط مثل: `https://xxxx.ngrok.io`

### 6. ربط Webhook في Twilio

1. اذهب إلى Twilio Console
2. **Messaging** → **Settings** → **WhatsApp Sandbox Settings**
3. في "WHEN A MESSAGE COMES IN"، أدخل:
   ```
   https://xxxx.ngrok.io/webhook
   ```
4. اضغط Save

### 7. الاختبار

أرسل "مرحبا" من واتساب إلى رقم Sandbox وسيرد البوت!

---

## النشر على الإنترنت

### خيار 1: Railway (مجاني)

1. اذهب إلى [railway.app](https://railway.app)
2. اربط حساب GitHub
3. أنشئ مشروع جديد من المستودع
4. أضف Environment Variables:
   - `TWILIO_ACCOUNT_SID`
   - `TWILIO_AUTH_TOKEN`
5. احصل على الرابط وأضفه في Twilio

### خيار 2: Heroku

```bash
# تسجيل الدخول
heroku login

# إنشاء تطبيق
heroku create medical-bot-clinic

# إضافة المتغيرات
heroku config:set TWILIO_ACCOUNT_SID=xxx
heroku config:set TWILIO_AUTH_TOKEN=xxx

# النشر
git push heroku main
```

### خيار 3: VPS (DigitalOcean, AWS, etc.)

```bash
# على الخادم
git clone <repo>
cd server
npm install
pm2 start index.js --name "whatsapp-bot"
```

---

## تخصيص البوت

### تعديل معلومات العيادة

افتح `index.js` وعدّل `CLINIC_INFO`:

```javascript
const CLINIC_INFO = {
  name: 'اسم عيادتك',
  address: 'عنوانك الكامل',
  phone: 'رقم الهاتف',
  // ... باقي المعلومات
};
```

### إضافة أقسام جديدة

```javascript
departments: [
  {
    id: 'new_dept',
    name: 'القسم الجديد',
    doctors: [
      { name: 'د. اسم الطبيب', times: ['09:00', '10:00'] }
    ]
  }
]
```

---

## الترقية إلى WhatsApp Business API

للحصول على رقم واتساب رسمي باسم العيادة:

1. قدّم طلب WhatsApp Business API من Meta
2. أو استخدم شريك معتمد مثل:
   - 360dialog
   - MessageBird
   - Twilio (ترقية من Sandbox)

---

## الدعم

للمساعدة، تواصل معنا أو افتح Issue على GitHub.
