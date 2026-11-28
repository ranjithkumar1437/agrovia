import { SupportedLanguage } from '@mandimitra/shared';

export interface LandingFeature {
  title: string;
  description: string;
}

export interface LandingCopy {
  nav: {
    home: string;
    features: string;
    howItWorks: string;
    livePrices: string;
    about: string;
    login: string;
    getStarted: string;
    languageLabel: string;
    menuLabel: string;
  };
  hero: {
    headline: string;
    subhead: string;
    primaryCta: string;
    secondaryCta: string;
    sampleBadge: string;
    sampleNote: string;
    mockMandiLabel: string;
    mockVoiceLabel: string;
    mockVoiceHint: string;
    mockPrices: string;
    mockModal: string;
    mockMsp: string;
  };
  trust: {
    title: string;
    items: string[];
  };
  features: {
    title: string;
    subtitle: string;
    items: LandingFeature[];
  };
  how: {
    title: string;
    subtitle: string;
    steps: string[];
  };
  cta: {
    headline: string;
    primary: string;
    secondary: string;
  };
  footer: {
    productTitle: string;
    product: [string, string, string, string];
    featuresTitle: string;
    features: [string, string, string, string];
    supportTitle: string;
    support: [string, string, string, string];
    privacy: string;
    terms: string;
    languageTitle: string;
    tagline: string;
  };
}

const en: LandingCopy = {
  nav: {
    home: 'Home',
    features: 'Features',
    howItWorks: 'How It Works',
    livePrices: 'Live Mandi Prices',
    about: 'About',
    login: 'Login',
    getStarted: 'Get Started',
    languageLabel: 'Choose Language',
    menuLabel: 'Main menu',
  },
  hero: {
    headline: "Every Farmer's Voice. Every Fair Price.",
    subhead:
      "Know your crop's market value, compare trader offers, and make confident selling decisions — powered by verified market data and multilingual AI.",
    primaryCta: 'Explore Mandi Prices',
    secondaryCta: 'Start Free',
    sampleBadge: 'Sample',
    sampleNote: 'Illustration only — real prices come from verified market data.',
    mockMandiLabel: 'Mandi Prices',
    mockVoiceLabel: 'Voice assistant',
    mockVoiceHint: 'Ask in Telugu, Hindi or English',
    mockPrices: 'Price range',
    mockModal: 'Modal price',
    mockMsp: 'Government MSP',
  },
  trust: {
    title: 'Built on verified sources',
    items: [
      'Government Agmarknet data integration',
      'Multilingual voice support — Telugu, Hindi, English',
      'Transparent price comparisons you can check yourself',
      'Offline-aware experience that keeps working without data',
    ],
  },
  features: {
    title: 'Everything you need before you sell',
    subtitle:
      'One companion for voice queries, market rates, fair-price checks and your earnings — in your language.',
    items: [
      {
        title: 'AI Voice Assistant',
        description:
          'Speak your question in Telugu, Hindi or English. AGROVIA reads the offer back to you before any number is calculated.',
      },
      {
        title: 'Live Mandi Prices',
        description:
          'Verified Agmarknet arrivals for your crop and district, with every figure marked live, cached, stale, sample or unavailable.',
      },
      {
        title: 'Fair Price Evaluation',
        description:
          "Compare the trader's offer against the modal market price and MSP, with deductions shown line by line.",
      },
      {
        title: 'Crop Calculator',
        description:
          'Decimal-safe gross, deductions and net payment in rupees and paise — never a rounded guess.',
      },
      {
        title: 'MSP Information',
        description:
          'Official Government of India MSP by crop and season, always labelled as a reference price, not a guarantee.',
      },
      {
        title: 'Market History',
        description:
          'Every calculation saved locally, searchable and reopenable — even after you go offline.',
      },
    ],
  },
  how: {
    title: 'How it works',
    subtitle: 'Five steps from your field to a number you can trust.',
    steps: [
      'Select your crop.',
      'Enter your location and quantity.',
      'Check current market prices.',
      "Compare the trader's offer.",
      'Understand your estimated earnings.',
    ],
  },
  cta: {
    headline: 'Your Harvest Deserves a Fair Price.',
    primary: 'Get Started',
    secondary: 'Explore Prices',
  },
  footer: {
    productTitle: 'Product',
    product: ['Features', 'How It Works', 'Live Mandi Prices', 'Crop Calculator'],
    featuresTitle: 'Features',
    features: ['AI Voice Assistant', 'Fair Price Evaluation', 'MSP Information', 'Market History'],
    supportTitle: 'Support',
    support: ['About', 'Get Started', 'Language Support', 'Offline Mode'],
    privacy: 'Privacy',
    terms: 'Terms',
    languageTitle: 'Language',
    tagline: "Every Farmer's Voice. Every Fair Price.",
  },
};

