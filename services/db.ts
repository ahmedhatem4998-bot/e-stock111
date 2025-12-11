
import { KBItem, ChatLog, Feedback, LandingConfig, KnowledgeSnippet } from '../types';
import { app } from './firebase';
import { 
    getFirestore, 
    collection, 
    getDocs as getFsDocs, 
    addDoc, 
    setDoc, 
    doc, 
    getDoc, 
    query, 
    orderBy, 
    limit,
    deleteDoc 
} from 'firebase/firestore';

const dbInstance = app ? getFirestore(app) : null;

// Initial System Documentation (Derived from PDF - Full Content)
const INITIAL_DOCS = `
== دليل استخدام نظام إدارة الصيدليات e-stock (المرجع الكامل) ==

[القسم الأول: البيانات العامة وإعدادات المؤسسة]
- شاشة "البيانات العامة":
  * تشمل: كود الصيدلية، الاسم (عربي/انجليزي)، السجل التجاري، البطاقة الضريبية، اسم صاحب الصيدلية، المدير المسؤول، التليفون، الفاكس، العنوان.
  * إعدادات الفروع: تحديد إذا كانت صيدلية رئيسية أو فرع (مع IP)، ويمكن إضافة حتى 4 فروع.
  * الشعار: يوجد خيار "اختيار الصورة" لإضافة لوجو الصيدلية.
- إعدادات التشغيل:
  * المشتريات: تحديد "مخزن المشتريات الأساسي" للاستلام، وخيار "السماح بشراء أصناف منتهية الصلاحية".
  * المبيعات: تحديد "مخزن المبيعات الأساسي"، "عدد أيام فترة قبول مرتجع البيع"، خيار "ظهور رسالة المدفوع والمتبقي" (آلة حاسبة)، "ظهور رسالة تحذير تواريخ الصلاحية الأقرب"، "منع بيع كسور" (استبدال الكسور بـ 1 صحيح)، "منع بيع منتهي الصلاحية"، "إمكانية تغيير مخزن البيع مع كل فاتورة"، وتحديد "الكاشير الأساسي".
  * الحسابات: ربط "موقع توريد النقدية" و"موقع المصروفات النقدية" و"حساب الشيكات الواردة/الصادرة".
  * شريط التحذيرات: إعدادات للتنبيه قبل انتهاء الصلاحية (بالشهور) وقبل استحقاق الشيكات (بالأيام).
  * عام: لغة البحث الافتراضية، عرض الصنف في البرنامج، عرض الصنف في شاشة البحث، خيارات التنبيه بالنواقص (عند نفاذ الكمية أو الوصول لحد الطلب)، تفعيل تشغيل درج النقدية (F11).

[القسم الثاني: إعدادات الطباعة]
- طباعة فاتورة البيع:
  * نوع الطابعة: اختيار (ريسيت / A4 / عدم الطباعة).
  * خيارات الفاتورة: طباعة الفاتورة كما تم إدخالها (بدون تجميع الكميات)، مقدمة وخاتمة الفاتورة، طباعة اسم المؤسسة ورقم التليفون، طباعة السجل التجاري والضريبي، طباعة اسم العميل واسم البائع، السؤال عند كل طباعة.
  * النماذج: يوجد 8 نماذج (النموذج 5 و 7 مناسبين للدليفري لوجود العنوان).
  * حد أدنى للطباعة: لمنع طباعة فواتير أقل من مبلغ معين.
- طباعة الباركود:
  * إعدادات: اختيار الطابعة (حراري/A4)، طباعة اسم المؤسسة، رقم التليفون، السعر، تاريخ الصلاحية. مقاس الورق (في حالة A4).

[القسم الثالث: الصيانة والنسخ الاحتياطي]
- خطوات عمل النسخ الاحتياطي (Backup) بشكل صحيح:
  1. اذهب إلى شاشة "البيانات العامة" من القائمة الرئيسية.
  2. اختر تبويب "نسخ احتياطية دورية".
  3. قم بتحديد "اسم العملية" (اسم مميز للنسخة الاحتياطية).
  4. حدد "عدد الساعات": وهو الوقت الذي سيقوم النظام بأخذ نسخة احتياطية فيه تلقائياً (يفضل ضبطه كل 1 ساعة).
  5. حدد "مدة حذف النسخ القديمة" (بالأيام): حتى لا تمتلئ مساحة التخزين (يفضل ضبطها كل 2 يوم).
  6. اختر "مسار حفظ النسخ": حدد مكاناً آمناً على جهازك أو قرص خارجي لحفظ الملفات.
  7. إعدادات إضافية: يمكنك تحديد "ساعات البدء والانتهاء" للنسخ التلقائي و"أيام التشغيل".
  8. هام جداً: بعد إتمام الإعدادات والضغط على حفظ، يجب اختيار العملية التي قمت بإنشائها من القائمة ثم الضغط على زر "تشغيل للعملية" لتفعيلها.
- حجم قاعدة البيانات: لمراقبة الاستهلاك.
- فتح الدرج: زر لفتح الدرج يدوياً.
- إصدار فاتورة ورقية للتعاقد: فاتورة وهمية لا تؤثر في المخزون (للتسعير).
- تحديث النظام (Update System).

[القسم الرابع: إدارة الأصناف]
- البحث عن صنف: بالاسم، الكود، الشركة المنتجة، المورد، المجموعة، الشكل الصيدلي، المادة الفعالة، السعر (من-إلى)، النوع (دواء/غير، موقوف/غير)، خدمي/مخزني.
- إضافة صنف جديد (كارت الصنف):
  1. البيانات الأساسية: كود الصنف، الكود المختصر، الكود الدولي (باركود)، الاسم (عربي/إنجليزي)، المادة الفعالة، التصنيع (محلي/مستورد).
  2. بيانات تفصيلية: الشركة، الوصف (أقراص/شراب..)، المجموعة (فيتامين/..)، المكان (فاترينة/رف)، النوع (دواء، له تاريخ صلاحية، طباعة باركود، يظهر في الفاتورة، صنف خدمي).
  3. التسعير: سعر المستهلك، نسبة الخصم/الربح، ضريبة المبيعات، سعر التكلفة.
  4. الوحدات: الكبرى (علبة)، المتوسطة (شريط - مع عدد الوحدات)، الصغرى (قرص). تحديد "وحدة البيع" الافتراضية.
  5. تعاملات المخزون: الحد الأقصى، الحد الأدنى، حد الطلب (للنواقص).
  6. قيود التعامل: إيقاف التعامل، مسموح بالخصم، أقصى خصم.
  7. موردين الصنف: جدول يوضح الموردين ونسب الخصم السابقة.
- إضافات أخرى: وحدات الأصناف، الجرعات الدوائية، الشركات المنتجة، تقارير أصناف الشركة، أماكن الأصناف (تحديد ونقل)، مجموعات الأصناف، الشكل الصيدلي.
- تقارير الأصناف: تاريخ الإضافة، أصناف تغيرت أسعارها، أصناف تغيرت معاملات وحداتها، تعديل تكلفة الأصناف بالمخزن.

[القسم الخامس: المخازن والجرد]
- المخازن الداخلية: إضافة وتعديل المخازن.
- تحويل أصناف بين المخازن: اختيار "من مخزن" و"إلى مخزن"، إضافة الأصناف، والحفظ. (يوجد استرجاع للتحويلات وتقرير تحويلات).
- جرد وضبط الكميات:
  * شاشة الجرد: يمكن عمل "بداية جرد جديد" (تصفير وبدء عد) أو استكمال.
  * الخيارات: تحديد المخزن، الوحدة، سبب التسوية (جرد/منتهية صلاحية/مفقود).
  * الجدول: يظهر الكمية الحالية، ويتم إدخال "الكمية الجديدة" وتاريخ الصلاحية الفعلي.
  * الجرد الدوري: جرد دقيق بجميع تواريخ الصلاحية (حتى الصفرية).
- تقارير المخزون: تقرير فروق الجرد، كميات الأصناف (طبقا لتواريخ الصلاحية)، قيمة المخزون (بيع/شراء/ربح)، الأرصدة الافتتاحية، الرواكد، النواقص.

[القسم السادس: الموردين والمشتريات]
- الموردين: إضافة/تعديل بيانات المورد، تقرير عن مورد، كشف حساب مورد، الأرصدة الافتتاحية للموردين.
- فاتورة مشتريات:
  * البيانات: مخزن المشتريات، المورد، رقم الفاتورة، التاريخ، مبيعات آجل/كاش.
  * الأصناف: إضافة (كود/بحث)، الكمية، تاريخ الصلاحية، الخصم، البونص، ضريبة.
  * خيارات الصنف (كليك يمين): تعديل كارت الصنف، معاينة الرصيد والصلاحية.
  * الشريط السفلي: إجماليات (عدد الأصناف، الباركود، سعر الشراء، مصاريف إضافية).
- مرتجع شراء:
  * من فاتورة: البحث ببيانات الفاتورة لاسترجاعها.
  * بدون فاتورة: (مثل المرتجع المنتهي) اختيار المورد والأصناف يدوياً.
- تقارير المشتريات: ملخص الفواتير، الفواتير بالأصناف، حركة مشتريات صنف، إجمالي مرتجعات مورد، إجمالي مشتريات ومرتجعات (صافي)، مقارنة المشتريات بالمبيعات (للربحية)، بونص المشتريات، الأصناف الضريبية.

[القسم السابع: المبيعات (POS)]
- فاتورة البيع:
  * البيانات: مخزن البيع، العميل (إلزامي للآجل/التوصيل)، نوع الفاتورة (كاش/فيزا/آجل/توصيل منزلي/معلقة/تعاقدات).
  * الإجماليات: عدد الأصناف، خصم إضافي على الفاتورة، مصاريف إضافية (توصيل)، الملاحظات.
  * البائع: إدخال بيانات البائع (للحوافز).
  * العمليات: "جديد"، "حفظ"، "تعليق الفاتورة" (Hold)، "فواتير منزلي" (المعلقة للتوصيل)، "فواتير غير مكتملة" (استعادة بعد القفل)، "إغلاق"، "طباعة الاستخدام".
- خصائص البيع:
  * إضافة أصناف: بالباركود أو البحث (F3). يظهر تنبيه للنواقص.
  * الكمية/السعر: تعديل الكمية، والسعر (بصلاحية).
  * الحفظ: تظهر شاشة "الحاسبة" (الإجمالي، المدفوع، الباقي) ثم الطباعة.
- مرتجع المبيعات:
  * من فاتورة: البحث بالفاتورة (كاش/فيزا/آجل).
  * مبيعات استبدال: مرتجع وبيع في عملية واحدة (حساب الفرق).
- إغلاق الوردية (الدرج):
  * شاشة الكاشير: تجميع الفواتير.
  * تقفيل الدرج: النقدية الموجودة فعلياً، تحويل مبلغ (للخزينة)، الباقي بالدرج، التسليم لموظف آخر.
  * تفاصيل الدرج: تقرير بحركات البيع/المرتجع/الصرف/التوريد.
- تقارير المبيعات: فواتير المبيعات خلال فترة (بحث شامل)، الأصناف المباعة، المرتجعات، حركة بيع صنف، الأكثر مبيعا، الفواتير الملغاة، مبيعات يومية (موظفين)، مبيعات مندوبين، ربحية المبيعات.

[القسم الثامن: العملاء والتعاقدات]
- العملاء: إضافة/تعديل (فرد/شركة/تابع لتعاقد)، ربط بمندوب ومنطقة، حدود المسحوبات، خصومات، بيع بسعر الجملة.
- التعاقدات: إضافة عقد (نسبة خصم، نسبة تحمل، سقف)، إضافة عملاء للعقد، تقارير فواتير التعاقد (للمطالبات).
- تقارير العملاء: كشف حساب عميل، مشتريات العميل بالأصناف، أرصدة العملاء.

[القسم التاسع: الحسابات العامة]
- النقدية:
  * شاشة "أرصدة النقدية" (خزينة/بنك/فيزا).
  * "صرف نقدية" (لمورد/عميل/موظف/مصروفات).
  * "توريد نقدية" (من عميل/مورد/..).
  * "سحب من البنك" / "إيداع في البنك".
- الشيكات: إصدار شيك، استلام شيك، تقفيلة الشيكات (تحصيل/إيداع/إلغاء)، تقارير الشيكات (واردة/صادرة/مستحقة).
- شجرة الحسابات، القيود اليومية، قائمة الدخل، الموقف المالي.
- الشركاء: إضافة شريك، توريد رأس مال، صرف أرباح.

[القسم العاشر: شؤون العاملين (HR)]
- البيانات: الوظائف، بيانات الموظفين، طباعة بطاقة الموظف (باركود).
- الصلاحيات: التحكم الكامل في صلاحيات كل موظف (دخول، خصم، حذف، تعديل سعر، رؤية تكلفة، مرتجع، تقارير..).
- المرتبات: إعدادات (راتب شهري/ساعة، عمولة بيع)، سلف، خصومات، حوافز وبدلات، ترحيل الرواتب، صرف الرواتب.
- الحضور والانصراف: تسجيل (باركود/يدوي)، تقارير، غياب وإجازات.

[القسم الحادي عشر: الربط بين الفروع]
- تعريف الفروع والـ IP.
- تحديث بيانات المخازن (مزامنة).
- إرسال طلبية لفرع / استلام طلبية من فرع.
- تحويلات نقدية بين الفروع.
- تقارير مجمعة: المخزون الزائد، النواقص في الفروع، الأصناف غير المتوفرة، فواتير مبيعات ومشتريات الفروع.

[القسم الثاني عشر: الدعم الفني وحل المشكلات (Troubleshooting)]
- مشاكل تشغيل البرنامج (SQL Server):
  * ابحث في الويندوز عن "Services" أو "خدمات".
  * ابحث عن (SQL Server (MSSQLSERVER واضغط كليك يمين واختر "Start".
  * ابحث أيضاً عن (SQL Server Agent (MSSQLSERVER واضغط كليك يمين واختر "Start".
  * إذا كانت الخدمات تعمل بالفعل (Running) ومازالت المشكلة موجودة، قد تكون مشكلة في قاعدة البيانات ويجب الاتصال بالدعم.
- رسالة خطأ "الهارد غير مسموح له بالعمل":
  * معناها أن الهارد اللي عليه تفعيل البرنامج ليس هو الهارد الأساسي المتصل بـ sata0.
  * الحل: التأكد من توصيل الهارد الأساسي في المدخل (sata0) في اللوحة الأم (Motherboard).
  * إذا كان متصلاً بالفعل بـ sata0، قم بعمل إعادة تشغيل (Restart) للجهاز، فقد تكون "تهنيجة" ويندوز.
- طريقة عمل تحديث للبرنامج (Update):
  1. ادخل على ملف التسطيب (Setup folder) عن طريق كليك يمين على أيقونة البرنامج واختيار "Open file location".
  2. ابحث عن أيقونة اسمها "PharmacySystemUpdate" في آخر الصفحة واضغط عليها.
  3. انتظر حتى ينتهي الشريط، ستظهر رسالة، اضغط موافق (OK).
  4. سيقوم البرنامج بالفتح تلقائياً بعد التحديث.
- مشكلة في رصيد صنف أو الأرصدة غير مضبوطة:
  1. راجع حركة الصنف من شاشة "المخازن" وشوف الحركات التي تمت عليه.
  2. افتح تقرير "حركة صنف في المخزن".
  3. ابحث عن الصنف خلال الفترة المطلوبة وراجع الحركات (بيع/شراء/مرتجع).
  * ملاحظة هامة: لو الصنف له أكثر من تاريخ صلاحية، راجع حركة كل تاريخ صلاحية بشكل منفصل.
  * يمكنك ترتيب الجدول بضغط كلمة "تاريخ الصلاحية" في رأس العمود لسهولة المراجعة.
`;

