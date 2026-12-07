import type {
  AdventureCategory,
  BeachRegionCategory,
  CampTier,
  ContactDeskConfig,
  CurrencyCode,
  EventLikeRecord,
  IncomingEvent,
  OrganizerDashboardDesign,
  OrganizerTripOffer,
  OwnerPricingConfig,
  SafariPackage,
  TicketDesignConfig,
  TicketTier,
  TripBooking,
} from './types/safari';

export const OWNER_EMAIL = 'kasuleismail01@gmail.com';
export const OWNER_EMAILS: readonly string[] = [
  'kasuleismail01@gmail.com',
  'kintuimransakho91@gmail.com',
  'artdirectorjames@gmail.com',
];
export const OWNER_PHONE = '0730126123';

export function isOwnerEmail(email?: string | null): boolean {
  if (!email) return false;
  const clean = email.trim().toLowerCase();
  return OWNER_EMAILS.includes(clean);
}

export const OFFICE_CALL_PHONES: readonly string[] = ['0752383062', '0744957232'];
export const OFFICE_WHATSAPP_NUMBERS: readonly string[] = ['0772816258', '0747478655'];

export const DEFAULT_CONTACT_DESK: ContactDeskConfig = {
  heading: 'Speak With Our East Africa Desk',
  description:
    'Planning an East African wildlife adventure, gorilla permit window, or custom Uganda island & beach trip—or want to share feedback? Reach our Kampala and Arusha planners directly.',
  officeTitle: 'Kampala & Arusha Field Offices',
  officeAddress: 'Plot 14 Acacia Ave, Kololo, Kampala · Njiro Rd, Arusha',
  email: 'hello@siksafaris.com',
  replyNote: 'Replies within 4 business hours (EAT / UTC+3)',
  callPhones: [...OFFICE_CALL_PHONES],
  callNote: 'Office calls & 24/7 dispatch across East Africa',
  whatsappNumbers: [...OFFICE_WHATSAPP_NUMBERS],
};

export const SAFARI_STORAGE_KEYS = {
  CURRENCY: 'sik_safaris_currency_v1',
  THEME: 'sik_safaris_theme_v1',
  DISMISSED_EVENT_ALERTS: 'sik_safaris_dismissed_event_alerts_v1',
} as const;

export const CURRENCY_LIST: readonly CurrencyCode[] = [
  'USD',
  'UGX',
  'KES',
  'TZS',
  'RWF',
  'EUR',
  'GBP',
];

export interface CurrencyConfigEntry {
  code: CurrencyCode;
  symbol: string;
  name: string;
  rateFromUsd: number;
}

export const CURRENCY_CONFIG: Record<CurrencyCode, CurrencyConfigEntry> = {
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', rateFromUsd: 1 },
  UGX: { code: 'UGX', symbol: 'UGX ', name: 'Ugandan Shilling', rateFromUsd: 3700 },
  KES: { code: 'KES', symbol: 'KES ', name: 'Kenyan Shilling', rateFromUsd: 129 },
  TZS: { code: 'TZS', symbol: 'TZS ', name: 'Tanzanian Shilling', rateFromUsd: 2650 },
  RWF: { code: 'RWF', symbol: 'RWF ', name: 'Rwandan Franc', rateFromUsd: 1360 },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', rateFromUsd: 0.92 },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound', rateFromUsd: 0.79 },
};

export const DEFAULT_OWNER_PRICING: OwnerPricingConfig = {
  tierExtraUsd: {
    'Bush Canvas': 0,
    'Signature Tented': 340,
    'Private Fly-Camp': 780,
  },
  currencyRates: {
    USD: 1,
    UGX: 3700,
    KES: 129,
    TZS: 2650,
    RWF: 1360,
    EUR: 0.92,
    GBP: 0.79,
  },
};

export const CAMP_TIER_MULTIPLIER: Record<
  CampTier,
  { label: string; extraPerPerson: number; imageUrl: string; imageAlt: string }
> = {
  'Bush Canvas': {
    label: 'Standard eco-canvas camps with en-suite bush showers',
    extraPerPerson: 0,
    imageUrl: '/src/assets/images/stay_bush_canvas_1795859811882.jpg',
    imageAlt: 'Bush canvas safari tents nestled beneath acacia trees',
  },
  'Signature Tented': {
    label: 'Elevated luxury tented suites overlooking wildlife corridors',
    extraPerPerson: 340,
    imageUrl: '/src/assets/images/stay_signature_tented_1795859812475.jpg',
    imageAlt: 'Elevated signature tented safari suite with timber deck',
  },
  'Private Fly-Camp': {
    label: 'Exclusive private-guide camp & fly-in bush experience',
    extraPerPerson: 780,
    imageUrl: '/src/assets/images/stay_private_fly_camp_1795859814040.jpg',
    imageAlt: 'Exclusive private fly-camp lit by lanterns at dusk',
  },
};

