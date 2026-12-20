import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Bill, Counter, Product, Settings, User } from './models.js';
import { bucketKey, bucketsFor, rangeFor } from './dates.js';
import { roundMoney, splitTax } from './money.js';

const router = Router();
const PAYMENTS = ['Cash', 'UPI', 'Card', 'Bank Transfer'];

const wrap = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
['get', 'post', 'put', 'patch', 'delete'].forEach((method) => {
  const original = router[method].bind(router);
  router[method] = (path, ...handlers) => original(path, ...handlers.map((handler) => wrap(handler)));
});

function secret() {
  return process.env.JWT_SECRET || 'dev-shop-secret';
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ message: 'Please sign in' });
  try {
    req.user = jwt.verify(token, secret());
    next();
  } catch {
    res.status(401).json({ message: 'Session expired. Please sign in again' });
  }
}

function requireSuperAdmin(req, res, next) {
  if (req.user?.role !== 'superadmin') return res.status(403).json({ message: 'Super admin access required' });
  next();
}
function requirePermission(permission) {
  return (req, res, next) => {
    if (req.user?.role === 'superadmin' || (req.user?.permissions || []).includes(permission)) return next();
    return res.status(403).json({ message: `You do not have access to ${permission}` });
  };
}

function escapeReg(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function cleanText(value, max) {
  return String(value || '').trim().slice(0, max);
}

function readVariants(input) {
  if (!Array.isArray(input) || input.length === 0) {
    return { error: 'Add at least one variant' };
  }
  if (input.length > 20) return { error: 'A product can have up to 20 variants' };

  const variants = [];
  const seen = new Set();
  for (const row of input) {
    const name = cleanText(row.name, 60);
    const price = Number(row.price);
    const taxPercent = Number(row.taxPercent);
    const stock = Number(row.stock);
    if (!name) return { error: 'Every variant needs a name' };
    if (seen.has(name.toLowerCase())) return { error: 'Variant names must be different' };
    seen.add(name.toLowerCase());
    if (!Number.isFinite(price) || price < 0) return { error: `Enter a valid price for ${name}` };
    if (!Number.isFinite(taxPercent) || taxPercent < 0 || taxPercent > 100) {
      return { error: `Enter a tax percent from 0 to 100 for ${name}` };
    }
    if (!Number.isInteger(stock) || stock < 0 || stock > 100000) {
      return { error: `Enter a whole stock number for ${name}` };
    }
    const variant = {
      name,
      price: roundMoney(price),
      taxPercent: roundMoney(taxPercent),
      stock,
    };
    if (row._id) variant._id = row._id;
    variants.push(variant);
  }
  return { variants };
}

router.get('/health', (_req, res) => {
  res.json({ ok: true });
});

router.post('/auth/login', async (req, res) => {
  const email = cleanText(req.body.email, 120).toLowerCase();
  const password = String(req.body.password || '');
  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ message: 'Email or password is incorrect' });
  }
  const token = jwt.sign({ id: user._id, name: user.name, email: user.email, role: user.role || 'superadmin', permissions: user.permissions || [] }, secret(), {
    expiresIn: '7d',
  });
  res.json({ token, user: { id: user._id, name: user.name, email: user.email, role: user.role || 'superadmin', permissions: user.permissions || ['billing','stock','sales','password'] } });
});

router.get('/auth/me', requireAuth, async (req, res) => {
  const user = await User.findById(req.user.id).select('name email role permissions');
  if (!user) return res.status(401).json({ message: 'Please sign in' });
  res.json({ id: user._id, name: user.name, email: user.email, role: user.role || 'superadmin', permissions: user.permissions || [] });
});

router.post('/auth/password', requireAuth, requirePermission('password'), async (req, res) => {
  const currentPassword = String(req.body.currentPassword || '');
  const newPassword = String(req.body.newPassword || '');
  if (newPassword.length < 6) {
    return res.status(400).json({ message: 'New password must be at least 6 characters' });
  }
  const user = await User.findById(req.user.id);
  if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    return res.status(400).json({ message: 'Current password is incorrect' });
  }
  user.passwordHash = await bcrypt.hash(newPassword, 10);
  await user.save();
  res.json({ message: 'Password updated' });
});

