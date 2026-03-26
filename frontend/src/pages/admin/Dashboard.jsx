import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../../components/Layout';
import { reports, users } from '../../api';

export default function AdminDashboard() {
  const [summary, setSummary] = useState(null);
  const [employeeCount, setEmployeeCount] = useState(0);
  const [monthly, setMonthly] = useState([]);

  useEffect(() => {
    Promise.all([
      reports.summary(),
      users.list().then((u) => setEmployeeCount(u.length)),
      reports.monthly(),
    ]).then(([s, , m]) => {
      setSummary(s);
      setMonthly(m || []);
    }).catch(console.error);
  }, []);

  return (
    <Layout title="Admin Dashboard">
      <div className="cards-grid">
        <div style={styles.card}>
          <div style={styles.cardLabel}>Total Employees</div>
          <div style={styles.cardValue}>{employeeCount}</div>
        </div>
        <div style={{ ...styles.card, borderLeft: '4px solid #16A34A' }}>
          <div style={styles.cardLabel}>Total Petty Cash Issued</div>
          <div style={styles.cardValue}>₹{summary?.totalPettyCashIssued?.toLocaleString() ?? summary?.pettyCashUsed?.toLocaleString() ?? '0'}</div>
        </div>
        <div style={{ ...styles.card, borderLeft: '4px solid #F59E0B' }}>
          <div style={styles.cardLabel}>Pending Reimbursement</div>
          <div style={styles.cardValue}>₹{summary?.pendingReimbursement?.toLocaleString() ?? '0'}</div>
        </div>
        <div style={{ ...styles.card, borderLeft: '4px solid #2563EB' }}>
          <div style={styles.cardLabel}>Total Paid</div>
          <div style={styles.cardValue}>₹{summary?.paidReimbursement?.toLocaleString() ?? '0'}</div>
        </div>
      </div>

      <div style={styles.chart}>
        <h3 style={styles.chartTitle}>Monthly Expenses</h3>
        <div style={styles.bars}>
          {monthly.map((m) => {
            const maxTotal = Math.max(...monthly.map((x) => x.total), 1);
            const barHeightPx = maxTotal > 0 ? Math.max(4, (m.total / maxTotal) * 100) : 0;
            return (
              <div key={m.month} style={styles.barWrap}>
                <div style={styles.barTrack}>
                  <div style={{ ...styles.bar, height: `${barHeightPx}px` }} />
                </div>
                <span style={styles.barLabel}>{['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][m.month - 1]}</span>
                <span style={styles.barVal}>₹{(m.total / 1000).toFixed(0)}k</span>
              </div>
            );
          })}
        </div>
      </div>

      <div style={styles.actions}>
        <Link to="/admin/employees" style={styles.actionBtn}>Manage Employees</Link>
        <Link to="/admin/approvals" style={styles.actionBtn}>Manage Approvals</Link>
        <Link to="/admin/reports" style={styles.actionBtn}>Reports</Link>
      </div>
    </Layout>
  );
}

const styles = {
  cards: { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12, marginBottom: 24 },
  card: { background: '#fff', padding: 20, borderRadius: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.04)' },
  cardLabel: { fontSize: 12, color: '#64748b', marginBottom: 4 },
  cardValue: { fontSize: 20, fontWeight: 700 },
  chart: { background: '#fff', padding: 20, borderRadius: 12, marginBottom: 24, boxShadow: '0 2px 8px rgba(0,0,0,0.04)' },
  chartTitle: { fontSize: 16, marginBottom: 16 },
  bars: { display: 'flex', gap: 8, alignItems: 'flex-end', height: 140 },
  barWrap: { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 0 },
  barTrack: { width: '100%', maxWidth: 28, height: 100, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' },
  bar: { width: '100%', maxWidth: 24, background: '#2563EB', borderRadius: 4, minHeight: 4 },
  barLabel: { fontSize: 10, marginTop: 6 },
  barVal: { fontSize: 9, color: '#64748b', marginTop: 2 },
  actions: { display: 'flex', flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  actionBtn: { padding: 16, background: '#2563EB', color: '#fff', borderRadius: 12, textAlign: 'center', fontWeight: 600 },
};
