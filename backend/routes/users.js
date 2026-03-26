import express from 'express';
import multer from 'multer';
import { body, validationResult } from 'express-validator';
import User from '../models/User.js';
import Expense from '../models/Expense.js';
import PettyCashTransaction from '../models/PettyCashTransaction.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { uploadFile } from '../services/s3.js';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

router.get('/', authenticate, requireAdmin, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const dateFilter = {};
    if (startDate || endDate) {
      dateFilter.date = {};
      if (startDate) dateFilter.date.$gte = new Date(startDate);
      if (endDate) dateFilter.date.$lte = new Date(endDate + 'T23:59:59.999Z');
    }
    const paidDateFilter = {};
    if (startDate || endDate) {
      paidDateFilter.paidAt = {};
      if (startDate) paidDateFilter.paidAt.$gte = new Date(startDate);
      if (endDate) paidDateFilter.paidAt.$lte = new Date(endDate + 'T23:59:59.999Z');
    }
    const users = await User.find({ role: 'employee' }).sort({ isActive: -1, name: 1 })
      .select('-password')
      .lean();
    const summaries = await Promise.all(users.map(async (u) => {
      const baseMatch = { employeeId: u._id };
      const pettyCashMatch = { ...baseMatch, type: 'petty_cash', status: { $in: ['approved', 'paid'] }, ...dateFilter };
      const pendingMatch = { ...baseMatch, type: 'reimbursement', status: 'pending', ...dateFilter };
      const paidMatch = { ...baseMatch, type: 'reimbursement', status: 'paid' };
      const paidWithDate = Object.keys(paidDateFilter).length ? { ...paidMatch, ...paidDateFilter } : paidMatch;
      const [pettyCashUsed, pendingReimb, paidReimb] = await Promise.all([
        Expense.aggregate([
          { $match: pettyCashMatch },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ]),
        Expense.aggregate([
          { $match: pendingMatch },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ]),
        Expense.aggregate([
          { $match: paidWithDate },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ]),
      ]);
      const hasDateFilter = startDate || endDate;
      return {
        ...u,
        pettyCashBalance: hasDateFilter ? (pettyCashUsed[0]?.total || 0) : u.pettyCashBalance,
        pettyCashAllocated: u.pettyCashAllocated,
        pendingReimbursement: pendingReimb[0]?.total || 0,
        paidReimbursement: paidReimb[0]?.total || 0,
      };
    }));
    res.json(summaries);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authenticate, requireAdmin, [
  body('username').trim().notEmpty(),
  body('password').isLength({ min: 6 }),
  body('name').trim().notEmpty(),
  body('pettyCashAllocated').optional().isFloat({ min: 0 }),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { username, password, name, pettyCashAllocated = 0 } = req.body;
    if (await User.findOne({ username: username.toLowerCase() })) {
      return res.status(400).json({ error: 'Username already exists' });
    }
    const user = await User.create({
      username: username.toLowerCase(),
      password,
      name,
      role: 'employee',
      pettyCashAllocated,
      pettyCashBalance: pettyCashAllocated,
    });
    const userData = user.toObject();
    delete userData.password;
    res.status(201).json(userData);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/add-petty-cash', authenticate, upload.single('attachment'), async (req, res) => {
  try {
    const amount = parseFloat(req.body.amount);
    if (!amount || amount <= 0) return res.status(400).json({ error: 'Valid amount required' });
    const dateStr = req.body.date || new Date().toISOString().slice(0, 10);
    const date = new Date(dateStr);
    const targetId = req.params.id;
    const isAdmin = req.user.role === 'admin';
    if (!isAdmin && targetId !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Can only add petty cash to your own account' });
    }
    const user = await User.findById(targetId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.role !== 'employee') return res.status(400).json({ error: 'Can only add petty cash to employees' });
    if (user.isActive === false) return res.status(400).json({ error: 'Cannot add petty cash to deactivated employee' });
    const attachments = [];
    if (req.file) {
      const key = `petty-cash/${targetId}/${Date.now()}-${req.file.originalname}`;
      const k = await uploadFile(req.file.buffer, key, req.file.mimetype);
      attachments.push(k);
    }
    user.pettyCashAllocated += amount;
    user.pettyCashBalance += amount;
    await user.save();
    await PettyCashTransaction.create({
      employeeId: targetId,
      type: 'allocation',
      amount,
      balanceAfter: user.pettyCashBalance,
      description: `Petty cash added`,
      date,
      attachments,
    });
    const userData = user.toObject();
    delete userData.password;
    res.json(userData);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', authenticate, requireAdmin, [
  body('name').optional().trim().notEmpty(),
  body('pettyCashAllocated').optional().isFloat({ min: 0 }),
], async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (req.body.name) user.name = req.body.name;
    if (req.body.pettyCashAllocated !== undefined) {
      const diff = req.body.pettyCashAllocated - user.pettyCashAllocated;
      user.pettyCashAllocated = req.body.pettyCashAllocated;
      user.pettyCashBalance += diff;
    }
    await user.save();
    const userData = user.toObject();
    delete userData.password;
    res.json(userData);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ message: 'User deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/deactivate', authenticate, requireAdmin, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.role === 'admin') return res.status(400).json({ error: 'Cannot deactivate admin' });
    user.isActive = false;
    await user.save();
    const userData = user.toObject();
    delete userData.password;
    res.json(userData);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/activate', authenticate, requireAdmin, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    user.isActive = true;
    await user.save();
    const userData = user.toObject();
    delete userData.password;
    res.json(userData);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
