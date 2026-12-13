export interface AssistantSuggestion {
  label: string;
  query: string;
}

export interface AssistantReply {
  answer: string;
  disclaimer: string;
  recommendedLinks: { label: string; to: string }[];
}

interface KnowledgeRule {
  id: string;
  keywords: string[];
  answer: string;
  links: { label: string; to: string }[];
}

const EDUCATIONAL_DISCLAIMER =
  'Educational Guidance: These responses come from Mkulima Smart’s curated agricultural knowledge base—not a live generative AI model or veterinary diagnosis. For severe pest outbreaks, livestock illness, or crop failure, submit an Expert Consultation for review by a qualified agronomist or veterinarian.';

const KNOWLEDGE_RULES: KnowledgeRule[] = [
  {
    id: 'fall-armyworm',
    keywords: ['armyworm', 'worm', 'caterpillar', 'maize leaves', 'holes in maize', 'frass'],
    answer:
      'Fall Armyworm (Spodoptera frugiperda) commonly attacks young maize whorls, leaving ragged window-pane leaf damage and sawdust-like frass.\n\nPractical Steps:\n1. Scout maize twice weekly early in the morning.\n2. Crush egg masses and small larvae by hand on small plots.\n3. Apply recommended bio-pesticides (e.g., Neem/Azadirachtin or Bacillus thuringiensis) or registered targeted sprays directly into the whorl before larvae burrow deep.\n4. Practice crop rotation and intercrop maize with Desmodium (Push-Pull method) to repel moths.',
    links: [
      { label: 'Pests & Diseases Library', to: '/knowledge?section=Pests%20and%20Diseases' },
      { label: 'Consult an Agronomist', to: '/consultations' },
    ],
  },
  {
    id: 'tomato-blight',
    keywords: ['tomato', 'blight', 'spots on leaves', 'wilting', 'late blight', 'early blight'],
    answer:
      'Tomato Late Blight and Early Blight spread rapidly during cool, wet weather.\n\nPractical Steps:\n1. Remove and destroy severely infected lower leaves away from the field.\n2. Avoid overhead watering late in the afternoon; use drip or furrow irrigation at the base.\n3. Stake plants and prune suckers to improve airflow.\n4. Rotate tomatoes out of beds previously planted with potatoes or capsicum for at least 2 seasons, and apply copper-based or recommended preventative fungicides during wet spells.',
    links: [
      { label: 'Crop Production Guides', to: '/knowledge?section=Crop%20Production' },
      { label: 'Ask an Expert with Photos', to: '/consultations' },
    ],
  },
  {
    id: 'maize-planting',
    keywords: ['maize', 'plant maize', 'fertilizer', 'dap', 'can', 'top dress', 'spacing'],
    answer:
      'Recommended Kenyan Maize Planting & Nutrition Practices:\n1. Spacing: 75 cm between rows × 30 cm between plants (1 seed per hole) or 75 cm × 60 cm (2 seeds per hole).\n2. Basal Application: Apply 1 bottle-top (approx. 5g) of DAP or NPK (23:23:0) per planting hole mixed slightly with soil so fertilizer does not scorch the seed.\n3. Top Dressing: Apply CAN at knee-high stage (4–6 weeks after emergence) when soil is moist.\n4. Weed early within the first 3–4 weeks to protect yield.',
    links: [
      { label: 'Maize & Soil Guides', to: '/knowledge?section=Crop%20Production' },
      { label: 'Check Maize Market Prices', to: '/market-prices' },
    ],
  },
  {
    id: 'dairy-cattle',
    keywords: ['dairy', 'cow', 'milk', 'mastitis', 'udder', 'fodder', 'silage', 'calf'],
    answer:
      'High-Yield Dairy Cow Management Basics:\n1. Clean Water & Feed: Provide 60–80 litres of clean water daily alongside quality Napier/Boma Rhodes hay, legumes (Lucerne/Calliandra), and balanced dairy meal based on milk yield.\n2. Mastitis Prevention: Wash udder with warm water, dry with a clean individual cloth, use pre/post-milking teat dip, and strip-cup test before every milking.\n3. If milk shows clots, blood, or the udder is swollen/hot, isolate the cow’s milk and contact a qualified veterinarian immediately.',
    links: [
      { label: 'Livestock Management Guides', to: '/knowledge?section=Livestock%20Management' },
      { label: 'Consult Livestock Expert', to: '/consultations' },
    ],
  },
  {
    id: 'poultry-care',
    keywords: ['chicken', 'poultry', 'kienyeji', 'layers', 'broiler', 'newcastle', 'coccidiosis', 'eggs'],
    answer:
      'Essential Poultry Health & Biosecurity:\n1. Keep litter dry and well-ventilated to prevent respiratory illness and coccidiosis.\n2. Follow the vaccination schedule strictly (Marek’s, Newcastle at day 7 & 21, Gumboro at day 14 & 28, Fowl Pox).\n3. Quarantine new birds for 14 days and place disinfectant footbaths at coop entrances.\n4. Provide clean drinkers at back-height to avoid water contamination.',
    links: [
      { label: 'Poultry Knowledge Base', to: '/knowledge?section=Livestock%20Management' },
      { label: 'Browse Poultry Listings', to: '/marketplace' },
    ],
  },
  {
    id: 'soil-health',
    keywords: ['soil', 'ph', 'acidic', 'lime', 'compost', 'manure', 'erosion', 'mulch'],
    answer:
      'Improving Soil Fertility & Moisture Retention:\n1. Test soil pH every 2–3 years; if below pH 5.5, apply agricultural lime at least 2–4 weeks before planting.\n2. Incorporate well-decomposed farmyard manure or compost to rebuild organic matter and water retention.\n3. Use contour bunds, Napier grass strips, and mulching on sloped land to stop topsoil erosion.',
    links: [
      { label: 'Soil & Farm Management', to: '/knowledge?section=Soil%20and%20Farm%20Management' },
    ],
  },
  {
    id: 'seasons-kenya',
    keywords: ['season', 'rain', 'when to plant', 'calendar', 'mam', 'ond', 'long rains', 'short rains'],
    answer:
      'Kenyan Planting Seasons Overview:\n• Long Rains (MAM – March to May): Ideal for highland maize, potatoes, beans, and pastures. Prepare soil & lime in Jan–Feb.\n• Short Rains (OND – October to December): Crucial in Eastern, Lower Rift, and Coast counties; plant fast-maturing maize, beans, green grams, cowpeas, or sorghum.\n• Always confirm county Kenya Meteorological Department seasonal advisories before planting.',
    links: [
      { label: 'Kenyan Seasonal Calendar', to: '/knowledge?section=Crop%20Production' },
    ],
  },
  {
    id: 'avocado-orchard',
    keywords: ['avocado', 'hass', 'fuerte', 'orchard', 'grafted', 'pruning'],
    answer:
      'Hass Avocado Orchard Essentials:\n1. Plant on deep, well-drained soil (avoid waterlogged clay) in 60×60×60 cm holes mixed with decomposed manure.\n2. Mix 1 Fuerte pollinizer tree per 8–10 Hass trees to boost fruit set.\n3. Wait for proper maturity (~23%+ dry matter) and clip stems cleanly during harvest.',
    links: [
      { label: 'Crop Production Guides', to: '/knowledge?section=Crop%20Production' },
      { label: 'Browse Fruit Listings', to: '/marketplace' },
    ],
  },
  {
    id: 'post-harvest-storage',
    keywords: ['storage', 'weevil', 'aflatoxin', 'pics bag', 'drying', 'moisture', 'store maize', 'beans'],
    answer:
      'Safe Grain Drying & Hermetic Storage:\n1. Never dry maize, beans, or groundnuts on bare earth—use clean tarpaulins or raised racks.\n2. Dry grain to 13% moisture or below before bagging.\n3. Store clean, sorted grain in airtight triple-layer hermetic (PICS) bags placed on wooden pallets off damp floors to prevent weevils and mould without heavy chemical dusting.',
    links: [
      { label: 'Soil & Storage Library', to: '/knowledge?section=Soil%20and%20Farm%20Management' },
    ],
  },
  {
    id: 'marketplace-navigation',
    keywords: ['sell', 'list produce', 'marketplace', 'buyer', 'enquiry', 'price', 'market price'],
    answer:
      'How to Use the Mkulima Smart Marketplace & Price Intelligence:\n• Farmers: Sign in, complete your Farmer profile, open your Farmer Dashboard, and click "New Listing" to upload produce photos, quantity, and asking price in KSh.\n• Buyers: Browse the Marketplace, filter by county or category, open any product card, and click "Send Purchase Enquiry" to contact the farmer directly.\n• Everyone: Check Market Prices to compare commodity trends across Kenyan counties.',
    links: [
      { label: 'Explore Marketplace', to: '/marketplace' },
      { label: 'View Market Prices', to: '/market-prices' },
    ],
  },
  {
    id: 'expert-navigation',
    keywords: ['expert', 'consult', 'question', 'vet', 'agronomist', 'help', 'account', 'register', 'student', 'learn'],
    answer:
      'Getting Professional Advice, Study Guides & Account Setup:\n• Register or sign in with Google or Email from "Get Started" and select your role (Farmer, Buyer, or Agricultural Expert).\n• Students & learners can browse our structured Knowledge Centre guides offline anytime.\n• Farmers can open Expert Consultation to submit questions with photos and track status (Pending → Assigned → In Progress → Answered → Closed).',
    links: [
      { label: 'Knowledge Centre', to: '/knowledge' },
      { label: 'Expert Consultation', to: '/consultations' },
    ],
  },
];

