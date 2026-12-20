import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['superadmin', 'admin'], default: 'admin' },
    permissions: { type: [String], default: ['billing', 'stock', 'sales', 'password'] },
  },
  { timestamps: true }
);

const variantSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  price: { type: Number, required: true, min: 0 },
  taxPercent: { type: Number, required: true, min: 0, max: 100 },
  stock: { type: Number, required: true, min: 0 },
});

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    brand: { type: String, default: '', trim: true },
    category: { type: String, default: 'Mobile', trim: true },
    variants: {
      type: [variantSchema],
      validate: [(value) => value.length > 0, 'Add at least one variant'],
    },
  },
  { timestamps: true }
);

const billItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    variantId: { type: mongoose.Schema.Types.ObjectId },
    productName: String,
    variantName: String,
    qty: Number,
    price: Number,
    taxPercent: Number,
    taxable: Number,
    taxAmount: Number,
    lineTotal: Number,
    mobileWarrantyMonths: { type: Number, default: 0, min: 0, max: 60 },
    batteryWarrantyMonths: { type: Number, default: 0, min: 0, max: 60 },
  },
  { _id: false }
);

const billSchema = new mongoose.Schema(
  {
    billNo: { type: String, required: true, unique: true },
    customer: {
      name: { type: String, required: true },
      phone: { type: String, required: true },
      address: { type: String, default: '' },
    },
    items: [billItemSchema],
    subtotal: { type: Number, required: true },
    taxTotal: { type: Number, required: true },
    total: { type: Number, required: true },
    paymentMode: { type: String, required: true },
  },
  { timestamps: true }
);

billSchema.index({ createdAt: -1 });

const settingsSchema = new mongoose.Schema(
  {
    shopName: { type: String, default: 'City Mobile Point' },
    logoUrl: { type: String, default: '' },
    address: { type: String, default: '' },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    gstin: { type: String, default: '' },
    thankYouMessage: {
      type: String,
      default: 'Thank you for shopping with us. Visit again!',
    },
  },
  { timestamps: true }
);

const counterSchema = new mongoose.Schema({
  _id: String,
  seq: Number,
});

export const User = mongoose.model('User', userSchema);
export const Product = mongoose.model('Product', productSchema);
export const Bill = mongoose.model('Bill', billSchema);
export const Settings = mongoose.model('Settings', settingsSchema);
export const Counter = mongoose.model('Counter', counterSchema);
