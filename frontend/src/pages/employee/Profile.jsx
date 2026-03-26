import { useState } from 'react';
import Layout from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { auth, users } from '../../api';

export default function Profile() {
  const { user, refreshUser } = useAuth();
  const [addAmount, setAddAmount] = useState('');
  const [addDate, setAddDate] = useState(new Date().toISOString().slice(0, 10));
  const [addFile, setAddFile] = useState(null);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const handleAddPettyCash = async (e) => {
    e.preventDefault();
    setErr('');
    const amt = parseFloat(addAmount);
    if (!amt || amt <= 0) return setErr('Enter valid amount');
    try {
      const fd = new FormData();
      fd.append('amount', amt);
      fd.append('date', addDate);
      if (addFile) fd.append('attachment', addFile);
      await users.addPettyCash(user._id, fd);
      setMsg('Petty cash added successfully');
      setAddAmount('');
      setAddFile(null);
      await refreshUser();
    } catch (e) {
      setErr(e.message);
    }
  };

  const handleResetPwd = async (e) => {
    e.preventDefault();
    setErr('');
    if (!currentPwd || !newPwd || newPwd.length < 6) return setErr('Current password required, new password min 6 chars');
    try {
      await auth.resetPassword(currentPwd, newPwd);
      setMsg('Password updated');
      setCurrentPwd('');
      setNewPwd('');
    } catch (e) {
      setErr(e.message);
    }
  };

  return (
    <Layout title="My Profile" narrow>
      <div style={styles.section}>
        <h3 style={styles.subtitle}>Profile</h3>
        <div style={styles.row}><strong>Name:</strong> {user?.name}</div>
        <div style={styles.row}><strong>Username:</strong> {user?.username}</div>
        <div style={styles.row}><strong>Petty Cash Balance:</strong> ₹{user?.pettyCashBalance?.toLocaleString() ?? '0'}</div>
      </div>

      <div style={styles.section}>
        <h3 style={styles.subtitle}>Add Petty Cash</h3>
        <p style={styles.hint}>Add to your petty cash balance (e.g. when you receive cash)</p>
        <form onSubmit={handleAddPettyCash} style={styles.form}>
          <input type="number" step="0.01" min="0" placeholder="Amount (₹)" value={addAmount} onChange={(e) => setAddAmount(e.target.value)} style={styles.input} required />
          <input type="date" value={addDate} onChange={(e) => setAddDate(e.target.value)} style={styles.input} required />
          <input type="file" accept="image/*,.pdf" onChange={(e) => setAddFile(e.target.files?.[0])} style={styles.fileInput} />
          {addFile && <span style={styles.fileName}>{addFile.name}</span>}
          <button type="submit" style={styles.btn}>Add</button>
        </form>
      </div>

      <div style={styles.section}>
        <h3 style={styles.subtitle}>Reset Password</h3>
        <form onSubmit={handleResetPwd} style={styles.form}>
          <input type="password" placeholder="Current password" value={currentPwd} onChange={(e) => setCurrentPwd(e.target.value)} style={styles.input} />
          <input type="password" placeholder="New password (min 6)" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} style={styles.input} />
          <button type="submit" style={styles.btn}>Update Password</button>
        </form>
      </div>

      {msg && <div style={styles.msg}>{msg}</div>}
      {err && <div style={styles.err}>{err}</div>}
    </Layout>
  );
}

const styles = {
  section: { background: '#fff', padding: 20, borderRadius: 12, marginBottom: 20, boxShadow: '0 2px 8px rgba(0,0,0,0.04)' },
  subtitle: { fontSize: 16, marginBottom: 12 },
  row: { marginBottom: 8 },
  hint: { fontSize: 12, color: '#64748b', marginBottom: 12 },
  form: { display: 'flex', flexDirection: 'column', gap: 12 },
  input: { padding: 12, borderRadius: 8, border: '1px solid #e2e8f0' },
  fileInput: { fontSize: 14 },
  fileName: { fontSize: 12, color: '#64748b' },
  btn: { padding: 12, background: '#2563EB', color: '#fff', borderRadius: 8, fontWeight: 600 },
  msg: { background: '#D1FAE5', color: '#16A34A', padding: 12, borderRadius: 8, marginTop: 12 },
  err: { background: '#FEE2E2', color: '#DC2626', padding: 12, borderRadius: 8, marginTop: 12 },
};