export const ADVENTURE_CATEGORIES: readonly AdventureCategory[] = [
  'Savanna Camping',
  'Highland Treks',
  'Crater & Wildlife',
  'Family Friendly',
];

export const BEACH_CATEGORIES: readonly BeachRegionCategory[] = [
  'Ssese Islands',
  'Entebbe & Kampala',
  'Jinja & Nile',
  'Inland Lakes',
];

export const TICKET_TIERS: readonly TicketTier[] = [
  'VIP',
  'Group',
  'Early Bird',
  'Regular',
];

export const DEFAULT_TICKET_DESIGN: TicketDesignConfig = {
  logoUrl: '/assets/aistudio/Group_39__1__603864b7.png',
  showLogo: true,
  brandTitle: 'SIK SAFARIS',
  tagline: 'East Africa Adventures & Uganda Beach Trips',
  headerBgColor: '#2B302A',
  accentColor: '#4A6B47',
  surfaceColor: '#FFFFFF',
  textColor: '#181D17',
  layoutStyle: 'boarding',
  footerNote: 'Present this digital QR pass at check-in or boarding.',
  contactLine: 'WhatsApp +256 772 816258 · kasuleismail01@gmail.com',
  showGuestCount: true,
  showCountry: true,
  qrFrameLabel: 'SCAN TO VERIFY',
  initials: 'SIK',
};

export const DEFAULT_ORGANIZER_DASHBOARD_DESIGN: OrganizerDashboardDesign = {
  headerBgColor: '#2B302A',
  primaryColor: '#2E502B',
  accentColor: '#4A6B47',
  surfaceColor: '#F8FAF7',
  textColor: '#181D17',
  logoUrl: '',
};

export const GALLERY_PRESETS: Array<{ label: string; url: string }> = [
  {
    label: 'Ssese White Sands',
    url: '/src/assets/images/uganda_ssese_beach_1795700131221.jpg',
  },
  {
    label: 'Serengeti Savanna Camp',
    url: '/src/assets/images/safari_savanna_camp_1795699430213.jpg',
  },
  {
    label: 'Bwindi Mist Forest',
    url: '/src/assets/images/safari_mist_forest_1795699430122.jpg',
  },
  {
    label: 'Murchison & Nile Delta',
    url: '/src/assets/images/safari_river_delta_1795699430711.jpg',
  },
  {
    label: 'Uganda Lakeside Camp',
    url: '/src/assets/images/uganda_lakeside_camp_1795700131777.jpg',
  },
  {
    label: 'Maasai Mara Acacia Trail',
    url: '/src/assets/images/sage_trail_hero_1795698073706.jpg',
  },
  {
    label: 'East Africa Expedition',
    url: '/src/assets/images/sik_safari_hero_1795699429973.jpg',
  },
  {
    label: 'Bush Canvas Stay',
    url: '/src/assets/images/stay_bush_canvas_1795859811882.jpg',
  },
  {
    label: 'Signature Tented Camp',
    url: '/src/assets/images/stay_signature_tented_1795859812475.jpg',
  },
  {
    label: 'Private Fly-Camp',
    url: '/src/assets/images/stay_private_fly_camp_1795859814040.jpg',
  },
];

export interface UgandaBeachDirectoryItem {
  name: string;
  location: string;
  regionCategory: BeachRegionCategory;
}

