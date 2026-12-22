import { PrismaClient, UserRole, BookingStatus, PaymentStatus, DayOfWeek } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// Categories definitions
const CATEGORIES = [
  {
    name: 'Electricians & Wiring',
    slug: 'electricians',
    description: 'Expert residential wiring, switchboard fixing, fan installation, and short-circuit troubleshooting.',
    icon: 'Zap',
    isPopular: true,
  },
  {
    name: 'Plumbers & Pipefitting',
    slug: 'plumbers',
    description: 'Leak fixes, bathroom fittings, water pump repair, and blockages cleared swiftly.',
    icon: 'Wrench',
    isPopular: true,
  },
  {
    name: 'Home Tutors & Academics',
    slug: 'home-tutors',
    description: 'Verified one-on-one private tutors for CBSE, ICSE, Mathematics, Science, and Languages.',
    icon: 'GraduationCap',
    isPopular: true,
  },
  {
    name: 'Tailors & Custom Stitching',
    slug: 'tailors',
    description: 'Doorstep measurement, blouse stitching, suit alterations, and designer ethnic wear tailoring.',
    icon: 'Scissors',
    isPopular: false,
  },
  {
    name: 'Tiffin & Home Cooked Meals',
    slug: 'tiffin-services',
    description: 'Hygienic, homestyle daily lunch and dinner subscription boxes delivered hot to your doorstep.',
    icon: 'Utensils',
    isPopular: true,
  },
  {
    name: 'Carpenters & Furniture Repair',
    slug: 'carpenters',
    description: 'Custom cabinetry, bed assembly, door lock fitting, and hardwood furniture refinishing.',
    icon: 'Hammer',
    isPopular: false,
  },
  {
    name: 'Appliance & AC Repair',
    slug: 'appliance-repair',
    description: 'Certified repair for AC servicing, RO water purifiers, washing machines, and refrigerators.',
    icon: 'AirVent',
    isPopular: true,
  },
  {
    name: 'Deep Cleaning & Pest Control',
    slug: 'cleaning-pest-control',
    description: 'Full house deep scrubbing, sofa shampooing, termite treatment, and kitchen degreasing.',
    icon: 'Sparkles',
    isPopular: false,
  },
];

// Mumbai service localities data
const LOCALITIES = [
  { name: 'Andheri West', lat: 19.1363, lng: 72.8277, pin: '400053' },
  { name: 'Bandra West', lat: 19.0596, lng: 72.8295, pin: '400050' },
  { name: 'Juhu', lat: 19.1075, lng: 72.8263, pin: '400049' },
  { name: 'Powai', lat: 19.1176, lng: 72.9060, pin: '400076' },
  { name: 'Goregaon West', lat: 19.1663, lng: 72.8526, pin: '400104' },
  { name: 'Malad West', lat: 19.1860, lng: 72.8485, pin: '400064' },
  { name: 'Kandivali West', lat: 19.2062, lng: 72.8347, pin: '400067' },
  { name: 'Borivali West', lat: 19.2288, lng: 72.8541, pin: '400092' },
  { name: 'Dadar West', lat: 19.0178, lng: 72.8478, pin: '400028' },
  { name: 'Worli', lat: 19.0166, lng: 72.8167, pin: '400018' },
  { name: 'Lower Parel', lat: 18.9953, lng: 72.8290, pin: '400013' },
  { name: 'Colaba', lat: 18.9067, lng: 72.8147, pin: '400005' },
  { name: 'Chembur', lat: 19.0522, lng: 72.8995, pin: '400071' },
  { name: 'Ghatkopar East', lat: 19.0860, lng: 72.9090, pin: '400077' },
  { name: 'Mulund West', lat: 19.1726, lng: 72.9565, pin: '400080' },
  { name: 'Thane West', lat: 19.2183, lng: 72.9781, pin: '400601' },
  { name: 'Vashi (Navi Mumbai)', lat: 19.0771, lng: 72.9986, pin: '400703' },
  { name: 'Nerul (Navi Mumbai)', lat: 19.0330, lng: 73.0197, pin: '400706' },
];