// Initial Seed Data (KB extracted highlights)
const INITIAL_KB: KBItem[] = [
  {
    id: '1',
    question: 'نسيت كلمة السر',
    answer: 'من شاشة الدخول، اضغط على "نسيت كلمة السر" وسيتم إرسال كود استعادة.',
    tags: ['password', 'login']
  },
  {
    id: '2',
    question: 'كيفية إضافة صنف جديد',
    answer: 'من قائمة "الأصناف" > "إضافة صنف جديد". أدخل الكود والاسم (عربي/انجليزي)، السعر، والوحدات. تأكد من تحديد "دواء" إذا كان له تاريخ صلاحية.',
    tags: ['add item', 'inventory']
  },
  {
    id: '3',
    question: 'عملية الجرد',
    answer: 'من قائمة "المخازن" > "جرد وضبط الكميات". اختر "بداية جرد جديد" لتصفير الكميات وبدء العد، أو استكمال. أدخل الكمية الفعلية واحفظ.',
    tags: ['stocktaking', 'inventory']
  },
  {
    id: '4',
    question: 'صلاحيات الموظفين',
    answer: 'من "شؤون العاملين" > "الموظفين". اختر الموظف وحدد الصلاحيات (مثل الحذف، تعديل السعر، الخصم) من تبويب الصلاحيات.',
    tags: ['hr', 'permissions']
  },
  {
    id: '5',
    question: 'طريقة عمل نسخة احتياطية (Backup)',
    answer: 'من "البيانات العامة" > "نسخ احتياطية دورية". حدد اسم العملية، التكرار (يفضل كل ساعة)، مدة الحذف (يفضل يومين)، ومسار الحفظ. هام: اضغط "تشغيل للعملية" بعد الحفظ.',
    tags: ['backup', 'data']
  }
];