export const UGANDA_BEACH_DIRECTORY: UgandaBeachDirectoryItem[] = [
  // Entebbe & Kampala
  { name: 'Spennah Beach', location: 'Entebbe, Lake Victoria', regionCategory: 'Entebbe & Kampala' },
  { name: 'Lido Beach', location: 'Entebbe, Lake Victoria', regionCategory: 'Entebbe & Kampala' },
  { name: 'Imperial Resort Beach', location: 'Entebbe Peninsula', regionCategory: 'Entebbe & Kampala' },
  { name: 'Aero Beach', location: 'Entebbe, Lake Victoria', regionCategory: 'Entebbe & Kampala' },
  { name: 'Botanical Beach', location: 'Entebbe Botanical Gardens', regionCategory: 'Entebbe & Kampala' },
  { name: 'Entebbe Waterfront Beach', location: 'Entebbe Waterfront', regionCategory: 'Entebbe & Kampala' },
  { name: 'Kiwafu Beach', location: 'Kiwafu, Entebbe', regionCategory: 'Entebbe & Kampala' },
  { name: 'Kigungu Beach', location: 'Kigungu, Entebbe', regionCategory: 'Entebbe & Kampala' },
  { name: 'Anderita Beach', location: 'Entebbe, Lake Victoria', regionCategory: 'Entebbe & Kampala' },
  { name: 'Peniel Beach', location: 'Entebbe Airport Road', regionCategory: 'Entebbe & Kampala' },
  { name: 'White Sand Beach Entebbe', location: 'Bugonga, Entebbe', regionCategory: 'Entebbe & Kampala' },
  { name: 'Munyonyo Speke Resort Shore', location: 'Munyonyo, Kampala', regionCategory: 'Entebbe & Kampala' },
  { name: 'KK Beach Ggaba', location: 'Ggaba, Kampala', regionCategory: 'Entebbe & Kampala' },
  { name: 'Ggaba Beach', location: 'Ggaba, Kampala', regionCategory: 'Entebbe & Kampala' },
  { name: 'Miami Beach Luzira', location: 'Luzira, Kampala', regionCategory: 'Entebbe & Kampala' },
  { name: 'Mulungu Beach', location: 'Munyonyo–Mulungu, Kampala', regionCategory: 'Entebbe & Kampala' },
  { name: 'One Love Beach Busabala', location: 'Busabala, Wakiso', regionCategory: 'Entebbe & Kampala' },
  { name: 'Resort Beach Garuga', location: 'Garuga, Entebbe', regionCategory: 'Entebbe & Kampala' },
  { name: 'Kasenyi Landing & Beach', location: 'Kasenyi, Entebbe', regionCategory: 'Entebbe & Kampala' },

  // Ssese Islands & Lake Victoria Islands
  { name: 'Lutoboka Bay Beach', location: 'Bugala Island, Kalangala', regionCategory: 'Ssese Islands' },
  { name: 'Brovad Sands Beach', location: 'Bugala Island, Ssese Islands', regionCategory: 'Ssese Islands' },
  { name: 'Pearl Gardens Beach', location: 'Bugala Island, Kalangala', regionCategory: 'Ssese Islands' },
  { name: 'Mirembe Resort Beach', location: 'Kalangala, Ssese Islands', regionCategory: 'Ssese Islands' },
  { name: 'Hornbill Camp Beach', location: 'Bugala Island, Kalangala', regionCategory: 'Ssese Islands' },
  { name: 'Kalangala White Sands', location: 'Kalangala Town, Bugala Island', regionCategory: 'Ssese Islands' },
  { name: 'Bulago Island Beach', location: 'Bulago Island, Lake Victoria', regionCategory: 'Ssese Islands' },
  { name: 'Banda Island Beach', location: 'Banda Island, Ssese Islands', regionCategory: 'Ssese Islands' },
  { name: 'Bukasa Island Beach', location: 'Bukasa Island, Ssese Islands', regionCategory: 'Ssese Islands' },
  { name: 'Buggala Island Palm Shore', location: 'Bugala Island, Lake Victoria', regionCategory: 'Ssese Islands' },
  { name: 'Koome Island Beach', location: 'Koome Island, Lake Victoria', regionCategory: 'Ssese Islands' },
  { name: 'Ngamba Island Sanctuary Shore', location: 'Ngamba Island, Lake Victoria', regionCategory: 'Ssese Islands' },
  { name: 'Bubu Island Beach', location: 'Bubu Island, Ssese Islands', regionCategory: 'Ssese Islands' },
  { name: 'Mwena Bay Beach', location: 'Mwena, Bugala Island', regionCategory: 'Ssese Islands' },
  { name: 'Mutumbala Beach', location: 'Kalangala, Bugala Island', regionCategory: 'Ssese Islands' },

  // Jinja & Nile
  { name: 'Bujagali Falls Sandbank', location: 'Bujagali, Jinja', regionCategory: 'Jinja & Nile' },
  { name: 'Source of the Nile River Beach', location: 'Source of the Nile, Jinja', regionCategory: 'Jinja & Nile' },
  { name: 'Kalagala Falls Island Beach', location: 'Kalagala Falls, Kayunga–Jinja', regionCategory: 'Jinja & Nile' },
  { name: 'Itanda Falls Riverbank Beach', location: 'Itanda Falls, Jinja', regionCategory: 'Jinja & Nile' },
  { name: 'Jinja Sailing Club Shoreline', location: 'Nile Crescent, Jinja', regionCategory: 'Jinja & Nile' },
  { name: 'Samuka Island Beach', location: 'Samuka Island, Jinja', regionCategory: 'Jinja & Nile' },
  { name: 'Nile River Explorers Camp Shore', location: 'Bujagali Terrace, Jinja', regionCategory: 'Jinja & Nile' },
  { name: 'Masese Waterfront Beach', location: 'Masese, Jinja', regionCategory: 'Jinja & Nile' },

  // Inland Lakes
  { name: 'Lake Nabugabo Sand Beach', location: 'Lake Nabugabo, Masaka', regionCategory: 'Inland Lakes' },
  { name: 'Nabugabo Holiday Centre Beach', location: 'Lake Nabugabo, Masaka', regionCategory: 'Inland Lakes' },
  { name: 'Lake Bunyonyi Terrace Shore', location: 'Kabale, Lake Bunyonyi', regionCategory: 'Inland Lakes' },
  { name: 'Bushara Island Beach', location: 'Bushara Island, Lake Bunyonyi', regionCategory: 'Inland Lakes' },
  { name: 'Habuharo Island Shore', location: 'Lake Bunyonyi, Kabale', regionCategory: 'Inland Lakes' },
  { name: 'Lake Mutanda Chameleon Shore', location: 'Lake Mutanda, Kisoro', regionCategory: 'Inland Lakes' },
  { name: 'Lake Mburo Rwonyo Lakeside', location: 'Lake Mburo NP, Kiruhura', regionCategory: 'Inland Lakes' },
  { name: 'Lake Albert Butiaba Sandbar', location: 'Butiaba, Buliisa', regionCategory: 'Inland Lakes' },
  { name: 'Lake George Kasenyi Shore', location: 'Queen Elizabeth NP, Kasese', regionCategory: 'Inland Lakes' },
  { name: 'Lake Kyoga Lwampanga Shore', location: 'Nakasongola, Lake Kyoga', regionCategory: 'Inland Lakes' },
];