export const SUGGESTED_ASSISTANT_QUESTIONS: AssistantSuggestion[] = [
  { label: 'Fall Armyworm in maize', query: 'How do I control Fall Armyworm in my maize?' },
  { label: 'Tomato blight spots', query: 'My tomato leaves have dark spots and blight' },
  { label: 'Dairy cow mastitis & feed', query: 'How can I prevent mastitis and boost dairy milk?' },
  { label: 'Kenyan planting seasons', query: 'When should I plant during long rains and short rains?' },
  { label: 'Acidic soil & manure', query: 'How do I fix acidic soil and improve fertility?' },
  { label: 'Preventing maize weevils', query: 'How do I dry and store maize in PICS bags safely?' },
];

export function queryAgriAssistant(userQuery: string): AssistantReply {
  const normalized = userQuery.trim().toLowerCase();
  if (!normalized) {
    return {
      answer:
        'Ask a question about crop management, livestock care, pests and diseases, soil health, or navigating Mkulima Smart.',
      disclaimer: EDUCATIONAL_DISCLAIMER,
      recommendedLinks: [
        { label: 'Knowledge Centre', to: '/knowledge' },
        { label: 'Expert Consultation', to: '/consultations' },
      ],
    };
  }

  let bestRule: KnowledgeRule | null = null;
  let bestScore = 0;

  for (const rule of KNOWLEDGE_RULES) {
    let score = 0;
    for (const kw of rule.keywords) {
      if (normalized.includes(kw)) {
        score += kw.includes(' ') ? 3 : 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestRule = rule;
    }
  }

  if (bestRule && bestScore > 0) {
    return {
      answer: bestRule.answer,
      disclaimer: EDUCATIONAL_DISCLAIMER,
      recommendedLinks: bestRule.links,
    };
  }

  return {
    answer:
      'I could not find an exact rule-based guide for that specific symptom or topic in my quick-reference base. Please browse the full Agricultural Knowledge Centre or submit your question (with photos if possible) to a verified agricultural expert for personalized guidance.',
    disclaimer: EDUCATIONAL_DISCLAIMER,
    recommendedLinks: [
      { label: 'Search Knowledge Centre', to: '/knowledge' },
      { label: 'Submit Expert Question', to: '/consultations' },
    ],
  };
}
