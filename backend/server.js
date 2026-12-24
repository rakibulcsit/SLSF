import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import dns from 'dns';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import path from 'path';
import { fileURLToPath } from 'url';
import User from '../models/user.js';
import ProviderProfile from '../models/providerProfile.js';
import Booking from '../models/booking.js';
import Complaint from '../models/complaint.js';
import Notification from '../models/notification.js';
import Category from '../models/category.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure .env is loaded whether server is run from project root or /backend directory
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '.env') });
dotenv.config();

// Configure Google Public DNS for MongoDB Atlas SRV record resolution
try {
  dns.setServers(['8.8.8.8', '8.8.4.4']);
} catch (e) {
  console.log('DNS setServers notice:', e.message);
}

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error('JWT_SECRET is required. Set it in the environment before starting the server.');
  process.exit(1);
}

// Middleware
app.use(express.json());
app.use(cors());

// Token Authentication Middleware

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Access denied. No token provided.' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ message: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

const authenticateAdmin = (req, res, next) => {
  authenticateToken(req, res, () => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Administrator privileges required.' });
    }
    next();
  });
};

const authenticateRole = (role) => (req, res, next) => {
  authenticateToken(req, res, () => {
    if (req.user.role !== role) {
      return res.status(403).json({ message: `Access denied. ${role} privileges required.` });
    }
    next();
  });
};

const authenticateProvider = authenticateRole('provider');
const authenticateCustomer = authenticateRole('customer');


// Database connection
const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/smart_local_service_finder';

const seedDefaultAdmin = async () => {
  try {
    const adminEmail = 'admin@slsf.com';
    const existingAdmin = await User.findOne({ email: adminEmail });
    if (!existingAdmin) {
      const hashedPassword = await bcrypt.hash('admin123', 10);
      const admin = new User({
        fullName: 'System Administrator',
        email: adminEmail,
        phone: '01700000000',
        password: hashedPassword,
        role: 'admin',
      });
      await admin.save();
      console.log('👑 Default Admin created: admin@slsf.com / admin123');
    }
  } catch (err) {
    console.error('Error seeding default admin:', err.message);
  }
};

// Seed realistic initial verified service providers in MongoDB if none exist
const seedInitialProviders = async () => {
  try {
    const count = await ProviderProfile.countDocuments();
    if (count > 0) return;

    console.log('🌱 Seeding initial verified service providers into MongoDB...');
    const salt = await bcrypt.genSalt(10);
    const defaultPassword = await bcrypt.hash('provider123', salt);

    const initialProvidersData = [
      {
        fullName: 'Abdul Karim',
        email: 'karim.plumbing@slsf.com',
        phone: '01711001122',
        serviceCategory: 'Plumbing',
        bio: 'Certified master plumber with over 8 years experience in residential and commercial repairs, water tank fittings, and pipe leakage.',
        hourlyRate: 500,
        location: 'Mirpur, Dhaka',
        experienceYears: 8,
        rating: 4.9,
        completedJobsCount: 124,
      },
      {
        fullName: 'Mahmudul Hasan',
        email: 'hasan.electric@slsf.com',
        phone: '01822334455',
        serviceCategory: 'Electrician',
        bio: 'Licensed electrical technician specializing in home wiring, short-circuit diagnostics, circuit breaker installations, and inverter setups.',
        hourlyRate: 600,
        location: 'Uttara, Dhaka',
        experienceYears: 6,
        rating: 4.8,
        completedJobsCount: 89,
      },
      {
        fullName: 'Nasreen Akhter',
        email: 'nasreen.cleaning@slsf.com',
        phone: '01933445566',
        serviceCategory: 'Cleaning',
        bio: 'Professional deep cleaning and sanitation specialist. Expert in full flat cleaning, sofa shampooing, and kitchen & bathroom deep cleans.',
        hourlyRate: 450,
        location: 'Gulshan, Dhaka',
        experienceYears: 4,
        rating: 4.9,
        completedJobsCount: 95,
      },
      {
        fullName: 'Shafiqul Alam',
        email: 'shafiq.pc@slsf.com',
        phone: '01644556677',
        serviceCategory: 'Computer Repair',
        bio: 'Hardware and software engineer offering on-site laptop repair, desktop building, OS troubleshooting, virus removal, and network setup.',
        hourlyRate: 700,
        location: 'Banani, Dhaka',
        experienceYears: 5,
        rating: 4.7,
        completedJobsCount: 62,
      },
    ];

    for (const item of initialProvidersData) {
      let user = await User.findOne({ email: item.email });
      if (!user) {
        user = new User({
          fullName: item.fullName,
          email: item.email,
          phone: item.phone,
          password: defaultPassword,
          role: 'provider',
        });
        await user.save();
      }

      const existingProfile = await ProviderProfile.findOne({ user: user._id });
      if (!existingProfile) {
        const profile = new ProviderProfile({
          user: user._id,
          serviceCategory: item.serviceCategory,
          bio: item.bio,
          hourlyRate: item.hourlyRate,
          location: item.location,
          experienceYears: item.experienceYears,
          isAvailable: true,
          rating: item.rating,
          completedJobsCount: item.completedJobsCount,
          verificationStatus: 'verified',
        });
        await profile.save();
      }
    }
    console.log('✅ Initial verified providers successfully seeded to MongoDB');
  } catch (err) {
    console.error('Error seeding initial providers:', err.message);
  }
};

