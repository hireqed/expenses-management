import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Expense from '../models/Expense.js';
import PettyCashTransaction from '../models/PettyCashTransaction.js';

async function clean() {
  await mongoose.connect(process.env.MONGODB_URI);

  const { deletedCount: expensesDeleted } = await Expense.deleteMany({});
  const { deletedCount: transactionsDeleted } = await PettyCashTransaction.deleteMany({});
  const { deletedCount: employeesDeleted } = await User.deleteMany({ role: 'employee' });

  console.log('Cleaned:');
  console.log(`  - ${expensesDeleted} expenses`);
  console.log(`  - ${transactionsDeleted} petty cash transactions`);
  console.log(`  - ${employeesDeleted} employees`);
  console.log('Admin account preserved.');

  await mongoose.disconnect();
}

clean().catch(console.error);