export const UGANDA_BEACH_NAMES: string[] = UGANDA_BEACH_DIRECTORY.map((beach) => beach.name);

export const SAFARI_PACKAGES: SafariPackage[] = [
  {
    id: 'pkg_bwindi_mist',
    packageType: 'adventure',
    title: 'Bwindi Gorilla & Mist Forest',
    country: 'Uganda',
    region: 'Bwindi Impenetrable NP',
    category: 'Highland Treks',
    durationDays: 4,
    maxGuests: 8,
    pricePerPersonUsd: 1980,
    bestSeason: 'Jun – Sep & Dec – Feb',
    imageUrl: '/src/assets/images/safari_mist_forest_1795699430122.jpg',
    imageAlt: 'Misty emerald canopy in Bwindi Impenetrable Forest',
    summary:
      'Guided mountain gorilla tracking through ancient montane rainforest with fireside forest eco-lodges.',
    included: [
      '4x4 safari Land Cruiser with specialist driver-guide',
      'Gorilla tracking permit & ranger briefing',
      'Full-board forest lodge accommodation & meals',
      'Community village trail walk & cultural visit',
    ],
    itinerary: [
      {
        day: 1,
        title: 'Departure to Bwindi Highlands',
        summary: 'Scenic drive west past equator crossings and terraced Kigezi hills.',
        camp: 'Buhoma Forest Camp',
      },
      {
        day: 2,
        title: 'Gorilla Tracking Experience',
        summary: 'Morning ranger briefing followed by deep forest gorilla encounter.',
        camp: 'Buhoma Forest Camp',
      },
      {
        day: 3,
        title: 'Forest Waterfall & Batwa Trail',
        summary: 'Guided canopy walk to Munyanga falls and artisan coffee tasting.',
        camp: 'Lake Mutanda Lodge',
      },
      {
        day: 4,
        title: 'Return Transfer',
        summary: 'Morning lake canoeing and return flight or drive to Entebbe.',
        camp: 'Departure',
      },
    ],
  },
  {
    id: 'pkg_murchison_nile',
    packageType: 'adventure',
    title: 'Murchison Nile Delta Safari',
    country: 'Uganda',
    region: 'Murchison Falls NP',
    category: 'Crater & Wildlife',
    durationDays: 5,
    maxGuests: 10,
    pricePerPersonUsd: 1640,
    bestSeason: 'Year-round',
    imageUrl: '/src/assets/images/safari_river_delta_1795699430711.jpg',
    imageAlt: 'River delta winding through lush savanna grasslands',
    summary:
      'Track Ziwa rhinos, cruise to the base of Murchison Falls, and explore borassus-palm savanna plains.',
    included: [
      'Private 4x4 pop-up roof safari vehicle',
      'Ziwa Rhino Sanctuary tracking walk',
      'Private Nile boat cruise to the falls base',
      'All park conservation fees & full-board stays',
    ],
    itinerary: [
      {
        day: 1,
        title: 'Ziwa Rhino Tracking & Park Entry',
        summary: 'On-foot rhino tracking at Ziwa before checking into northern Nile camp.',
        camp: 'Paraa Tented Camp',
      },
      {
        day: 2,
        title: 'Northern Bank Game Drive & Boat Cruise',
        summary: 'Morning giraffe and lion drive followed by afternoon Nile delta launch.',
        camp: 'Paraa Tented Camp',
      },
      {
        day: 3,
        title: 'Top of the Falls Hike',
        summary: 'Guided hike overlooking the thunderous Devil’s Cauldron gorge.',
        camp: 'Nile Safari Lodge',
      },
      {
        day: 4,
        title: 'Delta Birding & Sunset Sundowner',
        summary: 'Shoebill delta boat excursion and campfire dinner beside the river.',
        camp: 'Nile Safari Lodge',
      },
      {
        day: 5,
        title: 'Return to Kampala / Entebbe',
        summary: 'Relaxed breakfast overlooking the Nile before return journey.',
        camp: 'Departure',
      },
    ],
  },
  {
    id: 'pkg_serengeti_canvas',
    packageType: 'adventure',
    title: 'Serengeti Endless Plains Canvas',
    country: 'Tanzania',
    region: 'Central & Northern Serengeti',
    category: 'Savanna Camping',
    durationDays: 6,
    maxGuests: 8,
    pricePerPersonUsd: 2680,
    bestSeason: 'Jun – Oct & Jan – Mar',
    imageUrl: '/src/assets/images/safari_savanna_camp_1795699430213.jpg',
    imageAlt: 'Canvas safari tents beneath acacia trees in Serengeti',
    summary:
      'Follow the Great Migration herds across Ngorongoro Crater and the Seronera savanna in mobile canvas comfort.',
    included: [
      'Extended-chassis 4x4 safari cruiser & naturalist guide',
      'Ngorongoro Crater & Serengeti conservation fees',
      'Mobile luxury canvas camp with private chef',
      'Bush breakfasts & sunset savanna sundowners',
    ],
    itinerary: [
      {
        day: 1,
        title: 'Arusha to Tarangire Baobabs',
        summary: 'Meet your guide and drive among ancient baobab groves and elephant herds.',
        camp: 'Tarangire Canvas Camp',
      },
      {
        day: 2,
        title: 'Ngorongoro Crater Descent',
        summary: 'Full-day wildlife circuit across the caldera floor.',
        camp: 'Crater Rim Tented Lodge',
      },
      {
        day: 3,
        title: 'Central Serengeti Savanna',
        summary: 'Afternoon leopard and cheetah tracking along the Seronera river.',
        camp: 'Seronera Mobile Camp',
      },
      {
        day: 4,
        title: 'Full-Day Migration Plains',
        summary: 'Sunrise balloon option and full-day game tracking with picnic lunch.',
        camp: 'Seronera Mobile Camp',
      },
      {
        day: 5,
        title: 'Kopjes & Bush Dinner',
        summary: 'Explore granite kopjes followed by lantern-lit bush dinner.',
        camp: 'Seronera Mobile Camp',
      },
      {
        day: 6,
        title: 'Seronera Airstrip Departure',
        summary: 'Morning game drive and bush flight back to Arusha or Kilimanjaro.',
        camp: 'Departure',
      },
    ],
  },
  {
    id: 'pkg_mara_acacia',
    packageType: 'adventure',
    title: 'Maasai Mara Acacia Trail',
    country: 'Kenya',
    region: 'Maasai Mara Reserve',
    category: 'Family Friendly',
    durationDays: 5,
    maxGuests: 10,
    pricePerPersonUsd: 2290,
    bestSeason: 'Jul – Oct & Dec – Mar',
    imageUrl: '/src/assets/images/sage_trail_hero_1795698073706.jpg',
    imageAlt: 'Golden Maasai Mara savanna dotted with umbrella acacias',
    summary:
      'Classic Big Five wildlife drives paired with Maasai cultural walks and family-ready riverside tented suites.',
    included: [
      'Open-sided Mara game-viewing Land Cruiser',
      'Reserve conservation fees & airstrip transfers',
      'Family-friendly riverside canvas suites',
      'Guided bush walk with Maasai trackers',
    ],
    itinerary: [
      {
        day: 1,
        title: 'Nairobi to Maasai Mara',
        summary: 'Rift Valley scenic descent into golden Mara plains with sunset drive.',
        camp: 'Mara River Canvas',
      },
      {
        day: 2,
        title: 'Mara River Crossing & Plains',
        summary: 'Track hippo pools, lion prides, and migration herds.',
        camp: 'Mara River Canvas',
      },
      {
        day: 3,
        title: 'Conservancy Walk & Night Drive',
        summary: 'On-foot bush craft with Maasai guides and spotlight evening drive.',
        camp: 'Mara River Canvas',
      },
      {
        day: 4,
        title: 'Full-Day Savanna Picnic',
        summary: 'Explore remote eastern ridges with riverside lunch.',
        camp: 'Mara River Canvas',
      },
      {
        day: 5,
        title: 'Morning Drive & Return',
        summary: 'Final dawn wildlife drive and return transfer to Nairobi.',
        camp: 'Departure',
      },
    ],
  },
  {
    id: 'trip_ssese_bugala',
    packageType: 'trip',
    title: 'Bugala Island White Sands Escape',
    country: 'Uganda',
    region: 'Bugala Island, Lake Victoria',
    category: 'Ssese Islands',
    durationDays: 3,
    maxGuests: 12,
    pricePerPersonUsd: 380,
    bestSeason: 'Year-round',
    imageUrl: '/src/assets/images/uganda_ssese_beach_1795700131221.jpg',
    imageAlt: 'White sandy beach and clear Lake Victoria shoreline at Ssese Islands',
    summary:
      'Ferry across Lake Victoria to Lutoboka Bay for white-sand lounging, island quad trails, and sunset bonfires.',
    included: [
      'Return Entebbe/Bukakata boat or ferry transfers',
      'Beachfront cabana stay & daily lakeside breakfast',
      'Sunset bonfire, canoeing & forest nature walk',
    ],
    itinerary: [
      {
        day: 1,
        title: 'Lake Crossing & Beach Check-In',
        summary: 'Board the morning boat to Kalangala and settle into beachfront cabanas.',
        camp: 'Lutoboka Beach Resort',
      },
      {
        day: 2,
        title: 'Island Trail, Swimming & Bonfire',
        summary: 'Cycle forest trails, relax on white sands, and enjoy fresh tilapia BBQ.',
        camp: 'Lutoboka Beach Resort',
      },
      {
        day: 3,
        title: 'Sunrise Walk & Return',
        summary: 'Lakeside breakfast followed by calm morning ferry back to the mainland.',
        camp: 'Return',
      },
    ],
  },
  {
    id: 'trip_entebbe_shore',
    packageType: 'trip',
    title: 'Entebbe Shoreline Sunset Retreat',
    country: 'Uganda',
    region: 'Entebbe Peninsula',
    category: 'Entebbe & Kampala',
    durationDays: 2,
    maxGuests: 10,
    pricePerPersonUsd: 320,
    bestSeason: 'Year-round',
    imageUrl: '/src/assets/images/uganda_lakeside_camp_1795700131777.jpg',
    imageAlt: 'Calm Lake Victoria shore with sunset reflections near Entebbe',
    summary:
      'Quick weekend shoreline break with Ngamba Island boat cruise, botanical gardens, and lakeside dining.',
    included: [
      'Kampala/Entebbe ground transfers & boat excursion',
      'Lakeside boutique hotel with breakfast',
      'Sunset lake cruise with refreshments',
    ],
    itinerary: [
      {
        day: 1,
        title: 'Shoreline Arrival & Sunset Cruise',
        summary: 'Check in by the lake, stroll botanical paths, and sail at golden hour.',
        camp: 'Entebbe Waterfront',
      },
      {
        day: 2,
        title: 'Morning Beach Lounge & Departure',
        summary: 'Unhurried lakeside brunch and afternoon transfer back.',
        camp: 'Return',
      },
    ],
  },
  {
    id: 'trip_jinja_nile',
    packageType: 'trip',
    title: 'Jinja Nile Source & Island Camp',
    country: 'Uganda',
    region: 'Bujagali & Source of the Nile',
    category: 'Jinja & Nile',
    durationDays: 3,
    maxGuests: 14,
    pricePerPersonUsd: 410,
    bestSeason: 'Year-round',
    imageUrl: '/src/assets/images/safari_river_delta_1795699430711.jpg',
    imageAlt: 'River waters of the Nile flowing past lush Ugandan banks',
    summary:
      'River-island beach camping with kayaking, Source of the Nile boat cruise, tubing, and riverside sundowners.',
    included: [
      'Return transport from Kampala or Entebbe',
      'Source of the Nile private wooden boat tour',
      'Riverside chalet or tented camp & meals',
    ],
    itinerary: [
      {
        day: 1,
        title: 'Arrival & Nile Sunset Cruise',
        summary: 'Drive east through Mabira forest and cruise to the Source of the Nile.',
        camp: 'Bujagali River Camp',
      },
      {
        day: 2,
        title: 'Nile River Activities & Island Chill',
        summary: 'Choose tubing, kayaking, or quad biking along scenic riverbanks.',
        camp: 'Bujagali River Camp',
      },
      {
        day: 3,
        title: 'Morning Falls Walk & Return',
        summary: 'Coffee overlooking the rapids before heading back.',
        camp: 'Return',
      },
    ],
  },
  {
    id: 'trip_bunyonyi_shores',
    packageType: 'trip',
    title: 'Lake Bunyonyi Terrace & Canoe Shores',
    country: 'Uganda',
    region: 'Kabale, Lake Bunyonyi',
    category: 'Inland Lakes',
    durationDays: 3,
    maxGuests: 10,
    pricePerPersonUsd: 440,
    bestSeason: 'Year-round',
    imageUrl: '/src/assets/images/uganda_lakeside_camp_1795700131777.jpg',
    imageAlt: 'Misty terraced hills surrounding tranquil Lake Bunyonyi waters',
    summary:
      'Bilharzia-free freshwater island hopping, dugout canoeing, zip-lining across bays, and cliffside campfires.',
    included: [
      'Scenic road transfer & boat crossing to island camp',
      'Island-hopping dugout canoe tour with local guide',
      'Lakeside meals & evening bonfire',
    ],
    itinerary: [
      {
        day: 1,
        title: 'Kigezi Highlands & Island Crossing',
        summary: 'Arrive above terraced hills and boat across to your private island dock.',
        camp: 'Bunyonyi Island Retreat',
      },
      {
        day: 2,
        title: '29-Islands Canoe & Zip-Line Day',
        summary: 'Paddle between Punishment and Bushara islands with swimming stops.',
        camp: 'Bunyonyi Island Retreat',
      },
      {
        day: 3,
        title: 'Viewpoint Breakfast & Return',
        summary: 'Sunrise mist photos over the lake before return drive.',
        camp: 'Return',
      },
    ],
  },
];

