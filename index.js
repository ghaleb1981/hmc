/**
 * خادم بوت واتساب الطبي
 * يستقبل رسائل WhatsApp عبر Twilio ويرد عليها تلقائياً
 */

const express = require('express');
const twilio = require('twilio');
const bodyParser = require('body-parser');

const app = express();
app.use(bodyParser.urlencoded({ extended: false }));

// ============================================
// 🔧 إعدادات Twilio - أدخل بياناتك هنا
// ============================================
const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID || 'AC7e920353aa2b86443e035d979b04ca00';
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN || 'cf12d1f600062177ed32430726ba6f74';
const TWILIO_WHATSAPP_NUMBER = process.env.TWILIO_WHATSAPP_NUMBER || 'whatsapp:+16562554971';

// ============================================
// 🏥 معلومات العيادة - عدّل حسب بياناتك
// ============================================
const CLINIC_INFO = {
  name: 'مراكز الحياة الطبية',
  address: 'القدس- شارع شعفاط الرئيسي',
  phone: '025678100',
  workingHours: 'من 8صباحاً حتى 12 مساءً السبت - الجمعة',
  emergencyPhone: '025678111',
  mapLink: 'https://maps.google.com/?q=your_location',

  // أسعار الكشف
  prices: {
    regular: 150,
    //homeVisit: 350,
    followUp: 0 // مجاني خلال أسبوع
  },

  // شركات التأمين المعتمدة
  insurance: ['بوبا', 'التعاونية', 'ميدغلف', 'تكافل الراجحي', 'AXA'],

  // الأقسام والأطباء
  departments: [
    {
      id: 'general',
      name: 'طب عام',
      doctors: [
        { name: 'د. أحمد محمد', times: ['09:00', '10:00', '11:00', '14:00', '15:00'] },
        { name: 'د. سارة علي', times: ['10:00', '11:00', '17:00', '18:00'] }
      ]
    },
    {
      id: 'dermatology',
      name: 'جلدية',
      doctors: [
        { name: 'د. فاطمة الزهراء', times: ['10:00', '11:00', '12:00', '15:00', '16:00'] }
      ]
    },
    {
      id: 'internal',
      name: 'باطنية',
      doctors: [
        { name: 'د. محمود حسن', times: ['09:00', '10:00', '11:00', '14:00'] },
        { name: 'د. نورة السعيد', times: ['16:00', '17:00', '18:00', '19:00'] }
      ]
    },
    {
      id: 'pediatrics',
      name: 'أطفال',
      doctors: [
        { name: 'د. هند العمري', times: ['09:00', '10:00', '11:00', '16:00', '17:00'] }
      ]
    },
    {
      id: 'orthopedics',
      name: 'عظام',
      doctors: [
        { name: 'د. خالد الشمري', times: ['14:00', '15:00', '16:00', '17:00'] },
        { name: 'د. عبدالله الحربي', times: ['10:00', '11:00', '18:00', '19:00'] }
      ]
    }
  ]
};

// ============================================
// 💾 تخزين بيانات المحادثات والحجوزات
// ============================================
const sessions = new Map(); // حالة المحادثة لكل مستخدم
const appointments = []; // الحجوزات

// ============================================
// 🤖 منطق الرد الآلي
// ============================================

