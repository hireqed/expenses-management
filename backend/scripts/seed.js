import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../models/User.js';

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);
  const admin = await User.findOne({ role: 'admin' });
  if (!admin) {
    await User.create({
      username: 'admin',
      password: 'admin123',
      name: 'Admin',
      role: 'admin',
    });
    console.log('Admin created: username=admin, password=admin123');
  } else {
    console.log('Admin already exists');
  }
  await mongoose.disconnect();
}

seed().catch(console.error);