export const STARTER_PACKAGE_IDS: string[] = SAFARI_PACKAGES.map((pkg) => pkg.id);
export const AUTO_SEEDED_BEACH_IDS: string[] = [
  'trip_ssese_bugala',
  'trip_entebbe_shore',
  'trip_jinja_nile',
  'trip_bunyonyi_shores',
];
export const STARTER_UNAUTHORED_EVENT_IDS: string[] = [];
export const STARTER_UNAUTHORED_OFFER_IDS: string[] = [];

export function createStarterBookings(): TripBooking[] {
  return [];
}

export function createStarterIncomingEvents(): Array<IncomingEvent & { likes: EventLikeRecord[] }> {
  return [];
}

export function createStarterOrganizerOffers(): OrganizerTripOffer[] {
  return [];
}

export function convertFromUsd(
  amountUsd: number,
  currency: CurrencyCode,
  rates: Partial<Record<CurrencyCode, number>> = DEFAULT_OWNER_PRICING.currencyRates
): number {
  const safeUsd = Number.isFinite(amountUsd) ? Math.max(0, amountUsd) : 0;
  const rate =
    rates[currency] ??
    DEFAULT_OWNER_PRICING.currencyRates[currency] ??
    CURRENCY_CONFIG[currency]?.rateFromUsd ??
    1;
  const converted = safeUsd * (rate > 0 ? rate : 1);
  if (currency === 'USD' || currency === 'EUR' || currency === 'GBP') {
    return Math.round(converted * 100) / 100;
  }
  return Math.round(converted);
}