function getResponse(userMessage, userPhone) {
  const msg = userMessage.toLowerCase().trim();
  let session = sessions.get(userPhone) || { state: 'idle', data: {} };

  // التحقق من حالة المحادثة (حجز موعد)
  if (session.state !== 'idle') {
    return handleBookingFlow(msg, userPhone, session);
  }

  // الردود على الكلمات المفتاحية

  // التحية
  if (msg.includes('مرحبا') || msg.includes('السلام') || msg.includes('هلا') || msg === 'hi' || msg === 'hello') {
    return `مرحباً بك في ${CLINIC_INFO.name}! 👋

أنا المساعد الآلي، كيف يمكنني مساعدتك؟

📋 الخدمات المتاحة:
• حجز - لحجز موعد
• أقسام - لمعرفة الأقسام والأطباء
• أسعار - لمعرفة الأسعار
• عنوان - لموقع العيادة
• ساعات - لمعرفة ساعات العمل
• تأمين - لشركات التأمين المعتمدة

أو اكتب سؤالك مباشرة 😊`;
  }

  // حجز موعد
  if (msg.includes('حجز') || msg.includes('موعد') || msg.includes('احجز')) {
    session.state = 'awaiting_department';
    session.data = {};
    sessions.set(userPhone, session);

    const deptList = CLINIC_INFO.departments.map((d, i) => `${i + 1}. ${d.name}`).join('\n');
    return `📋 حجز موعد جديد

اختر القسم المطلوب:
${deptList}

أرسل رقم القسم:`;
  }

  // الأقسام
  if (msg.includes('أقسام') || msg.includes('قسم') || msg.includes('تخصص') || msg.includes('أطباء')) {
    const deptInfo = CLINIC_INFO.departments.map(d => {
      const doctorNames = d.doctors.map(dr => dr.name).join('، ');
      return `🏥 *${d.name}*\n   👨‍⚕️ ${doctorNames}`;
    }).join('\n\n');

    return `أقسام ${CLINIC_INFO.name}:\n\n${deptInfo}\n\nللحجز أرسل "حجز"`;
  }

  // الأسعار
  if (msg.includes('سعر') || msg.includes('كم') || msg.includes('تكلفة') || msg.includes('أسعار') || msg.includes('فلوس')) {
    return `💰 أسعار الكشف في ${CLINIC_INFO.name}:

• الكشف العادي: ${CLINIC_INFO.prices.regular} ريال
• الكشف المنزلي: ${CLINIC_INFO.prices.homeVisit} ريال
• إعادة الكشف (خلال أسبوع): مجاناً

💳 طرق الدفع: نقداً، فيزا، مدى، Apple Pay، تأمين`;
  }

  // العنوان
  if (msg.includes('عنوان') || msg.includes('موقع') || msg.includes('أين') || msg.includes('مكان') || msg.includes('خريطة')) {
    return `📍 عنوان ${CLINIC_INFO.name}:

${CLINIC_INFO.address}

🗺️ رابط الخريطة: ${CLINIC_INFO.mapLink}

📞 للاستفسار: ${CLINIC_INFO.phone}`;
  }

  // ساعات العمل
  if (msg.includes('ساعات') || msg.includes('عمل') || msg.includes('مواعيد') || msg.includes('فتح') || msg.includes('متى')) {
    return `🕐 ساعات العمل:

${CLINIC_INFO.workingHours}

الجمعة: عطلة

📞 للحالات الطارئة: ${CLINIC_INFO.emergencyPhone}`;
  }

  // التأمين
  if (msg.includes('تأمين') || msg.includes('بوبا') || msg.includes('تعاونية') || msg.includes('ميدغلف')) {
    return `✅ شركات التأمين المعتمدة:

${CLINIC_INFO.insurance.map(i => `• ${i}`).join('\n')}

يرجى إحضار بطاقة التأمين عند الزيارة.`;
  }

  // كشف منزلي
  if (msg.includes('منزلي') || msg.includes('منزل') || msg.includes('بيت') || msg.includes('زيارة')) {
    return `🏠 خدمة الكشف المنزلي:

نوفر خدمة الكشف المنزلي في جميع أنحاء الرياض.

💰 السعر: ${CLINIC_INFO.prices.homeVisit} ريال
📞 للحجز: ${CLINIC_INFO.phone}

⏰ متاح يومياً من 10 صباحاً حتى 8 مساءً`;
  }

  // نتائج التحاليل
  if (msg.includes('نتائج') || msg.includes('تحاليل') || msg.includes('فحوصات') || msg.includes('مختبر')) {
    return `🔬 نتائج التحاليل:

للاستعلام عن نتائج التحاليل:
1. أرسل رقم الملف
2. أو اتصل على: ${CLINIC_INFO.phone}

⏰ النتائج عادةً تكون جاهزة خلال 24-48 ساعة`;
  }

  // طوارئ
  if (msg.includes('طوارئ') || msg.includes('طارئ') || msg.includes('عاجل') || msg.includes('إسعاف')) {
    return `🚨 للحالات الطارئة:

📞 اتصل فوراً: ${CLINIC_INFO.emergencyPhone}

أو توجه لأقرب مستشفى.

⚠️ لا تنتظر الرد على الرسائل في الحالات الطارئة!`;
  }

  // رد افتراضي
  return `شكراً لتواصلك مع ${CLINIC_INFO.name}! 🏥

لم أفهم سؤالك. يمكنك:

1️⃣ كتابة "حجز" لحجز موعد
2️⃣ كتابة "أقسام" لمعرفة الأقسام
3️⃣ كتابة "أسعار" لمعرفة التكاليف
4️⃣ الاتصال على: ${CLINIC_INFO.phone}

أو أعد صياغة سؤالك 😊`;
}

