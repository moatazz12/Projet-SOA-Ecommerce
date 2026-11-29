import type { Product } from '../types/soa';

export interface ProductEnrichedInfo {
  description: string;
  highlights: string[];
  rating: string;
  reviewCount: number;
  delivery: string;
  warranty: string;
}

const SPECIFIC_PRODUCT_INFO: Array<{
  match: string;
  info: ProductEnrichedInfo;
}> = [
  {
    match: 'macbook air m4',
    info: {
      description:
        'Ultrabook ultra-fin en aluminium recyclé doté d’une autonomie d’une journée complète, d’un écran Liquid Retina lumineux et d’un silence total sans ventilateur pour créer et travailler partout.',
      highlights: ['Châssis unibody aluminium argent', 'Écran Liquid Retina calibré', 'Autonomie jusqu’à 18 heures', 'Charge rapide MagSafe'],
      rating: '4.9',
      reviewCount: 142,
      delivery: 'Expédié sous 24h · Livraison suivie offerte',
      warranty: 'Garantie constructeur 24 mois',
    },
  },
  {
    match: 'zenbook pro',
    info: {
      description:
        'Station créative portable à double écran tactile OLED pensée pour le multitâche exigeant, le montage photo/vidéo et la productivité studio.',
      highlights: ['Double écran OLED haute précision', 'Refroidissement studio silencieux', 'Connectique complète Thunderbolt', 'Finition métal brossé'],
      rating: '4.8',
      reviewCount: 74,
      delivery: 'Expédié sous 24h · Colis assuré',
      warranty: 'Garantie constructeur 24 mois',
    },
  },
  {
    match: 'ipad mini',
    info: {
      description:
        'Format compact idéal pour la prise de notes, l’illustration et la lecture nomade, équipé d’un écran anti-reflet fluide et d’une finesse remarquable.',
      highlights: ['Format poche 8,3 pouces léger', 'Compatible stylet de précision', 'Wi-Fi rapide & USB-C', 'Finition Lumière Stellaire'],
      rating: '4.9',
      reviewCount: 98,
      delivery: 'Expédié sous 24h · Livraison suivie',
      warranty: 'Garantie constructeur 24 mois',
    },
  },
  {
    match: 'galaxy s25 ultra',
    info: {
      description:
        'Smartphone phare en titane doté d’un capteur photo pro basse lumière, d’un écran AMOLED adaptatif 120 Hz ultra-lumineux et d’un stylet intégré.',
      highlights: ['Cadre titane haute résistance', 'Triple optique photo pro 200 MP', 'Écran AMOLED 120 Hz anti-reflets', 'Stylet intégré & charge rapide'],
      rating: '4.9',
      reviewCount: 186,
      delivery: 'Expédié sous 24h · Remise contre signature',
      warranty: 'Garantie constructeur 24 mois',
    },
  },
  {
    match: 'pixel 9 pro',
    info: {
      description:
        'Smartphone au design céramique épuré reconnu pour le naturel de ses portraits, son traitement d’image intelligent et son autonomie optimisée.',
      highlights: ['Finition verre & céramique polie', 'Téléobjectif optique 5x précis', 'Écran OLED Super Actua', '7 ans de mises à jour'],
      rating: '4.8',
      reviewCount: 112,
      delivery: 'Expédié sous 24h · Livraison suivie',
      warranty: 'Garantie constructeur 24 mois',
    },
  },
  {
    match: 'nova 15 pro',
    info: {
      description:
        'Smartphone titane au design bord à bord offrant une fluidité exemplaire, un capteur principal stabilisé et une batterie longue durée.',
      highlights: ['Châssis titane brossé léger', 'Capteur stabilisé 4K 60fps', 'Écran OLED 120 Hz bord à bord', 'Double SIM & eSIM'],
      rating: '4.8',
      reviewCount: 93,
      delivery: 'Expédié sous 24h · Livraison suivie',
      warranty: 'Garantie constructeur 24 mois',
    },
  },
  {
    match: 'aura pearl',
    info: {
      description:
        'Casque circum-aural studio à réduction active du bruit adaptative, coussinets en mousse à mémoire de forme et signature sonore équilibrée.',
      highlights: ['Réduction de bruit active hybride', '40 heures d’autonomie ANC activé', 'Arceau aluminium & cuir souple', 'Audio haute résolution filaire/Bluetooth'],
      rating: '4.9',
      reviewCount: 164,
      delivery: 'Expédié sous 24h · Livraison offerte',
      warranty: 'Garantie audio 24 mois',
    },
  },
  {
    match: 'airpods max',
    info: {
      description:
        'Casque Hi-Fi en aluminium anodisé doté d’un transducteur dynamique sur mesure, d’une acoustique spatiale enveloppante et d’un mode Transparence naturel.',
      highlights: ['Coques aluminium anodisé argent', 'Audio spatial avec suivi dynamique', 'Couronne digitale tactile de précision', 'Étui Smart Case inclus'],
      rating: '4.9',
      reviewCount: 215,
      delivery: 'Expédié sous 24h · Colis assuré',
      warranty: 'Garantie constructeur 24 mois',
    },
  },
  {
    match: 'crystal pods',
    info: {
      description:
        'Écouteurs sans fil intra-auriculaires légers avec boîtier de charge compact, isolation acoustique nette et appels cristallins.',
      highlights: ['Boîtier de poche charge USB-C & sans-fil', 'Appels clairs multi-micros', 'Résistance éclaboussures IPX4', 'Jusqu’à 30h avec boîtier'],
      rating: '4.7',
      reviewCount: 129,
      delivery: 'Expédié sous 24h · Livraison suivie',
      warranty: 'Garantie 24 mois',
    },
  },
  {
    match: 'titanium ultra',
    info: {
      description:
        'Montre connectée taillée dans le titane aérospatial avec suivi multi-sports avancé, GPS double fréquence et écran saphir ultra-lisible en plein soleil.',
      highlights: ['Boîtier titane & verre saphir', 'Suivi cardiaque, sommeil & GPS précision', 'Étanchéité 100 mètres', 'Autonomie 72 heures'],
      rating: '4.9',
      reviewCount: 118,
      delivery: 'Expédié sous 24h · Livraison suivie',
      warranty: 'Garantie 24 mois',
    },
  },
  {
    match: 'acier prestige',
    info: {
      description:
        'Garde-temps automatique en acier inoxydable 316L animé par un calibre de précision visible sous fond saphir transparent.',
      highlights: ['Boîtier acier brossé 316L 40 mm', 'Mouvement mécanique à remontage auto', 'Verre saphir traité antireflet', 'Bracelet maillons ajustables'],
      rating: '4.9',
      reviewCount: 64,
      delivery: 'Coffret horloger sécurisé sous 24h',
      warranty: 'Garantie horlogère 36 mois',
    },
  },
  {
    match: 'airpower',
    info: {
      description:
        'Station de charge magnétique en aluminium usiné capable d’alimenter simultanément votre smartphone, vos écouteurs et votre montre sans aucun câble apparent.',
      highlights: ['Charge simultanée 3 appareils 15W', 'Alignement magnétique instantané', 'Base lestée antidérapante', 'Adaptateur secteur rapide inclus'],
      rating: '4.8',
      reviewCount: 87,
      delivery: 'Expédié sous 24h · Livraison suivie',
      warranty: 'Garantie 24 mois',
    },
  },
  {
    match: 'lumina',
    info: {
      description:
        'Enceinte sculpturale de salon combinant acoustique 360° chaleureuse et finitions textiles nordiques pour sublimer votre intérieur.',
      highlights: ['Diffusion sonore omnidirectionnelle 360°', 'Calibration acoustique automatique', 'Tissu acoustique Kvadrat', 'Connexion multiroom AirPlay & Wi-Fi'],
      rating: '4.8',
      reviewCount: 59,
      delivery: 'Expédié sous 24/48h · Emballage renforcé',
      warranty: 'Garantie 24 mois',
    },
  },
  {
    match: 'echo studio',
    info: {
      description:
        'Enceinte connectée compacte offrant des basses profondes maîtrisées, un pilotage vocal fluide et une intégration directe à votre maison connectée.',
      highlights: ['Audio haute fidélité Spatial Audio', 'Hub domotique intégré', 'Réseau multiroom fluide', 'Commandes tactiles discrètes'],
      rating: '4.7',
      reviewCount: 104,
      delivery: 'Expédié sous 24h · Livraison suivie',
      warranty: 'Garantie 24 mois',
    },
  },
  {
    match: 'verre givre halo',
    info: {
      description:
        'Lampe d’ambiance à diffuseur en verre opalin soufflé bouche diffusant un halo chaleureux à intensité variable du blanc studio au crépuscule doré.',
      highlights: ['Verre givré soufflé artisanal', 'Variateur tactile 3 températures de blanc', 'LED basse consommation longue durée', 'Socle laiton brossé satiné'],
      rating: '4.9',
      reviewCount: 83,
      delivery: 'Expédié sous 24h · Protection anti-choc',
      warranty: 'Garantie 24 mois',
    },
  },
  {
    match: 'vase design',
    info: {
      description:
        'Vase sculptural minimaliste en grès mat façonné en petite série pour accueillir compositions florales séchées ou fraîches avec élégance.',
      highlights: ['Céramique grès mat texturé', 'Email intérieur 100 % étanche', 'Fabrication en atelier partenaire', 'Hauteur 26 cm · Pièce polyvalente'],
      rating: '4.8',
      reviewCount: 51,
      delivery: 'Expédié sous 24/48h · Calage renforcé',
      warranty: 'Retour facile 30 jours',
    },
  },
  {
    match: 'aeroknit',
    info: {
      description:
        'Sneaker contemporaine alliant tige tricotée respirante et semelle intermédiaire à retour d’énergie pour un confort quotidien ultra-léger.',
      highlights: ['Tige AeroKnit respirante sans couture', 'Amorti mousse double densité', 'Semelle extérieure adhérence urbaine', 'Pointures EU 36 à 46 disponibles'],
      rating: '4.8',
      reviewCount: 137,
      delivery: 'Expédié sous 24h · Échange taille offert',
      warranty: 'Retour gratuit 30 jours',
    },
  },
  {
    match: 'heritage',
    info: {
      description:
        'Sneaker édition limitée en cuir pleine fleur grainé et suède premium, inspirée des silhouettes iconiques de collection avec finitions cousues main.',
      highlights: ['Cuir pleine fleur & empiècements suède', 'Numérotation série limitée', 'Doublure cuir respirante', 'Boîte collector incluse'],
      rating: '4.9',
      reviewCount: 79,
      delivery: 'Expédié sous 24h · Double cartonnage',
      warranty: 'Authenticité boutique certifiée',
    },
  },
  {
    match: 'sac cuir',
    info: {
      description:
        'Sac porté main et bandoulière en cuir de veau pleine fleur tannage végétal, pensé avec des compartiments intérieurs zippés pour ordinateur et essentiels.',
      highlights: ['Cuir pleine fleur tannage végétal', 'Bandoulière amovible réglable', 'Doublure coton sergé & poche ordinateur', 'Bouclerie métal finition or pâle'],
      rating: '4.9',
      reviewCount: 68,
      delivery: 'Expédié sous 24h avec pochon coton',
      warranty: 'Garantie maroquinerie 24 mois',
    },
  },
  {
    match: 'lunettes soleil',
    info: {
      description:
        'Monture architecturale ultralégère en titane japonais équipée de verres polarisés haute définition filtrant 100 % des rayons UVA/UVB.',
      highlights: ['Monture titane hypoallergénique 16 g', 'Verres polarisés antireflet UV400', 'Plaquettes ajustables sur mesure', 'Étui rigide & microfibre inclus'],
      rating: '4.8',
      reviewCount: 92,
      delivery: 'Expédié sous 24h · Livraison suivie',
      warranty: 'Garantie optique 24 mois',
    },
  },
];

