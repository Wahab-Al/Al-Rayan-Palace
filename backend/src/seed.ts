import dotenv from 'dotenv';
dotenv.config();
import connectDB from './config/db.js';
import Product, { type IProduct } from './models/product.js';
import _config from './config/env.js';

const sample: Partial<IProduct>[] = [];

async function seed() {
  // Safety check: never touch the database with an empty seed.
  if (sample.length === 0) {
    console.error(
      'Seed aborted: sample data is empty. No database changes were made.',
    );
    process.exit(1);
  }

  try {
    await connectDB(_config.MONGO_URI || '');

    // Never delete existing catalog products.
    await Product.insertMany(sample);

    console.log('********** Seed completed ***********');
    process.exit(0);
  } catch (error) {
    console.error('Seed error', error);
    process.exit(1);
  }
}

await seed();
