import { useState, useEffect } from 'react';
import { useSearchParams, useLocation } from 'react-router-dom';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import { expenses, reports } from '../../api';
import { getDateRangeForPreset } from '../../utils/dateRange';

export default function TransactionHistory() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const openId = searchParams.get('open');
  const [list, setList] = useState([]);
  const [detail, setDetail] = useState(null);
  const [filter, setFilter] = useState({ type: '', status: '', search: '' });
  const [dateRangePreset, setDateRangePreset] = useState('this_month');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [downloadLoading, setDownloadLoading] = useState(false);
  const [markPaidDate, setMarkPaidDate] = useState(new Date().toISOString().slice(0, 10));
  const [markPaidNote, setMarkPaidNote] = useState('');
  const [markPaidFile, setMarkPaidFile] = useState(null);
  const [markingPaid, setMarkingPaid] = useState(null);

  useEffect(() => {
    const params = {};
    if (filter.type) params.type = filter.type;
    if (filter.status) params.status = filter.status;
    if (filter.search?.trim()) params.search = filter.search.trim();
    expenses.list(params).then(setList).catch(console.error).finally(() => setLoading(false));
  }, [filter.type, filter.status, filter.search]);

  useEffect(() => {
    if (openId) {
      expenses.get(openId).then(setDetail).catch((err) => {
        console.error(err);
        setDetail(null);
      });
    } else {
      setDetail(null);
    }
  }, [openId, location.key]);

  const getEffectiveDateRange = () => {
    if (dateRangePreset === 'custom') return { start: customStartDate, end: customEndDate };
    return getDateRangeForPreset(dateRangePreset);
  };

  const handleDownload = async () => {
    setDownloadLoading(true);
    try {
      const params = {};
      if (filter.type) params.type = filter.type;
      if (filter.status) params.status = filter.status;
      const { start, end } = getEffectiveDateRange();
      if (start) params.startDate = start;
      if (end) params.endDate = end;
      await reports.downloadExcel(params);
    } catch (e) {
      alert(e?.message || 'Download failed');
    } finally {
      setDownloadLoading(false);
    }
  };

  const handleMarkPaid = async (e, expenseId) => {
    e?.preventDefault?.();
    const id = expenseId || detail?._id;
    if (!id) return;
    if (!window.confirm('Are you sure you want to mark this reimbursement as paid?')) return;
    setMarkingPaid(id);
    try {
      const fd = new FormData();
      fd.append('date', markPaidDate);
      fd.append('note', markPaidNote);
      if (markPaidFile) fd.append('attachment', markPaidFile);
      await expenses.employeeMarkPaid(id, fd);
      setDetail(null);
      setSearchParams({});
      const params = {};
      if (filter.type) params.type = filter.type;
      if (filter.status) params.status = filter.status;
      if (filter.search?.trim()) params.search = filter.search.trim();
      expenses.list(params).then(setList);
    } catch (err) {
      alert(err?.message || 'Failed');
    } finally {
      setMarkingPaid(null);
    }
  };

  return (
    <Layout title="Transaction History" narrow>
      <div style={styles.container}>
      <div style={styles.topBar}>
        <div style={styles.filters}>
        <input
          type="text"
          placeholder="Search by description..."
          value={filter.search}
          onChange={(e) => setFilter((f) => ({ ...f, search: e.target.value }))}
          style={styles.searchInput}
        />
        <select value={filter.type} onChange={(e) => setFilter((f) => ({ ...f, type: e.target.value }))} style={styles.select}>
          <option value="">All Types</option>
          <option value="petty_cash">Petty Cash</option>
          <option value="reimbursement">Reimbursement</option>
        </select>
        <select value={filter.status} onChange={(e) => setFilter((f) => ({ ...f, status: e.target.value }))} style={styles.select}>
          <option value="">All Status</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="paid">Paid</option>
          <option value="rejected">Rejected</option>
        </select>
        </div>
        <div style={styles.downloadSection}>
          <label style={styles.downloadLabel}>Excel date range</label>
          <select value={dateRangePreset} onChange={(e) => setDateRangePreset(e.target.value)} style={styles.select}>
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
          <button onClick={handleDownload} disabled={downloadLoading} style={styles.downloadBtn}>
            {downloadLoading ? 'Downloading...' : '📥 Download Excel'}
          </button>
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 40 }}>Loading...</div>
      ) : (
        <div style={styles.list}>
          {list.map((e) => (
            <div key={e._id} className="transaction-item" style={styles.item}>
              <div style={styles.itemMain} onClick={() => setSearchParams({ open: e._id })}>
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
              {e.type === 'reimbursement' && (e.status === 'pending' || e.status === 'approved') && (
                <button
                  onClick={(ev) => { ev.stopPropagation(); setSearchParams({ open: e._id }); }}
                  style={styles.markPaidInline}
                >
                  ✓ Mark Paid
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {detail && (
        <div style={styles.modal} onClick={() => setSearchParams({})}>
          <div style={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <h3>Expense Details</h3>
            <div style={styles.detailRow}><strong>Amount:</strong> ₹{detail.amount?.toLocaleString()}</div>
            <div style={styles.detailRow}><strong>Type:</strong> {detail.type === 'petty_cash' ? 'Petty Cash' : 'Reimbursement'}</div>
            <div style={styles.detailRow}><strong>Date:</strong> {new Date(detail.date).toLocaleDateString()}</div>
            <div style={styles.detailRow}><strong>Status:</strong> <StatusBadge status={detail.status} /></div>
            {detail.status === 'paid' && (
              <div style={styles.paidBySection}>
                <div style={styles.paidByBadge}>
                  {detail.markedPaidBy === 'admin' ? '👤 Admin' : '👤 Employee (self)'}
                </div>
                {detail.paidAt && <div style={styles.detailRow}><strong>Paid on:</strong> {new Date(detail.paidAt).toLocaleDateString()}</div>}
              </div>
            )}
            {detail.description && <div style={styles.detailRow}><strong>Description:</strong> {detail.description}</div>}
            {detail.attachments?.length > 0 && (
              <div style={styles.detailRow}>
                <strong>Attachments:</strong>
                {detail.attachments.map((url, i) => (
                  <a key={i} href={url} target="_blank" rel="noreferrer" style={styles.attachLink}>View {i + 1}</a>
                ))}
              </div>
            )}
            {detail.paidNote && <div style={styles.detailRow}><strong>Paid note:</strong> {detail.paidNote}</div>}
            {detail.paidAttachments?.length > 0 && (
              <div style={styles.detailRow}>
                <strong>Payment proof:</strong>
                {detail.paidAttachments.map((url, i) => (
                  <a key={i} href={url} target="_blank" rel="noreferrer" style={styles.attachLink}>View {i + 1}</a>
                ))}
              </div>
            )}
            {detail.type === 'reimbursement' && (detail.status === 'pending' || detail.status === 'approved') && (
              <form onSubmit={(ev) => handleMarkPaid(ev, detail._id)} style={styles.markPaidSection}>
                <h4 style={styles.markPaidTitle}>Mark as Paid (I received payment)</h4>
                <label style={styles.label}>Date received</label>
                <input type="date" value={markPaidDate} onChange={(e) => setMarkPaidDate(e.target.value)} style={styles.input} required />
                <label style={styles.label}>Screenshot / Proof (optional)</label>
                <input type="file" accept="image/*,.pdf" onChange={(e) => setMarkPaidFile(e.target.files?.[0])} style={styles.fileInput} />
                {markPaidFile && <span style={styles.fileName}>{markPaidFile.name}</span>}
                <label style={styles.label}>Note (optional)</label>
                <textarea placeholder="e.g. Bank transfer received" value={markPaidNote} onChange={(e) => setMarkPaidNote(e.target.value)} style={styles.textarea} rows={2} />
                <button type="submit" disabled={!!markingPaid} style={styles.markPaidBtn}>
                  {markingPaid ? 'Marking...' : '✓ Mark as Paid'}
                </button>
              </form>
            )}
            <button onClick={() => setSearchParams({})} style={styles.closeBtn}>Close</button>
          </div>
        </div>
      )}
      </div>
    </Layout>
  );
}

const styles = {
  container: { minHeight: 200 },
  topBar: { display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end', marginBottom: 20 },
  filters: { display: 'flex', gap: 12, flex: 1, flexWrap: 'wrap' },
  searchInput: { padding: 10, borderRadius: 8, border: '1px solid #e2e8f0', minWidth: 200, flex: 1 },
  downloadSection: { display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' },
  downloadLabel: { fontSize: 12, fontWeight: 600, color: '#64748b' },
  dateInput: { padding: 10, borderRadius: 8, border: '1px solid #e2e8f0', minWidth: 140 },
  downloadBtn: { padding: '10px 16px', background: '#16A34A', color: '#fff', borderRadius: 8, fontWeight: 600, fontSize: 14 },
  markPaidSection: { marginTop: 16, padding: 16, background: '#f8fafc', borderRadius: 8 },
  markPaidTitle: { fontSize: 14, marginBottom: 12 },
  label: { display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4, marginTop: 8 },
  input: { width: '100%', padding: 10, borderRadius: 8, border: '1px solid #e2e8f0', marginBottom: 4 },
  textarea: { width: '100%', padding: 10, borderRadius: 8, border: '1px solid #e2e8f0', marginBottom: 8, resize: 'vertical' },
  fileInput: { fontSize: 14, marginBottom: 4 },
  fileName: { display: 'block', fontSize: 12, color: '#64748b', marginBottom: 8 },
  markPaidBtn: { padding: '12px 24px', background: '#16A34A', color: '#fff', borderRadius: 8, fontWeight: 600, width: '100%', marginTop: 12 },
  paidBySection: { marginTop: 12, padding: 12, background: '#eff6ff', borderRadius: 8, borderLeft: '4px solid #2563EB' },
  paidByBadge: { fontWeight: 600, fontSize: 14, color: '#1d4ed8' },
  select: { padding: 10, borderRadius: 8, border: '1px solid #e2e8f0', flex: 1 },
  list: { display: 'flex', flexDirection: 'column', gap: 0, background: '#fff', borderRadius: 12, overflow: 'hidden', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' },
  item: { padding: 16, borderBottom: '1px solid #f1f5f9' },
  itemMain: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' },
  markPaidInline: { marginTop: 8, padding: '8px 16px', background: '#16A34A', color: '#fff', borderRadius: 8, fontWeight: 600, fontSize: 13 },
  itemLeft: {},
  itemType: { fontWeight: 600, fontSize: 14 },
  itemDesc: { fontSize: 12, color: '#64748b', marginTop: 2 },
  itemDate: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  itemRight: { textAlign: 'right' },
  itemAmount: { fontWeight: 600, fontSize: 16 },
  modal: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, zIndex: 100 },
  modalContent: { background: '#fff', borderRadius: 16, padding: 24, maxWidth: 400, width: '100%' },
  detailRow: { marginBottom: 12 },
  attachLink: { display: 'inline-block', marginRight: 8, marginTop: 4 },
  closeBtn: { marginTop: 16, padding: '10px 20px', background: '#2563EB', color: '#fff', borderRadius: 8, width: '100%' },
};