// Seed default service categories in MongoDB if none exist (SRS Feature 18)
const seedInitialCategories = async () => {
  try {
    const count = await Category.countDocuments();
    if (count > 0) return;

    const defaultCategories = [
      { name: 'Plumbing', icon: '🔧', description: 'Pipe repair, leakage, tap fixes and water tanks.' },
      { name: 'Electrician', icon: '⚡', description: 'House wiring, circuits, switches, fan and appliance fixes.' },
      { name: 'Cleaning', icon: '🧹', description: 'Deep home cleaning, sofa, carpet and bathroom sanitation.' },
      { name: 'Computer Repair', icon: '💻', description: 'Laptop repair, PC building, OS setup and diagnostics.' },
      { name: 'AC Service', icon: '❄️', description: 'AC installation, gas refill, servicing and cooling repair.' },
      { name: 'Carpentry', icon: '🪵', description: 'Furniture assembly, door/window repair and woodwork.' },
      { name: 'Painting', icon: '🎨', description: 'Interior and exterior wall painting and waterproofing.' },
      { name: 'Appliance Repair', icon: '📺', description: 'Refrigerator, washing machine, microwave and TV repair.' },
    ];

    await Category.insertMany(defaultCategories);
    console.log('🗂️ Default service categories seeded to MongoDB');
  } catch (err) {
    console.error('Error seeding default categories:', err.message);
  }
};

const connectDB = async () => {
  const primaryUri = MONGO_URI;
  const localFallbackUri = 'mongodb://127.0.0.1:27017/smart_local_service_finder';

  try {
    await mongoose.connect(primaryUri);
    console.log(`✅ MongoDB connected successfully to ${primaryUri.includes('mongodb+srv') ? 'MongoDB Atlas Cloud' : 'Local MongoDB'}`);
    await seedDefaultAdmin();
    await seedInitialCategories();
    await seedInitialProviders();
  } catch (err) {
    console.error(`❌ Primary MongoDB connection failed (${primaryUri.includes('mongodb+srv') ? 'Atlas' : 'Local'}):`, err.message);

    // If Atlas connection fails (e.g., IP whitelist or network issue), try local MongoDB
    if (primaryUri.includes('mongodb+srv')) {
      console.log('🔄 Attempting fallback to local MongoDB (mongodb://127.0.0.1:27017/smart_local_service_finder)...');
      try {
        await mongoose.connect(localFallbackUri);
        console.log('✅ Fallback connected to Local MongoDB successfully!');
        await seedDefaultAdmin();
        await seedInitialCategories();
        await seedInitialProviders();
        return;
      } catch (localErr) {
        console.error('❌ Local MongoDB fallback also failed:', localErr.message);
      }
    }

    if (err.message.includes('IP that isn\'t whitelisted') || err.name === 'MongooseServerSelectionError') {
      console.error('👉 Tip: On MongoDB Atlas -> Network Access -> Add IP Address: 0.0.0.0/0 to allow connections.');
    }
  }
};

connectDB();

const createNotification = async ({ recipient, title, message, type = 'system', link = '' }) => {
  if (!recipient) return null;
  try {
    return await Notification.create({ recipient, title, message, type, link });
  } catch (error) {
    console.error('Error creating notification:', error.message);
    return null;
  }
};

const attachReviewSummaries = async (profiles) => {
  if (profiles.length === 0) return [];

  const providerIds = profiles.map((profile) => profile.user?._id || profile.user);
  const bookings = await Booking.find({
    provider: { $in: providerIds },
    'review.rating': { $exists: true },
  })
    .sort({ 'review.createdAt': -1 })
    .select('provider customerName serviceTitle review')
    .lean();

  const summaries = new Map();
  for (const booking of bookings) {
    const providerId = String(booking.provider);
    const summary = summaries.get(providerId) || { total: 0, count: 0, reviews: [] };
    summary.total += booking.review.rating;
    summary.count += 1;
    if (summary.reviews.length < 3) {
      summary.reviews.push({
        customerName: booking.customerName,
        serviceTitle: booking.serviceTitle,
        ...booking.review,
      });
    }
    summaries.set(providerId, summary);
  }

  return profiles.map((profile) => {
    const summary = summaries.get(String(profile.user?._id || profile.user));
    return {
      ...profile.toObject(),
      rating: summary ? Math.round((summary.total / summary.count) * 10) / 10 : 0,
      reviewCount: summary?.count || 0,
      reviews: summary?.reviews || [],
    };
  });
};

// Routes
// Notification APIs
app.get('/api/notifications', authenticateToken, async (req, res) => {
  try {
    const notifications = await Notification.find({ recipient: req.user.id })
      .sort({ createdAt: -1 })
      .limit(50);
    const unreadCount = await Notification.countDocuments({ recipient: req.user.id, isRead: false });
    res.status(200).json({ notifications, unreadCount });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ message: 'Server error fetching notifications', error: error.message });
  }
});

app.put('/api/notifications/:id/read', authenticateToken, async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user.id },
      { isRead: true },
      { new: true }
    );
    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }
    res.status(200).json({ notification });
  } catch (error) {
    res.status(500).json({ message: 'Server error updating notification', error: error.message });
  }
});

app.put('/api/notifications/read-all', authenticateToken, async (req, res) => {
  try {
    await Notification.updateMany({ recipient: req.user.id, isRead: false }, { isRead: true });
    res.status(200).json({ message: 'All notifications marked as read' });
  } catch (error) {
    res.status(500).json({ message: 'Server error updating notifications', error: error.message });
  }
});

