import mongoose from 'mongoose';

const expenseSchema = new mongoose.Schema({
  employeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['petty_cash', 'reimbursement'], required: true },
  amount: { type: Number, required: true },
  date: { type: Date, required: true },
  description: { type: String, default: '' },
  attachments: [{ type: String }],
  status: { type: String, enum: ['pending', 'approved', 'rejected', 'paid'], default: 'pending' },
  rejectionReason: { type: String },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  approvedAt: { type: Date },
  paidAt: { type: Date },
  markedPaidBy: { type: String, enum: ['admin', 'employee'] },
  paidNote: { type: String },
  paidAttachments: [{ type: String }],
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model('Expense', expenseSchema);
