import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import { reports, expenses } from '../../api';

export default function EmployeeDashboard() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([reports.summary(), expenses.list({ limit: 5 })])
      .then(([s, list]) => { setSummary(s); setRecent(list.slice(0, 5)); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Layout><div style={{ textAlign: 'center', padding: 40 }}>Loading...</div></Layout>;

  return (
    <Layout>
      <div className="cards-grid">
        <div style={{ ...styles.card, background: 'linear-gradient(135deg,#16A34A,#15803d)', color: '#fff' }}>
          <div style={styles.cardLabel}>Petty Cash Balance</div>
          <div style={styles.cardValue}>₹{summary?.pettyCashBalance?.toLocaleString() ?? '0'}</div>
        </div>
        <div style={{ ...styles.card, background: 'linear-gradient(135deg,#F59E0B,#D97706)', color: '#fff' }}>
          <div style={styles.cardLabel}>Pending Reimbursement</div>
          <div style={styles.cardValue}>₹{summary?.pendingReimbursement?.toLocaleString() ?? '0'}</div>
        </div>
        <div style={{ ...styles.card, background: 'linear-gradient(135deg,#2563EB,#1d4ed8)', color: '#fff' }}>
          <div style={styles.cardLabel}>Approved / Paid</div>
          <div style={styles.cardValue}>₹{((summary?.approvedReimbursement || 0) + (summary?.paidReimbursement || 0)).toLocaleString()}</div>
        </div>
      </div>

      <Link to="/add" style={styles.addBtn}>+ Add Expense</Link>

      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>Recent Transactions</h2>
        {recent.length === 0 ? (
          <p style={styles.empty}>No transactions yet</p>
        ) : (
          <div style={styles.list}>
            {recent.map((e) => (
              <div
                key={e._id}
                className="transaction-item"
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/history?open=${e._id}`)}
                onKeyDown={(ev) => ev.key === 'Enter' && navigate(`/history?open=${e._id}`)}
                style={styles.item}
              >
                <div style={styles.itemLeft}>
                  <div style={styles.itemType}>{e.type === 'petty_cash' ? 'Petty Cash' : 'Reimbursement'}</div>
                  <div style={styles.itemDesc}>{e.description || 'No description'}</div>
                  <div style={styles.itemDate}>{new Date(e.date).toLocaleDateString()}</div>
                </div>
                <div style={styles.itemRight}>
                  <div style={styles.itemAmount}>₹{e.amount?.toLocaleString()}</div>
                  <StatusBadge status={e.status} />
                </div>
              </div>
            ))}
          </div>
        )}
        <Link to="/history" style={styles.viewAll}>View all →</Link>
      </div>
    </Layout>
  );
}

const styles = {
  card: { padding: 20, borderRadius: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' },
  cardLabel: { fontSize: 12, opacity: 0.9, marginBottom: 4 },
  cardValue: { fontSize: 24, fontWeight: 700 },
  addBtn: { display: 'block', textAlign: 'center', padding: 16, background: '#2563EB', color: '#fff', borderRadius: 12, fontWeight: 600, marginBottom: 24 },
  section: { padding: 20, background: '#fff', borderRadius: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.04)' },
  sectionTitle: { fontSize: 16, fontWeight: 600, marginBottom: 16 },
  empty: { color: '#64748b', padding: 20, textAlign: 'center' },
  list: { display: 'flex', flexDirection: 'column', gap: 0 },
  item: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid #f1f5f9', textDecoration: 'none', color: 'inherit' },
  itemLeft: {},
  itemType: { fontWeight: 600, fontSize: 14 },
  itemDesc: { fontSize: 12, color: '#64748b', marginTop: 2 },
  itemDate: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  itemRight: { textAlign: 'right' },
  itemAmount: { fontWeight: 600, fontSize: 16 },
  viewAll: { display: 'block', textAlign: 'center', marginTop: 12, color: '#2563EB', fontSize: 14 },
};