// 1. User Register Route
app.post('/api/auth/register', async (req, res) => {
  try {
    const { fullName, email, phone, password, role, address = '' } = req.body;

    // Validation: missing required fields
    if (!fullName || !email || !phone || !password) {
      return res.status(400).json({ message: 'All fields (full name, email, phone, password) are required' });
    }

    const cleanFullName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();
    const cleanAddress = typeof address === 'string' ? address.trim() : '';

    // Validation: email format
    const emailRegex = /^\S+@\S+\.\S+$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({ message: 'Please provide a valid email address' });
    }

    // Validation: password length
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long' });
    }

    // Validation: check if email or phone already exists
    const existingUser = await User.findOne({
      $or: [{ email: cleanEmail }, { phone: cleanPhone }],
    });

    if (existingUser) {
      if (existingUser.email === cleanEmail) {
        return res.status(400).json({ message: 'An account already exists with this email' });
      }
      if (existingUser.phone === cleanPhone) {
        return res.status(400).json({ message: 'An account already exists with this phone number' });
      }
    }

    // Hash password with bcrypt
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    const newUser = new User({
      fullName: cleanFullName,
      email: cleanEmail,
      phone: cleanPhone,
      password: hashedPassword,
      address: cleanAddress,
      role: role === 'provider' ? 'provider' : 'customer',
    });

    await newUser.save();

    // If registered as provider, initialize Provider Profile
    if (newUser.role === 'provider') {
      const defaultProfile = new ProviderProfile({
        user: newUser._id,
        serviceCategory: 'General Service',
        bio: 'Professional service provider ready to assist with local tasks.',
        hourlyRate: 500,
        location: cleanAddress || 'Dhaka, Bangladesh',
        experienceYears: 2,
        isAvailable: true,
      });
      await defaultProfile.save();
    }

    // Generate JWT token
    const token = jwt.sign(
      { id: newUser._id, role: newUser.role, email: newUser.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      message: 'User registered successfully',
      token,
      user: newUser,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Email or phone number is already registered' });
    }
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Server error during registration', error: error.message });
  }
});

// 2. User Login Route
app.post('/api/auth/login', async (req, res) => {
  try {
    const { emailOrPhone, password } = req.body;

    if (!emailOrPhone || !password) {
      return res.status(400).json({ message: 'Email/Phone and Password are required' });
    }

    const cleanInput = emailOrPhone.trim();

    // Find user by email (lowercase) or phone number
    const user = await User.findOne({
      $or: [{ email: cleanInput.toLowerCase() }, { phone: cleanInput }],
    });

    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials. User not found.' });
    }

    // Check password match with bcrypt
    let isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials. Incorrect password.' });
    }

    if (user.isBlocked) {
      return res.status(403).json({ message: 'Your account has been suspended by the administrator.' });
    }

    // Generate JWT token
    const token = jwt.sign(
      { id: user._id, role: user.role, email: user.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(200).json({
      message: 'Login successful',
      token,
      user: user,
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error during login', error: error.message });
  }
});

// 3. User Profile Verification Route (/api/auth/me)
app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.status(200).json({ user });
  } catch (error) {
    res.status(401).json({ message: 'Invalid or expired token', error: error.message });
  }
});

// ----------------------------------------------------
// PROVIDER DASHBOARD API ROUTES
// ----------------------------------------------------

// 4. Get Provider Profile Details
app.get('/api/provider/profile', authenticateProvider, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    let profile = await ProviderProfile.findOne({ user: req.user.id });
    if (!profile) {
      profile = new ProviderProfile({
        user: req.user.id,
        serviceCategory: 'General Maintenance',
        bio: 'Professional service provider dedicated to quality work.',
        hourlyRate: 500,
        location: 'Dhaka, Bangladesh',
        experienceYears: 2,
        isAvailable: true,
      });
      await profile.save();
    }

    const [profileWithReviews] = await attachReviewSummaries([profile]);
    res.status(200).json({ user, profile: profileWithReviews });
  } catch (error) {
    console.error('Error fetching provider profile:', error);
    res.status(500).json({ message: 'Server error fetching provider profile', error: error.message });
  }
});

// 5. Update Provider Profile & Availability
app.put('/api/provider/profile', authenticateProvider, async (req, res) => {
  try {
    const { serviceCategory, bio, hourlyRate, location, experienceYears, isAvailable, fullName, phone } = req.body;

    if (fullName || phone) {
      await User.findByIdAndUpdate(req.user.id, {
        ...(fullName && { fullName: fullName.trim() }),
        ...(phone && { phone: phone.trim() }),
      });
    }

    let profile = await ProviderProfile.findOne({ user: req.user.id });
    if (!profile) {
      profile = new ProviderProfile({ user: req.user.id });
    }

    if (serviceCategory !== undefined) profile.serviceCategory = serviceCategory;
    if (bio !== undefined) profile.bio = bio;
    if (hourlyRate !== undefined) profile.hourlyRate = Number(hourlyRate);
    if (location !== undefined) profile.location = location;
    if (experienceYears !== undefined) profile.experienceYears = Number(experienceYears);
    if (isAvailable !== undefined) profile.isAvailable = Boolean(isAvailable);

    await profile.save();

    const updatedUser = await User.findById(req.user.id);
    const [profileWithReviews] = await attachReviewSummaries([profile]);
    res.status(200).json({ message: 'Profile updated successfully', user: updatedUser, profile: profileWithReviews });
  } catch (error) {
    console.error('Error updating provider profile:', error);
    res.status(500).json({ message: 'Server error updating provider profile', error: error.message });
  }
});

