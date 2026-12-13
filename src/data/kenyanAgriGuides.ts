import { Article } from '../types';
import { GENERATED_IMAGES } from '../utils/assets';

export interface ReferenceAgriGuide extends Article {
  id: string;
  isReferenceGuide: true;
  audienceLabel: string;
  keyTakeaways: string[];
}

export const KENYAN_AGRI_REFERENCE_GUIDES: ReferenceAgriGuide[] = [
  {
    id: 'ref-kenya-maize-production',
    isReferenceGuide: true,
    audienceLabel: 'Farmers & Agriculture Students',
    title: 'Kenyan Maize Agronomy: Spacing, Basal Nutrition & Top Dressing',
    section: 'Crop Production',
    topic: 'Maize & Cereals',
    summary:
      'Step-by-step planting guide covering highland and mid-altitude spacing, phosphorus placement, top dressing at V6 stage, and timely weeding.',
    imageUrl: GENERATED_IMAGES.productMaizeHarvest,
    authorId: 'reference-library',
    authorName: 'Mkulima Smart Agronomy Reference',
    published: true,
    readTimeMinutes: 5,
    keyTakeaways: [
      'Space maize at 75 cm between rows by 30 cm within rows (1 seed/hole) for approx. 44,444 plants/ha.',
      'Mix DAP or NPK (23:23:0) lightly with topsoil before dropping seed to prevent fertilizer burn.',
      'Top-dress with CAN or Urea when maize reaches knee height (4–6 weeks) into moist soil.',
    ],
    content: `Maize remains Kenya’s primary staple crop across Rift Valley, Western, Nyanza, Eastern, and Central agro-ecological zones. Consistent yields depend on early land preparation, certified variety selection matched to altitude, and precise early nutrition.

1. Variety & Zone Matching
• Highlands (>1,800 m, e.g. Uasin Gishu, Trans Nzoia, Nyandarua): Choose 600-series late-maturing hybrids planted at the onset of the March–May Long Rains.
• Mid-Altitudes (1,000–1,700 m, e.g. Embu, Murang'a, Kakamega, Kisii): Select 500-series medium-maturing varieties tolerant to Maize Lethal Necrosis (MLN) and Grey Leaf Spot.
• Lowlands & ASAL Areas (e.g. Makueni, Kitui, Kajiado, Kilifi): Plant early-maturing drought-escaping varieties (80–110 days) or Sorghum/Pearl Millet in low-rainfall pockets.

2. Seedbed & Spacing
Plough and harrow early so weeds decompose before planting. Plant at 75 cm between rows and 30 cm plant-to-plant (1 seed per hole) or 75 cm × 60 cm (2 seeds per hole). Dry planting just ahead of reliable rains captures the early nitrogen flush.

3. Basal & Top-Dressing Fertilization
Apply roughly 1 bottle-top (5 g) of DAP or NPK (23:23:0) per hole, covering lightly with soil before seed placement. In acidic soils (pH below 5.5), incorporate agricultural lime 2–4 weeks prior to planting and combine with well-decomposed farmyard manure. Top-dress with CAN 4–6 weeks after emergence when soil moisture is adequate.

4. Critical Weed-Free Window
Keep fields weed-free during the first 3–5 weeks after emergence. Intercropping maize with bush beans (in alternate rows or alternate holes) maximizes land productivity and fixes atmospheric nitrogen.`,
    prevention:
      'Use certified seed from registered agro-dealers, rotate maize with legumes every 2 seasons, and clear volunteer maize plants to reduce Maize Lethal Necrosis carryover.',
    control:
      'Scout twice weekly in the first 6 weeks for Fall Armyworm and stalk borers; weed mechanically or with shallow hand-hoeing before weeds flower.',
  },
  {
    id: 'ref-kenya-planting-calendar',
    isReferenceGuide: true,
    audienceLabel: 'Farmers, Students & Info Seekers',
    title: 'Kenyan Seasonal Planting Calendar: Long Rains (MAM) & Short Rains (OND)',
    section: 'Crop Production',
    topic: 'Seasonal Planning',
    summary:
      'Understand Kenya’s bimodal rainfall pattern (March–May and October–December) to plan land preparation, nursery establishment, and crop rotation.',
    imageUrl: GENERATED_IMAGES.heroKenyaFarm,
    authorId: 'reference-library',
    authorName: 'Mkulima Smart Agronomy Reference',
    published: true,
    readTimeMinutes: 4,
    keyTakeaways: [
      'Prepare land and procure inputs in January–February (before MAM) and August–September (before OND).',
      'Establish tomato, kale, and onion nurseries 3–4 weeks ahead of transplanting into rain-moist beds.',
      'Check county Kenya Meteorological Department seasonal outlooks before committing to long-season crops.',
    ],
    content: `Most agricultural regions in Kenya follow two main rainfall seasons alongside continuous irrigated horticulture near rivers, dams, and boreholes.

1. Long Rains Season (March – May / MAM)
• Jan–Feb: Soil sampling, lime application on acidic fields, manure incorporation, and ploughing.
• Early–Mid March: Dry or early planting for highland maize, potatoes, beans, and highland pastures.
• April–May: First and second weeding, top-dressing, early blight and fungal scouting during peak humidity.
• July–September: Harvesting, cob/pod drying, and hermetic storage in North Rift and Central highlands.

2. Short Rains Season (October – December / OND)
• Aug–Sep: Clear crop residues, compost organic waste, and select fast-maturing varieties (especially vital in Eastern, Lower Rift, and Coast counties where OND often outperforms MAM).
• Mid-October: Plant beans, green grams (ndengu), cowpeas, dolichos (njahi), sorghum, or short-season maize.
• November–December: Pest scouting (aphids on legumes during dry spells, late blight during heavy storms).

3. Irrigated Horticulture Year-Round
With drip irrigation and raised nurseries, tomatoes, spinach, sukuma wiki, red onions, and capsicum can be staggered every 4–6 weeks to target periods when rain-fed supply drops.`,
  },
  {
    id: 'ref-tomato-nursery-blight',
    isReferenceGuide: true,
    audienceLabel: 'Horticulture Farmers & Students',
    title: 'Tomato Production: Raised Nurseries, Staking & Blight Prevention',
    section: 'Pests and Diseases',
    topic: 'Tomatoes & Horticulture',
    summary:
      'Reduce seedling damping-off and manage Early/Late Blight during wet seasons using airflow pruning, drip irrigation, and timely scouting.',
    imageUrl: GENERATED_IMAGES.aboutFarmerHarvest,
    authorId: 'reference-library',
    authorName: 'Mkulima Smart Agronomy Reference',
    published: true,
    readTimeMinutes: 5,
    keyTakeaways: [
      'Raise tomato seedlings in cocopeat trays or solarized raised beds for 3–4 weeks before transplanting.',
      'Stake indeterminate varieties and prune lower leaves touching soil to break fungal splash cycles.',
      'Rotate tomatoes away from potatoes, capsicum, and black nightshade for 2–3 seasons.',
    ],
    symptoms:
      'Late Blight (Phytophthora infestans) causes water-soaked dark blotches on leaves and stems with white fuzzy mould underneath in humid mornings. Early Blight produces concentric target-ring brown spots starting on older lower leaves.',
    prevention:
      'Space plants 60 cm × 45–60 cm, mulch around the base to stop soil splash, irrigate at root level in the morning rather than overhead in the evening, and stake tall varieties early.',
    control:
      'Remove and dispose of blighted lower leaves away from the plot (do not compost them). Alternate registered preventative fungicides (e.g. copper or mancozeb) with targeted systemic products according to label pre-harvest intervals (PHI).',
    content: `Tomatoes offer strong seasonal returns in Kirinyaga, Kajiado, Nakuru, Bungoma, and Meru when fungal diseases and Tuta absoluta are controlled proactively.

Nursery & Transplanting
Sow seed thinly in raised, well-drained nursery beds or seedling trays shaded lightly from midday heat. Harden seedlings 5–7 days before transplanting at 4–5 true leaves. Transplant late in the afternoon into moist holes enriched with well-rotted manure.

Treating Bacterial Wilt vs Fungal Blight
Unlike fungal blights, Bacterial Wilt causes rapid whole-plant wilting while leaves remain green. Cut a wilted stem cleanly and suspend it in a clear glass of clean water: milky white bacterial ooze streaming downward confirms Bacterial Wilt. Pull affected plants out immediately with surrounding soil, do not replant Solanaceae in that spot for 3+ seasons, and clean tools with diluted bleach.`,
  },
  {
    id: 'ref-fall-armyworm-ipm',
    isReferenceGuide: true,
    audienceLabel: 'Farmers & Extension Learners',
    title: 'Integrated Pest Management (IPM) for Fall Armyworm in Maize',
    section: 'Pests and Diseases',
    topic: 'Fall Armyworm',
    summary:
      'Early identification of Fall Armyworm larvae vs stemborers, Push-Pull companion cropping, biological controls, and safe spray timing.',
    imageUrl: GENERATED_IMAGES.expertAgronomistField,
    authorId: 'reference-library',
    authorName: 'Mkulima Smart Agronomy Reference',
    published: true,
    readTimeMinutes: 4,
    keyTakeaways: [
      'Identify Fall Armyworm by the inverted "Y" on the head capsule and four square dots on the rear segment.',
      'Act at the early whorl feeding stage ("window-pane" translucent scrapes) before larvae bore deep.',
      'Push-Pull (Desmodium intercrop + Brachiaria/Napier border) naturally suppresses moths and Striga weed.',
    ],
    symptoms:
      'Translucent "window-pane" leaf scrapes on young seedlings, ragged holes across emerging whorl leaves, and coarse sawdust-like frass inside the funnel.',
    prevention:
      'Plant early with the community so crops mature together; conserve natural predators (ladybird beetles, earwigs, parasitic wasps); plant Desmodium between rows and Napier/Brachiaria grass along borders.',
    control:
      'Hand-crush egg masses and small larvae on small plots. Apply registered bio-pesticides (Azadirachtin/Neem or Bacillus thuringiensis) or approved targeted sprays directly into the maize funnel early morning or late afternoon.',
    content: `Fall Armyworm (Spodoptera frugiperda) can devastate young maize between emergence and tasseling if missed during early scouting.

How to Scout Effectively
Walk the field in a "W" pattern twice a week, inspecting 10 plants at 5 separate stations (50 plants total). Note whether damage is fresh (wet green frass and live larvae inside the whorl) or old healed holes.

Biological & Cultural Management
Avoiding broad-spectrum pyrethroid overuse preserves beneficial wasps and beetles that parasitize armyworm eggs. On smallholder farms, intercropping maize with Desmodium (which repels egg-laying moths and suppresses Striga weed) surrounded by Brachiaria or Napier grass (which traps moths) provides durable season-long protection.`,
  },
  {
    id: 'ref-hass-avocado-orchard',
    isReferenceGuide: true,
    audienceLabel: 'Orchard Farmers & Exporters',
    title: 'Hass Avocado Orchard Establishment, Nutrition & Export Maturity',
    section: 'Crop Production',
    topic: 'Fruit Orchards',
    summary:
      'Site drainage, grafted seedling spacing, pollination with Fuerte, and harvesting dry-matter standards for Murang’a, Nyeri, Kisii, and Nakuru.',
    imageUrl: GENERATED_IMAGES.productHassAvocados,
    authorId: 'reference-library',
    authorName: 'Mkulima Smart Agronomy Reference',
    published: true,
    readTimeMinutes: 5,
    keyTakeaways: [
      'Avocados fail in waterlogged clay; dig wide 60×60×60 cm holes on deep well-drained loam or raised mounds.',
      'Plant 1 Fuerte pollinizer tree for roughly every 8–10 Hass trees to boost fruit set.',
      'Never strip unripe fruit early; wait for KEPHIS/HCD dry-matter maturity clearance (~23%+ dry matter).',
    ],
    content: `Hass avocado is one of Kenya’s most valuable perennial tree crops across Murang'a, Kiambu, Nyeri, Embu, Kisii, Nyamira, and parts of Nakuru and Uasin Gishu.

1. Site Selection & Planting Holes
Avocado roots are highly sensitive to Phytophthora root rot in standing water. Select deep, well-drained soils and dig 60 cm × 60 cm × 60 cm holes 1 month before planting, separating topsoil from subsoil. Mix topsoil with 2 debes of well-decomposed farmyard manure and 100–150 g phosphate fertilizer or rock phosphate. Space Hass trees at 7 m × 7 m or 8 m × 8 m (or 6 m × 6 m with disciplined canopy pruning).

2. Pollination & Bee Conservation
Hass (Type A flower) sets significantly heavier crops when interplanted with Fuerte (Type B flower) at roughly a 1:8 to 1:10 ratio, supported by honeybee activity during flowering.

3. Canopy Mulching & Pruning
Keep a wide organic mulch ring 15 cm away from the trunk to protect shallow feeder roots without rotting the collar. Prune low branches touching the soil and dead wood after harvest. Avoid chemical sprays during bloom to protect pollinators.

4. Harvest Quality & Export Compliance
Harvest using clean secateurs leaving a short 5–10 mm stem button rather than pulling or shaking fruit off branches. Handle fruits in padded crates out of direct sun.`,
  },
  {
    id: 'ref-dairy-nutrition-mastitis',
    isReferenceGuide: true,
    audienceLabel: 'Dairy Farmers & Vet Students',
    title: 'Zero-Grazing Dairy Nutrition, Clean Milking & Mastitis Control',
    section: 'Livestock Management',
    topic: 'Dairy Cattle',
    summary:
      'Maximize daily milk output and butterfat while protecting udder health through balanced roughage, mineral supplementation, and strip-cup hygiene.',
    imageUrl: GENERATED_IMAGES.productDairyMilk,
    authorId: 'reference-library',
    authorName: 'Mkulima Smart Agronomy Reference',
    published: true,
    readTimeMinutes: 5,
    keyTakeaways: [
      'Feed chopped Napier/Boma Rhodes hay wilted properly alongside protein legumes (Lucerne, Desmodium, Calliandra).',
      'Always use a strip-cup before every milking and dip teats immediately after milking.',
      'Provide free-choice clean water continuously; lactating cows require 4–5 litres of water per litre of milk produced.',
    ],
    symptoms:
      'Clinical mastitis presents as swollen, hot, or painful udder quarters, watery or blood-tinged milk, flakes/clots on the strip-cup, or sudden drop in milk yield.',
    prevention:
      'Keep zero-grazing cubicles clean and dry, milk healthy cows before suspect cows, wash udders with warm clean water, dry each cow with a separate clean cloth, and apply post-milking teat dip. Allow cows to stand 20–30 minutes at the feed trough after milking so the teat canal closes cleanly.',
    control:
      'Consult a licensed veterinarian or animal health assistant promptly for sensitivity-guided mastitis treatment and strictly observe milk withdrawal periods.',
    content: `Profitable smallholder dairying depends on three pillars: consistent forage quality, clean water access, and strict milking hygiene.

1. Balanced Daily Ration
Forage should form the bulk of intake. Harvest Napier grass at 1–1.2 metres height (when protein and digestibility peak) rather than tall woody stems, chop to 2–3 cm, and pair with hay or silage during dry months. Supplement high-yielding cows with dairy meal in proportion to milk output above basal forage potential, plus dairy mineral lick daily.

2. Clean Milk & Mastitis Routine
Follow the standard 6-step milking routine:
1) Check foremilk in a dark-surface strip-cup for clots.
2) Wash teats with warm water (avoid wetting the whole upper udder so dirty water does not drip down).
3) Dry thoroughly with an individual clean towel or disposable paper.
4) Milk calmly and completely within 6–8 minutes without rough pulling.
5) Apply disinfectant post-milking teat dip immediately.
6) Store milk in food-grade stainless steel or aluminium cans (never recycled chemical jerrycans) and chill promptly.`,
  },
  {
    id: 'ref-poultry-biosecurity',
    isReferenceGuide: true,
    audienceLabel: 'Poultry Farmers & Learners',
    title: 'Kienyeji & Commercial Poultry: Vaccination & Coop Biosecurity',
    section: 'Livestock Management',
    topic: 'Poultry Management',
    summary:
      'Essential housing ventilation, deep-litter moisture control, vaccination timing against Newcastle & Gumboro, and farm biosecurity.',
    authorId: 'reference-library',
    authorName: 'Mkulima Smart Agronomy Reference',
    published: true,
    readTimeMinutes: 4,
    keyTakeaways: [
      'Keep litter dry and crumbly; damp caked litter triggers coccidiosis and respiratory ammonia irritation.',
      'Vaccinate healthy chicks strictly on schedule (Marek’s at hatchery, Newcastle, Gumboro, Fowl Pox).',
      'Quarantine newly purchased birds for at least 14 days away from the main flock.',
    ],
    content: `Whether raising improved Kienyeji breeds, layers, or broilers, preventing infectious outbreaks is far cheaper than treating sick flocks.

1. Coop Design & Litter Management
Orient poultry houses East–West to avoid direct afternoon sun glare, ensure wire-mesh upper ventilation without cold drafts at chick height, and predator-proof floors and eaves. Spread clean, dry wood shavings (8–10 cm deep) and rake weekly—removing any wet patches around drinkers immediately.

2. Core Kenyan Vaccination Reference (Confirm local vet schedule)
• Day 1 (Hatchery): Marek’s disease.
• Day 7: Newcastle Disease (eye drop or drinking water) + Infectious Bronchitis.
• Day 14: Gumboro (IBD) first dose.
• Day 21: Newcastle booster.
• Day 28: Gumboro booster.
• Week 6–8: Fowl Pox (wing web stab) + Fowl Typhoid (in endemic zones).
Only vaccinate visibly healthy, stress-free birds using non-chlorinated cool water when administering via drinkers.

3. Strict Biosecurity
Restrict visitors inside coops, maintain a refreshed disinfectant footbath at every house entrance, control wild birds and rodents near feed stores, and never mix birds of wildly different ages in the same pen.`,
  },
  {
    id: 'ref-soil-ph-liming',
    isReferenceGuide: true,
    audienceLabel: 'Farmers, Students & Soil Seekers',
    title: 'Managing Soil Acidity, Organic Matter & Post-Harvest Grain Safety',
    section: 'Soil and Farm Management',
    topic: 'Soil Fertility & Storage',
    summary:
      'Understand why acidic soils lock up phosphorus fertilizers, how to apply agricultural lime, and how to prevent aflatoxin in stored maize and beans.',
    authorId: 'reference-library',
    authorName: 'Mkulima Smart Agronomy Reference',
    published: true,
    readTimeMinutes: 5,
    keyTakeaways: [
      'Most crops thrive between pH 5.8 and 6.8; below pH 5.5, phosphorus becomes chemically locked away from roots.',
      'Incorporate agricultural lime 2–4 weeks before planting and combine with compost/manure.',
      'Dry shelled maize and beans to <= 13.5% moisture on clean tarpaulins before sealing in hermetic PICS bags.',
    ],
    content: `Healthy soils and safe post-harvest storage protect both yield potential and farm income after harvest.

1. Recognizing & Correcting Soil Acidity
Continuous use of acidifying ammonium fertilizers without organic matter replacement has lowered soil pH in many high-rainfall Kenyan counties (e.g. Uasin Gishu, Nandi, Kakamega, Kisii, Central highlands). When soil pH drops below 5.5, crops show stunted purple-tinged leaves and poor response even after applying DAP.

Action Steps:
• Collect representative topsoil samples (15–20 cm depth across a zigzag path) for laboratory pH testing every 2–3 years.
• Broadcast recommended agricultural lime (calcitic or dolomitic if magnesium is low) and harrow into topsoil 2–4 weeks ahead of planting—lime needs moisture and time to react.
• Apply well-composted manure or crop residues to boost cation exchange capacity (CEC) and beneficial soil microbes.

2. Post-Harvest Storage & Aflatoxin Prevention
Never dry harvested maize or groundnuts directly on bare soil where Aspergillus fungi live. Dry cobs or shelled grain on clean raised racks or tarpaulins until grain moisture reaches 13% or below (salt-jar test or grain moisture meter). Store clean, sorted grain in airtight hermetic bags (e.g. triple-layer PICS bags) raised on wooden pallets off damp concrete floors—eliminating weevils and larger grain borers without dusty chemical storage insecticides.`,
  },
];