export function formatMoney(
  amountUsd: number,
  currency: CurrencyCode,
  rates: Partial<Record<CurrencyCode, number>> = DEFAULT_OWNER_PRICING.currencyRates
): string {
  const converted = convertFromUsd(amountUsd, currency, rates);
  return formatTicketMoney(converted, currency);
}

export function formatTicketMoney(
  amount: number,
  currency: CurrencyCode = 'UGX'
): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const cfg = CURRENCY_CONFIG[currency] ?? CURRENCY_CONFIG.USD;
  const isSmallCurrency =
    currency === 'USD' || currency === 'EUR' || currency === 'GBP';
  const formatted = isSmallCurrency
    ? safeAmount.toLocaleString(undefined, {
        minimumFractionDigits: safeAmount % 1 === 0 ? 0 : 2,
        maximumFractionDigits: 2,
      })
    : Math.round(safeAmount).toLocaleString();
  return `${cfg.symbol}${formatted}`;
}

export function formatWhatsAppHref(rawPhone?: string | null): string {
  if (!rawPhone) return '';
  const trimmed = rawPhone.trim();
  const digitsOnly = trimmed.replace(/\D/g, '');
  if (digitsOnly.length < 7) return '';

  let normalized = digitsOnly;
  if (!trimmed.startsWith('+') && digitsOnly.startsWith('0') && digitsOnly.length === 10) {
    normalized = `256${digitsOnly.slice(1)}`;
  }
  return `https://wa.me/${normalized}`;
}

