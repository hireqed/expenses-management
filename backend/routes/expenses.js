import express from 'express';
import multer from 'multer';
import { body, validationResult } from 'express-validator';
import Expense from '../models/Expense.js';
import User from '../models/User.js';
import PettyCashTransaction from '../models/PettyCashTransaction.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { uploadFile, getSignedUrlForFile, extractKeyFromUrl } from '../services/s3.js';

const router = express.Router();

async function attachmentsToPresignedUrls(attachments) {
  if (!attachments?.length) return [];
  return Promise.all(attachments.map(async (a) => {
    const key = extractKeyFromUrl(a);
    if (!key) return a;
    try {
      return await getSignedUrlForFile(key, 3600);
    } catch {
      return a;
    }
  }));
}
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

router.get('/', authenticate, async (req, res) => {
  try {
    const { type, status, startDate, endDate, employeeId, search } = req.query;
    const filter = req.user.role === 'admin' ? {} : { employeeId: req.user._id };
    if (employeeId) filter.employeeId = employeeId;
    if (type) filter.type = type === 'petty_cash' ? 'petty_cash' : 'reimbursement';
    if (status) filter.status = status;
    if (search && search.trim()) filter.description = { $regex: search.trim(), $options: 'i' };
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) filter.date.$lte = new Date(endDate + 'T23:59:59.999Z');
    }
    const expenses = await Expense.find(filter)
      .populate('employeeId', 'name username')
      .sort({ createdAt: -1 })
      .lean();
    res.json(expenses);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authenticate, upload.array('attachments', 5), [
  body('amount').isFloat({ min: 0.01 }),
  body('type').isIn(['petty_cash', 'reimbursement']),
  body('date').isISO8601(),
  body('description').optional().trim(),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { amount, type, date, description } = req.body;
    const user = await User.findById(req.user._id);
    if (type === 'petty_cash' && user.pettyCashBalance < amount) {
      return res.status(400).json({ error: 'Insufficient petty cash balance' });
    }
    const attachments = [];
    if (req.files?.length) {
      for (const file of req.files) {
        const key = `receipts/${req.user._id}/${Date.now()}-${file.originalname}`;
        const url = await uploadFile(file.buffer, key, file.mimetype);
        attachments.push(url);
      }
    }
    const expense = await Expense.create({
      employeeId: req.user._id,
      type,
      amount: parseFloat(amount),
      date: new Date(date),
      description: description || '',
      attachments,
      status: type === 'petty_cash' ? 'paid' : 'pending',
      ...(type === 'petty_cash' && {
        paidAt: new Date(date),
        markedPaidBy: 'employee',
      }),
    });
    if (type === 'petty_cash') {
      user.pettyCashBalance -= amount;
      await user.save();
      await PettyCashTransaction.create({
        employeeId: req.user._id,
        expenseId: expense._id,
        type: 'usage',
        amount: -amount,
        balanceAfter: user.pettyCashBalance,
        description: description || 'Petty cash expense',
        date: new Date(date),
      });
    }
    const populated = await Expense.findById(expense._id).populate('employeeId', 'name username').lean();
    res.status(201).json(populated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', authenticate, async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id).populate('employeeId', 'name username').lean();
    if (!expense) return res.status(404).json({ error: 'Expense not found' });
    if (req.user.role !== 'admin' && expense.employeeId._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Access denied' });
    }
    expense.attachments = await attachmentsToPresignedUrls(expense.attachments);
    expense.paidAttachments = await attachmentsToPresignedUrls(expense.paidAttachments || []);
    res.json(expense);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/approve', authenticate, requireAdmin, async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id);
    if (!expense) return res.status(404).json({ error: 'Expense not found' });
    if (expense.type !== 'reimbursement') return res.status(400).json({ error: 'Only reimbursements can be approved' });
    if (expense.status !== 'pending') return res.status(400).json({ error: 'Expense already processed' });
    expense.status = 'approved';
    expense.approvedBy = req.user._id;
    expense.approvedAt = new Date();
    await expense.save();
    const populated = await Expense.findById(expense._id).populate('employeeId', 'name username').lean();
    res.json(populated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/reject', authenticate, requireAdmin, [
  body('reason').optional().trim(),
], async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id);
    if (!expense) return res.status(404).json({ error: 'Expense not found' });
    if (expense.type !== 'reimbursement') return res.status(400).json({ error: 'Only reimbursements can be rejected' });
    if (expense.status !== 'pending') return res.status(400).json({ error: 'Expense already processed' });
    expense.status = 'rejected';
    expense.rejectionReason = req.body.reason || '';
    expense.approvedBy = req.user._id;
    expense.approvedAt = new Date();
    await expense.save();
    const populated = await Expense.findById(expense._id).populate('employeeId', 'name username').lean();
    res.json(populated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/paid', authenticate, requireAdmin, upload.single('attachment'), async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id);
    if (!expense) return res.status(404).json({ error: 'Expense not found' });
    if (expense.type !== 'reimbursement') return res.status(400).json({ error: 'Only reimbursements can be marked paid' });
    if (expense.status !== 'approved') return res.status(400).json({ error: 'Expense must be approved first' });
    const paidDate = req.body.date ? new Date(req.body.date) : new Date();
    const paidAttachments = [];
    if (req.file) {
      const key = `paid-proof/admin/${expense._id}/${Date.now()}-${req.file.originalname}`;
      const k = await uploadFile(req.file.buffer, key, req.file.mimetype);
      paidAttachments.push(k);
    }
    expense.status = 'paid';
    expense.paidAt = paidDate;
    expense.markedPaidBy = 'admin';
    expense.paidAttachments = paidAttachments;
    await expense.save();
    const populated = await Expense.findById(expense._id).populate('employeeId', 'name username').lean();
    populated.paidAttachments = await attachmentsToPresignedUrls(populated.paidAttachments || []);
    res.json(populated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/employee-paid', authenticate, upload.single('attachment'), async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id);
    if (!expense) return res.status(404).json({ error: 'Expense not found' });
    if (expense.employeeId.toString() !== req.user._id.toString()) return res.status(403).json({ error: 'Access denied' });
    if (expense.type !== 'reimbursement') return res.status(400).json({ error: 'Only reimbursements can be marked paid' });
    if (!['pending', 'approved'].includes(expense.status)) return res.status(400).json({ error: 'Expense already processed' });
    const paidNote = req.body.note || req.body.description || '';
    const paidDate = req.body.date ? new Date(req.body.date) : new Date();
    const paidAttachments = [];
    if (req.file) {
      const key = `paid-proof/${req.user._id}/${Date.now()}-${req.file.originalname}`;
      const k = await uploadFile(req.file.buffer, key, req.file.mimetype);
      paidAttachments.push(k);
    }
    expense.status = 'paid';
    expense.paidAt = paidDate;
    expense.markedPaidBy = 'employee';
    expense.paidNote = paidNote;
    expense.paidAttachments = paidAttachments;
    await expense.save();
    const populated = await Expense.findById(expense._id).populate('employeeId', 'name username').lean();
    populated.attachments = await attachmentsToPresignedUrls(populated.attachments);
    populated.paidAttachments = await attachmentsToPresignedUrls(populated.paidAttachments);
    res.json(populated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
