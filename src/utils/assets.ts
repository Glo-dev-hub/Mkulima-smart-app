export const GENERATED_IMAGES = {
  heroKenyaFarm: '/src/assets/images/hero_kenya_farm_1796897327151.jpg',
  aboutFarmerHarvest: '/src/assets/images/about_farmer_harvest_1796897325685.jpg',
  productMaizeHarvest: '/src/assets/images/product_maize_harvest_1796897324447.jpg',
  productHassAvocados: '/src/assets/images/product_hass_avocados_1796897326860.jpg',
  productDairyMilk: '/src/assets/images/product_dairy_milk_1796897326190.jpg',
  expertAgronomistField: '/src/assets/images/expert_agronomist_field_1796897325433.jpg',
  productTomatoesOnions: '/src/assets/images/product_tomatoes_onions_1797163313945.jpg',
  productKaleCabbage: '/src/assets/images/product_kale_cabbage_1797163313986.jpg',
  productPotatoesCarrots: '/src/assets/images/product_potatoes_carrots_1797163314077.jpg',
  productBeansPulses: '/src/assets/images/product_beans_pulses_1797163315058.jpg',
  productEggsPoultry: '/src/assets/images/product_eggs_poultry_1797163316649.jpg',
  productBananasHarvest: '/src/assets/images/product_bananas_harvest_1797163314568.jpg',
};

export const PRESET_PRODUCE_IMAGES: { label: string; url: string }[] = [
  { label: 'Maize & Cereals', url: GENERATED_IMAGES.productMaizeHarvest },
  { label: 'Beans, Green Grams & Rice', url: GENERATED_IMAGES.productBeansPulses },
  { label: 'Tomatoes & Red Onions', url: GENERATED_IMAGES.productTomatoesOnions },
  { label: 'Kale (Sukuma Wiki) & Cabbages', url: GENERATED_IMAGES.productKaleCabbage },
  { label: 'Irish Potatoes & Carrots', url: GENERATED_IMAGES.productPotatoesCarrots },
  { label: 'Hass Avocados', url: GENERATED_IMAGES.productHassAvocados },
  { label: 'Matoke & Sweet Bananas', url: GENERATED_IMAGES.productBananasHarvest },
  { label: 'Fresh Dairy Milk', url: GENERATED_IMAGES.productDairyMilk },
  { label: 'Farm Eggs & Kienyeji Poultry', url: GENERATED_IMAGES.productEggsPoultry },
  { label: 'Fresh Mixed Harvest', url: GENERATED_IMAGES.aboutFarmerHarvest },
];

export function getFallbackImageForCategory(category?: string, productName?: string): string {
  const combined = `${category || ''} ${productName || ''}`.toLowerCase();

  if (combined.includes('tomato') || combined.includes('onion') || combined.includes('capsicum')) {
    return GENERATED_IMAGES.productTomatoesOnions;
  }
  if (combined.includes('kale') || combined.includes('sukuma') || combined.includes('cabbage') || combined.includes('spinach')) {
    return GENERATED_IMAGES.productKaleCabbage;
  }
  if (combined.includes('potato') || combined.includes('carrot') || combined.includes('tuber')) {
    return GENERATED_IMAGES.productPotatoesCarrots;
  }
  if (combined.includes('banana') || combined.includes('matoke')) {
    return GENERATED_IMAGES.productBananasHarvest;
  }
  if (combined.includes('avocado') || combined.includes('mango') || combined.includes('fruit')) {
    return GENERATED_IMAGES.productHassAvocados;
  }
  if (combined.includes('egg') || combined.includes('chicken') || combined.includes('poultry') || combined.includes('kienyeji')) {
    return GENERATED_IMAGES.productEggsPoultry;
  }
  if (combined.includes('milk') || combined.includes('dairy')) {
    return GENERATED_IMAGES.productDairyMilk;
  }
  if (combined.includes('bean') || combined.includes('gram') || combined.includes('ndengu') || combined.includes('rice') || combined.includes('legume') || combined.includes('pulse')) {
    return GENERATED_IMAGES.productBeansPulses;
  }
  if (combined.includes('vegetable') || combined.includes('herb')) {
    return GENERATED_IMAGES.productKaleCabbage;
  }
  return GENERATED_IMAGES.productMaizeHarvest;
}