// 6. Get All Bookings for Logged-In Provider
app.get('/api/provider/bookings', authenticateProvider, async (req, res) => {
  try {
    const bookings = await Booking.find({ provider: req.user.id }).sort({ createdAt: -1 });
    res.status(200).json({ bookings });
  } catch (error) {
    console.error('Error fetching bookings:', error);
    res.status(500).json({ message: 'Server error fetching bookings', error: error.message });
  }
});

// 7. Update Booking Status (Accept, In Progress, Complete, Reject, Cancel)
app.put('/api/provider/bookings/:id', authenticateProvider, async (req, res) => {
  try {
    const { status } = req.body;
    if (!['pending', 'accepted', 'in_progress', 'completed', 'rejected', 'cancelled'].includes(status)) {
      return res.status(400).json({ message: 'Invalid booking status' });
    }

    const booking = await Booking.findOne({ _id: req.params.id, provider: req.user.id });
    if (!booking) {
      return res.status(404).json({ message: 'Booking request not found' });
    }

    const allowedTransitions = {
      pending: ['accepted', 'rejected', 'cancelled'],
      accepted: ['in_progress', 'rejected', 'cancelled'],
      in_progress: ['completed', 'cancelled'],
      completed: [],
      rejected: [],
      cancelled: [],
    };
    if (!allowedTransitions[booking.status]?.includes(status)) {
      return res.status(400).json({
        message: `Booking status cannot change from ${booking.status} to ${status}.`,
      });
    }

    const prevStatus = booking.status;
    booking.status = status;
    await booking.save();

    // If status changed to completed, increment completedJobsCount in profile
    if (status === 'completed' && prevStatus !== 'completed') {
      await ProviderProfile.findOneAndUpdate(
        { user: req.user.id },
        { $inc: { completedJobsCount: 1 } },
        { upsert: true }
      );
    }

    if (booking.customer) {
      await createNotification({
        recipient: booking.customer,
        title: 'Booking status updated',
        message: `Your "${booking.serviceTitle}" booking is now ${status}.`,
        type: 'booking',
        link: '/customer-dashboard',
      });
    }

    res.status(200).json({ message: `Booking status updated to ${status}`, booking });
  } catch (error) {
    console.error('Error updating booking status:', error);
    res.status(500).json({ message: 'Server error updating booking status', error: error.message });
  }
});

// 8. Create a New Booking Request
app.post('/api/provider/bookings', authenticateProvider, async (req, res) => {
  try {
    const { customerName, customerPhone, customerAddress, serviceTitle, bookingDate, price, notes } = req.body;

    if (!customerName || !customerPhone || !customerAddress || !serviceTitle || !bookingDate || !price) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    const newBooking = new Booking({
      provider: req.user.id,
      customerName,
      customerPhone,
      customerAddress,
      serviceTitle,
      bookingDate,
      price: Number(price),
      notes: notes || '',
    });

    await newBooking.save();
    res.status(201).json({ message: 'Booking created successfully', booking: newBooking });
  } catch (error) {
    console.error('Error creating booking:', error);
    res.status(500).json({ message: 'Server error creating booking', error: error.message });
  }
});

// ----------------------------------------------------
// CUSTOMER DASHBOARD & SERVICE BOOKING API ROUTES
// ----------------------------------------------------

// 9. Get Customer Profile
app.get('/api/customer/profile', authenticateCustomer, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.status(200).json({ user });
  } catch (error) {
    res.status(500).json({ message: 'Server error fetching customer profile', error: error.message });
  }
});

// 10. Update Customer Profile
app.put('/api/customer/profile', authenticateCustomer, async (req, res) => {
  try {
    const { fullName, phone, address } = req.body;
    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      {
        ...(fullName && { fullName: fullName.trim() }),
        ...(phone && { phone: phone.trim() }),
        ...(address !== undefined && { address: address.trim() }),
      },
      { new: true }
    );
    res.status(200).json({ message: 'Profile updated successfully', user: updatedUser });
  } catch (error) {
    res.status(500).json({ message: 'Server error updating profile', error: error.message });
  }
});

// 11. Get Customer Bookings
app.get('/api/customer/bookings', authenticateCustomer, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const bookings = await Booking.find({
      $or: [{ customer: req.user.id }, { customerPhone: user.phone }],
    }).sort({ createdAt: -1 });

    res.status(200).json({ bookings });
  } catch (error) {
    console.error('Error fetching customer bookings:', error);
    res.status(500).json({ message: 'Server error fetching bookings', error: error.message });
  }
});