// ============================================
// 📅 إدارة حجز المواعيد
// ============================================

function handleBookingFlow(msg, userPhone, session) {
  const { state, data } = session;

  switch (state) {
    case 'awaiting_department': {
      const deptIndex = parseInt(msg) - 1;
      const dept = CLINIC_INFO.departments[deptIndex];

      if (dept) {
        data.department = dept;
        session.state = 'awaiting_doctor';
        sessions.set(userPhone, session);

        const doctorList = dept.doctors.map((d, i) => `${i + 1}. ${d.name}`).join('\n');
        return `✅ تم اختيار قسم ${dept.name}

👨‍⚕️ اختر الطبيب:
${doctorList}

أرسل رقم الطبيب:`;
      }
      return '❌ اختيار غير صحيح. أرسل رقم القسم من القائمة.';
    }

    case 'awaiting_doctor': {
      const doctorIndex = parseInt(msg) - 1;
      const doctor = data.department.doctors[doctorIndex];

      if (doctor) {
        data.doctor = doctor;
        session.state = 'awaiting_date';
        sessions.set(userPhone, session);

        const dates = getNextDays(7);
        const dateList = dates.map((d, i) => `${i + 1}. ${d}`).join('\n');
        return `✅ تم اختيار ${doctor.name}

📅 اختر التاريخ:
${dateList}

أرسل رقم التاريخ:`;
      }
      return '❌ اختيار غير صحيح. أرسل رقم الطبيب من القائمة.';
    }

    case 'awaiting_date': {
      const dateIndex = parseInt(msg) - 1;
      const dates = getNextDays(7);
      const selectedDate = dates[dateIndex];

      if (selectedDate) {
        data.date = selectedDate;
        session.state = 'awaiting_time';
        sessions.set(userPhone, session);

        const timeList = data.doctor.times.map((t, i) => `${i + 1}. ${t}`).join('\n');
        return `✅ تم اختيار ${selectedDate}

⏰ اختر الوقت:
${timeList}

أرسل رقم الوقت:`;
      }
      return '❌ اختيار غير صحيح. أرسل رقم التاريخ من القائمة.';
    }

    case 'awaiting_time': {
      const timeIndex = parseInt(msg) - 1;
      const selectedTime = data.doctor.times[timeIndex];

      if (selectedTime) {
        data.time = selectedTime;
        session.state = 'awaiting_name';
        sessions.set(userPhone, session);

        return `✅ تم اختيار الساعة ${selectedTime}

👤 الرجاء إدخال اسم المريض الكامل:`;
      }
      return '❌ اختيار غير صحيح. أرسل رقم الوقت من القائمة.';
    }

    case 'awaiting_name': {
      if (msg.length >= 3) {
        data.patientName = msg;
        session.state = 'confirming';
        sessions.set(userPhone, session);

        return `📋 تأكيد الحجز:

🏥 القسم: ${data.department.name}
👨‍⚕️ الطبيب: ${data.doctor.name}
📅 التاريخ: ${data.date}
⏰ الوقت: ${data.time}
👤 المريض: ${data.patientName}

✅ للتأكيد أرسل "نعم"
❌ للإلغاء أرسل "لا"`;
      }
      return '❌ الرجاء إدخال الاسم الكامل.';
    }

    case 'confirming': {
      if (msg === 'نعم' || msg === 'yes' || msg === '1' || msg === 'تأكيد') {
        // حفظ الحجز
        const appointmentId = generateId();
        appointments.push({
          id: appointmentId,
          phone: userPhone,
          department: data.department.name,
          doctor: data.doctor.name,
          date: data.date,
          time: data.time,
          patientName: data.patientName,
          status: 'confirmed',
          createdAt: new Date()
        });

        // إعادة تعيين الجلسة
        sessions.delete(userPhone);

        return `✅ تم تأكيد الحجز بنجاح!

🎫 رقم الحجز: ${appointmentId}

📌 تفاصيل الموعد:
🏥 ${data.department.name}
👨‍⚕️ ${data.doctor.name}
📅 ${data.date}
⏰ ${data.time}

⏰ سنرسل لك تذكيراً قبل الموعد.

شكراً لاختيارك ${CLINIC_INFO.name}! 🌟`;
      } else if (msg === 'لا' || msg === 'no' || msg === '2' || msg === 'إلغاء') {
        sessions.delete(userPhone);
        return '❌ تم إلغاء الحجز.\n\nكيف يمكنني مساعدتك؟';
      }
      return 'الرجاء الإجابة بـ "نعم" للتأكيد أو "لا" للإلغاء.';
    }

    default:
      sessions.delete(userPhone);
      return getResponse(msg, userPhone);
  }
}