const hi: LandingCopy = {
  nav: {
    home: 'होम',
    features: 'विशेषताएँ',
    howItWorks: 'कैसे काम करता है',
    livePrices: 'ताज़ा मंडी भाव',
    about: 'हमारे बारे में',
    login: 'लॉगिन',
    getStarted: 'शुरू करें',
    languageLabel: 'भाषा चुनें',
    menuLabel: 'मुख्य मेनू',
  },
  hero: {
    headline: 'हर किसान की आवाज़। हर फ़सल का सही दाम।',
    subhead:
      'अपनी फ़सल का बाज़ार मूल्य जानें, व्यापारी के प्रस्ताव की तुलना करें और आत्मविश्वास से बेचने का निर्णय लें — सत्यापित बाज़ार आँकड़ों और बहुभाषी AI के साथ।',
    primaryCta: 'मंडी भाव देखें',
    secondaryCta: 'मुफ़्त शुरू करें',
    sampleBadge: 'नमूना',
    sampleNote: 'केवल प्रदर्शन हेतु — असली भाव सत्यापित बाज़ार आँकड़ों से आते हैं।',
    mockMandiLabel: 'मंडी भाव',
    mockVoiceLabel: 'वॉइस सहायक',
    mockVoiceHint: 'तेलुगु, हिंदी या अंग्रेज़ी में पूछें',
    mockPrices: 'भाव सीमा',
    mockModal: 'मॉडल भाव',
    mockMsp: 'सरकारी MSP',
  },
  trust: {
    title: 'सत्यापित स्रोतों पर आधारित',
    items: [
      'सरकारी Agmarknet डेटा एकीकरण',
      'बहुभाषी वॉइस सहायता — तेलुगु, हिंदी, अंग्रेज़ी',
      'पारदर्शी मूल्य तुलना, जिसे आप खुद जाँच सकते हैं',
      'ऑफ़लाइन-सचेत अनुभव, डेटा के बिना भी काम करता रहे',
    ],
  },
  features: {
    title: 'बेचने से पहले ज़रूरी सब कुछ',
    subtitle:
      'वॉइस प्रश्न, बाज़ार भाव, उचित मूल्य जाँच और आपकी आमदनी — सब एक साथ, आपकी भाषा में।',
    items: [
      {
        title: 'AI वॉइस सहायक',
        description:
          'तेलुगु, हिंदी या अंग्रेज़ी में अपना प्रश्न बोलें। कोई भी गणना करने से पहले AGROVIA प्रस्ताव आपको सुनाकर पुष्टि माँगता है।',
      },
      {
        title: 'ताज़ा मंडी भाव',
        description:
          'आपकी फ़सल और ज़िले के सत्यापित Agmarknet आँकड़े — हर आँकड़े पर लाइव, कैश्ड, पुराना, नमूना या अनुपलब्ध का स्पष्ट लेबल।',
      },
      {
        title: 'उचित मूल्य मूल्यांकन',
        description:
          'व्यापारी के प्रस्ताव की तुलना मॉडल बाज़ार भाव और MSP से, हर कटौती पंक्ति दर पंक्ति दिखाते हुए।',
      },
      {
        title: 'फ़सल कैलकुलेटर',
        description: 'रुपये और पैसे में सटीक सकल, कटौती और शुद्ध राशि — कभी अनुमानित राउंड-ऑफ़ नहीं।',
      },
      {
        title: 'MSP जानकारी',
        description:
          'फ़सल और मौसम के अनुसार भारत सरकार का आधिकारिक MSP, हमेशा संदर्भ मूल्य के रूप में लेबल किया हुआ — गारंटी नहीं।',
      },
      {
        title: 'बाज़ार इतिहास',
        description: 'हर गणना लोकल रूप से सहेजी जाती है, खोजने योग्य है और ऑफ़लाइन में भी खुलती है।',
      },
    ],
  },
  how: {
    title: 'कैसे काम करता है',
    subtitle: 'खेत से भरोसेमंद आँकड़े तक, पाँच आसान कदम।',
    steps: [
      'अपनी फ़सल चुनें।',
      'अपना स्थान और मात्रा दर्ज करें।',
      'मौजूदा बाज़ार भाव देखें।',
      "व्यापारी के प्रस्ताव से तुलना करें।",
      'अपनी अनुमानित आमदनी समझें।',
    ],
  },
  cta: {
    headline: 'आपकी फ़सल को सही दाम मिलना चाहिए।',
    primary: 'शुरू करें',
    secondary: 'भाव देखें',
  },
  footer: {
    productTitle: 'उत्पाद',
    product: ['विशेषताएँ', 'कैसे काम करता है', 'ताज़ा मंडी भाव', 'फ़सल कैलकुलेटर'],
    featuresTitle: 'विशेषताएँ',
    features: ['AI वॉइस सहायक', 'उचित मूल्य मूल्यांकन', 'MSP जानकारी', 'बाज़ार इतिहास'],
    supportTitle: 'सहायता',
    support: ['हमारे बारे में', 'शुरू करें', 'भाषा सहायता', 'ऑफ़लाइन मोड'],
    privacy: 'गोपनीयता',
    terms: 'शर्तें',
    languageTitle: 'भाषा',
    tagline: 'हर किसान की आवाज़। हर फ़सल का सही दाम।',
  },
};

