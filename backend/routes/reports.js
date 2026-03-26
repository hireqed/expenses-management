import express from 'express';
import Expense from '../models/Expense.js';
import User from '../models/User.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import * as XLSX from 'xlsx';

const router = express.Router();

router.get('/summary', authenticate, async (req, res) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { employeeId: req.user._id };
    const [pettyCashUsed, pendingReimb, approvedReimb, paidReimb] = await Promise.all([
      Expense.aggregate([
        { $match: { ...filter, type: 'petty_cash', status: { $in: ['approved', 'paid'] } } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Expense.aggregate([
        { $match: { ...filter, type: 'reimbursement', status: 'pending' } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Expense.aggregate([
        { $match: { ...filter, type: 'reimbursement', status: 'approved' } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Expense.aggregate([
        { $match: { ...filter, type: 'reimbursement', status: 'paid' } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
    ]);
    let pettyCashBalance = 0;
    let totalPettyCashIssued = 0;
    if (req.user.role === 'employee') {
      const u = await User.findById(req.user._id);
      pettyCashBalance = u?.pettyCashBalance || 0;
    } else {
      const totalAllocated = await User.aggregate([
        { $match: { role: 'employee' } },
        { $group: { _id: null, total: { $sum: '$pettyCashAllocated' } } },
      ]);
      totalPettyCashIssued = totalAllocated[0]?.total || 0;
      const totalUsed = pettyCashUsed[0]?.total || 0;
      pettyCashBalance = totalPettyCashIssued - totalUsed;
    }
    res.json({
      pettyCashBalance,
      totalPettyCashIssued,
      pettyCashUsed: pettyCashUsed[0]?.total || 0,
      pendingReimbursement: pendingReimb[0]?.total || 0,
      approvedReimbursement: approvedReimb[0]?.total || 0,
      paidReimbursement: paidReimb[0]?.total || 0,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/monthly', authenticate, requireAdmin, async (req, res) => {
  try {
    const { year } = req.query;
    const y = year ? parseInt(year) : new Date().getFullYear();
    const data = await Expense.aggregate([
      { $match: { date: { $gte: new Date(y, 0, 1), $lte: new Date(y, 11, 31, 23, 59, 59) } } },
      { $group: { _id: { $month: '$date' }, total: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);
    const months = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      total: data.find(d => d._id === i + 1)?.total || 0,
      count: data.find(d => d._id === i + 1)?.count || 0,
    }));
    res.json(months);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/employee-wise', authenticate, requireAdmin, async (req, res) => {
  try {
    const data = await Expense.aggregate([
      { $match: { type: 'reimbursement' } },
      { $group: { _id: '$employeeId', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
      { $unwind: '$user' },
      { $project: { name: '$user.name', total: 1, count: 1 } },
    ]);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/export/excel', authenticate, async (req, res) => {
  try {
    const { startDate, endDate, employeeId, type, status } = req.query;
    const filter = req.user.role === 'admin' ? {} : { employeeId: req.user._id };
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) filter.date.$lte = new Date(endDate + 'T23:59:59.999Z');
    }
    if (req.user.role === 'admin' && employeeId) filter.employeeId = employeeId;
    if (type) filter.type = type;
    if (status) filter.status = status;
    const expenses = await Expense.find(filter)
      .populate('employeeId', 'name username')
      .sort({ date: -1 })
      .lean();
    const rows = expenses.map(e => ({
      Date: new Date(e.date).toLocaleDateString(),
      Employee: e.employeeId?.name || '',
      Type: e.type === 'petty_cash' ? 'Petty Cash' : 'Reimbursement',
      Amount: e.amount,
      Description: e.description || '',
      Status: e.status,
      PaidAt: e.paidAt ? new Date(e.paidAt).toLocaleDateString() : '',
      MarkedPaidBy: e.markedPaidBy === 'admin' ? 'Admin' : e.markedPaidBy === 'employee' ? 'Employee' : '',
      PaidNote: e.paidNote || '',
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, 'Expenses');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Disposition', 'attachment; filename=expenses.xlsx');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/export/pdf', authenticate, requireAdmin, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const filter = {};
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) filter.date.$lte = new Date(endDate + 'T23:59:59.999Z');
    }
    const expenses = await Expense.find(filter)
      .populate('employeeId', 'name username')
      .sort({ date: -1 })
      .limit(500)
      .lean();
    const html = `
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8"><style>
        body{font-family:Inter,sans-serif;padding:20px}
        table{width:100%;border-collapse:collapse}
        th,td{border:1px solid #ddd;padding:8px;text-align:left}
        th{background:#2563EB;color:#fff}
      </style></head>
      <body>
        <h1>Expense Report</h1>
        <p>Generated: ${new Date().toLocaleString()}</p>
        <table>
          <tr><th>Date</th><th>Employee</th><th>Type</th><th>Amount</th><th>Status</th></tr>
          ${expenses.map(e => `<tr><td>${new Date(e.date).toLocaleDateString()}</td><td>${e.employeeId?.name || ''}</td><td>${e.type === 'petty_cash' ? 'Petty Cash' : 'Reimbursement'}</td><td>₹${e.amount}</td><td>${e.status}</td></tr>`).join('')}
        </table>
      </body>
      </html>
    `;
    res.setHeader('Content-Disposition', 'attachment; filename=expenses-report.html');
    res.setHeader('Content-Type', 'text/html');
    res.send(html);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