router.get('/admins', requireAuth, requireSuperAdmin, async (_req, res) => {
  const admins = await User.find({ role: 'admin' }).select('name email permissions createdAt').sort({ createdAt: -1 });
  res.json(admins);
});
router.post('/admins', requireAuth, requireSuperAdmin, async (req, res) => {
  const name = cleanText(req.body.name, 80);
  const email = cleanText(req.body.email, 120).toLowerCase();
  const password = String(req.body.password || '');
  const allowed = ['billing', 'stock', 'sales', 'password'];
  const permissions = [...new Set((Array.isArray(req.body.permissions) ? req.body.permissions : []).filter((x) => allowed.includes(x)))];
  if (name.length < 2 || !email.includes('@') || password.length < 6) return res.status(400).json({ message: 'Enter a valid name, email and password (minimum 6 characters)' });
  if (await User.findOne({ email })) return res.status(409).json({ message: 'An account with this email already exists' });
  const admin = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 10), role: 'admin', permissions });
  res.status(201).json({ id: admin._id, name: admin.name, email: admin.email, permissions: admin.permissions });
});
router.put('/admins/:id/permissions', requireAuth, requireSuperAdmin, async (req, res) => {
  const allowed = ['billing', 'stock', 'sales', 'password'];
  const permissions = [...new Set((Array.isArray(req.body.permissions) ? req.body.permissions : []).filter((x) => allowed.includes(x)))];
  const admin = await User.findOneAndUpdate({ _id: req.params.id, role: 'admin' }, { permissions }, { new: true }).select('name email permissions');
  if (!admin) return res.status(404).json({ message: 'Admin not found' });
  res.json(admin);
});
router.delete('/admins/:id', requireAuth, requireSuperAdmin, async (req, res) => {
  const admin = await User.findOneAndDelete({ _id: req.params.id, role: 'admin' });
  if (!admin) return res.status(404).json({ message: 'Admin not found' });
  res.json({ message: 'Admin removed' });
});


router.get('/settings', async (_req, res) => {
  const settings = await Settings.findOne() || await Settings.create({});
  res.json(settings);
});

router.put('/settings', requireAuth, requireSuperAdmin, async (req, res) => {
  const shopName = cleanText(req.body.shopName, 80);

  if (!shopName) {
    return res.status(400).json({
      message: 'Shop name is required',
    });
  }

  const logoUrl = String(req.body.logoUrl || '').trim();

  // Allow an empty logo or a supported image data URL.
  if (
    logoUrl &&
    !/^data:image\/(png|jpeg|webp|svg\+xml);base64,/i.test(logoUrl)
  ) {
    return res.status(400).json({
      message: 'Invalid logo image format',
    });
  }

  // Maximum Base64 data URL length for approximately 2 MB.
  if (logoUrl.length > 2800000) {
    return res.status(400).json({
      message: 'Logo image is too large. Maximum size is 2 MB',
    });
  }

  const payload = {
    shopName,
    logoUrl,
    address: cleanText(req.body.address, 300),
    phone: cleanText(req.body.phone, 30),
    email: cleanText(req.body.email, 120),
    gstin: cleanText(req.body.gstin, 20).toUpperCase(),
    thankYouMessage:
      cleanText(req.body.thankYouMessage, 200) ||
      'Thank you for shopping with us.',
  };

  const settings = await Settings.findOneAndUpdate(
    {},
    { $set: payload },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
      runValidators: true,
    }
  );

  res.json(settings);
});

router.get('/products', requireAuth, (req, res, next) => (req.user?.role === 'superadmin' || (req.user?.permissions || []).some(p => ['stock','billing'].includes(p))) ? next() : res.status(403).json({ message: 'Product catalogue access is not enabled' }), async (_req, res) => {
  const products = await Product.find().sort({ name: 1 });
  res.json(products);
});

router.post('/products', requireAuth, requireSuperAdmin, async (req, res) => {
  const name = cleanText(req.body.name, 80);
  if (!name) return res.status(400).json({ message: 'Product name is required' });
  const parsed = readVariants(req.body.variants);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  const product = await Product.create({
    name,
    brand: cleanText(req.body.brand, 40),
    category: cleanText(req.body.category, 40) || 'Mobile',
    variants: parsed.variants,
  });
  res.status(201).json(product);
});

router.put('/products/:id', requireAuth, requireSuperAdmin, async (req, res) => {
  const name = cleanText(req.body.name, 80);
  if (!name) return res.status(400).json({ message: 'Product name is required' });
  const parsed = readVariants(req.body.variants);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ message: 'Product not found' });
  product.name = name;
  product.brand = cleanText(req.body.brand, 40);
  product.category = cleanText(req.body.category, 40) || 'Mobile';
  product.variants = parsed.variants;
  await product.save();
  res.json(product);
});

