import fs from 'fs';
import path from 'path';
import https from 'https';

const categories = {
  'electricians.jpg': 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=800&q=80',
  'plumbers.jpg': 'https://images.unsplash.com/photo-1585704032915-c3400ca199e7?auto=format&fit=crop&w=800&q=80',
  'home-tutors.jpg': 'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=800&q=80',
  'tailors.jpg': 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=800&q=80',
  'tiffin-services.jpg': 'https://images.unsplash.com/photo-1610057099443-fde8c4d50f91?auto=format&fit=crop&w=800&q=80',
  'appliance-repair.jpg': 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80',
  'carpenters.jpg': 'https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=800&q=80',
  'cleaners.jpg': 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=800&q=80',
};

const providers = {
  'provider-1.jpg': 'https://images.unsplash.com/photo-1540569014015-19a7be504e3a?auto=format&fit=crop&w=800&q=80',
  'provider-2.jpg': 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=800&q=80',
  'provider-3.jpg': 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80',
  'provider-4.jpg': 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=80',
};

function download(url, dest) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return download(res.headers.location, dest).then(resolve).catch(reject);
      }
      if (res.statusCode !== 200) {
        return reject(new Error(`Status ${res.statusCode} for ${url}`));
      }
      const file = fs.createWriteStream(dest);
      res.pipe(file);
      file.on('finish', () => file.close(() => resolve(dest)));
      file.on('error', reject);
    }).on('error', reject);
  });
}

async function run() {
  const catDir = path.resolve('apps/web/public/categories');
  const provDir = path.resolve('apps/web/public/providers');
  fs.mkdirSync(catDir, { recursive: true });
  fs.mkdirSync(provDir, { recursive: true });

  for (const [name, url] of Object.entries(categories)) {
    const dest = path.join(catDir, name);
    await download(url, dest);
    console.log(`Saved category: ${name} (${fs.statSync(dest).size} bytes)`);
  }

  for (const [name, url] of Object.entries(providers)) {
    const dest = path.join(provDir, name);
    await download(url, dest);
    console.log(`Saved provider: ${name} (${fs.statSync(dest).size} bytes)`);
  }
}

run().catch(console.error);