const te: LandingCopy = {
  nav: {
    home: 'హోమ్',
    features: 'ఫీచర్లు',
    howItWorks: 'ఎలా పనిచేస్తుంది',
    livePrices: 'తాజా మండి ధరలు',
    about: 'మా గురించి',
    login: 'లాగిన్',
    getStarted: 'ప్రారంభించండి',
    languageLabel: 'భాష ఎంచుకోండి',
    menuLabel: 'ప్రధాన మెనూ',
  },
  hero: {
    headline: 'ప్రతి రైతు గొంతుక. ప్రతి పంటకు న్యాయమైన ధర.',
    subhead:
      'మీ పంట మార్కెట్ విలువను తెలుసుకోండి, వ్యాపారి ఆఫర్‌ను పోల్చండి, నమ్మకంగా అమ్మే నిర్ణయం తీసుకోండి — ధృవీకరించిన మార్కెట్ డేటా, బహుభాషా AI తో.',
    primaryCta: 'మండి ధరలు చూడండి',
    secondaryCta: 'ఉచితంగా ప్రారంభించండి',
    sampleBadge: 'నమూనా',
    sampleNote: 'కేవలం ప్రదర్శన కోసం — నిజమైన ధరలు ధృవీకరించిన మార్కెట్ డేటా నుండి వస్తాయి.',
    mockMandiLabel: 'మండి ధరలు',
    mockVoiceLabel: 'వాయిస్ సహాయకుడు',
    mockVoiceHint: 'తెలుగు, హిందీ లేదా ఆంగ్లంలో అడగండి',
    mockPrices: 'ధరల పరిధి',
    mockModal: 'మోడల్ ధర',
    mockMsp: 'ప్రభుత్వ MSP',
  },
  trust: {
    title: 'ధృవీకరించిన మూలాలపై ఆధారపడి',
    items: [
      'ప్రభుత్వ Agmarknet డేటా ఇంటిగ్రేషన్',
      'బహుభాషా వాయిస్ మద్దతు — తెలుగు, హిందీ, ఆంగ్లం',
      'మీరే తనిఖీ చేసుకోగల పారదర్శక ధరల పోలిక',
      'డేటా లేనప్పుడు కూడా పనిచేసే ఆఫ్‌లైన్-అవేర్ అనుభవం',
    ],
  },
  features: {
    title: 'అమ్మే ముందు కావాల్సినవన్నీ ఒకే చోట',
    subtitle: 'వాయిస్ ప్రశ్నలు, మార్కెట్ ధరలు, న్యాయమైన ధర పరిశీలన, మీ సంపాదన — మీ భాషలో.',
    items: [
      {
        title: 'AI వాయిస్ సహాయకుడు',
        description:
          'తెలుగు, హిందీ లేదా ఆంగ్లంలో మీ ప్రశ్న మాట్లాడండి. ఏదైనా లెక్క చేసే ముందు AGROVIA ఆఫర్‌ను మీకు చెప్పి ధృర్థీకరణ అడుగుతుంది.',
      },
      {
        title: 'తాజా మండి ధరలు',
        description:
          'మీ పంట, జిల్లాకు ధృవీకరించిన Agmarknet డేటా — ప్రతి సంఖ్యపై లైవ్, కాష్డ్, పాతది, నమూనా లేదా అందుబాటులో లేదు అనే స్పష్ట లేబుల్.',
      },
      {
        title: 'న్యాయమైన ధర విశ్లేషణ',
        description:
          'వ్యాపారి ఆఫర్‌ను మోడల్ మార్కెట్ ధర, MSP తో పోల్చండి — ప్రతి తగ్గింపు వరుసవారీగా చూపిస్తుంది.',
      },
      {
        title: 'పంట కాలిక్యులేటర్',
        description:
          'రూపాయి, పైసల్ లెక్కలో ఖచ్చితమైన మొత్తం, తగ్గింపులు, నికర చెల్లింపు — ఎప్పుడూ ఊహించిన సంఖ్య కాదు.',
      },
      {
        title: 'MSP సమాచారం',
        description:
          'పంట, సీజన్ ప్రకారం భారత ప్రభుత్వ అధికారిక MSP — ఎప్పుడూ ప్రభుత్వ రిఫరెన్స్ ధరగానే సూచిస్తాం, హామీ కాదు.',
      },
      {
        title: 'మార్కెట్ చరిత్ర',
        description:
          'ప్రతి లెక్క లోకల్‌గా సేవ్ అవుతుంది, శోధించవచ్చు, ఆఫ్‌లైన్‌లో కూడా తిరిగి తెరవచ్చు.',
      },
    ],
  },
  how: {
    title: 'ఎలా పనిచేస్తుంది',
    subtitle: 'మీ పొలం నుండి నమ్మదగిన సంఖ్య వరకు ఐదు సులభమైన దశలు.',
    steps: [
      'మీ పంటను ఎంచుకోండి.',
      'మీ ప్రాంతం, పరిమాణం నమోదు చేయండి.',
      'ప్రస్తుత మార్కెట్ ధరలు చూడండి.',
      'వ్యాపారి ఆఫర్‌తో పోల్చండి.',
      'మీ అంచనా సంపాదనను అర్థం చేసుకోండి.',
    ],
  },
  cta: {
    headline: 'మీ పంటకు న్యాయమైన ధర దక్కాలి.',
    primary: 'ప్రారంభించండి',
    secondary: 'ధరలు చూడండి',
  },
  footer: {
    productTitle: 'ఉత్పత్తి',
    product: ['ఫీచర్లు', 'ఎలా పనిచేస్తుంది', 'తాజా మండి ధరలు', 'పంట కాలిక్యులేటర్'],
    featuresTitle: 'ఫీచర్లు',
    features: ['AI వాయిస్ సహాయకుడు', 'న్యాయమైన ధర విశ్లేషణ', 'MSP సమాచారం', 'మార్కెట్ చరిత్ర'],
    supportTitle: 'సహాయం',
    support: ['మా గురించి', 'ప్రారంభించండి', 'భాషా మద్దతు', 'ఆఫ్‌లైన్ మోడ్'],
    privacy: 'గోప్యత',
    terms: 'నిబంధనలు',
    languageTitle: 'భాష',
    tagline: 'ప్రతి రైతు గొంతుక. ప్రతి పంటకు న్యాయమైన ధర.',
  },
};

const COPY: Record<SupportedLanguage, LandingCopy> = { en, hi, te };

export function getLandingCopy(language: SupportedLanguage): LandingCopy {
  return COPY[language];
}