// 12. Create New Customer Booking Request
app.post('/api/customer/bookings', authenticateCustomer, async (req, res) => {
  try {
    const { serviceTitle, customerAddress, bookingDate, price, notes, providerId } = req.body;

    if (!serviceTitle || !customerAddress || !bookingDate || !price) {
      return res.status(400).json({ message: 'Service title, address, booking date, and price are required' });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const newBooking = new Booking({
      customer: user._id,
      provider: providerId || null,
      customerName: user.fullName,
      customerPhone: user.phone,
      customerAddress,
      serviceTitle,
      bookingDate,
      price: Number(price),
      notes: notes || '',
      status: 'pending',
    });

    await newBooking.save();
    if (providerId) {
      await createNotification({
        recipient: providerId,
        title: 'New service request',
        message: `${user.fullName} requested "${serviceTitle}" on ${bookingDate}.`,
        type: 'booking',
        link: '/provider-dashboard',
      });
    }
    res.status(201).json({ message: 'Booking request created successfully!', booking: newBooking });
  } catch (error) {
    console.error('Error creating customer booking:', error);
    res.status(500).json({ message: 'Server error creating booking', error: error.message });
  }
});

// 13. Cancel Customer Booking
app.post('/api/customer/bookings/:id/review', authenticateCustomer, async (req, res) => {
  try {
    if (req.user.role !== 'customer') {
      return res.status(403).json({ message: 'Only customers can review a booking' });
    }

    const { rating, comment = '' } = req.body;
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ message: 'Rating must be a whole number from 1 to 5' });
    }
    if (typeof comment !== 'string' || comment.trim().length > 500) {
      return res.status(400).json({ message: 'Review must be 500 characters or fewer' });
    }

    const booking = await Booking.findOne({
      _id: req.params.id,
      customer: req.user.id,
    });
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }
    if (booking.status !== 'completed') {
      return res.status(400).json({ message: 'Only completed bookings can be reviewed' });
    }
    if (!booking.provider) {
      return res.status(400).json({ message: 'This booking is not linked to a service provider' });
    }
    if (booking.review?.rating !== undefined) {
      return res.status(409).json({ message: 'This booking has already been reviewed' });
    }

    const reviewedBooking = await Booking.findOneAndUpdate(
      {
        _id: booking._id,
        customer: req.user.id,
        status: 'completed',
        'review.rating': { $exists: false },
      },
      {
        $set: {
          review: {
            rating,
            comment: comment.trim(),
            createdAt: new Date(),
          },
        },
      },
      { new: true, runValidators: true }
    );
    if (!reviewedBooking) {
      return res.status(409).json({ message: 'This booking has already been reviewed' });
    }

    await createNotification({
      recipient: reviewedBooking.provider,
      title: 'New customer review',
      message: `${booking.customerName} gave your "${booking.serviceTitle}" service ${rating} stars.`,
      type: 'review',
      link: '/provider-dashboard',
    });

    res.status(201).json({ message: 'Review submitted successfully', booking: reviewedBooking });
  } catch (error) {
    console.error('Error submitting booking review:', error);
    res.status(500).json({ message: 'Server error submitting review', error: error.message });
  }
});

app.put('/api/customer/bookings/:id/cancel', authenticateCustomer, async (req, res) => {
  try {
    const { cancellationReason = '' } = req.body || {};
    const booking = await Booking.findOne({ _id: req.params.id, customer: req.user.id });
    if (!booking) {
      return res.status(404).json({ message: 'Booking request not found' });
    }
    if (!['pending', 'accepted'].includes(booking.status)) {
      return res.status(400).json({ message: 'This booking can no longer be cancelled.' });
    }

    booking.status = 'cancelled';
    if (typeof cancellationReason === 'string' && cancellationReason.trim()) {
      booking.cancellationReason = cancellationReason.trim();
    }
    await booking.save();
    if (booking.provider) {
      await createNotification({
        recipient: booking.provider,
        title: 'Booking cancelled',
        message: `${booking.customerName} cancelled "${booking.serviceTitle}".${booking.cancellationReason ? ` Reason: ${booking.cancellationReason}` : ''}`,
        type: 'booking',
        link: '/provider-dashboard',
      });
    }
    res.status(200).json({ message: 'Booking cancelled successfully', booking });
  } catch (error) {
    res.status(500).json({ message: 'Server error cancelling booking', error: error.message });
  }
});

// 14. Get List of Available Service Providers (with search, category, location, price, rating, availability & sorting - SRS Feature 3 & 4)
app.get('/api/providers/list', async (req, res) => {
  try {
    const {
      search,
      category,
      location,
      verifiedOnly,
      availableOnly,
      minPrice,
      maxPrice,
      minRating,
      sortBy,
    } = req.query;

    const filter = {};
    if (verifiedOnly === 'true') {
      filter.verificationStatus = 'verified';
    }
    if (availableOnly === 'true') {
      filter.isAvailable = true;
    }
    if (category && category !== 'All') {
      const normalized = category.trim().toLowerCase();
      // Match both "Plumber" and "Plumbing" cleanly
      const pattern = normalized.startsWith('plumb') ? 'plumb' : category.trim();
      filter.serviceCategory = { $regex: new RegExp(pattern, 'i') };
    }
    if (location && location.trim()) {
      filter.location = { $regex: new RegExp(location.trim(), 'i') };
    }

    const parsedMinPrice = minPrice !== undefined && minPrice !== '' ? Number(minPrice) : null;
    const parsedMaxPrice = maxPrice !== undefined && maxPrice !== '' ? Number(maxPrice) : null;
    if ((parsedMinPrice !== null && !Number.isNaN(parsedMinPrice)) || (parsedMaxPrice !== null && !Number.isNaN(parsedMaxPrice))) {
      filter.hourlyRate = {};
      if (parsedMinPrice !== null && !Number.isNaN(parsedMinPrice)) {
        filter.hourlyRate.$gte = parsedMinPrice;
      }
      if (parsedMaxPrice !== null && !Number.isNaN(parsedMaxPrice)) {
        filter.hourlyRate.$lte = parsedMaxPrice;
      }
    }

    let profiles = await ProviderProfile.find(filter).populate('user', 'fullName email phone isBlocked');

    // Exclude null users or blocked accounts
    profiles = profiles.filter((p) => p.user && !p.user.isBlocked);

    // If search keyword is given, filter across full name, serviceCategory, bio, and location
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      profiles = profiles.filter((p) => {
        const nameMatch = p.user?.fullName?.toLowerCase().includes(q);
        const catMatch = p.serviceCategory?.toLowerCase().includes(q);
        const bioMatch = p.bio?.toLowerCase().includes(q);
        const locMatch = p.location?.toLowerCase().includes(q);
        return nameMatch || catMatch || bioMatch || locMatch;
      });
    }

    let profilesWithReviews = await attachReviewSummaries(profiles);

    // Minimum rating filter (SRS Feature 4)
    const parsedMinRating = minRating !== undefined && minRating !== '' ? Number(minRating) : null;
    if (parsedMinRating !== null && !Number.isNaN(parsedMinRating) && parsedMinRating > 0) {
      profilesWithReviews = profilesWithReviews.filter((p) => (p.rating || 0) >= parsedMinRating);
    }

    // Sorting (SRS Feature 4)
    if (sortBy === 'price_asc') {
      profilesWithReviews.sort((a, b) => (a.hourlyRate || 0) - (b.hourlyRate || 0));
    } else if (sortBy === 'price_desc') {
      profilesWithReviews.sort((a, b) => (b.hourlyRate || 0) - (a.hourlyRate || 0));
    } else if (sortBy === 'rating_desc') {
      profilesWithReviews.sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.reviewCount || 0) - (a.reviewCount || 0));
    } else if (sortBy === 'experience_desc') {
      profilesWithReviews.sort((a, b) => (b.experienceYears || 0) - (a.experienceYears || 0));
    }

    res.status(200).json({ providers: profilesWithReviews });
  } catch (error) {
    console.error('Error fetching providers:', error);
    res.status(500).json({ message: 'Server error fetching provider profiles', error: error.message });
  }
});