const INITIAL_LANDING_CONFIG: LandingConfig = {
    // Home
    heroTitle: "نبتكر الحلول، \nلتبسيط أعمالك.",
    heroSubtitle: "Modern Soft تقدم أقوى الأنظمة المحاسبية والإدارية. اكتشف نظام e-stock لإدارة الصيدليات بمفهوم جديد من الذكاء والسرعة.",
    heroButtonText: "تحدث مع المساعد الذكي",
    featuresTitle: "لماذا تختار e-stock؟",
    featuresSubtitle: "منظومة متكاملة تغطي كافة احتياجاتك الإدارية",
    features: [
        { title: 'إدارة مخزون ذكية', desc: 'تنبيهات تلقائية للنواقص وتواريخ الصلاحية لضمان عدم الخسارة.', icon: '📦' },
        { title: 'تقارير تفصيلية', desc: 'أكثر من 50 تقرير للمبيعات والأرباح وحركة الأصناف لاتخاذ قرارات دقيقة.', icon: '📊' },
        { title: 'دعم فني فوري', desc: 'مساعد ذكي يعمل بالذكاء الاصطناعي متاح 24 ساعة لحل مشاكلك.', icon: '🤖' }
    ],
    
    // General
    aboutCompanyText: "نقدم حلولاً برمجية مبتكرة لمستقبل أعمالك. شريكك التقني للنجاح.",
    contactEmail: "support@modernsoft.com",
    contactPhone: "01272000075",
    footerText: "© 2025 جميع الحقوق محفوظة لشركة Modern Soft.",

    // Products Page
    productsTitle: "حلول برمجية متكاملة",
    productsSubtitle: "نقدم مجموعة من الأنظمة المصممة خصيصاً لتناسب حجم وطبيعة عملك.",
    whatsappNumber: "201223438201", // WhatsApp Number for Demo Requests
    products: [
        { id: '1', name: 'e-stock Pharma', description: 'نظام إدارة الصيدليات المتكامل. يدعم الفاتورة الإلكترونية، إدارة المخزون، والربط بين الفروع.', image: 'https://placehold.co/400x300/e6f2ff/0066cc?text=e-stock+Pharma', price: 'تبدأ من 5000 ج.م' },
        { id: '2', name: 'e-stock Retail', description: 'نظام الكاشير ونقاط البيع للانشطة التجارية. سهولة في الاستخدام ودقة في الحسابات.', image: 'https://placehold.co/400x300/fff0e6/cc6600?text=e-stock+Retail', price: '4500 ج.م' },
        { id: '3', name: 'e-stock Restaurant', description: 'نظام إدارة المطاعم والكافيهات. يدعم التيك أواي، الصالة، والدليفري مع شاشات للمطبخ.', image: 'https://placehold.co/400x300/e6ffe6/006600?text=e-stock+Resto', price: 'تبدأ من 4000 ج.م' }
    ],

    // About Page
    aboutPageTitle: "من نحن",
    aboutPageContent: "تأسست Modern Soft برؤية واضحة وهي تمكين الشركات والمؤسسات من خلال حلول برمجية ذكية ومبتكرة. نحن نؤمن بأن التكنولوجيا هي المحرك الأساسي للنمو، ولذلك نسعى دائماً لتقديم أنظمة تجمع بين سهولة الاستخدام وقوة الأداء.\n\nفريقنا مكون من نخبة من المطورين والخبراء الماليين الذين يعملون بشغف لفهم تحديات السوق وتقديم حلول حقيقية لها. نفخر بخدمة أكثر من 1000 عميل في مختلف القطاعات، من الصيدليات والمتاجر إلى الشركات الكبرى.\n\nرسالتنا هي تبسيط الإدارة المعقدة، وجعل التكنولوجيا في متناول الجميع.",
    aboutPageImage: "https://placehold.co/800x600/f3f4f6/9ca3af?text=Modern+Soft+Team",

    // Contact Page
    contactPageTitle: "تواصل معنا",
    contactAddress: "برج لؤلؤة الهندسة, بجوار كلية الهندسة_شبين الكوم_المنوفية",
    contactMapUrl: "https://maps.google.com/maps?q=30.558778,31.015796&z=15&output=embed"
};

