// Everything the shop needs to know. Change it here and the hotel follows.
// NAMES, PRICES and FABRICS ARE PLACEHOLDERS for the designer to replace.
export const PRODUCTS = [
  { id: 'gown', name: 'Şev', gloss: 'night', type: 'Velvet gown', price: 2850, cloth: 'Silk velvet, hand finished', cut: 'Strapless column that opens into a train. A woven band runs the whole hem.', care: 'Specialist clean only', slots: ['top', 'bottom'], card: 'The Night Guest' },
  { id: 'coat', name: 'Çiya', gloss: 'mountain', type: 'Opera coat', price: 3200, cloth: 'Double faced wool', cut: 'Shawl collar, cinched waist, a skirt that moves like a dress. Four gold buttons.', care: 'Dry clean, store on a wide hanger', slots: ['top', 'bottom', 'outer'], card: 'The Mountain Guest' },
  { id: 'slip', name: 'Agir', gloss: 'fire', type: 'Bias slip dress', price: 1240, cloth: 'Heavy silk satin', cut: 'Cut on the bias so it follows you. Soft neckline, gold cord straps.', care: 'Hand wash cold, steam from the inside', slots: ['top', 'bottom'], card: 'The Fire Guest' },
  { id: 'corset', name: 'Zêr', gloss: 'gold', type: 'Brocade corset', price: 1480, cloth: 'Metallic jacquard, corded seams', cut: 'Eight bones, pointed waist, a pattern of hooked diamonds woven in.', care: 'Specialist clean only', slots: ['top'], card: 'The Golden Guest' },
  { id: 'skirt', name: 'Gulan', gloss: 'May', type: 'Knife pleat skirt', price: 960, cloth: 'Pleated silk blend', cut: 'Forty eight pleats, high waist, ankle length. It opens when you walk.', care: 'Dry clean, hang by the waistband', slots: ['bottom'], card: 'The May Guest' },
  { id: 'cape', name: 'Tîrêj', gloss: 'ray of light', type: 'Circle cape', price: 2680, cloth: 'Velvet with woven border', cut: 'One circle of cloth from a standing collar, held by two gold clasps and a chain.', care: 'Specialist clean only', slots: ['outer'], clash: ['blouse', 'coat'], card: 'The Light Guest' },
  { id: 'blouse', name: 'Berf', gloss: 'snow', type: 'Long sleeve blouse', price: 740, cloth: 'Washed silk', cut: 'High neck, open throat, sleeves that widen at the wrist.', care: 'Hand wash cold', slots: ['top'], clash: ['cape'], card: 'The Snow Guest' },
  { id: 'trousers', name: 'Siwar', gloss: 'rider', type: 'Wide leg trouser', price: 890, cloth: 'Midnight wool twill', cut: 'High waist, long line, wide from the knee.', care: 'Dry clean', slots: ['bottom'], card: 'The Riding Guest' },
];
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

// Five bottles on the gold platter. Each one hints at where the house could go next.
export const BOTTLES = [
  { name: 'No. 1', hint: 'Fragrance', line: 'Pomegranate, smoke, a cold morning. The first bottle is still being mixed.' },
  { name: 'No. 2', hint: 'Rooms', line: 'Beeswax and old wood. One day you might sleep here too.' },
  { name: 'No. 3', hint: 'Jewellery', line: 'Metal warmed by skin. Something small and gold is on the bench.' },
  { name: 'No. 4', hint: 'Rugs and cloth', line: 'Wool, saffron, dye pots. The pattern on these walls wants a floor of its own.' },
  { name: 'No. 5', hint: 'The box', line: 'It smells like a secret. Keep your trade cards. You will need them.' },
];

export const CONFIG = {
  currency: 'USD',
  // PLACEHOLDER. Put the real address here, then set emailIsLive to true to make it clickable.
  email: 'concierge@akrayi.com', emailIsLive: false,
  // Leave empty for demo mode. Set to the deployed checkout function to take real payments. See README.
  checkoutEndpoint: '',
};
export const money = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: CONFIG.currency, maximumFractionDigits: 0 }).format(n);
export const find = (id) => PRODUCTS.find((p) => p.id === id);
