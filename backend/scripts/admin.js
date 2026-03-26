/**
 * Admin user management script
 *
 * Usage:
 *   npm run admin add <username> <password> <name>
 *   npm run admin remove <username>
 *   npm run admin reset-password <username> <newPassword>
 *   npm run admin list
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../models/User.js';

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);

  const [, , cmd, ...args] = process.argv;

  try {
    switch (cmd || '') {
      case 'add': {
        const [username, password, name] = args;
        if (!username || !password || !name) {
          console.log('Usage: npm run admin add <username> <password> <name>');
          process.exit(1);
        }
        if (await User.findOne({ username: username.toLowerCase() })) {
          console.log(`User "${username}" already exists.`);
          process.exit(1);
        }
        await User.create({
          username: username.toLowerCase(),
          password,
          name,
          role: 'admin',
        });
        console.log(`Admin added: username=${username}, name=${name}`);
        break;
      }

      case 'remove': {
        const [username] = args;
        if (!username) {
          console.log('Usage: npm run admin remove <username>');
          process.exit(1);
        }
        const user = await User.findOneAndDelete({ username: username.toLowerCase(), role: 'admin' });
        if (!user) {
          console.log(`Admin "${username}" not found.`);
          process.exit(1);
        }
        console.log(`Admin "${username}" removed.`);
        break;
      }

      case 'reset-password': {
        const [username, newPassword] = args;
        if (!username || !newPassword || newPassword.length < 6) {
          console.log('Usage: npm run admin reset-password <username> <newPassword>');
          console.log('  newPassword must be at least 6 characters');
          process.exit(1);
        }
        const user = await User.findOne({ username: username.toLowerCase(), role: 'admin' });
        if (!user) {
          console.log(`Admin "${username}" not found.`);
          process.exit(1);
        }
        user.password = newPassword;
        await user.save();
        console.log(`Password reset for admin "${username}".`);
        break;
      }

      case 'list': {
        const admins = await User.find({ role: 'admin' }).select('-password').lean();
        console.log(`Admins (${admins.length}):`);
        admins.forEach((a) => console.log(`  - ${a.username} (${a.name})`));
        break;
      }

      default:
        console.log(`
Admin management commands:

  add <username> <password> <name>
    Add a new admin user.

  remove <username>
    Remove an admin user.

  reset-password <username> <newPassword>
    Reset an admin's password (min 6 chars).

  list
    List all admin users.

Examples:
  npm run admin add superadmin secret123 "Super Admin"
  npm run admin remove superadmin
  npm run admin reset-password admin newpassword123
  npm run admin list
`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