router.delete('/products/:id', requireAuth, requireSuperAdmin, async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) return res.status(404).json({ message: 'Product not found' });
  res.json({ message: 'Product removed' });
});

router.patch('/products/:id/stock', requireAuth, requireSuperAdmin, async (req, res) => {
  const stock = Number(req.body.stock);
  if (!Number.isInteger(stock) || stock < 0 || stock > 100000) {
    return res.status(400).json({ message: 'Enter a whole stock number' });
  }
  const product = await Product.findOneAndUpdate(
    { _id: req.params.id, 'variants._id': req.body.variantId },
    { $set: { 'variants.$.stock': stock } },
    { new: true }
  );
  if (!product) return res.status(404).json({ message: 'Variant not found' });
  res.json(product);
});

async function reserveStock(lines) {
  const reserved = [];
  try {
    for (const line of lines) {
      const product = await Product.findOneAndUpdate(
        {
          _id: line.productId,
          variants: { $elemMatch: { _id: line.variantId, stock: { $gte: line.qty } } },
        },
        { $inc: { 'variants.$.stock': -line.qty } },
        { new: true }
      );
      if (!product) {
        const exists = await Product.findOne({ _id: line.productId, 'variants._id': line.variantId });
        const label = exists ? `${exists.name}` : 'A selected product';
        throw Object.assign(new Error(`${label} does not have enough stock`), { status: 400 });
      }
      const variant = product.variants.id(line.variantId);
      reserved.push({ ...line, product, variant });
    }
    return reserved;
  } catch (error) {
    await releaseStock(reserved);
    throw error;
  }
}

async function releaseStock(lines) {
  for (const line of lines) {
    await Product.updateOne(
      { _id: line.productId, 'variants._id': line.variantId },
      { $inc: { 'variants.$.stock': line.qty } }
    );
  }
}