export function createBookingReference(): string {
  const timePart = Date.now().toString(36).slice(-4).toUpperCase();
  const randPart = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `SIK-${timePart}${randPart}`;
}

export function sanitizeOrganizerInitialsInput(raw: string): string {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
}

export function getOrganizerInitials(
  businessName?: string,
  customInitials?: string
): string {
  const cleanCustom = customInitials ? sanitizeOrganizerInitialsInput(customInitials) : '';
  if (cleanCustom.length >= 2) {
    return cleanCustom;
  }

  const words = String(businessName || '')
    .trim()
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean);

  if (words.length >= 2) {
    const letters = words
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    if (letters.length >= 2) {
      return letters.slice(0, 4);
    }
  }

  const compact = String(businessName || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (compact.length >= 2) {
    return compact.slice(0, 3);
  }
  return 'ORG';
}

export interface OrganizerTicketDesignSource {
  businessName: string;
  initials?: string;
  phone?: string;
  email?: string;
  whatsapp?: string;
  logoUrl?: string;
  avatarUrl?: string;
  dashboardDesign?: OrganizerDashboardDesign;
  ticketDesign?: TicketDesignConfig;
}

export function buildOrganizerTicketDesign(
  org: OrganizerTicketDesignSource
): TicketDesignConfig {
  const resolvedLogoUrl =
    org.ticketDesign?.logoUrl ??
    org.logoUrl ??
    org.dashboardDesign?.logoUrl ??
    org.avatarUrl ??
    '';
  const resolvedInitials = getOrganizerInitials(
    org.businessName,
    org.ticketDesign?.initials || org.initials
  );
  const defaultContact = [org.phone || org.whatsapp, org.email].filter(Boolean).join(' · ');

  return {
    ...DEFAULT_TICKET_DESIGN,
    ...(org.dashboardDesign
      ? {
          headerBgColor: org.dashboardDesign.headerBgColor,
          accentColor: org.dashboardDesign.accentColor,
          surfaceColor: org.dashboardDesign.surfaceColor,
          textColor: org.dashboardDesign.textColor,
        }
      : {}),
    ...(org.ticketDesign ?? {}),
    brandTitle:
      org.ticketDesign?.brandTitle?.trim() ||
      org.businessName?.trim() ||
      DEFAULT_TICKET_DESIGN.brandTitle,
    logoUrl: resolvedLogoUrl,
    showLogo:
      typeof org.ticketDesign?.showLogo === 'boolean'
        ? org.ticketDesign.showLogo
        : Boolean(resolvedLogoUrl),
    initials: resolvedInitials,
    contactLine:
      org.ticketDesign?.contactLine?.trim() ||
      defaultContact ||
      DEFAULT_TICKET_DESIGN.contactLine,
  };
}