// 14a. Get Detailed Service Provider Profile & All Reviews (SRS Feature 5)
app.get('/api/providers/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Provider profile not found' });
    }

    let profile = await ProviderProfile.findById(req.params.id).populate('user', 'fullName email phone isBlocked');
    if (!profile) {
      profile = await ProviderProfile.findOne({ user: req.params.id }).populate('user', 'fullName email phone isBlocked');
    }

    if (!profile || !profile.user || profile.user.isBlocked) {
      return res.status(404).json({ message: 'Provider profile not found' });
    }

    const providerUserId = profile.user._id;
    const reviewedBookings = await Booking.find({
      provider: providerUserId,
      'review.rating': { $exists: true },
    })
      .sort({ 'review.createdAt': -1 })
      .select('customerName serviceTitle review')
      .lean();

    const reviewCount = reviewedBookings.length;
    const totalRating = reviewedBookings.reduce((sum, b) => sum + (b.review?.rating || 0), 0);
    const rating = reviewCount > 0 ? Math.round((totalRating / reviewCount) * 10) / 10 : 0;

    const reviews = reviewedBookings.map((b) => ({
      _id: b._id,
      customerName: b.customerName,
      serviceTitle: b.serviceTitle,
      rating: b.review.rating,
      comment: b.review.comment,
      createdAt: b.review.createdAt,
    }));

    res.status(200).json({
      provider: {
        ...profile.toObject(),
        rating,
        reviewCount,
        reviews,
      },
    });
  } catch (error) {
    console.error('Error fetching provider details:', error);
    res.status(500).json({ message: 'Server error fetching provider details', error: error.message });
  }
});

// 14b. Get Service Categories from MongoDB (SRS Feature 18)
app.get('/api/services/categories', async (req, res) => {
  try {
    const activeCategories = await Category.find({ isActive: true }).sort({ name: 1 }).lean();
    const categoryNames = activeCategories.map((c) => c.name);
    res.status(200).json({ categories: categoryNames, categoryList: activeCategories });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching categories', error: error.message });
  }
});

// 14c. System Health & Database Status
app.get('/api/health', (req, res) => {
  const dbState = mongoose.connection.readyState;
  const stateMap = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };
  res.status(200).json({
    status: 'ok',
    database: stateMap[dbState] || 'unknown',
    databaseUri: MONGO_URI.includes('mongodb+srv') ? 'MongoDB Atlas' : 'Local MongoDB',
  });
});

// ----------------------------------------------------
// ADMINISTRATOR DASHBOARD & MANAGEMENT API ROUTES
// ----------------------------------------------------

// 15. Admin System Overview Stats
app.get('/api/admin/stats', authenticateAdmin, async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalCustomers = await User.countDocuments({ role: 'customer' });
    const totalProviders = await User.countDocuments({ role: 'provider' });
    const totalBookings = await Booking.countDocuments();
    const pendingBookings = await Booking.countDocuments({ status: 'pending' });
    const completedBookings = await Booking.countDocuments({ status: 'completed' });
    const pendingVerifications = await ProviderProfile.countDocuments({ verificationStatus: 'pending' });

    const totalComplaints = await Complaint.countDocuments();
    const pendingComplaints = await Complaint.countDocuments({ status: 'pending' });
    const totalCategories = await Category.countDocuments();

    const completedList = await Booking.find({ status: 'completed' }).select('price');
    const totalRevenue = completedList.reduce((sum, b) => sum + (b.price || 0), 0);

    res.status(200).json({
      totalUsers,
      totalCustomers,
      totalProviders,
      totalBookings,
      pendingBookings,
      completedBookings,
      pendingVerifications,
      totalRevenue,
      totalComplaints,
      pendingComplaints,
      totalCategories,
    });
  } catch (error) {
    console.error('Admin stats error:', error);
    res.status(500).json({ message: 'Server error fetching admin stats', error: error.message });
  }
});

// 16. Get All Users List
app.get('/api/admin/users', authenticateAdmin, async (req, res) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.status(200).json({ users });
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ message: 'Server error fetching users', error: error.message });
  }
});