const CATEGORY_DEFAULTS: Record<string, ProductEnrichedInfo> = {
  Informatique: {
    description:
      'Équipement informatique sélectionné auprès de nos vendeurs tech certifiés, alliant performances fiables, matériaux soignés et ergonomie moderne.',
    highlights: ['Matériaux aluminium & verre de précision', 'Tests qualité complets avant envoi', 'Prêt à l’emploi dès réception'],
    rating: '4.8',
    reviewCount: 56,
    delivery: 'Expédié sous 24h · Livraison suivie',
    warranty: 'Garantie constructeur 24 mois',
  },
  Smartphones: {
    description:
      'Smartphone dernière génération débloqué tout opérateur, vérifié par boutique partenaire certifiée avec boîte scellée et accessoires d’origine.',
    highlights: ['Débloqué tous opérateurs & eSIM', 'Optique haute définition', 'Batterie haute capacité'],
    rating: '4.8',
    reviewCount: 78,
    delivery: 'Expédié sous 24h · Remise sécurisée',
    warranty: 'Garantie constructeur 24 mois',
  },
  Audio: {
    description:
      'Système acoustique haute fidélité sélectionné pour la clarté de sa scène sonore, son confort d’écoute prolongé et ses matériaux durables.',
    highlights: ['Signature sonore studio équilibrée', 'Connexion rapide multi-appareils', 'Finition acoustique soignée'],
    rating: '4.8',
    reviewCount: 63,
    delivery: 'Expédié sous 24h · Livraison suivie',
    warranty: 'Garantie audio 24 mois',
  },
  Accessoires: {
    description:
      'Accessoire de précision conçu pour accompagner votre quotidien avec style, durabilité et fiabilité certifiée.',
    highlights: ['Matériaux durables sélectionnés', 'Finition soignée en atelier', 'Contrôle qualité boutique'],
    rating: '4.8',
    reviewCount: 44,
    delivery: 'Expédié sous 24h · Livraison suivie',
    warranty: 'Garantie 24 mois',
  },
  Maison: {
    description:
      'Pièce de design intérieur pensée pour apporter lumière, caractère et harmonie à votre espace de vie au quotidien.',
    highlights: ['Design intemporel & matériaux nobles', 'Conditionnement protecteur renforcé', 'Sélection créateur vérifiée'],
    rating: '4.9',
    reviewCount: 39,
    delivery: 'Expédié sous 24/48h · Emballage renforcé',
    warranty: 'Retour facile 30 jours',
  },
  Mode: {
    description:
      'Pièce mode issue d’une boutique créateur partenaire, combinant coupe soignée, confort durable et matières responsables.',
    highlights: ['Matières sélectionnées & finitions soignées', 'Boutique créateur certifiée', 'Échange ou retour facile 30 jours'],
    rating: '4.8',
    reviewCount: 52,
    delivery: 'Expédié sous 24h · Échange offert',
    warranty: 'Satisfait ou remboursé 30 jours',
  },
};

export function getProductEnrichedInfo(product: Product): ProductEnrichedInfo {
  const haystack = `${product.name ?? ''} ${product.category ?? ''}`.toLowerCase();
  const specific = SPECIFIC_PRODUCT_INFO.find((item) => haystack.includes(item.match));
  if (specific) {
    return specific.info;
  }

  const cat = product.category && CATEGORY_DEFAULTS[product.category];
  if (cat) {
    return cat;
  }

  return {
    description:
      'Article sélectionné par une boutique partenaire vérifiée sur MOSAIK Market, contrôlé avant expédition et protégé par notre garantie acheteur.',
    highlights: [
      'Boutique partenaire vérifiée MOSAIK',
      'Expédition suivie avec numéro de colis',
      'Paiement protégé & remboursement garanti',
    ],
    rating: '4.8',
    reviewCount: 42,
    delivery: 'Expédié sous 24/48h · Livraison suivie',
    warranty: 'Garantie acheteur 24 mois',
  };
}