// ============================================
// 🛠️ دوال مساعدة
// ============================================

function getNextDays(count) {
  const days = [];
  const arabicDays = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

  for (let i = 1; i <= count; i++) {
    const date = new Date();
    date.setDate(date.getDate() + i);

    // تخطي الجمعة
    if (date.getDay() === 5) continue;

    const dayName = arabicDays[date.getDay()];
    const dateStr = `${date.getDate()}/${date.getMonth() + 1}`;
    days.push(`${dayName} ${dateStr}`);
  }
  return days.slice(0, count);
}

function generateId() {
  return 'APT' + Math.random().toString(36).substr(2, 6).toUpperCase();
}

// ============================================
// 📡 نقاط النهاية (Endpoints)
// ============================================

// استقبال رسائل WhatsApp من Twilio
app.post('/webhook', (req, res) => {
  const incomingMessage = req.body.Body;
  const from = req.body.From;

  console.log(`📩 رسالة من ${from}: ${incomingMessage}`);

  const response = getResponse(incomingMessage, from);

  const twiml = new twilio.twiml.MessagingResponse();
  twiml.message(response);

  console.log(`📤 الرد: ${response.substring(0, 100)}...`);

  res.type('text/xml');
  res.send(twiml.toString());
});

// عرض الحجوزات (API للوحة التحكم)
app.get('/api/appointments', (req, res) => {
  res.json(appointments);
});

// صفحة الحالة
app.get('/', (req, res) => {
  res.send(`
    <html dir="rtl">
      <head>
        <title>بوت واتساب - ${CLINIC_INFO.name}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 40px; background: #f0f0f0; }
          .container { max-width: 600px; margin: auto; background: white; padding: 30px; border-radius: 10px; }
          h1 { color: #25D366; }
          .status { color: green; font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="container">
          <h1>🤖 بوت واتساب الطبي</h1>
          <p><strong>${CLINIC_INFO.name}</strong></p>
          <p class="status">✅ الخادم يعمل بنجاح</p>
          <hr>
          <p>📊 عدد الحجوزات: ${appointments.length}</p>
          <p>👥 المحادثات النشطة: ${sessions.size}</p>
        </div>
      </body>
    </html>
  `);
});

// ============================================
// 🚀 تشغيل الخادم
// ============================================

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════╗
║  🏥 بوت واتساب الطبي - ${CLINIC_INFO.name}
║  ✅ الخادم يعمل على المنفذ ${PORT}
║  📡 Webhook: /webhook
╚════════════════════════════════════════════╝
  `);
});