// 64 realistic Mumbai providers (8 per category)
const PROVIDER_TEMPLATES = [
  // 1. Electricians (8)
  { cat: 'electricians', name: 'Ramesh Sawant', biz: 'Sawant Electrical Works', rate: 450, exp: 11, bio: 'Licensed wireman with 11+ years fixing coastal humidity wear, high-rise MCB trip issues, and inverter setups across Andheri and Juhu.' },
  { cat: 'electricians', name: 'Milind Kadam', biz: 'VoltCare Mumbai Repairs', rate: 499, exp: 7, bio: 'Specialist in smart touch switches, chandelier mounting, and rapid fuse restorations in Bandra and Khar.' },
  { cat: 'electricians', name: 'Deepak Patil', biz: 'Shree Ganesh Power Solutions', rate: 420, exp: 9, bio: 'Reliable residential wiring specialist. Expert in earthing, load calculation, and safety checkups for high-rises.' },
  { cat: 'electricians', name: 'Sandeep Shinde', biz: 'Shinde Electrical Services', rate: 399, exp: 6, bio: 'Quick doorstep electrical repairs, LED strip ambient light installation, and kitchen chimney wiring.' },
  { cat: 'electricians', name: 'Rajesh Jadhav', biz: 'Jadhav Circuit & Power Labs', rate: 550, exp: 14, bio: 'Senior master technician. High-tension lines, DB panel overhaul, and 3-phase commercial apartment connections.' },
  { cat: 'electricians', name: 'Amit Joshi', biz: 'Joshi Smart Wire Solutions', rate: 480, exp: 8, bio: 'Modern home electrical setups, home automation integration, and concealed wiring diagnostics in Powai.' },
  { cat: 'electricians', name: 'Chetan Solanki', biz: 'Solanki Power & Lighting', rate: 440, exp: 10, bio: 'Affordable, prompt repair for tripped breakers, exhaust fans, and water heater element replacements.' },
  { cat: 'electricians', name: 'Farooq Shaikh', biz: 'Shaikh Electrical Care', rate: 460, exp: 12, bio: 'Experienced technician trusted across South Mumbai and Central suburbs for prompt, safe troubleshooting.' },

  // 2. Plumbers (8)
  { cat: 'plumbers', name: 'Dattatray Shinde', biz: 'Shinde Plumbing Care', rate: 420, exp: 12, bio: 'Expert in high-rise pressure issues, concealed wall seepage repair, and precision bathroom sanitaryware fittings.' },
  { cat: 'plumbers', name: 'Prashant More', biz: 'AquaFix Mumbai Express', rate: 380, exp: 6, bio: 'Fast 45-min arrival for burst pipes, kitchen sink blockages, and diverter valve leaks in Bandra & Khar.' },
  { cat: 'plumbers', name: 'Vijay Gawde', biz: 'Gawde Sanitary Solutions', rate: 450, exp: 10, bio: 'Specialist in overhead sintex tank float valves, geyser inlet lines, and drainage de-clogging.' },
  { cat: 'plumbers', name: 'Francis Fernandes', biz: 'Fernandes Master Plumber', rate: 580, exp: 16, bio: 'Grohe, Kohler, and Jaquar certified technician. Guaranteed leak-free repairs with 30-day workmanship warranty.' },
  { cat: 'plumbers', name: 'Kiran Salve', biz: 'Salve Pipe & Drainage Works', rate: 390, exp: 7, bio: 'Drain snake mechanical cleaning, flush tank syphon replacement, and monsoon terrace drain line clearing.' },
  { cat: 'plumbers', name: 'Mahesh Parab', biz: 'Parab Hydro Care', rate: 460, exp: 9, bio: 'Pressure booster pump installation, bathroom remodel piping, and washing machine inlet splitters.' },
  { cat: 'plumbers', name: 'Iqbal Qureshi', biz: 'Qureshi Plumbing & Fittings', rate: 410, exp: 11, bio: 'Experienced Mumbai plumber specializing in old building GI to CPVC pipe conversions without damage.' },
  { cat: 'plumbers', name: 'Suresh Gokhale', biz: 'Gokhale Water Care', rate: 440, exp: 8, bio: 'Neat, respectful, and on-time service. Expert in mixer taps, angle cocks, and shower panels.' },

  // 3. Home Tutors (8)
  { cat: 'home-tutors', name: 'Dr. Smita Tendulkar', biz: 'Tendulkar Science & Math Academy', rate: 850, exp: 9, bio: 'Ph.D. in Physics. Concept-first teaching for ICSE & CBSE Classes 9-12 with dedicated doubt sessions in Andheri.' },
  { cat: 'home-tutors', name: 'Prof. Raghavan Deshmukh', biz: 'Deshmukh Calculus Foundation', rate: 950, exp: 16, bio: 'Former Mumbai junior college lecturer. Specializes in Higher Secondary Board prep and competitive exam foundation.' },
  { cat: 'home-tutors', name: 'Snehalatha Kulkarni', biz: 'Kulkarni Languages & Literature', rate: 600, exp: 7, bio: 'Passionate English & Marathi tutor focusing on grammar, ICSE literature texts, and board writing skills.' },
  { cat: 'home-tutors', name: 'Tanvi Parekh', biz: 'Parekh Primary & Middle Scholars', rate: 550, exp: 5, bio: 'Patient and encouraging educator for Classes 1 to 8 across Math, Science, and Social Studies.' },
  { cat: 'home-tutors', name: 'Abhishek Sengupta', biz: 'Sengupta Chemistry & Biology Lab', rate: 750, exp: 8, bio: 'Hands-on pedagogy with real-world examples. Over 90% of students score above 88% in board exams.' },
  { cat: 'home-tutors', name: 'Nandita Joshi', biz: 'Joshi Vedic Math & Reasoning', rate: 700, exp: 10, bio: 'Mental math shortcuts, speed arithmetic, and logical reasoning for school students and Olympiads.' },
  { cat: 'home-tutors', name: 'Amit Bhattacharya', biz: 'Bhattacharya Commerce Classes', rate: 800, exp: 11, bio: 'Accounts, Economics, and Business Studies tutor for 11th, 12th HSC, and ISC commerce stream.' },
  { cat: 'home-tutors', name: 'Farida Merchant', biz: 'Merchant French & English Studio', rate: 750, exp: 8, bio: 'Native-level fluency tutor for foreign language curriculum, IGCSE French, and spoken communication.' },

  // 4. Tailors (8)
  { cat: 'tailors', name: 'Meenakshi Mane', biz: 'Mane Designer Blouse Boutique', rate: 650, exp: 14, bio: 'Specialist in designer bridal blouses, princess cut, maggam work, and doorstep trial fitting in Dadar & Worli.' },
  { cat: 'tailors', name: 'Master Ahmad Ansari', biz: 'Ansari Bespoke Suiting', rate: 900, exp: 22, bio: 'Custom tailored two-piece suits, bandhgalas, and formal trousers with impeccable fit and fine Italian fabrics.' },
  { cat: 'tailors', name: 'Sunita Shirke', biz: 'Shirke Doorstep Tailoring Lab', rate: 500, exp: 9, bio: 'Doorstep pickup & delivery for Anarkalis, kurti alterations, palazzo pants, and fall-pico services.' },
  { cat: 'tailors', name: 'Rekha Thakkar', biz: 'Thakkar Chaniya Choli & Ethnic Wear', rate: 700, exp: 12, bio: 'Traditional Gujarati garba outfits, lehenga kali adjustments, and custom designer dupatta styling.' },
  { cat: 'tailors', name: 'Zahir Merchant', biz: 'QuickFit Alterations Colaba', rate: 380, exp: 15, bio: 'Denim hem shortening, jacket taper, waist resizing, and zipper replacements with same-day return option.' },
  { cat: 'tailors', name: 'Rashmi Tambe', biz: 'Tambe Western Wear & Dresses', rate: 600, exp: 8, bio: 'Evening gowns, shift dresses, and jumpsuit stitching crafted to your exact Pinterest references.' },
  { cat: 'tailors', name: 'Shabnam Banu', biz: 'Banu Hijab & Abaya Custom Stitching', rate: 550, exp: 10, bio: 'Fine quality linen abayas, kaftans, and elegant modest everyday attire with precision stitching.' },
  { cat: 'tailors', name: 'Lata Gawde', biz: 'Lata Saree Pre-Pleating & Draping', rate: 450, exp: 7, bio: 'Saree silhouette pre-pleating, Nauvari kashta stitching, and doorstep ready-to-wear transformations.' },

  // 5. Tiffin Services (8)
  { cat: 'tiffin-services', name: 'Sunanda Tai Dabba Service', biz: 'Sunanda Tai Maharashtrian Tiffin', rate: 160, exp: 12, bio: 'Gharche jevan: warm phulkas, pithla-bhakri, matki usal, varan-bhaat, and seasonal fresh vegetables.' },
  { cat: 'tiffin-services', name: 'Mumbai Dabbawala Kitchen', biz: 'Dabbawala Express Meals', rate: 175, exp: 18, bio: 'Honoring Mumbai dabba heritage: hot 3-tier steel dabba delivery with dal tadka, 4 chapatis, sabzi, and rice.' },
  { cat: 'tiffin-services', name: 'Swad Gujarati & Jain Rasoi', biz: 'Swad Pure Jain Thali', rate: 180, exp: 10, bio: '100% no-onion-garlic, sattvic meals prepared in an ultra-hygienic stainless steel kitchen in Ghatkopar.' },
  { cat: 'tiffin-services', name: 'Sindhi Rasoi & Thali', biz: 'Sindhi Swad Homely Dabba', rate: 190, exp: 8, bio: 'Authentic Sai Bhaji, Sindhi Kadi Chawal, phulka rotis, and fresh salads delivered hot daily in Bandra.' },
  { cat: 'tiffin-services', name: 'Konkan Swad Kitchen', biz: 'Konkani Coastal Homestyle Meals', rate: 210, exp: 7, bio: 'Coastal fish curry, solkadhi, rice bhakri, and dry prawn kismoor lunch boxes prepared freshly on order.' },
  { cat: 'tiffin-services', name: 'Chembur Punjabi Zaika', biz: 'Punjabi Zaika Homely Dabba', rate: 185, exp: 9, bio: 'Fluffy tawa rotis with pure desi ghee, rajma chawal, paneer bhurji, and fresh boondi raita.' },
  { cat: 'tiffin-services', name: 'FitBox Healthy Macros', biz: 'FitBox Nutrition Meals Mumbai', rate: 260, exp: 5, bio: 'Macro-calculated clean meals: grilled proteins, quinoa bowls, steamed greens, and cold-pressed dressing.' },
  { cat: 'tiffin-services', name: 'Annapurna Homely Dabba', biz: 'Annapurna South Indian Meals', rate: 155, exp: 11, bio: 'Kerala & Tamil Brahmin style wholesome meals: sambar, rasam, curd rice, avial, and crisp papadam.' },

  // 6. Carpenters (8)
  { cat: 'carpenters', name: 'Dinesh Suthar', biz: 'Suthar Modular Woodworks', rate: 580, exp: 15, bio: 'Master craftsman in waterproof marine-ply wardrobes, TV units, and modern sliding door channels.' },
  { cat: 'carpenters', name: 'Ganesh Mistry', biz: 'Mistry Antique & Furniture Care', rate: 520, exp: 12, bio: 'Refurbishing solid teak tables, fixing sagging sofa springs, and French polishing wooden sets.' },
  { cat: 'carpenters', name: 'Mahendra Panchal', biz: 'Panchal Flatpack & Bed Assembly', rate: 450, exp: 8, bio: 'Swift IKEA, Urban Ladder, and Pepperfry flatpack furniture assembly and hydraulic bed lift replacements.' },
  { cat: 'carpenters', name: 'Santosh Lohar', biz: 'Precision Lock & Door Masters', rate: 480, exp: 10, bio: 'Installation of Godrej, Yale, and smart RFID digital door locks, peepholes, and weatherstrips.' },
  { cat: 'carpenters', name: 'Gurpreet Singh', biz: 'Singh Wood & Partition Works', rate: 620, exp: 17, bio: 'Acoustic drywall partitions, soundproofing battens, and custom walk-in closet fabrication.' },
  { cat: 'carpenters', name: 'Bablu Vishwakarma', biz: 'Vishwakarma Kitchen Cabinets', rate: 540, exp: 11, bio: 'Tandem box soft-close drawer repairs, stainless steel basket alignment, and laminate edging.' },
  { cat: 'carpenters', name: 'Ravindra Shinde', biz: 'Shinde Door Trim & Repairs', rate: 420, exp: 6, bio: 'Fixing doors jammed due to monsoon humidity swelling, latch replacement, and window sliding rollers.' },
  { cat: 'carpenters', name: 'Narendra Mistry', biz: 'Narendra Wood Craftsmen', rate: 500, exp: 13, bio: 'Custom study desks, floating book shelves, and balcony waterproof wooden decking installations.' },

  // 7. Appliance & AC Repair (8)
  { cat: 'appliance-repair', name: 'Sachin Tambe', biz: 'Tambe Coastal AC & Refrigerator', rate: 599, exp: 9, bio: 'Anti-rust coastal coil treatment, jet foam chemical wash, and R32/R410A gas leak charging in Worli & Bandra.' },
  { cat: 'appliance-repair', name: 'Nilesh Chorge', biz: 'Chorge CoolTech AC Solutions', rate: 549, exp: 8, bio: 'Split and inverter AC PCB diagnostics, compressor replacements, and cooling coil repairs for Daikin & Voltas.' },
  { cat: 'appliance-repair', name: 'QuickFix Coastal AC Care', biz: 'QuickFix Coastal Aircon', rate: 620, exp: 11, bio: 'Specialized in combating Mumbai salty sea-air corrosion on outdoor units with anti-corrosion blue-fin coating.' },
  { cat: 'appliance-repair', name: 'PureDrop RO Mumbai', biz: 'PureDrop Water Purifier Tech', rate: 399, exp: 7, bio: 'Filter cartridge overhaul, membrane replacement, and TDS mineral cartridge calibration for municipal water.' },
  { cat: 'appliance-repair', name: 'CoolBreeze Marine Drive AC', biz: 'CoolBreeze Marine AC Care', rate: 650, exp: 14, bio: 'Premier South Mumbai AC maintenance for high-rises and heritage apartments. Ductable & cassette AC units.' },
  { cat: 'appliance-repair', name: 'Sikandar Ali', biz: 'Ali Washing Machine & Microwave Care', rate: 460, exp: 10, bio: 'Front-load drum bearing fixes, drain motor repairs, and microwave magnetron replacements for IFB & Bosch.' },
  { cat: 'appliance-repair', name: 'Pravin Khedekar', biz: 'Khedekar Smart Appliance Care', rate: 490, exp: 8, bio: 'Authorized multi-brand refrigerator technician for double-door, side-by-side frost free refrigerators.' },
  { cat: 'appliance-repair', name: 'Sameer Khan', biz: 'Khan Microwave & Geyser Solutions', rate: 430, exp: 6, bio: 'Instant water heater coil repair, thermostat replacement, and high-frequency microwave sensor fixes.' },

  // 8. Deep Cleaning & Pest Control (8)
  { cat: 'cleaning-pest-control', name: 'CleanPro Mumbai', biz: 'CleanPro Coastal Home Hygiene', rate: 799, exp: 8, bio: 'Single-disc floor buffing, salt-spray window cleaning, bathroom hard-water scale removal, and kitchen degreasing.' },
  { cat: 'cleaning-pest-control', name: 'Mahim SafeGuard Pest Control', biz: 'SafeGuard Pest Management Mumbai', rate: 699, exp: 12, bio: 'Odourless herbal gel treatment for German cockroaches, drill-fill termite barrier, and bedbug extermination.' },
  { cat: 'cleaning-pest-control', name: 'Sagar Deep Cleaners', biz: 'Sagar Deep Home & Sofa Spa', rate: 649, exp: 6, bio: 'High-suction injection shampooing for fabric sofas, recliner sanitization, and heavy curtain vacuuming.' },
  { cat: 'cleaning-pest-control', name: 'Pradeep Joshi Hygiene', biz: 'Joshi TotalHome Disinfection', rate: 850, exp: 10, bio: 'Move-in & tenancy handover deep cleaning package using hospital-grade Diversey disinfectants.' },
  { cat: 'cleaning-pest-control', name: 'EcoShield Pest Solutions', biz: 'EcoShield Natural Pest Care', rate: 620, exp: 7, bio: 'Eco-friendly, kid & pet safe botanical herbal pest protection. 100% non-toxic cockroach and ant removal.' },
  { cat: 'cleaning-pest-control', name: 'Sparkle Home Solutions', biz: 'Sparkle Kitchen & Balcony Scrub', rate: 580, exp: 5, bio: 'Tough pigeon droppings cleanup, safety net sanitization, tile joint re-grouting, and kitchen tile cleaning.' },
  { cat: 'cleaning-pest-control', name: 'Thane ProCleaners', biz: 'ProCleaners High-Rise Facade Care', rate: 750, exp: 9, bio: 'Comprehensive full-flat sanitization, monsoon mold & mildew treatment on walls and window tracks.' },
  { cat: 'cleaning-pest-control', name: 'Coastal Wave Pest Services', biz: 'Coastal Wave Anti-Termite Experts', rate: 720, exp: 13, bio: 'Govt-licensed structural anti-termite piping treatment, wood borer control, and rodent proofing.' },
];

