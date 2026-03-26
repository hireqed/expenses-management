import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Layout from '../../components/Layout';
import { reports, expenses } from '../../api';

const QUICK_AMOUNTS = [500, 1000, 2000, 5000];

export default function AddExpense() {
  const navigate = useNavigate();
  const location = useLocation();
  const isPettyCashPage = location.pathname === '/add-petty-cash';
  const fileRef = useRef();
  const [balance, setBalance] = useState(0);
  const [type, setType] = useState(isPettyCashPage ? 'petty_cash' : 'reimbursement');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    reports.summary().then((s) => setBalance(s.pettyCashBalance || 0)).catch(console.error);
  }, []);

  useEffect(() => {
    setType(isPettyCashPage ? 'petty_cash' : 'reimbursement');
  }, [isPettyCashPage]);

  const amt = parseFloat(amount) || 0;
  const insufficient = type === 'petty_cash' && amt > balance;

  const handleFileChange = (e) => {
    const selected = Array.from(e.target.files || []);
    setFiles((prev) => [...prev, ...selected].slice(0, 5));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!amount || amt <= 0) return setError('Enter valid amount');
    if (insufficient) return setError('Insufficient petty cash balance');
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('amount', amt);
      formData.append('type', type);
      formData.append('date', date);
      formData.append('description', description);
      files.forEach((f) => formData.append('attachments', f));
      await expenses.create(formData);
      navigate('/');
    } catch (err) {
      setError(err.message || 'Failed to add expense');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout title={isPettyCashPage ? 'Add Petty Cash' : 'Add Expense'} showBack narrow>
      <form onSubmit={handleSubmit} style={styles.form}>
        {error && <div style={styles.error}>{error}</div>}

        <div style={styles.field}>
          <label>Amount (₹)</label>
          <input
            type="number"
            step="0.01"
            min="0"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            style={styles.input}
          />
          <div style={styles.quickBtns}>
            {QUICK_AMOUNTS.map((a) => (
              <button key={a} type="button" onClick={() => setAmount(String(a))} style={styles.quickBtn}>
                ₹{a}
              </button>
            ))}
          </div>
        </div>

        {!isPettyCashPage && (
          <div style={styles.field}>
            <label>Expense Type</label>
            <div style={styles.radioGroup}>
              <label style={styles.radio}>
                <input type="radio" name="type" value="petty_cash" checked={type === 'petty_cash'} onChange={(e) => setType(e.target.value)} />
                Petty Cash
              </label>
              <label style={styles.radio}>
                <input type="radio" name="type" value="reimbursement" checked={type === 'reimbursement'} onChange={(e) => setType(e.target.value)} />
                Reimbursement
              </label>
            </div>
          </div>
        )}
        {type === 'petty_cash' && (
          <div style={styles.field}>
            <div style={styles.balance}>
              Available: ₹{balance.toLocaleString()}
              {insufficient && <span style={styles.warn}> — Insufficient balance</span>}
            </div>
          </div>
        )}

        <div style={styles.field}>
          <label>Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={styles.input} />
        </div>

        <div style={styles.field}>
          <label>Description</label>
          <textarea style={styles.textarea} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Brief description" rows={3} />
        </div>

        <div style={styles.field}>
          <label>Receipt / Attachment</label>
          <input type="file" ref={fileRef} onChange={handleFileChange} accept="image/*,.pdf" multiple style={styles.fileInput} />
          {files.length > 0 && (
            <div style={styles.fileList}>
              {files.map((f, i) => (
                <span key={i} style={styles.fileTag}>
                  {f.name} <button type="button" onClick={() => setFiles((p) => p.filter((_, j) => j !== i))}>×</button>
                </span>
              ))}
            </div>
          )}
        </div>

        <button type="submit" disabled={loading || insufficient} style={styles.submit}>
          {loading ? 'Adding...' : isPettyCashPage ? 'Add Petty Cash' : 'Add Expense'}
        </button>
      </form>
    </Layout>
  );
}

const styles = {
  form: { display: 'flex', flexDirection: 'column', gap: 20 },
  error: { background: '#FEE2E2', color: '#DC2626', padding: 12, borderRadius: 8 },
  field: { display: 'flex', flexDirection: 'column', gap: 8 },
  input: { padding: 14, borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 16 },
  textarea: { padding: 14, borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 16, resize: 'vertical' },
  quickBtns: { display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 },
  quickBtn: { padding: '8px 16px', background: '#f1f5f9', borderRadius: 8, fontSize: 14 },
  radioGroup: { display: 'flex', gap: 16 },
  radio: { display: 'flex', alignItems: 'center', gap: 8 },
  balance: { fontSize: 14, color: '#64748b', marginTop: 4 },
  warn: { color: '#DC2626' },
  fileInput: { fontSize: 14 },
  fileList: { display: 'flex', flexWrap: 'wrap', gap: 8 },
  fileTag: { background: '#f1f5f9', padding: '6px 12px', borderRadius: 8, fontSize: 12, display: 'flex', alignItems: 'center', gap: 16 },
  submit: { padding: 16, background: '#2563EB', color: '#fff', borderRadius: 12, fontWeight: 600, fontSize: 16 },
};
