export type NavigationGroupId =
  | 'markets'
  | 'analysis'
  | 'intelligence'
  | 'tools_and_system';

export type SectionId =
  | 'home'
  | 'global_gold'
  | 'local_gold_sanaa'
  | 'sanaa_direct'
  | 'smart_analysis'
  | 'charts'
  | 'technical_indicators'
  | 'support_resistance'
  | 'market_forecasts'
  | 'news'
  | 'economic_calendar'
  | 'alerts'
  | 'watchlist'
  | 'gold_calculator'
  | 'forecast_history'
  | 'analysis_accuracy'
  | 'strategy_backtest'
  | 'settings';

export type ActiveRoute = SectionId | 'more_hub' | 'global_vs_local';

export interface StructuralSlotItem {
  title: string;
  description: string;
  bindingLabel: string;
}

export interface AlKamelSectionMeta {
  id: SectionId;
  order: number;
  titleAr: string;
  shortTitleAr: string;
  subtitleAr: string;
  group: NavigationGroupId;
  isBottomPrimary?: boolean;
  slots: StructuralSlotItem[];
}

export const NAVIGATION_GROUPS: Record<
  NavigationGroupId,
  { id: NavigationGroupId; titleAr: string }
> = {
  markets: {
    id: 'markets',
    titleAr: 'السوق والأسعار',
  },
  analysis: {
    id: 'analysis',
    titleAr: 'التحليل والأدوات الفنية',
  },
  intelligence: {
    id: 'intelligence',
    titleAr: 'الأخبار والتقويم والمتابعة',
  },
  tools_and_system: {
    id: 'tools_and_system',
    titleAr: 'الأدوات والإعدادات',
  },
};

