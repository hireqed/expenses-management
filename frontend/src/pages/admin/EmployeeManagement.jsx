import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../../components/Layout';
import { users, auth } from '../../api';
import { getDateRangeForPreset } from '../../utils/dateRange';

export default function EmployeeManagement() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dateRangePreset, setDateRangePreset] = useState('all');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [showReset, setShowReset] = useState(null);
  const [showAddPetty, setShowAddPetty] = useState(null);
  const [pettyAmount, setPettyAmount] = useState('');
  const [pettyDate, setPettyDate] = useState(new Date().toISOString().slice(0, 10));
  const [pettyFile, setPettyFile] = useState(null);
  const [newUser, setNewUser] = useState({ username: '', password: '', name: '', pettyCashAllocated: '' });
  const [resetPwd, setResetPwd] = useState('');
  const [deactivating, setDeactivating] = useState(null);
  const [error, setError] = useState('');

  const getEffectiveDateRange = () => {
    if (dateRangePreset === 'custom') return { start: customStartDate, end: customEndDate };
    if (dateRangePreset === 'all') return { start: '', end: '' };
    return getDateRangeForPreset(dateRangePreset);
  };

  useEffect(() => {
    const { start, end } = getEffectiveDateRange();
    const params = {};
    if (start) params.startDate = start;
    if (end) params.endDate = end;
    users.list(params).then(setList).catch(console.error).finally(() => setLoading(false));
  }, [dateRangePreset, customStartDate, customEndDate]);

  const handleAdd = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await users.create({
        username: newUser.username,
        password: newUser.password,
        name: newUser.name,
        pettyCashAllocated: parseFloat(newUser.pettyCashAllocated) || 0,
      });
      const { start, end } = getEffectiveDateRange();
      const params = {};
      if (start) params.startDate = start;
      if (end) params.endDate = end;
      setList(await users.list(params));
      setShowAdd(false);
      setNewUser({ username: '', password: '', name: '', pettyCashAllocated: '' });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    if (!showReset || !resetPwd || resetPwd.length < 6) return;
    setError('');
    try {
      await auth.adminResetPassword(showReset, resetPwd);
      setShowReset(null);
      setResetPwd('');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddPettyCash = async (e) => {
    e.preventDefault();
    if (!showAddPetty || !pettyAmount || parseFloat(pettyAmount) <= 0) return;
    setError('');
    try {
      const fd = new FormData();
      fd.append('amount', parseFloat(pettyAmount));
      fd.append('date', pettyDate);
      if (pettyFile) fd.append('attachment', pettyFile);
      await users.addPettyCash(showAddPetty, fd);
      const { start, end } = getEffectiveDateRange();
      const params = {};
      if (start) params.startDate = start;
      if (end) params.endDate = end;
      setList(await users.list(params));
      setShowAddPetty(null);
      setPettyAmount('');
      setPettyFile(null);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeactivate = async (userId, userName, isActive) => {
    const action = isActive ? 'deactivate' : 'activate';
    const msg = isActive
      ? `Are you sure you want to deactivate "${userName}"? They will not be able to log in.`
      : `Are you sure you want to activate "${userName}"?`;
    if (!window.confirm(msg)) return;
    setDeactivating(userId);
    setError('');
    try {
      if (isActive) {
        await users.deactivate(userId);
      } else {
        await users.activate(userId);
      }
      const { start, end } = getEffectiveDateRange();
      const params = {};
      if (start) params.startDate = start;
      if (end) params.endDate = end;
      setList(await users.list(params));
    } catch (err) {
      setError(err.message);
    } finally {
      setDeactivating(null);
    }
  };

  return (
    <Layout title="Employee Management">
      <div style={styles.topBar}>
        <button onClick={() => setShowAdd(true)} style={styles.addBtn}>+ Add Employee</button>
        <div style={styles.dateSection}>
          <label style={styles.filterLabel}>Date range</label>
          <select value={dateRangePreset} onChange={(e) => setDateRangePreset(e.target.value)} style={styles.select}>
            <option value="all">All time</option>
            <option value="this_week">This Week</option>
            <option value="last_week">Last Week</option>
            <option value="this_month">This Month</option>
            <option value="last_month">Last Month</option>
            <option value="custom">Custom range</option>
          </select>
          {dateRangePreset === 'custom' && (
            <>
              <input type="date" value={customStartDate} onChange={(e) => setCustomStartDate(e.target.value)} style={styles.dateInput} />
              <input type="date" value={customEndDate} onChange={(e) => setCustomEndDate(e.target.value)} style={styles.dateInput} />
            </>
          )}
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 40 }}>Loading...</div>
      ) : (
        <div style={styles.tableSection}>
          <h3 style={styles.tableTitle}>Employees</h3>
          <div className="table-wrap" style={styles.table}>
            <div className="table-row" style={styles.headerRow}>
              <div className="col" style={styles.headerCell}>Employee</div>
              <div className="col" style={styles.headerCell}>
                {dateRangePreset === 'all' ? 'Petty Cash Balance' : 'Petty Cash (in range)'}
              </div>
              <div className="col" style={styles.headerCell}>
                {dateRangePreset === 'all' ? 'Pending Reimbursement' : 'Pending (in range)'}
              </div>
              <div className="col" style={styles.headerCell}>
                {dateRangePreset === 'all' ? 'Paid' : 'Paid (in range)'}
              </div>
              <div className="col" style={styles.headerCell}>Actions</div>
            </div>
            {list.map((u) => (
            <div key={u._id} className="table-row">
              <div className="col" style={styles.cell}>
                <div style={styles.name}>
                  {u.name}
                  {u.isActive === false && <span style={styles.inactiveBadge}> (Inactive)</span>}
                </div>
                <div style={styles.username}>{u.username}</div>
              </div>
              <div className="col" style={styles.cell}>₹{u.pettyCashBalance?.toLocaleString() ?? '0'}</div>
              <div className="col" style={styles.cell}>₹{u.pendingReimbursement?.toLocaleString() ?? '0'}</div>
              <div className="col" style={styles.cell}>₹{u.paidReimbursement?.toLocaleString() ?? '0'}</div>
              <div className="col" style={styles.cell}>
                {u.isActive !== false && (
                  <>
                    <button onClick={() => setShowAddPetty(u._id)} style={styles.addPettyBtn}>+ Petty</button>
                    <Link to={`/admin/approvals?employee=${u._id}`} style={styles.link}>View</Link>
                    <button onClick={() => setShowReset(u._id)} style={styles.linkBtn}>Reset</button>
                  </>
                )}
                <button
                  onClick={() => handleDeactivate(u._id, u.name, u.isActive !== false)}
                  disabled={deactivating === u._id}
                  style={u.isActive === false ? styles.activateBtn : styles.deactivateBtn}
                >
                  {deactivating === u._id ? '...' : u.isActive === false ? 'Activate' : 'Deactivate'}
                </button>
              </div>
            </div>
          ))}
          </div>
        </div>
      )}

      {showAdd && (
        <div style={styles.modal} onClick={() => setShowAdd(false)}>
          <div style={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <h3>Add Employee</h3>
            {error && <div style={styles.error}>{error}</div>}
            <form onSubmit={handleAdd}>
              <input placeholder="Username" value={newUser.username} onChange={(e) => setNewUser((u) => ({ ...u, username: e.target.value }))} style={styles.input} required />
              <input type="password" placeholder="Password" value={newUser.password} onChange={(e) => setNewUser((u) => ({ ...u, password: e.target.value }))} style={styles.input} required minLength={6} />
              <input placeholder="Name" value={newUser.name} onChange={(e) => setNewUser((u) => ({ ...u, name: e.target.value }))} style={styles.input} required />
              <input type="number" placeholder="Petty Cash Allocated" value={newUser.pettyCashAllocated} onChange={(e) => setNewUser((u) => ({ ...u, pettyCashAllocated: e.target.value }))} style={styles.input} />
              <div style={styles.modalBtns}>
                <button type="button" onClick={() => setShowAdd(false)}>Cancel</button>
                <button type="submit">Add</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAddPetty && (
        <div style={styles.modal} onClick={() => setShowAddPetty(null)}>
          <div style={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <h3>Add Petty Cash</h3>
            <p style={styles.hint}>Add to {list.find((u) => u._id === showAddPetty)?.name}'s balance</p>
            {error && <div style={styles.error}>{error}</div>}
            <form onSubmit={handleAddPettyCash}>
              <input type="number" step="0.01" min="0" placeholder="Amount (₹)" value={pettyAmount} onChange={(e) => setPettyAmount(e.target.value)} style={styles.input} required />
              <input type="date" value={pettyDate} onChange={(e) => setPettyDate(e.target.value)} style={styles.input} required />
              <input type="file" accept="image/*,.pdf" onChange={(e) => setPettyFile(e.target.files?.[0])} style={styles.input} />
              {pettyFile && <span style={styles.fileName}>{pettyFile.name}</span>}
              <div style={styles.modalBtns}>
                <button type="button" onClick={() => setShowAddPetty(null)}>Cancel</button>
                <button type="submit">Add</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showReset && (
        <div style={styles.modal} onClick={() => setShowReset(null)}>
          <div style={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <h3>Reset Password</h3>
            {error && <div style={styles.error}>{error}</div>}
            <form onSubmit={handleReset}>
              <input type="password" placeholder="New password (min 6)" value={resetPwd} onChange={(e) => setResetPwd(e.target.value)} style={styles.input} required minLength={6} />
              <div style={styles.modalBtns}>
                <button type="button" onClick={() => setShowReset(null)}>Cancel</button>
                <button type="submit">Reset</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}

const styles = {
  topBar: { display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-end', marginBottom: 20 },
  addBtn: { padding: 14, background: '#2563EB', color: '#fff', borderRadius: 10, fontWeight: 600, flex: 1, minWidth: 120 },
  dateSection: { display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' },
  filterLabel: { fontSize: 12, fontWeight: 600, color: '#64748b' },
  select: { padding: 10, borderRadius: 8, border: '1px solid #e2e8f0', minWidth: 140 },
  dateInput: { padding: 10, borderRadius: 8, border: '1px solid #e2e8f0', minWidth: 140 },
  tableSection: { background: '#fff', borderRadius: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.04)', overflow: 'hidden' },
  tableTitle: { padding: '16px 20px', margin: 0, fontSize: 16, fontWeight: 600, borderBottom: '1px solid #f1f5f9' },
  table: {},
  headerRow: { background: '#f8fafc', fontWeight: 600, fontSize: 12, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' },
  headerCell: { flex: 1, fontSize: 12 },
  cell: { flex: 1, fontSize: 14 },
  name: { fontWeight: 600 },
  username: { fontSize: 12, color: '#64748b' },
  addPettyBtn: { marginRight: 8, background: '#16A34A', color: '#fff', padding: '4px 10px', borderRadius: 6, fontSize: 12 },
  link: { marginRight: 12, color: '#2563EB' },
  hint: { fontSize: 12, color: '#64748b', marginBottom: 12 },
  fileName: { fontSize: 12, color: '#64748b', display: 'block', marginBottom: 8 },
  linkBtn: { background: 'none', color: '#DC2626', fontSize: 14 },
  inactiveBadge: { color: '#94a3b8', fontWeight: 500, fontSize: 12 },
  deactivateBtn: { marginLeft: 8, background: 'none', color: '#DC2626', fontSize: 14 },
  activateBtn: { marginLeft: 8, background: 'none', color: '#16A34A', fontSize: 14 },
  modal: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, zIndex: 100 },
  modalContent: { background: '#fff', borderRadius: 16, padding: 24, maxWidth: 400, width: '100%' },
  error: { background: '#FEE2E2', color: '#DC2626', padding: 12, borderRadius: 8, marginBottom: 12 },
  input: { width: '100%', padding: 12, borderRadius: 8, border: '1px solid #e2e8f0', marginBottom: 12 },
  modalBtns: { display: 'flex', gap: 12, marginTop: 16 },
};