const KEYS = {
  KB: 'masri_agent_kb',
  LOGS: 'masri_agent_logs',
  FEEDBACK: 'masri_agent_feedback',
  ADMIN_PASS: 'masri_agent_admin_pass',
  LICENSE: 'masri_agent_license',
  DOCS: 'masri_agent_docs',
  LANDING: 'masri_agent_landing_config',
  SNIPPETS: 'masri_agent_snippets'
};

const SCREEN_IMAGES: Record<string, string> = {
  sales: 'https://placehold.co/600x400/png?text=Sales+POS',
  purchases: 'https://placehold.co/600x400/png?text=Purchases',
  inventory: 'https://placehold.co/600x400/png?text=Inventory',
  login: 'https://placehold.co/600x400/png?text=Login',
  barcode: 'https://placehold.co/600x400/png?text=Barcode',
  settings: 'https://placehold.co/600x400/png?text=Settings',
  customers: 'https://placehold.co/600x400/png?text=Customers',
  reports: 'https://placehold.co/600x400/png?text=Reports'
};

// --- Helper Functions for Async DB ---

export const db = {
  getKB: async (): Promise<KBItem[]> => {
    // KB is usually static or mostly static
    const data = localStorage.getItem(KEYS.KB);
    return data ? JSON.parse(data) : INITIAL_KB;
  },

  saveKB: async (items: KBItem[]) => {
    localStorage.setItem(KEYS.KB, JSON.stringify(items));
  },

  searchKB: async (query: string): Promise<string | null> => {
    const items = await db.getKB();
    const q = query.toLowerCase();
    const match = items.find(item => 
      item.question.includes(q)
    );
    return match ? match.answer : null;
  },

  getDocs: async (): Promise<string> => {
    if (dbInstance) {
        try {
            const docRef = doc(dbInstance, "system", "documentation");
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                return docSnap.data().text || INITIAL_DOCS;
            }
        } catch (e) {
            console.error("Firestore getDocs error, falling back to local", e);
        }
    }
    return localStorage.getItem(KEYS.DOCS) || INITIAL_DOCS;
  },

  saveDocs: async (text: string) => {
    if (dbInstance) {
        try {
            await setDoc(doc(dbInstance, "system", "documentation"), { text });
        } catch (e) {
            console.error("Firestore saveDocs error", e);
        }
    }
    localStorage.setItem(KEYS.DOCS, text);
  },

  resetDocs: async (): Promise<number> => {
    if (dbInstance) {
        try {
            await deleteDoc(doc(dbInstance, "system", "documentation"));
        } catch (e) { console.error(e); }
    }
    localStorage.removeItem(KEYS.DOCS);
    return INITIAL_DOCS.length;
  },

  // Updated to use Firestore for snippets
  getSnippets: async (): Promise<KnowledgeSnippet[]> => {
      if (dbInstance) {
          try {
              const q = query(collection(dbInstance, "snippets"), orderBy("timestamp", "desc"));
              const querySnapshot = await getFsDocs(q);
              return querySnapshot.docs.map(d => d.data() as KnowledgeSnippet);
          } catch (e) {
              console.error("Firestore getSnippets error", e);
          }
      }
      const data = localStorage.getItem(KEYS.SNIPPETS);
      return data ? JSON.parse(data) : [];
  },

  addSnippet: async (snippet: KnowledgeSnippet) => {
      if (dbInstance) {
          try {
              await setDoc(doc(dbInstance, "snippets", snippet.id), snippet);
          } catch (e) {
              console.error("Firestore addSnippet error", e);
          }
      }
      // Keep local sync for redundancy or offline dev
      const snippets = await db.getSnippets(); // This gets from FS if avail, or Local. 
      // Note: In hybrid mode this logic is tricky, usually we'd strictly prefer one. 
      // For simplicity here, we write to both if possible, read from FS first.
      
      const data = localStorage.getItem(KEYS.SNIPPETS);
      const localSnippets = data ? JSON.parse(data) : [];
      localSnippets.unshift(snippet);
      localStorage.setItem(KEYS.SNIPPETS, JSON.stringify(localSnippets));
  },

  deleteSnippet: async (id: string) => {
      if (dbInstance) {
          try {
              await deleteDoc(doc(dbInstance, "snippets", id));
          } catch (e) { console.error(e); }
      }
      const data = localStorage.getItem(KEYS.SNIPPETS);
      if (data) {
          const snippets = JSON.parse(data) as KnowledgeSnippet[];
          const filtered = snippets.filter(s => s.id !== id);
          localStorage.setItem(KEYS.SNIPPETS, JSON.stringify(filtered));
      }
  },

  getLogs: async (): Promise<ChatLog[]> => {
    if (dbInstance) {
        try {
            const q = query(collection(dbInstance, "logs"), orderBy("timestamp", "desc"), limit(100));
            const querySnapshot = await getFsDocs(q);
            return querySnapshot.docs.map(d => d.data() as ChatLog);
        } catch (e) {
            console.error("Firestore getLogs error, falling back to local", e);
        }
    }
    const data = localStorage.getItem(KEYS.LOGS);
    return data ? JSON.parse(data) : [];
  },

  addLog: async (log: ChatLog) => {
    if (dbInstance) {
        try {
            await setDoc(doc(dbInstance, "logs", log.id), log);
        } catch (e) {
            console.error("Firestore addLog error", e);
        }
    }
    const localData = localStorage.getItem(KEYS.LOGS);
    const localLogs = localData ? JSON.parse(localData) : [];
    localLogs.unshift(log);
    localStorage.setItem(KEYS.LOGS, JSON.stringify(localLogs));
  },

  getFeedback: async (): Promise<Feedback[]> => {
    if (dbInstance) {
        try {
            const q = query(collection(dbInstance, "feedback"), orderBy("timestamp", "desc"), limit(100));
            const querySnapshot = await getFsDocs(q);
            return querySnapshot.docs.map(d => d.data() as Feedback);
        } catch (e) {
            console.error("Firestore getFeedback error", e);
        }
    }
    const data = localStorage.getItem(KEYS.FEEDBACK);
    return data ? JSON.parse(data) : [];
  },

  addFeedback: async (feedback: Feedback) => {
    if (dbInstance) {
        try {
            await addDoc(collection(dbInstance, "feedback"), feedback);
        } catch (e) {
            console.error("Firestore addFeedback error", e);
        }
    }
    const data = localStorage.getItem(KEYS.FEEDBACK);
    const items = data ? JSON.parse(data) : [];
    items.unshift(feedback);
    localStorage.setItem(KEYS.FEEDBACK, JSON.stringify(items));
  },

  getAdminPassword: async (): Promise<string> => {
    if (dbInstance) {
        try {
            const docRef = doc(dbInstance, "settings", "admin");
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                return docSnap.data().password || 'admin123';
            }
        } catch (e) { /* ignore */ }
    }
    return localStorage.getItem(KEYS.ADMIN_PASS) || 'admin123';
  },

  saveAdminPassword: async (pass: string) => {
    if (dbInstance) {
        try {
            await setDoc(doc(dbInstance, "settings", "admin"), { password: pass });
        } catch (e) { /* ignore */ }
    }
    localStorage.setItem(KEYS.ADMIN_PASS, pass);
  },

  getLicense: (): string | null => {
      return localStorage.getItem(KEYS.LICENSE);
  },

  activateLicense: (key: string): boolean => {
      if (key.trim().toUpperCase().startsWith('ESTOCK-')) {
          localStorage.setItem(KEYS.LICENSE, key.trim());
          return true;
      }
      return false;
  },

  getScreenImage: (screenName: string): string | null => {
    return SCREEN_IMAGES[screenName?.toLowerCase()] || null;
  },

  // Updated to use Firestore for Landing Page Config
  getLandingConfig: async (): Promise<LandingConfig> => {
    if (dbInstance) {
        try {
            const docRef = doc(dbInstance, "settings", "landing");
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                // Merge with initial to ensure structure integrity
                return { ...INITIAL_LANDING_CONFIG, ...docSnap.data() } as LandingConfig;
            }
        } catch (e) {
            console.error("Firestore getLandingConfig error", e);
        }
    }
    
    // Fallback to LocalStorage
    const data = localStorage.getItem(KEYS.LANDING);
    if (!data) return INITIAL_LANDING_CONFIG;
    try {
        const parsed = JSON.parse(data);
        return { ...INITIAL_LANDING_CONFIG, ...parsed };
    } catch (e) {
        return INITIAL_LANDING_CONFIG;
    }
  },

  saveLandingConfig: async (config: LandingConfig) => {
      if (dbInstance) {
          try {
              await setDoc(doc(dbInstance, "settings", "landing"), config);
          } catch (e) {
              console.error("Firestore saveLandingConfig error", e);
          }
      }
      localStorage.setItem(KEYS.LANDING, JSON.stringify(config));
  }
};
