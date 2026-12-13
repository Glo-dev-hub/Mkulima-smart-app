export const GENERATED_IMAGES = {
  heroKenyaFarm: '/src/assets/images/hero_kenya_farm_1796897327151.jpg',
  aboutFarmerHarvest: '/src/assets/images/about_farmer_harvest_1796897325685.jpg',
  productMaizeHarvest: '/src/assets/images/product_maize_harvest_1796897324447.jpg',
  productHassAvocados: '/src/assets/images/product_hass_avocados_1796897326860.jpg',
  productDairyMilk: '/src/assets/images/product_dairy_milk_1796897326190.jpg',
  expertAgronomistField: '/src/assets/images/expert_agronomist_field_1796897325433.jpg',
};

export const PRESET_PRODUCE_IMAGES: { label: string; url: string }[] = [
  { label: 'Maize & Cereals', url: GENERATED_IMAGES.productMaizeHarvest },
  { label: 'Hass Avocados & Fruits', url: GENERATED_IMAGES.productHassAvocados },
  { label: 'Fresh Dairy Milk', url: GENERATED_IMAGES.productDairyMilk },
  { label: 'Fresh Vegetables & Harvest', url: GENERATED_IMAGES.aboutFarmerHarvest },
];

export function getFallbackImageForCategory(category?: string): string {
  const lower = (category || '').toLowerCase();
  if (lower.includes('fruit') || lower.includes('avocado') || lower.includes('mango')) {
    return GENERATED_IMAGES.productHassAvocados;
  }
  if (lower.includes('dairy') || lower.includes('milk') || lower.includes('egg')) {
    return GENERATED_IMAGES.productDairyMilk;
  }
  if (lower.includes('vegetable') || lower.includes('herb') || lower.includes('tuber')) {
    return GENERATED_IMAGES.aboutFarmerHarvest;
  }
  return GENERATED_IMAGES.productMaizeHarvest;
}

