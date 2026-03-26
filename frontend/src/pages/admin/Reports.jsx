import { useState, useEffect } from 'react';
import Layout from '../../components/Layout';
import { reports, users } from '../../api';
import { getDateRangeForPreset } from '../../utils/dateRange';

function downloadBlob(url, filename) {
  const token = localStorage.getItem('token');
  fetch(url, { headers: { Authorization: `Bearer ${token}` } })
    .then((r) => r.blob())
    .then((blob) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      a.click();
      URL.revokeObjectURL(a.href);
    })
    .catch((e) => alert(e.message));
}

export default function Reports() {
  const [monthly, setMonthly] = useState([]);
  const [employeeWise, setEmployeeWise] = useState([]);
  const [employeeList, setEmployeeList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ dateRangePreset: 'this_month', startDate: '', endDate: '', employeeId: '' });

  useEffect(() => {
    Promise.all([reports.monthly(), reports.employeeWise(), users.list()])
      .then(([m, e, emp]) => {
        setMonthly(m || []);
        setEmployeeWise(e || []);
        setEmployeeList(emp || []);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const getEffectiveDateRange = () => {
    if (filters.dateRangePreset === 'custom') {
      return { start: filters.startDate, end: filters.endDate };
    }
    return getDateRangeForPreset(filters.dateRangePreset);
  };

  const excelParams = () => {
    const p = new URLSearchParams();
    const { start, end } = getEffectiveDateRange();
    if (start) p.set('startDate', start);
    if (end) p.set('endDate', end);
    if (filters.employeeId) p.set('employeeId', filters.employeeId);
    return p.toString();
  };

  const pdfParams = () => {
    const p = new URLSearchParams();
    const { start, end } = getEffectiveDateRange();
    if (start) p.set('startDate', start);
    if (end) p.set('endDate', end);
    return p.toString();
  };

  return (
    <Layout title="Reports">
      <div style={styles.filters}>
        <div style={styles.dateSection}>
          <label style={styles.filterLabel}>Date range</label>
          <select value={filters.dateRangePreset} onChange={(e) => setFilters((f) => ({ ...f, dateRangePreset: e.target.value }))} style={styles.select}>
            <option value="this_week">This Week</option>
            <option value="last_week">Last Week</option>
            <option value="this_month">This Month</option>
            <option value="last_month">Last Month</option>
            <option value="custom">Custom range</option>
          </select>
          {filters.dateRangePreset === 'custom' && (
            <>
              <input type="date" value={filters.startDate} onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value }))} style={styles.input} placeholder="From" />
              <input type="date" value={filters.endDate} onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value }))} style={styles.input} placeholder="To" />
            </>
          )}
        </div>
        <div style={styles.employeeSection}>
          <label style={styles.filterLabel}>Employee</label>
          <select value={filters.employeeId} onChange={(e) => setFilters((f) => ({ ...f, employeeId: e.target.value }))} style={styles.select}>
            <option value="">All Employees</option>
            {employeeList.map((emp) => (
              <option key={emp._id} value={emp._id}>{emp.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div style={styles.exportBtns}>
        <button onClick={() => downloadBlob(`/api/reports/export/excel?${excelParams()}`, 'expenses.xlsx')} style={styles.exportBtn}>
          Export Excel
        </button>
        <button onClick={() => downloadBlob(`/api/reports/export/pdf?${pdfParams()}`, 'expenses-report.html')} style={styles.exportBtn}>
          Export Report
        </button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 40 }}>Loading...</div>
      ) : (
        <>
          <div style={styles.section}>
            <h3>Employee-wise Spending</h3>
            <div style={styles.table}>
              {employeeWise.map((e) => (
                <div key={e._id} style={styles.row}>
                  <span>{e.name}</span>
                  <span>₹{e.total?.toLocaleString()}</span>
                  <span>{e.count} expenses</span>
                </div>
              ))}
            </div>
          </div>

          <div style={styles.section}>
            <h3>Monthly Summary</h3>
            <div style={styles.monthGrid}>
              {monthly.map((m) => (
                <div key={m.month} style={styles.monthCard}>
                  <span style={styles.monthName}>{['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][m.month - 1]}</span>
                  <span style={styles.monthVal}>₹{m.total?.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </Layout>
  );
}

const styles = {
  filters: { display: 'flex', flexWrap: 'wrap', gap: 20, marginBottom: 20, alignItems: 'flex-end' },
  dateSection: { display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' },
  employeeSection: { display: 'flex', flexDirection: 'column', gap: 4 },
  filterLabel: { fontSize: 12, fontWeight: 600, color: '#64748b', marginBottom: 4 },
  input: { padding: 10, borderRadius: 8, border: '1px solid #e2e8f0', minWidth: 140 },
  select: { padding: 10, borderRadius: 8, border: '1px solid #e2e8f0', minWidth: 150 },
  exportBtns: { display: 'flex', gap: 12, marginBottom: 24 },
  exportBtn: { padding: 12, background: '#16A34A', color: '#fff', borderRadius: 10, fontWeight: 600 },
  section: { background: '#fff', padding: 20, borderRadius: 12, marginBottom: 20, boxShadow: '0 2px 8px rgba(0,0,0,0.04)' },
  table: { display: 'flex', flexDirection: 'column', gap: 8 },
  row: { display: 'flex', justifyContent: 'space-between', padding: 12, background: '#f8fafc', borderRadius: 8 },
  monthGrid: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 },
  monthCard: { padding: 16, background: '#f8fafc', borderRadius: 8, textAlign: 'center' },
  monthName: { display: 'block', fontSize: 12, color: '#64748b' },
  monthVal: { fontSize: 16, fontWeight: 600 },
};
