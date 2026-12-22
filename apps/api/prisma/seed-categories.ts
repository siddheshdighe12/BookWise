import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const SERVICE_CATEGORIES = [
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

export async function seedCategories() {
  console.log('🌱 Starting BookWise category-only seeding...');
  console.log(`📦 Processing ${SERVICE_CATEGORIES.length} official service categories...\n`);

  let upsertedCount = 0;

  for (const cat of SERVICE_CATEGORIES) {
    const result = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        icon: cat.icon,
        isPopular: cat.isPopular,
      },
      create: {
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        icon: cat.icon,
        isPopular: cat.isPopular,
      },
    });

    console.log(` ✅ [CATEGORY] ${result.name} (slug: ${result.slug}, id: ${result.id})`);
    upsertedCount++;
  }

  console.log(`\n🎉 Category-only seed completed successfully: ${upsertedCount} categories upserted.`);
  console.log('🔒 Zero users, zero providers, zero bookings, and zero reviews were touched.');
}

if (require.main === module) {
  seedCategories()
    .then(async () => {
      await prisma.$disconnect();
      process.exit(0);
    })
    .catch(async (error) => {
      console.error('❌ Error seeding categories:', error);
      await prisma.$disconnect();
      process.exit(1);
    });
}
