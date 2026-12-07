import React, {createContext, useContext, useState} from 'react';

export type Language = 'en' | 'te';

export const translations = {
  en: {
    claimOffer: 'Claim Offer',
    onlyLeft: 'Only {n} passes left',
    unlimitedVisits: 'Unlimited visits',
    servicesIncluded: '5 services included',
    siddipetStore: 'Siddipet Store',
    IncludedInYourPass: '5 Services Included in Your Pass',
    IncludedSub: 'Enjoy all 5 tyre and wheel care services unlimited times for a full year.',
    IncludedBadge: 'Included · Unlimited',
    WhatDriversSay: 'What Drivers Say',
    WhatDriversSaySub: 'Trusted by 1,200+ car and SUV owners across Siddipet.',
    HowItWorks: 'How it works',
    Step1Title: 'Fill the form & get your pass',
    Step1Body: 'Enter your name and mobile number. Choose online payment or pay when you visit our shop.',
    Step2Title: 'Show your voucher code at the store',
    Step2Body: 'Get an instant digital voucher with a unique code. Just show it on your phone at Manikanta Wheels.',
    Step3Title: 'Enjoy unlimited services for 1 full year',
    Step3Body: 'Come in anytime between 01 Feb 2027 and 01 Feb 2028 for any of the 5 services — as many times as you need.',
    TermsAndFaq: 'Terms & FAQ',
    Faq1Q: 'What is included in the ₹999 pass?',
    Faq1A: 'Unlimited Wheel Balancing, Wheel Alignment, Nitrogen Air refills, Tyre Change labour, and Tyre Puncture repairs for 1 registered vehicle for 1 year.',
    Faq2Q: 'Can I use the pass for multiple vehicles?',
    Faq2A: 'Each pass is valid for one vehicle (registered at your first visit). You can buy additional passes for other vehicles.',
    Faq3Q: 'Do I have to pay online now?',
    Faq3A: 'No. You can pay ₹999 online to activate instantly, or reserve your pass now and pay at our Siddipet shop on your first visit.',
    ClaimYourOffer: 'Claim your offer',
    Takes30Sec: 'Takes 30 seconds · Instant digital voucher',
    FullName: 'Full Name *',
    MobileNumber: 'Mobile Number *',
    EmailOptional: 'Email (optional)',
    PaymentOption: 'Payment Option',
    PayOnlineNow: 'Pay ₹{price} online now',
    PayAtStore: 'Pay at store on first visit',
    AgreeTerms: 'I agree to the offer terms (valid for 1 vehicle, 1 year).',
    GetMyPass: 'Get My ₹{price} Pass',
    SecureNote: '100% secure · Show voucher at store to redeem',
    PassReserved: 'Your Pass is Ready!',
    VoucherCode: 'Voucher Code',
    ShowCodeAtShop: 'Screenshot or save this code. Show it at Tyre Mafia Siddipet to redeem.',
    OpenFullPass: 'Open Full Voucher & QR',
    ShareOnWhatsApp: 'Share / Save on WhatsApp',
    BookAnotherPass: 'Book another pass',
    VisitUsInSiddipet: 'Visit Us in Siddipet',
    OpenDaily: 'Open daily · 9:00 AM – 8:30 PM · Walk-ins welcome with your pass.',
    AddressLabel: 'Address:',
    CallUsLabel: 'Call us:',
    CallNow: 'Call {phone}',
    GetDirections: 'Get Directions',
    OwnerPortal: 'Owner Admin',
  },
  te: {
    claimOffer: 'ఆఫర్ పొందండి',
    onlyLeft: 'కేవలం {n} పాస్‌లు మాత్రమే మిగిలి ఉన్నాయి',
    unlimitedVisits: 'అపరిమిత విజిట్స్',
    servicesIncluded: '5 సర్వీసులు కలిపి',
    siddipetStore: 'సిద్దిపేట స్టోర్',
    IncludedInYourPass: 'మీ పాస్‌లో చేర్చబడిన 5 సర్వీసులు',
    IncludedSub: 'పూర్తి ఒక సంవత్సరం పాటు ఈ 5 టైర్ మరియు వీల్ సర్వీసులను అపరిమితంగా పొందండి.',
    IncludedBadge: 'చేర్చబడింది · అపరిమితం',
    WhatDriversSay: 'కస్టమర్ల అభిప్రాయాలు',
    WhatDriversSaySub: 'సిద్దిపేట వ్యాప్తంగా 1,200+ కార్ & SUV యజమానుల నమ్మకం.',
    HowItWorks: 'ఇది ఎలా పనిచేస్తుంది',
    Step1Title: 'ఫారమ్ నింపి మీ పాస్ పొందండి',
    Step1Body: 'మీ పేరు మరియు మొబైల్ నంబర్ నమోదు చేయండి. ఆన్‌లైన్ పేమెంట్ లేదా షాప్‌లో చెల్లించే ఆప్షన్ ఎంచుకోండి.',
    Step2Title: 'స్టోర్‌లో మీ వౌచర్ కోడ్ చూపించండి',
    Step2Body: 'ప్రత్యేక కోడ్ మరియు QR తో డిజిటల్ వౌచర్ పొందండి. మణికంఠ వీల్స్‌లో మీ ఫోన్‌లో చూపించండి.',
    Step3Title: '1 పూర్తి సంవత్సరం అపరిమిత సర్వీసులు పొందండి',
    Step3Body: '5 సర్వీసుల కోసం ఎప్పుడైనా విజిట్ చేయండి — ఎన్నిసార్లయినా ఉపయోగించుకోవచ్చు.',
    TermsAndFaq: 'నిబంధనలు & తరచుగా అడిగే ప్రశ్నలు',
    Faq1Q: '₹999 పాస్‌లో ఏమి ఉంటాయి?',
    Faq1A: 'వీల్ బ్యాలెన్సింగ్, వీల్ అలైన్‌మెంట్, నైట్రోజన్ ఎయిర్, టైర్ చేంజ్ మరియు టైర్ పంక్చర్ రిపేర్ 1 వాహనానికి 1 సంవత్సరం అపరిమితం.',
    Faq2Q: 'ఒకటి కంటే ఎక్కువ వాహనాలకు వాడవచ్చా?',
    Faq2A: 'ప్రతి పాస్ ఒక వాహనానికి మాత్రమే చెల్లుతుంది. ఇతర వాహనాల కోసం అదనపు పాస్‌లు తీసుకోవచ్చు.',
    Faq3Q: 'ఇప్పుడే ఆన్‌లైన్‌లో చెల్లించాలా?',
    Faq3A: 'అవసరం లేదు. ఆన్‌లైన్‌లో చెల్లించవచ్చు లేదా మీ మొదటి విజిట్‌లో సిద్దిపేట షాప్‌లో చెల్లించవచ్చు.',
    ClaimYourOffer: 'మీ ఆఫర్‌ను బుక్ చేసుకోండి',
    Takes30Sec: '30 సెకన్లలో పూర్తవుతుంది · తక్షణ డిజిటల్ వౌచర్',
    FullName: 'పూర్తి పేరు *',
    MobileNumber: 'మొబైల్ నంబర్ *',
    EmailOptional: 'ఈమెయిల్ (ఐచ్ఛికం)',
    PaymentOption: 'పేమెంట్ ఆప్షన్',
    PayOnlineNow: 'ఇప్పుడే ₹{price} ఆన్‌లైన్‌లో చెల్లించండి',
    PayAtStore: 'మొదటి విజిట్‌లో షాప్‌లో చెల్లించండి',
    AgreeTerms: 'నేను ఆఫర్ నిబంధనలకు అంగీకరిస్తున్నాను (1 వాహనం, 1 సంవత్సరం).',
    GetMyPass: 'నా ₹{price} పాస్ పొందండి',
    SecureNote: '100% సురక్షితం · రిడీమ్ చేయడానికి స్టోర్‌లో వౌచర్ చూపించండి',
    PassReserved: 'మీ పాస్ సిద్ధంగా ఉంది!',
    VoucherCode: 'వౌచర్ కోడ్',
    ShowCodeAtShop: 'ఈ కోడ్‌ను స్క్రీన్‌షాట్ తీసుకోండి. టైర్ మాఫియా సిద్దిపేటలో చూపించండి.',
    OpenFullPass: 'పూర్తి వౌచర్ & QR చూడండి',
    ShareOnWhatsApp: 'వాట్సాప్‌లో సేవ్ / షేర్ చేయండి',
    BookAnotherPass: 'మరొక పాస్ బుక్ చేయండి',
    VisitUsInSiddipet: 'సిద్దిపేటలో మా స్టోర్‌ని సందర్శించండి',
    OpenDaily: 'ప్రతిరోజూ తెరిచి ఉంటుంది · ఉదయం 9:00 – రాత్రి 8:30 · పాస్‌తో నేరుగా రావచ్చు.',
    AddressLabel: 'చిరునామా:',
    CallUsLabel: 'కాల్ చేయండి:',
    CallNow: 'కాల్ {phone}',
    GetDirections: 'గూగుల్ మ్యాప్స్ డైరెక్షన్స్',
    OwnerPortal: 'ఓనర్ అడ్మిన్',
  },
} as const;

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: keyof typeof translations.en, vars?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
  t: (key) => translations.en[key],
});

export function LanguageProvider({children}: {children: React.ReactNode}) {
  const [lang, setLang] = useState<Language>('en');

  const t = (key: keyof typeof translations.en, vars?: Record<string, string | number>): string => {
    let str: string = translations[lang][key] || translations.en[key];
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        str = str.replace(`{${k}}`, String(v));
      }
    }
    return str;
  };

  return React.createElement(LanguageContext.Provider, {value: {lang, setLang, t}}, children);
}

export function useLanguage() {
  return useContext(LanguageContext);
}
