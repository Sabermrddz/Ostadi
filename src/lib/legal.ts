import type { Locale } from "@/lib/i18n";

/**
 * Legal copy. Kept out of the UI dictionary because it is long-form content,
 * but still fully bilingual and translated key-for-key.
 *
 * NOTE: this is a solid, market-appropriate starting draft — the checklist
 * requires a lawyer's review before the public launch.
 */

export interface LegalSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export const LAST_UPDATED = "2026-09-01";

const privacy: Record<Locale, LegalSection[]> = {
  ar: [
    {
      heading: "من نحن وما الذي تغطيه هذه السياسة",
      paragraphs: [
        "أستاذي منصة جزائرية تربط بين أساتذة الدروس الخصوصية وبين الأولياء والتلاميذ. هذه السياسة تشرح البيانات التي نجمعها، لماذا نجمعها، ومن يستطيع الوصول إليها.",
        "المنصة موجهة للسوق الجزائري حصرا، وكل المعاملات المالية فيها بالدينار الجزائري.",
      ],
    },
    {
      heading: "بيانات القاصرين — التزام خاص",
      paragraphs: [
        "جزء كبير من التلاميذ قاصرون. لهذا السبب لا ننشئ حسابات للتلاميذ القاصرين، ولا نجمع بياناتهم مباشرة منهم.",
        "بيانات التلميذ (الاسم، المستوى، المادة، الملاحظات) يدخلها الأستاذ في مساحته الخاصة لأغراض التسيير فقط، وتبقى مرئية له وحده.",
      ],
      bullets: [
        "رقم هاتف ولي الأمر لا يظهر أبدا في أي صفحة عمومية ولا في أي واجهة برمجية عمومية.",
        "لا توجد دردشة مباشرة بين الأستاذ والتلميذ داخل المنصة؛ التواصل الأول يمر عبر رقم ولي الأمر المسجل.",
        "لا نعرض أسماء التلاميذ في نتائج البحث أو في صفحات الأساتذة العمومية.",
      ],
    },
    {
      heading: "البيانات التي نجمعها",
      paragraphs: ["نجمع الحد الأدنى الضروري لتشغيل الخدمة:"],
      bullets: [
        "من الأستاذ: الاسم، البريد الإلكتروني، رقم الهاتف، الولاية، المواد والمستويات، السعر، ووثيقة إثبات الهوية.",
        "من الولي أو الزائر عند الحجز: الاسم ورقم الهاتف والموعد المقترح فقط.",
        "بيانات تقنية محدودة لتشغيل الجلسة وحماية الحساب.",
      ],
    },
    {
      heading: "وثائق التحقق",
      paragraphs: [
        "وثيقة الهوية أو الشهادة التي يرفعها الأستاذ تُخزَّن في مساحة خاصة غير عمومية، ولا يطّلع عليها إلا الفريق المكلف بالمراجعة، ولغرض واحد: التأكد من هوية الأستاذ قبل ظهوره في نتائج البحث.",
      ],
    },
    {
      heading: "من يرى ماذا",
      paragraphs: [
        "الحماية مطبقة على مستوى قاعدة البيانات نفسها (Row Level Security)، وليس فقط في الواجهة: كل أستاذ يرى تلاميذه وحصصه ومدفوعاته فقط، ولا يمكنه تقنيا الوصول لبيانات أستاذ آخر.",
      ],
    },
    {
      heading: "مدة الحفظ والحذف",
      paragraphs: [
        "نحتفظ بالبيانات ما دام الحساب نشطا. يمكن لأي أستاذ حذف بيانات تلميذ في أي وقت، ويمكنه طلب حذف حسابه بالكامل عبر البريد أدناه.",
      ],
    },
    {
      heading: "الإبلاغ والتواصل",
      paragraphs: [
        "كل بروفايل يحتوي على زر إبلاغ. أي بلاغ يتعلق بسلامة قاصر يُعالج بأولوية قصوى.",
        "للاستفسارات المتعلقة بالخصوصية: privacy@ostadi.dz",
      ],
    },
  ],
  fr: [
    {
      heading: "Qui nous sommes et ce que couvre cette politique",
      paragraphs: [
        "Ostadi est une plateforme algérienne qui met en relation des professeurs particuliers avec des parents et des élèves. Cette politique explique quelles données nous collectons, pourquoi, et qui peut y accéder.",
        "La plateforme s'adresse exclusivement au marché algérien et toutes les transactions y sont libellées en dinar algérien.",
      ],
    },
    {
      heading: "Données des mineurs — un engagement particulier",
      paragraphs: [
        "Une grande partie des élèves sont mineurs. Nous ne créons donc aucun compte pour un élève mineur et nous ne collectons pas ses données directement auprès de lui.",
        "Les informations d'un élève (nom, niveau, matière, notes) sont saisies par le professeur dans son espace privé, à des fins de gestion uniquement, et restent visibles par lui seul.",
      ],
      bullets: [
        "Le numéro du parent n'apparaît sur aucune page publique ni dans aucune API publique.",
        "Aucune messagerie directe entre professeur et élève : le premier contact passe par le numéro du parent enregistré.",
        "Les noms des élèves n'apparaissent jamais dans les résultats de recherche ni sur les profils publics.",
      ],
    },
    {
      heading: "Données collectées",
      paragraphs: ["Nous collectons le strict minimum nécessaire au service :"],
      bullets: [
        "Professeur : nom, e-mail, téléphone, wilaya, matières et niveaux, tarif, document d'identité.",
        "Parent ou visiteur lors d'une réservation : nom, téléphone et créneau souhaité uniquement.",
        "Données techniques limitées, nécessaires à la session et à la sécurité du compte.",
      ],
    },
    {
      heading: "Documents de vérification",
      paragraphs: [
        "La pièce d'identité ou le diplôme téléversé est stocké dans un espace privé, consultable uniquement par l'équipe de modération, dans un seul but : vérifier l'identité du professeur avant sa publication dans l'annuaire.",
      ],
    },
    {
      heading: "Qui voit quoi",
      paragraphs: [
        "La protection est appliquée au niveau de la base de données (Row Level Security), pas seulement dans l'interface : chaque professeur ne voit que ses élèves, ses séances et ses paiements, et ne peut techniquement pas accéder aux données d'un autre professeur.",
      ],
    },
    {
      heading: "Conservation et suppression",
      paragraphs: [
        "Les données sont conservées tant que le compte est actif. Un professeur peut supprimer les données d'un élève à tout moment et demander la suppression complète de son compte à l'adresse ci-dessous.",
      ],
    },
    {
      heading: "Signalement et contact",
      paragraphs: [
        "Chaque profil comporte un bouton de signalement. Tout signalement concernant la sécurité d'un mineur est traité en priorité absolue.",
        "Questions relatives à la vie privée : privacy@ostadi.dz",
      ],
    },
  ],
};

