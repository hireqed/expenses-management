import mongoose from 'mongoose';

const pettyCashTransactionSchema = new mongoose.Schema({
  employeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  expenseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Expense' },
  type: { type: String, enum: ['allocation', 'usage', 'adjustment'], required: true },
  amount: { type: Number, required: true },
  balanceAfter: { type: Number },
  description: { type: String },
  date: { type: Date },
  attachments: [{ type: String }],
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model('PettyCashTransaction', pettyCashTransactionSchema);
