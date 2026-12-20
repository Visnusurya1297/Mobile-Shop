
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import routes from './routes.js';
import { Counter, Product, Settings, User } from './models.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

let stopping = false;

// Middleware
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// API routes
app.use('/api', routes);

// Frontend hosting
const clientDist = path.resolve(__dirname, '../../client/dist');

if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));

  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Error handling
app.use((error, _req, res, _next) => {
  if (error.name === 'CastError') {
    return res.status(400).json({
      message: 'That record could not be found'
    });
  }

  console.error(error);

  res.status(500).json({
    message: 'Something went wrong. Please try again.'
  });
});

// MongoDB Atlas connection
async function connectDb() {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is missing in server/.env');
  }

  await mongoose.connect(process.env.MONGO_URI);

  console.log('Connected to MongoDB Atlas successfully');
}

// Seed default data
async function seed() {
  const email = (
    process.env.ADMIN_EMAIL || 'admin@shop.com'
  ).toLowerCase();

  const password = process.env.ADMIN_PASSWORD;

  if (!password) {
    throw new Error('ADMIN_PASSWORD is missing in server/.env');
  }

  // Promote the configured owner account to super admin (including existing installs).
  await User.updateOne({ email }, { $set: { role: 'superadmin', permissions: ['billing', 'stock', 'sales', 'password'] } });

  // Create default admin
  if ((await User.countDocuments()) === 0) {
    await User.create({
      name: 'Super Admin',
      email,
      role: 'superadmin',
      permissions: ['billing', 'stock', 'sales', 'password'],
      passwordHash: await bcrypt.hash(password, 10),
    });

    console.log(`Super admin created: ${email}`);
  }

  // Create shop settings
  if ((await Settings.countDocuments()) === 0) {
    await Settings.create({
      shopName: 'City Mobile Point',
      address: '42, Anna Salai, T. Nagar\nChennai, Tamil Nadu 600017',
      phone: '044 4000 2211',
      email: 'hello@citymobilepoint.example',
      gstin: '33AABCM1234F1Z5',
      thankYouMessage:
        'Thank you for shopping with us. Visit again!',
    });

    console.log('Default shop settings created');
  }

  // Create billing counter
  if ((await Counter.countDocuments({ _id: 'bill' })) === 0) {
    await Counter.create({
      _id: 'bill',
      seq: 1000
    });

    console.log('Billing counter created');
  }

  // Create sample products
  if ((await Product.countDocuments()) === 0) {
    await Product.create([
      {
        name: 'Samsung Galaxy A55',
        brand: 'Samsung',
        category: 'Mobile',
        variants: [
          {
            name: '8GB / 128GB Navy',
            price: 32999,
            taxPercent: 18,
            stock: 6
          },
          {
            name: '8GB / 256GB Lilac',
            price: 36999,
            taxPercent: 18,
            stock: 3
          }
        ]
      },
      {
        name: 'iPhone 15',
        brand: 'Apple',
        category: 'Mobile',
        variants: [
          {
            name: '128GB Black',
            price: 79900,
            taxPercent: 18,
            stock: 2
          },
          {
            name: '256GB Blue',
            price: 89900,
            taxPercent: 18,
            stock: 1
          }
        ]
      },
      {
        name: 'Redmi Note 13',
        brand: 'Redmi',
        category: 'Mobile',
        variants: [
          {
            name: '6GB / 128GB Green',
            price: 16999,
            taxPercent: 18,
            stock: 10
          }
        ]
      },
      {
        name: 'boAt Rockerz 255',
        brand: 'boAt',
        category: 'Audio',
        variants: [
          {
            name: 'Black',
            price: 1499,
            taxPercent: 18,
            stock: 15
          },
          {
            name: 'Blue',
            price: 1499,
            taxPercent: 18,
            stock: 0
          }
        ]
      },
      {
        name: '25W Type-C Charger',
        brand: 'Samsung',
        category: 'Accessory',
        variants: [
          {
            name: 'White',
            price: 799,
            taxPercent: 18,
            stock: 2
          }
        ]
      }
    ]);

    console.log('Sample products created');
  }
}

// Graceful shutdown
async function shutdown() {
  if (stopping) return;

  stopping = true;

  console.log('Shutting down server...');

  try {
    await mongoose.disconnect();
    console.log('MongoDB disconnected');
  } catch (error) {
    console.error('Shutdown error:', error.message);
  } finally {
    process.exit(0);
  }
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Start server
const port = Number(process.env.PORT) || 5000;

try {
  await connectDb();

  await seed();

  app.listen(port, () => {
    console.log(`API running at http://localhost:${port}`);
  });

} catch (error) {
  console.error('Could not start the server.');
  console.error(error.message);
  console.error(
    'Please check your MongoDB Atlas connection and server/.env configuration.'
  );

  process.exit(1);
}