const terms: Record<Locale, LegalSection[]> = {
  ar: [
    {
      heading: "طبيعة الخدمة",
      paragraphs: [
        "أستاذي وسيط تقني: نوفر أداة تسيير للأستاذ وواجهة اكتشاف للأولياء. لسنا طرفا في العقد التعليمي بين الأستاذ والولي، ولا نوظّف الأساتذة ولا نحدد أسعارهم.",
      ],
    },
    {
      heading: "حدود مسؤولية المنصة",
      paragraphs: [
        "نتحقق من هوية الأستاذ قبل نشر بروفايله، لكن التحقق من الهوية ليس ضمانا لجودة التدريس ولا لسلوك الأستاذ.",
        "الاتفاق على السعر والمواعيد ومكان الدرس مسؤولية الطرفين. ننصح دائما بأن يحضر ولي الأمر أو يكون على علم كامل بمكان وتوقيت الحصص.",
      ],
    },
    {
      heading: "التزامات الأستاذ",
      paragraphs: ["بتسجيله في المنصة يلتزم الأستاذ بما يلي:"],
      bullets: [
        "تقديم معلومات صحيحة ووثيقة هوية سارية.",
        "احترام التلاميذ وعدم التواصل مع قاصر دون علم وليه.",
        "استعمال بيانات الأولياء والتلاميذ لغرض التدريس فقط.",
        "احترام القوانين الجزائرية السارية، بما فيها الالتزامات الجبائية الخاصة به.",
      ],
    },
    {
      heading: "الاشتراكات والدفع",
      paragraphs: [
        "الخطة المجانية محدودة بخمسة تلاميذ ولا تسمح بنشر بروفايل عمومي. الخطط المدفوعة سنوية وبالدينار الجزائري.",
        "في هذه المرحلة تُفعّل الخطط يدويا من طرف الإدارة بعد الطلب، إلى غاية إدماج بوابة الدفع المحلية.",
      ],
    },
    {
      heading: "التقييمات والإبلاغ",
      paragraphs: [
        "التقييم متاح فقط بعد اكتمال حصة فعلية، ومرة واحدة لكل حصة. نحتفظ بحق حذف أي تقييم مسيء أو مزيف.",
        "نحتفظ بحق تعليق أو حذف أي حساب يرد بشأنه بلاغ جدي يمس بسلامة التلاميذ، دون إشعار مسبق.",
      ],
    },
    {
      heading: "القانون المطبق",
      paragraphs: ["تخضع هذه الشروط للقانون الجزائري، والجهة القضائية المختصة هي محاكم الجزائر."],
    },
  ],
  fr: [
    {
      heading: "Nature du service",
      paragraphs: [
        "Ostadi est un intermédiaire technique : nous fournissons un outil de gestion au professeur et une interface de découverte aux parents. Nous ne sommes pas partie au contrat pédagogique, nous n'employons pas les professeurs et nous ne fixons pas leurs tarifs.",
      ],
    },
    {
      heading: "Limites de responsabilité",
      paragraphs: [
        "Nous vérifions l'identité du professeur avant la publication de son profil, mais cette vérification ne garantit ni la qualité de l'enseignement ni le comportement du professeur.",
        "Le tarif, les horaires et le lieu du cours relèvent des deux parties. Nous recommandons toujours que le parent soit présent ou pleinement informé du lieu et des horaires.",
      ],
    },
    {
      heading: "Engagements du professeur",
      paragraphs: ["En s'inscrivant, le professeur s'engage à :"],
      bullets: [
        "Fournir des informations exactes et une pièce d'identité valide.",
        "Respecter les élèves et ne jamais contacter un mineur à l'insu de son parent.",
        "N'utiliser les données des parents et des élèves qu'à des fins pédagogiques.",
        "Respecter la législation algérienne, y compris ses propres obligations fiscales.",
      ],
    },
    {
      heading: "Abonnements et paiement",
      paragraphs: [
        "La formule gratuite est limitée à cinq élèves et ne permet pas la publication d'un profil public. Les formules payantes sont annuelles et libellées en dinar algérien.",
        "À ce stade, les formules sont activées manuellement par l'administration après demande, en attendant l'intégration de la passerelle de paiement locale.",
      ],
    },
    {
      heading: "Avis et signalements",
      paragraphs: [
        "Un avis n'est possible qu'après une séance réellement terminée, une seule fois par séance. Nous nous réservons le droit de supprimer tout avis abusif ou frauduleux.",
        "Nous nous réservons le droit de suspendre ou supprimer sans préavis tout compte faisant l'objet d'un signalement sérieux touchant à la sécurité des élèves.",
      ],
    },
    {
      heading: "Droit applicable",
      paragraphs: ["Les présentes conditions sont régies par le droit algérien ; les tribunaux d'Alger sont compétents."],
    },
  ],
};

export const legalContent = { privacy, terms };