// 17. Block / Unblock User Account
app.put('/api/admin/users/:id/toggle-block', authenticateAdmin, async (req, res) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ message: 'You cannot block your own admin account.' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.isBlocked = !user.isBlocked;
    await user.save();

    res.status(200).json({
      message: `User ${user.fullName} has been ${user.isBlocked ? 'blocked' : 'unblocked'}.`,
      user,
    });
  } catch (error) {
    console.error('Error toggling user block status:', error);
    res.status(500).json({ message: 'Server error updating user status', error: error.message });
  }
});

// 18. Delete User
app.delete('/api/admin/users/:id', authenticateAdmin, async (req, res) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ message: 'You cannot delete your own admin account.' });
    }

    await User.findByIdAndDelete(req.params.id);
    await ProviderProfile.findOneAndDelete({ user: req.params.id });
    res.status(200).json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ message: 'Server error deleting user', error: error.message });
  }
});

// 19. Get All Providers with Profiles
app.get('/api/admin/providers', authenticateAdmin, async (req, res) => {
  try {
    const profiles = await ProviderProfile.find().populate('user', 'fullName email phone isBlocked');
    const profilesWithReviews = await attachReviewSummaries(profiles);
    res.status(200).json({ providers: profilesWithReviews });
  } catch (error) {
    console.error('Error fetching providers:', error);
    res.status(500).json({ message: 'Server error fetching providers', error: error.message });
  }
});

// 20. Verify / Reject Provider
app.put('/api/admin/providers/:id/verify', authenticateAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    if (!['pending', 'verified', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be pending, verified, or rejected' });
    }

    const profile = await ProviderProfile.findByIdAndUpdate(
      req.params.id,
      { verificationStatus: status },
      { new: true }
    ).populate('user', 'fullName email phone isBlocked');

    if (!profile) {
      return res.status(404).json({ message: 'Provider profile not found' });
    }

    if (profile.user?._id) {
      await createNotification({
        recipient: profile.user._id,
        title: 'Provider verification updated',
        message: `Your provider account verification status is now ${status}.`,
        type: 'verification',
        link: '/provider-dashboard',
      });
    }

    const [profileWithReviews] = await attachReviewSummaries([profile]);
    res.status(200).json({
      message: `Provider status set to ${status.toUpperCase()}`,
      provider: profileWithReviews,
    });
  } catch (error) {
    console.error('Error verifying provider:', error);
    res.status(500).json({ message: 'Server error verifying provider', error: error.message });
  }
});

// 21. Get All Platform Bookings
app.get('/api/admin/bookings', authenticateAdmin, async (req, res) => {
  try {
    const bookings = await Booking.find()
      .populate('provider', 'fullName email phone')
      .populate('customer', 'fullName email phone')
      .sort({ createdAt: -1 });

    res.status(200).json({ bookings });
  } catch (error) {
    console.error('Error fetching all bookings:', error);
    res.status(500).json({ message: 'Server error fetching bookings', error: error.message });
  }
});

// --------------------------------------
// COMPLAINT & SUPPORT SYSTEM API ROUTES 
// --------------------------------------

// 22. User Submit New Complaint
app.post('/api/complaints', authenticateToken, async (req, res) => {
  try {
    const { complaintType, description, relatedBookingId, againstUserId } = req.body;

    if (!complaintType || !description || !description.trim()) {
      return res.status(400).json({ message: 'Complaint type and description are required.' });
    }

    let bookingRef = null;
    let againstUserRef = againstUserId || null;

   
    if (relatedBookingId) {
      const booking = await Booking.findById(relatedBookingId);
      if (booking) {
        bookingRef = booking._id;
        // If againstUser was not provided, derive it from the booking
        if (!againstUserRef) {
          if (String(booking.customer) === String(req.user.id) && booking.provider) {
            againstUserRef = booking.provider;
          } else if (String(booking.provider) === String(req.user.id) && booking.customer) {
            againstUserRef = booking.customer;
          }
        }
      }
    }
 
    const complaint = new Complaint({
      user: req.user.id,
      complaintType,
      description: description.trim(),
      relatedBooking: bookingRef,
      againstUser: againstUserRef,
      status: 'pending',
    });

    await complaint.save();

    const admins = await User.find({ role: 'admin' }).select('_id');
    await Promise.all(
      admins.map((admin) =>
        createNotification({
          recipient: admin._id,
          title: 'New complaint submitted',
          message: `${req.user.email || 'A user'} submitted: ${complaintType}.`,
          type: 'complaint',
          link: '/admin-dashboard',
        })
      )
    );

    const populatedComplaint = await Complaint.findById(complaint._id)
      .populate('relatedBooking', 'serviceTitle bookingDate price status')
      .populate('againstUser', 'fullName role');

    res.status(201).json({
      message: 'Complaint submitted successfully. Our support team will review it.',
      complaint: populatedComplaint,
    });
  } catch (error) {
    console.error('Error creating complaint:', error);
    res.status(500).json({ message: 'Server error submitting complaint', error: error.message });
  }
});

// 23. Get User's Own Complaints
app.get('/api/complaints/my', authenticateToken, async (req, res) => {
  try {
    const complaints = await Complaint.find({ user: req.user.id })
      .populate('relatedBooking', 'serviceTitle bookingDate price status')
      .populate('againstUser', 'fullName role')
      .sort({ createdAt: -1 });

    res.status(200).json({ complaints });
  } catch (error) {
    console.error('Error fetching user complaints:', error);
    res.status(500).json({ message: 'Server error fetching complaints', error: error.message });
  }
});