router.post('/bills', requireAuth, requirePermission('billing'), async (req, res) => {
  const name = cleanText(req.body.customer?.name, 80);
  const phone = cleanText(req.body.customer?.phone, 20);
  const address = cleanText(req.body.customer?.address, 200);
  const digits = phone.replace(/\D/g, '');
  if (name.length < 2) return res.status(400).json({ message: 'Enter the customer name' });
  if (digits.length < 10 || digits.length > 13) {
    return res.status(400).json({ message: 'Enter a valid customer phone number' });
  }
  if (!PAYMENTS.includes(req.body.paymentMode)) {
    return res.status(400).json({ message: 'Choose a payment mode' });
  }
  if (!Array.isArray(req.body.items) || req.body.items.length === 0) {
    return res.status(400).json({ message: 'Add at least one product' });
  }
  if (req.body.items.length > 40) return res.status(400).json({ message: 'A bill can have up to 40 lines' });

  const merged = new Map();
  for (const item of req.body.items) {
    const qty = Number(item.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 999) {
      return res.status(400).json({ message: 'Enter a valid quantity' });
    }
    const key = `${item.productId}:${item.variantId}`;
    merged.set(key, {
      productId: item.productId,
      variantId: item.variantId,
      qty: (merged.get(key)?.qty || 0) + qty,
      mobileWarrantyMonths: Number(item.mobileWarrantyMonths) || 0,
      batteryWarrantyMonths: Number(item.batteryWarrantyMonths) || 0,
    });
  }

  const lines = [...merged.values()];
  let reserved = [];
  try {
    reserved = await reserveStock(lines);
    const items = reserved.map((line) => {
      const amounts = splitTax(line.variant.price, line.qty, line.variant.taxPercent);
      return {
        productId: line.product._id,
        variantId: line.variant._id,
        productName: line.product.name,
        variantName: line.variant.name,
        qty: line.qty,
        price: line.variant.price,
        taxPercent: line.variant.taxPercent,
        taxable: amounts.taxable,
        taxAmount: amounts.tax,
        lineTotal: amounts.gross,
        mobileWarrantyMonths: Math.max(0, Math.min(60, Number(line.mobileWarrantyMonths) || 0)),
        batteryWarrantyMonths: Math.max(0, Math.min(60, Number(line.batteryWarrantyMonths) || 0)),
      };
    });
    const subtotal = roundMoney(items.reduce((sum, item) => sum + item.taxable, 0));
    const taxTotal = roundMoney(items.reduce((sum, item) => sum + item.taxAmount, 0));
    const total = roundMoney(items.reduce((sum, item) => sum + item.lineTotal, 0));
    const counter = await Counter.findOneAndUpdate(
      { _id: 'bill' },
      { $inc: { seq: 1 } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    const bill = await Bill.create({
      billNo: `BILL-${String(counter.seq).padStart(4, '0')}`,
      customer: { name, phone, address },
      items,
      subtotal,
      taxTotal,
      total,
      paymentMode: req.body.paymentMode,
    });
    res.status(201).json(bill);
  } catch (error) {
    if (reserved.length) await releaseStock(reserved);
    if (error.status) return res.status(error.status).json({ message: error.message });
    throw error;
  }
});

router.get('/bills', requireAuth, requirePermission('sales'), async (req, res) => {
  const q = cleanText(req.query.q, 80);
  const filter = {};
  if (q) {
    const pattern = new RegExp(escapeReg(q), 'i');
    filter.$or = [{ billNo: pattern }, { 'customer.name': pattern }, { 'customer.phone': pattern }];
  }
  const bills = await Bill.find(filter).sort({ createdAt: -1 }).limit(200);
  res.json(bills);
});

router.get('/bills/:id', requireAuth, requirePermission('sales'), async (req, res) => {
  const bill = await Bill.findById(req.params.id);
  if (!bill) return res.status(404).json({ message: 'Bill not found' });
  res.json(bill);
});

function summarize(bills) {
  return bills.reduce(
    (summary, bill) => {
      summary.count += 1;
      summary.subtotal = roundMoney(summary.subtotal + bill.subtotal);
      summary.tax = roundMoney(summary.tax + bill.taxTotal);
      summary.total = roundMoney(summary.total + bill.total);
      summary.itemsSold += bill.items.reduce((sum, item) => sum + item.qty, 0);
      return summary;
    },
    { count: 0, subtotal: 0, tax: 0, total: 0, itemsSold: 0 }
  );
}

router.get('/reports/overview', requireAuth, requirePermission('sales'), async (_req, res) => {
  const periods = ['daily', 'weekly', 'monthly', 'yearly'];
  const ranges = {};
  for (const period of periods) {
    const range = rangeFor(period);
    const bills = await Bill.find({ createdAt: { $gte: range.from } });
    ranges[period] = summarize(bills);
  }

  const products = await Product.find();
  const lowItems = [];
  let units = 0;
  let value = 0;
  for (const product of products) {
    for (const variant of product.variants) {
      units += variant.stock;
      value = roundMoney(value + variant.price * variant.stock);
      if (variant.stock <= 3) {
        lowItems.push({
          productId: product._id,
          variantId: variant._id,
          productName: product.name,
          variantName: variant.name,
          stock: variant.stock,
        });
      }
    }
  }
  lowItems.sort((a, b) => a.stock - b.stock);

  const recent = await Bill.find().sort({ createdAt: -1 }).limit(6);
  res.json({
    ranges,
    stock: { units, value, lowCount: lowItems.length, lowItems: lowItems.slice(0, 8) },
    recent,
  });
});

router.get('/reports', requireAuth, requirePermission('sales'), async (req, res) => {
  const period = req.query.period || 'daily';
  const range = rangeFor(period);
  if (!range) return res.status(400).json({ message: 'Choose daily, weekly, monthly, or yearly' });

  const bills = await Bill.find({ createdAt: { $gte: range.from } }).sort({ createdAt: -1 });
  const summary = summarize(bills);
  const payments = {};
  for (const bill of bills) {
    if (!payments[bill.paymentMode]) payments[bill.paymentMode] = { mode: bill.paymentMode, total: 0, count: 0 };
    payments[bill.paymentMode].count += 1;
    payments[bill.paymentMode].total = roundMoney(payments[bill.paymentMode].total + bill.total);
  }

  const buckets = bucketsFor(period, range.from);
  const byKey = new Map(buckets.map((bucket) => [bucket.key, bucket]));
  for (const bill of bills) {
    const key = bucketKey(period, bill.createdAt);
    const bucket = byKey.get(key);
    if (!bucket) continue;
    bucket.count += 1;
    bucket.total = roundMoney(bucket.total + bill.total);
  }

  res.json({
    period,
    label: range.label,
    from: range.from,
    summary,
    payments: Object.values(payments),
    buckets,
    bills,
  });
});

export default router;