async function main() {
  console.log('🌱 Starting Bookwise seed process for Mumbai, Maharashtra...');

  const passwordHash = await bcrypt.hash('Password@123', 10);

  // 1. Seed Categories
  console.log('Creating 8 service categories...');
  const categoryMap = new Map<string, string>();
  for (const cat of CATEGORIES) {
    const created = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: cat,
      create: cat,
    });
    categoryMap.set(cat.slug, created.id);
  }

  // 2. Seed Admin User
  console.log('Creating Platform Admin...');
  await prisma.user.upsert({
    where: { email: 'admin@bookwise.in' },
    update: {},
    create: {
      email: 'admin@bookwise.in',
      name: 'Bookwise Admin',
      passwordHash,
      role: UserRole.ADMIN,
      phone: '+919876500001',
      isVerified: true,
      emailVerifiedAt: new Date(),
    },
  });

  // 3. Seed Demo Customers
  console.log('Creating Demo Customers...');
  const demoCustomers = [
    { email: 'customer@bookwise.in', name: 'Arjun Verma', phone: '+919876510001' },
    { email: 'priya.sharma@example.in', name: 'Priya Sharma', phone: '+919876510002' },
    { email: 'rahul.mehta@example.in', name: 'Rahul Mehta', phone: '+919876510003' },
    { email: 'sneha.iyer@example.in', name: 'Sneha Iyer', phone: '+919876510004' },
    { email: 'vikram.das@example.in', name: 'Vikram Das', phone: '+919876510005' },
  ];

  const customerRecords = [];
  for (const c of demoCustomers) {
    const cust = await prisma.user.upsert({
      where: { email: c.email },
      update: {},
      create: {
        email: c.email,
        name: c.name,
        passwordHash,
        role: UserRole.CUSTOMER,
        phone: c.phone,
        isVerified: true,
        emailVerifiedAt: new Date(),
      },
    });
    customerRecords.push(cust);
  }

  // 4. Seed 64 Providers across categories & Mumbai localities
  console.log('Creating 64 realistic Mumbai providers with services, availability, and reviews...');
  let providerIndex = 0;
  for (const template of PROVIDER_TEMPLATES) {
    providerIndex++;
    const locality = LOCALITIES[(providerIndex - 1) % LOCALITIES.length];
    // Coordinate jitter within ~400m
    const jitterLat = +(locality.lat + (Math.sin(providerIndex) * 0.007)).toFixed(5);
    const jitterLng = +(locality.lng + (Math.cos(providerIndex) * 0.007)).toFixed(5);

    const email = `provider${providerIndex}@bookwise.in`;
    const phone = `+91987652${String(providerIndex).padStart(4, '0')}`;
    const categoryId = categoryMap.get(template.cat)!;

    // Create User record for Provider
    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        name: template.name,
        passwordHash,
        role: UserRole.PROVIDER,
        phone,
        isVerified: true,
        emailVerifiedAt: new Date(),
      },
    });

    // Rating calculations
    const ratingCount = 8 + (providerIndex % 15);
    const ratingAverage = +(4.3 + ((providerIndex % 7) * 0.1)).toFixed(1);
    const C = 4.5;
    const m = 3;
    const bayesianRating = +((ratingCount / (ratingCount + m)) * ratingAverage + (m / (ratingCount + m)) * C).toFixed(2);

    // Create or Update Provider
    const provider = await prisma.provider.upsert({
      where: { userId: user.id },
      update: {
        categoryId,
        businessName: template.biz,
        bio: template.bio,
        hourlyRate: template.rate,
        latitude: jitterLat,
        longitude: jitterLng,
        serviceRadiusKm: 15,
        ratingAverage,
        ratingCount,
        bayesianRating,
        isVerified: true,
        isFeatured: providerIndex % 4 === 0,
        city: 'Mumbai',
        state: 'Maharashtra',
        postalCode: locality.pin,
        address: `Shop ${12 + (providerIndex % 30)}, Linking Road / SV Road, ${locality.name}`,
      },
      create: {
        userId: user.id,
        categoryId,
        businessName: template.biz,
        bio: template.bio,
        address: `Shop ${12 + (providerIndex % 30)}, Linking Road / SV Road, ${locality.name}`,
        city: 'Mumbai',
        state: 'Maharashtra',
        postalCode: locality.pin,
        latitude: jitterLat,
        longitude: jitterLng,
        serviceRadiusKm: 15,
        hourlyRate: template.rate,
        isVerified: true,
        isFeatured: providerIndex % 4 === 0,
        ratingAverage,
        ratingCount,
        bayesianRating,
      },
    });

    // Create Services for this provider (standard & comprehensive)
    const existingServices = await prisma.service.findMany({ where: { providerId: provider.id } });
    let service1Id = existingServices[0]?.id;
    if (existingServices.length === 0) {
      const s1 = await prisma.service.create({
        data: {
          providerId: provider.id,
          categoryId,
          title: `Standard ${template.cat.replace('-', ' ').toUpperCase()} Service`,
          description: `Comprehensive 60-minute standard visit and inspection by ${template.name}. Upfront pricing and verified service.`,
          price: template.rate,
          durationMinutes: 60,
          photos: [],
        },
      });
      service1Id = s1.id;

      await prisma.service.create({
        data: {
          providerId: provider.id,
          categoryId,
          title: `Comprehensive ${template.cat.replace('-', ' ').toUpperCase()} Package`,
          description: `Full overhaul, deep servicing, and preventive checkup with a 30-day service warranty included.`,
          price: Math.round(template.rate * 2.2),
          durationMinutes: 120,
          photos: [],
        },
      });
    }

    // Availability Rules (Mon-Sat, 09:00 to 18:00)
    const existingRules = await prisma.availabilityRule.findMany({ where: { providerId: provider.id } });
    if (existingRules.length === 0) {
      const workDays = [DayOfWeek.MONDAY, DayOfWeek.TUESDAY, DayOfWeek.WEDNESDAY, DayOfWeek.THURSDAY, DayOfWeek.FRIDAY, DayOfWeek.SATURDAY];
      for (const day of workDays) {
        await prisma.availabilityRule.create({
          data: {
            providerId: provider.id,
            dayOfWeek: day,
            startTime: '09:00',
            endTime: '18:00',
            slotDurationMinutes: 60,
            bufferMinutes: 15,
            isAvailable: true,
          },
        });
      }
    }

    // Create sample bookings & verified reviews for the first 12 providers
    if (providerIndex <= 12 && service1Id) {
      const customer = customerRecords[(providerIndex - 1) % customerRecords.length];
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - (providerIndex * 2));
      pastDate.setHours(10, 0, 0, 0);

      const pastEndDate = new Date(pastDate);
      pastEndDate.setHours(11, 0, 0, 0);

      const existingBooking = await prisma.booking.findFirst({
        where: { customerId: customer.id, providerId: provider.id },
      });

      if (!existingBooking) {
        const booking = await prisma.booking.create({
          data: {
            bookingNumber: `BW-${Date.now().toString().slice(-6)}-${providerIndex}`,
            customerId: customer.id,
            providerId: provider.id,
            serviceId: service1Id,
            status: BookingStatus.completed,
            startTs: pastDate,
            endTs: pastEndDate,
            totalAmount: template.rate,
            customerAddress: `Flat 402, Sea Breeze Apts, ${locality.name}, Mumbai`,
            notes: 'Please ring bell upon arrival.',
            payment: {
              create: {
                amount: template.rate,
                currency: 'INR',
                status: PaymentStatus.completed,
                razorpayPaymentId: `pay_mumbai_${providerIndex}_test`,
                invoiceNumber: `INV-2026-MUM-00${providerIndex}`,
              },
            },
          },
        });

        await prisma.review.create({
          data: {
            bookingId: booking.id,
            customerId: customer.id,
            providerId: provider.id,
            rating: 5,
            comment: `Outstanding service from ${template.name}! Arrived right on schedule in ${locality.name}, completely professional, transparent pricing, and spotless cleanup.`,
            providerReply: `Thank you so much ${customer.name}! Truly glad to help your home.`,
            replyCreatedAt: new Date(),
          },
        });
      }
    }
  }

  console.log('✅ Mumbai Seed completed successfully:');
  console.log(` - 8 Service Categories`);
  console.log(` - 1 Platform Admin (admin@bookwise.in / Password@123)`);
  console.log(` - 5 Demo Customers (customer@bookwise.in / Password@123)`);
  console.log(` - 64 Verified Mumbai Providers with Services, Availability, and Verified Reviews`);
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