// 24. Admin Get All Platform Complaints
app.get('/api/admin/complaints', authenticateAdmin, async (req, res) => {
  try {
    const { status } = req.query;
    const filter = {};
    if (status && status !== 'all') {
      filter.status = status;
    }

    const complaints = await Complaint.find(filter)
      .populate('user', 'fullName email phone role')
      .populate('againstUser', 'fullName email phone role')
      .populate('relatedBooking', 'serviceTitle bookingDate price status')
      .sort({ createdAt: -1 });

    res.status(200).json({ complaints });
  } catch (error) {
    console.error('Error fetching admin complaints:', error);
    res.status(500).json({ message: 'Server error fetching platform complaints', error: error.message });
  }
});

// 25. Admin Update Complaint Status & Response
app.put('/api/admin/complaints/:id', authenticateAdmin, async (req, res) => {
  try {
    const { status, adminResponse } = req.body;

    if (status && !['pending', 'in_progress', 'resolved', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be pending, in_progress, resolved, or rejected.' });
    }

    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found.' });
    }

    if (status) {
      complaint.status = status;
      if (status === 'resolved' || status === 'rejected') {
        complaint.resolvedAt = new Date();
      }
    }

    if (adminResponse !== undefined) {
      complaint.adminResponse = adminResponse.trim();
    }

    await complaint.save();

    await createNotification({
      recipient: complaint.user,
      title: 'Complaint status updated',
      message: `Your complaint is now ${complaint.status}.${complaint.adminResponse ? ` Response: ${complaint.adminResponse}` : ''}`,
      type: 'complaint',
      link: '/customer-dashboard',
    });

    const updatedComplaint = await Complaint.findById(complaint._id)
      .populate('user', 'fullName email phone role')
      .populate('againstUser', 'fullName email phone role')
      .populate('relatedBooking', 'serviceTitle bookingDate price status');

    res.status(200).json({
      message: `Complaint marked as ${complaint.status.toUpperCase()}`,
      complaint: updatedComplaint,
    });
  } catch (error) {
    console.error('Error updating complaint:', error);
    res.status(500).json({ message: 'Server error updating complaint', error: error.message });
  }
});

// 26. Admin Delete Complaint
app.delete('/api/admin/complaints/:id', authenticateAdmin, async (req, res) => {
  try {
    const complaint = await Complaint.findByIdAndDelete(req.params.id);
    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found.' });
    }
    res.status(200).json({ message: 'Complaint deleted successfully.' });
  } catch (error) {
    console.error('Error deleting complaint:', error);
    res.status(500).json({ message: 'Server error deleting complaint', error: error.message });
  }
});

// --------------------------------------
// SERVICE CATEGORY MANAGEMENT API ROUTES (SRS FEATURE 18)
// --------------------------------------

// 27. Admin Get All Categories
app.get('/api/admin/categories', authenticateAdmin, async (req, res) => {
  try {
    const categories = await Category.find().sort({ name: 1 });
    res.status(200).json({ categories });
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({ message: 'Server error fetching categories', error: error.message });
  }
});

// 28. Admin Add New Category
app.post('/api/admin/categories', authenticateAdmin, async (req, res) => {
  try {
    const { name, icon = '🛠️', description = '', isActive = true } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Category name is required.' });
    }

    const cleanName = name.trim();
    const existing = await Category.findOne({ name: { $regex: new RegExp(`^${cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') } });
    if (existing) {
      return res.status(409).json({ message: 'A category with this name already exists.' });
    }

    const category = await Category.create({
      name: cleanName,
      icon: (icon || '🛠️').trim(),
      description: (description || '').trim(),
      isActive: Boolean(isActive),
    });

    res.status(201).json({ message: 'Service category created successfully!', category });
  } catch (error) {
    console.error('Error creating category:', error);
    res.status(500).json({ message: 'Server error creating category', error: error.message });
  }
});

// 29. Admin Update Category
app.put('/api/admin/categories/:id', authenticateAdmin, async (req, res) => {
  try {
    const { name, icon, description, isActive } = req.body;
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({ message: 'Category not found.' });
    }

    if (name !== undefined && name.trim()) {
      const cleanName = name.trim();
      const duplicate = await Category.findOne({
        _id: { $ne: category._id },
        name: { $regex: new RegExp(`^${cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
      });
      if (duplicate) {
        return res.status(409).json({ message: 'Another category with this name already exists.' });
      }
      category.name = cleanName;
    }

    if (icon !== undefined) category.icon = icon.trim() || '🛠️';
    if (description !== undefined) category.description = description.trim();
    if (isActive !== undefined) category.isActive = Boolean(isActive);

    await category.save();
    res.status(200).json({ message: 'Service category updated successfully!', category });
  } catch (error) {
    console.error('Error updating category:', error);
    res.status(500).json({ message: 'Server error updating category', error: error.message });
  }
});

// 30. Admin Delete Category
app.delete('/api/admin/categories/:id', authenticateAdmin, async (req, res) => {
  try {
    const category = await Category.findByIdAndDelete(req.params.id);
    if (!category) {
      return res.status(404).json({ message: 'Category not found.' });
    }
    res.status(200).json({ message: 'Service category deleted successfully.' });
  } catch (error) {
    console.error('Error deleting category:', error);
    res.status(500).json({ message: 'Server error deleting category', error: error.message });
  }
});

app.get('/', (req, res) => {
  res.send('Smart Local Service Finder Backend API running');
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