export const ALKAMEL_SECTIONS: AlKamelSectionMeta[] = [
  {
    id: 'home',
    order: 1,
    titleAr: 'الرئيسية',
    shortTitleAr: 'الرئيسية',
    subtitleAr: 'لوحة الملخص التنفيذي للذهب العالمي والمحلي وحالة السوق.',
    group: 'markets',
    isBottomPrimary: true,
    slots: [
      {
        title: 'ملخص الأونصة العالمية (XAU/USD)',
        description: 'بطاقة السعر الفوري ونسبة التغير اليومي واتجاه الجلسة العالمية.',
        bindingLabel: 'بانتظار ربط مزود البيانات الحقيقي',
      },
      {
        title: 'ملخص سوق الذهب المحلي – اليمن',
        description: 'ملخص أسعار البيع والشراء للعيارات الأساسية والجنيه الذهب في اليمن.',
        bindingLabel: 'بانتظار ربط مزود السوق المحلي',
      },
      {
        title: 'خلاصة التحليل الذكي والاتجاه العام',
        description: 'ملخص الإشارة المجمّعة (صعود / هبوط / حياد / غير واضح) عند ربط المحرك التحليلي.',
        bindingLabel: 'بانتظار تفعيل محرك التحليل',
      },
    ],
  },
  {
    id: 'global_gold',
    order: 2,
    titleAr: 'الذهب العالمي',
    shortTitleAr: 'العالمي',
    subtitleAr: 'متابعة سعر الأونصة الفوري XAU/USD والجلسات العالمية.',
    group: 'markets',
    isBottomPrimary: true,
    slots: [
      {
        title: 'السعر الفوري للأونصة (XAU/USD)',
        description: 'سعر العرض والطلب والفرق السعري وأعلى وأدنى مستوى يومي.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
      {
        title: 'الجلسات العالمية والسيولة',
        description: 'حالة جلسات لندن ونيويورك وآسيا ومؤشر الدولار المرتبط.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
      {
        title: 'أداء الأطر الزمنية',
        description: 'جدول الأداء اليومي والأسبوعي والشهري عند تفعيل مزود البيانات.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
    ],
  },
  {
    id: 'local_gold_sanaa',
    order: 3,
    titleAr: 'الذهب المحلي – اليمن',
    shortTitleAr: 'اليمن',
    subtitleAr: 'أسعار عيارات الذهب والجنيه الذهب في سوق اليمن المحلي.',
    group: 'markets',
    isBottomPrimary: true,
    slots: [
      {
        title: 'عيارات الذهب بالريال اليمني (اليمن)',
        description: 'هيكل عرض عيار 24 وعيار 21 وعيار 18 لسعري الشراء والبيع.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
      {
        title: 'الجنيه الذهب والسبائك المحلية',
        description: 'متابعة سعر الجنيه الذهب والسبائك المتداولة في سوق اليمن.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
      {
        title: 'سعر الصرف المرجعي وآخر تحديث',
        description: 'عرض مصدر التحديث المعتمد وطابع الوقت الفعلي للبيانات.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
    ],
  },
  {
    id: 'sanaa_direct',
    order: 4,
    titleAr: 'صنعاء',
    shortTitleAr: 'صنعاء',
    subtitleAr: 'جلب تلقائي مباشر لأسعار الذهب في صنعاء من boqash.com وقناة واتساب (مجوهرات الحاشدي).',
    group: 'markets',
    isBottomPrimary: true,
    slots: [
      {
        title: 'أسعار الصرف المباشرة في صنعاء',
        description: 'استخراج أسعار صرف الدولار والريال السعودي من صفحات الصرافة اليمنية.',
        bindingLabel: 'مصدر محلي مباشر',
      },
      {
        title: 'عيارات الذهب والجنيه الذهب في صنعاء',
        description: 'عرض العيارات المنشورة مع اسم المصدر ووقت التحديث وحالة البيانات.',
        bindingLabel: 'مصدر محلي مباشر / محسوب',
      },
      {
        title: 'النشرات المنشورة وسجل المصادر',
        description: 'تتبع نشرات سوق صنعاء بشفافية كاملة مع حفظ آخر قراءة للعمل بدون إنترنت.',
        bindingLabel: 'تخزين محلي بدون إنترنت',
      },
    ],
  },
  {
    id: 'smart_analysis',
    order: 5,
    titleAr: 'التحليل الذكي',
    shortTitleAr: 'التحليل',
    subtitleAr: 'قراءة شاملة للاتجاه والزخم والمخاطر وفق مؤشرات السوق.',
    group: 'analysis',
    isBottomPrimary: true,
    slots: [
      {
        title: 'تقييم الاتجاه العام والزخم',
        description: 'تجميع إشارات المؤشرات الفنية والهيكل السعري في قرار واضح.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
      {
        title: 'عوامل القوة والمخاطر',
        description: 'تفصيل الأسباب المؤيدة للاتجاه والمناطق الحرجة التي تتطلب الحذر.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
      {
        title: 'درجة وضوح الإشارة',
        description: 'تمييز الحالات الواضحة عن الحالات غير الواضحة وفق نظام الألوان الدلالي.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
    ],
  },
  {
    id: 'charts',
    order: 6,
    titleAr: 'الرسوم البيانية',
    shortTitleAr: 'الرسوم',
    subtitleAr: 'رسوم بيانية تفاعلية للشموع اليابانية والأطر الزمنية المتعددة.',
    group: 'analysis',
    slots: [
      {
        title: 'لوحة الشموع اليابانية التفاعلية',
        description: 'عرض حركة السعر عبر الأطر الزمنية (15د، 1س، 4س، يومي، أسبوعي).',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
      {
        title: 'طبقات الرسم والمؤشرات المدمجة',
        description: 'إظهار المتوسطات ومناطق الدعم والمقاومة مباشرة فوق الرسم البياني.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
    ],
  },
  {
    id: 'technical_indicators',
    order: 7,
    titleAr: 'المؤشرات الفنية',
    shortTitleAr: 'المؤشرات',
    subtitleAr: 'المتوسطات المتحركة ومؤشرات الزخم والتذبذب وحالة الإشارات.',
    group: 'analysis',
    slots: [
      {
        title: 'مؤشرات الاتجاه والمتوسطات المتحركة',
        description: 'قراءات EMA و SMA ومؤشر MACD عند ربط سلسلة الأسعار التاريخية.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
      {
        title: 'مؤشرات الزخم والتذبذب',
        description: 'قراءات RSI و Stochastic و ATR لتحديد التشبع والتقلب.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
    ],
  },
  {
    id: 'support_resistance',
    order: 8,
    titleAr: 'الدعم والمقاومة',
    shortTitleAr: 'الدعم',
    subtitleAr: 'مستويات الدعم والمقاومة المحورية ومناطق السيولة السعرية.',
    group: 'analysis',
    slots: [
      {
        title: 'مستويات المقاومة الرئيسية',
        description: 'ترتيب مستويات المقاومة القريبة والمحورية للأونصة والعيارات.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
      {
        title: 'مستويات الدعم الرئيسية',
        description: 'ترتيب مناطق الدعم والارتداد المحتملة وفق التحليل الهيكلي.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
    ],
  },
  {
    id: 'market_forecasts',
    order: 9,
    titleAr: 'توقعات السوق',
    shortTitleAr: 'التوقعات',
    subtitleAr: 'سيناريوهات حركة الذهب قصيرة ومتوسطة المدى المبنية على البيانات.',
    group: 'analysis',
    slots: [
      {
        title: 'سيناريو المدى القصير',
        description: 'نظرة استشرافية لحركة الجلسات القريبة مع شروط تحقق وإلغاء السيناريو.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
      {
        title: 'سيناريو المدى المتوسط',
        description: 'توقعات الاتجاه الأسبوعي والشهري بناءً على البيانات الحقيقية.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
    ],
  },
  {
    id: 'news',
    order: 10,
    titleAr: 'الأخبار',
    shortTitleAr: 'الأخبار',
    subtitleAr: 'آخر أخبار الذهب والبنوك المركزية والأسواق المالية العالمية.',
    group: 'intelligence',
    slots: [
      {
        title: 'موجز أخبار الذهب العالمية',
        description: 'أخبار البنوك المركزية والطلب العالمي على السبائك والاحتياطيات.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
      {
        title: 'تأثير الأخبار على السوق',
        description: 'تصنيف درجة التأثير المحتمل لكل خبر عند ربط المزود الإخباري.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
    ],
  },
  {
    id: 'economic_calendar',
    order: 11,
    titleAr: 'التقويم الاقتصادي',
    shortTitleAr: 'التقويم',
    subtitleAr: 'مواعيد البيانات الاقتصادية وقرارات الفائدة والتضخم المؤثرة على الذهب.',
    group: 'intelligence',
    slots: [
      {
        title: 'الأحداث الاقتصادية عالية التأثير',
        description: 'بيانات التضخم والفائدة والوظائف الأمريكية ومواعيد صدورها.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
      {
        title: 'المقارنة بين السابق والمتوقع والفعلي',
        description: 'عرض القيم الفعلية فور صدورها دون أي أرقام افتراضية.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
    ],
  },
  {
    id: 'alerts',
    order: 12,
    titleAr: 'التنبيهات',
    shortTitleAr: 'التنبيهات',
    subtitleAr: 'إدارة التنبيهات السعرية وتنبيهات المستويات والإشارات الفنية.',
    group: 'intelligence',
    slots: [
      {
        title: 'تنبيهات الأسعار المستهدفة',
        description: 'إعداد إشعارات فورية عند بلوغ الأونصة أو الجرام سعراً محدداً.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
      {
        title: 'تنبيهات المستويات والإشارات',
        description: 'تنبيهات اختراق الدعم والمقاومة وتغير حالة التحليل الذكي.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
    ],
  },
  {
    id: 'watchlist',
    order: 13,
    titleAr: 'قائمة المتابعة',
    shortTitleAr: 'المتابعة',
    subtitleAr: 'حفظ ومتابعة العيارات والأزواج والمستويات ذات الأولوية.',
    group: 'intelligence',
    slots: [
      {
        title: 'الأصول والعيارات المفضلة',
        description: 'قائمة مخصصة لمتابعة الأونصة العالمية وعيارات اليمن المختارة.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
      {
        title: 'المستويات السعرية قيد المراقبة',
        description: 'تثبيت نقاط مراقبة سريعة للوصول الفوري إليها.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
    ],
  },
  {
    id: 'gold_calculator',
    order: 14,
    titleAr: 'حاسبة الذهب',
    shortTitleAr: 'الحاسبة',
    subtitleAr: 'حساب قيمة الذهب حسب العيار والوزن والمصنعية والعملة.',
    group: 'tools_and_system',
    slots: [
      {
        title: 'حاسبة العيار والوزن',
        description: 'احتساب قيمة عيار 24 و 21 و 18 بناءً على الوزن بالجرام والسعر الفعلي.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
      {
        title: 'حاسبة المصنعية والعملات',
        description: 'حساب التكلفة الإجمالية وتحويل القيمة بين الدولار والريال اليمني.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
    ],
  },
  {
    id: 'forecast_history',
    order: 15,
    titleAr: 'سجل التوقعات',
    shortTitleAr: 'السجل',
    subtitleAr: 'أرشيف التوقعات السابقة ومقارنتها بالأداء الفعلي للسوق.',
    group: 'tools_and_system',
    slots: [
      {
        title: 'أرشيف التوقعات الموثق',
        description: 'سجل زمني لكل توقع صادر مع توقيت الإصدار ومستوى السعر حينها.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
      {
        title: 'نتيجة التحقق الفعلي',
        description: 'توثيق مدى تحقق كل توقع بعد انتهاء إطاره الزمني.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
    ],
  },
  {
    id: 'analysis_accuracy',
    order: 16,
    titleAr: 'إحصائيات دقة التحليل',
    shortTitleAr: 'الدقة',
    subtitleAr: 'قياس موضوعي لدقة الإشارات والتوقعات عبر الفترات الزمنية.',
    group: 'tools_and_system',
    slots: [
      {
        title: 'معدلات الدقة الإجمالية',
        description: 'إحصائيات شفافة تُحسب من السجل الحقيقي للتوقعات فقط.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
      {
        title: 'تحليل الأداء حسب الإطار الزمني',
        description: 'تفصيل الدقة عبر الإطارات القصيرة والمتوسطة بعد تراكم البيانات.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
    ],
  },
  {
    id: 'strategy_backtest',
    order: 17,
    titleAr: 'اختبار الاستراتيجيات',
    shortTitleAr: 'الاستراتيجيات',
    subtitleAr: 'اختبار قواعد التداول على البيانات التاريخية الحقيقية للذهب.',
    group: 'tools_and_system',
    slots: [
      {
        title: 'إعداد قواعد الاستراتيجية',
        description: 'تحديد شروط الدخول والخروج وإدارة المخاطر للاختبار التاريخي.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
      {
        title: 'تقرير نتائج الاختبار التاريخي',
        description: 'مقاييس الأداء ونسبة النجاح وأقصى تراجع على البيانات الحقيقية.',
        bindingLabel: 'غير مرتبط ببيانات بعد',
      },
    ],
  },
  {
    id: 'settings',
    order: 18,
    titleAr: 'الإعدادات',
    shortTitleAr: 'الإعدادات',
    subtitleAr: 'إعدادات المظهر الداكن والفاتح، الهوية البصرية، وتفضيلات التطبيق.',
    group: 'tools_and_system',
    slots: [],
  },
];

export const BOTTOM_PRIMARY_SECTIONS = ALKAMEL_SECTIONS.filter(
  (section) => section.isBottomPrimary
);

export const SEMANTIC_COLOR_SYSTEM = [
  {
    id: 'bullish',
    labelAr: 'الصعود (إيجابي)',
    usageAr: 'حالات الارتفاع والإشارات الصاعدة واختراق المقاومات.',
    hexDark: '#22C55E',
    hexLight: '#15803D',
    swatchClass: 'bg-[#15803D] dark:bg-[#22C55E]',
    textClass: 'text-[#15803D] dark:text-[#22C55E]',
  },
  {
    id: 'bearish',
    labelAr: 'الهبوط (سلبي)',
    usageAr: 'حالات التراجع والإشارات الهابطة وكسر مستويات الدعم.',
    hexDark: '#EF4444',
    hexLight: '#B91C1C',
    swatchClass: 'bg-[#B91C1C] dark:bg-[#EF4444]',
    textClass: 'text-[#B91C1C] dark:text-[#EF4444]',
  },
  {
    id: 'neutral',
    labelAr: 'الحياد أو التحذير',
    usageAr: 'حالات التذبذب الجانبي والتنبيهات الاحترازية والانتظار.',
    hexDark: '#F59E0B',
    hexLight: '#B45309',
    swatchClass: 'bg-[#B45309] dark:bg-[#F59E0B]',
    textClass: 'text-[#B45309] dark:text-[#F59E0B]',
  },
  {
    id: 'unclear',
    labelAr: 'حالة غير واضحة / بانتظار البيانات',
    usageAr: 'عند غياب إشارة حاسمة أو قبل ربط مصادر البيانات الفعلية.',
    hexDark: '#D4D4D8',
    hexLight: '#52525B',
    swatchClass: 'bg-[#52525B] dark:bg-[#D4D4D8]',
    textClass: 'text-[#52525B] dark:text-[#D4D4D8]',
  },
] as const;
