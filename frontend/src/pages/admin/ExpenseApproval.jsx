import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import { expenses } from '../../api';

export default function ExpenseApproval() {
  const [searchParams] = useSearchParams();
  const empFilter = searchParams.get('employee');
  const [list, setList] = useState([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [paidDate, setPaidDate] = useState(new Date().toISOString().slice(0, 10));
  const [paidFile, setPaidFile] = useState(null);
  const [markingPaid, setMarkingPaid] = useState(false);

  useEffect(() => {
    const params = { type: 'reimbursement' };
    if (empFilter) params.employeeId = empFilter;
    if (search?.trim()) params.search = search.trim();
    expenses.list(params).then(setList).catch(console.error).finally(() => setLoading(false));
  }, [empFilter, search]);

  useEffect(() => {
    if (selected) {
      setSelectedDetail(null);
      expenses.get(selected).then(setSelectedDetail).catch(console.error);
    } else {
      setSelectedDetail(null);
    }
  }, [selected]);

  const pending = list.filter((e) => e.status === 'pending');
  const approved = list.filter((e) => e.status === 'approved');
  const paid = list.filter((e) => e.status === 'paid');

  const handleApprove = async (id) => {
    try {
      await expenses.approve(id);
      const params = { type: 'reimbursement' };
      if (empFilter) params.employeeId = empFilter;
      if (search?.trim()) params.search = search.trim();
      setList(await expenses.list(params));
      setSelected(null);
    } catch (e) {
      alert(e.message);
    }
  };

  const handleReject = async (id) => {
    const reason = prompt('Rejection reason (optional)');
    try {
      await expenses.reject(id, reason);
      const params = { type: 'reimbursement' };
      if (empFilter) params.employeeId = empFilter;
      if (search?.trim()) params.search = search.trim();
      setList(await expenses.list(params));
      setSelected(null);
    } catch (e) {
      alert(e.message);
    }
  };

  const handlePaid = async (e, id) => {
    e?.preventDefault?.();
    if (!window.confirm('Are you sure you want to mark this reimbursement as paid?')) return;
    setMarkingPaid(true);
    try {
      const fd = new FormData();
      fd.append('date', paidDate);
      if (paidFile) fd.append('attachment', paidFile);
      await expenses.markPaid(id, fd);
      const params = { type: 'reimbursement' };
      if (empFilter) params.employeeId = empFilter;
      if (search?.trim()) params.search = search.trim();
      setList(await expenses.list(params));
      setSelected(null);
      setPaidFile(null);
    } catch (e) {
      alert(e.message);
    } finally {
      setMarkingPaid(false);
    }
  };

  const item = selected ? list.find((e) => e._id === selected) : null;
  const detail = selectedDetail || item;

  return (
    <Layout title="Expense Approvals">
      <div style={styles.searchBar}>
        <input
          type="text"
          placeholder="Search by description..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={styles.searchInput}
        />
      </div>
      {loading ? (
        <div style={{ textAlign: 'center', padding: 40 }}>Loading...</div>
      ) : (
        <div className="layout-approval">
          <div style={styles.list}>
            <h3 style={styles.sectionTitle}>Pending ({pending.length})</h3>
            {pending.map((e) => (
              <div key={e._id} className="transaction-item" onClick={() => setSelected(e._id)} style={{ ...styles.card, borderLeft: '4px solid #F59E0B' }}>
                <div style={styles.cardName}>{e.employeeId?.name}</div>
                <div style={styles.cardAmount}>₹{e.amount?.toLocaleString()}</div>
                <StatusBadge status={e.status} />
              </div>
            ))}
            <h3 style={styles.sectionTitle}>Approved ({approved.length})</h3>
            {approved.map((e) => (
              <div key={e._id} className="transaction-item" onClick={() => setSelected(e._id)} style={{ ...styles.card, borderLeft: '4px solid #2563EB' }}>
                <div style={styles.cardName}>{e.employeeId?.name}</div>
                <div style={styles.cardAmount}>₹{e.amount?.toLocaleString()}</div>
                <StatusBadge status={e.status} />
              </div>
            ))}
          </div>

          <div style={styles.detail}>
            {detail ? (
              <>
                <div style={styles.receiptArea}>
                  {detail.attachments?.[0] ? (
                    <img src={detail.attachments[0]} alt="Receipt" style={styles.receiptImg} />
                  ) : (
                    <div style={styles.noReceipt}>{selectedDetail ? 'No receipt' : 'Loading...'}</div>
                  )}
                </div>
                <div style={styles.itemInfo}>
                  <div style={styles.itemName}>{detail.employeeId?.name}</div>
                  <div style={styles.itemAmount}>₹{detail.amount?.toLocaleString()}</div>
                  <div style={styles.itemType}>{detail.type === 'petty_cash' ? 'Petty Cash' : 'Reimbursement'}</div>
                  <div style={styles.itemDesc}>{detail.description || 'No description'}</div>
                  {detail.status === 'paid' && (
                    <div style={styles.paidBySection}>
                      <div style={styles.paidByBadge}>
                        {detail.markedPaidBy === 'admin' ? '👤 Admin' : '👤 Employee'}
                      </div>
                      {detail.paidAt && <div style={styles.paidDate}>Paid on: {new Date(detail.paidAt).toLocaleDateString()}</div>}
                      {detail.paidAttachments?.length > 0 && (
                        <div style={styles.attachRow}>
                          Proof: {detail.paidAttachments.map((url, i) => (
                            <a key={i} href={url} target="_blank" rel="noreferrer">View {i + 1}</a>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  <StatusBadge status={detail.status} />
                </div>
                <div style={styles.actions}>
                  {detail.status === 'pending' && (
                    <>
                      <button onClick={() => handleApprove(detail._id)} style={styles.approveBtn}>✓ Approve</button>
                      <button onClick={() => handleReject(detail._id)} style={styles.rejectBtn}>✗ Reject</button>
                    </>
                  )}
                  {detail.status === 'approved' && (
                    <form onSubmit={(e) => handlePaid(e, detail._id)} style={styles.markPaidForm}>
                      <label style={styles.label}>Date paid</label>
                      <input type="date" value={paidDate} onChange={(e) => setPaidDate(e.target.value)} style={styles.input} required />
                      <label style={styles.label}>Screenshot / Proof (optional)</label>
                      <input type="file" accept="image/*,.pdf" onChange={(e) => setPaidFile(e.target.files?.[0])} style={styles.input} />
                      {paidFile && <span style={styles.fileName}>{paidFile.name}</span>}
                      <button type="submit" disabled={markingPaid} style={styles.paidBtn}>{markingPaid ? 'Marking...' : '💰 Mark Paid'}</button>
                    </form>
                  )}
                </div>
              </>
            ) : (
              <div style={styles.placeholder}>Select an expense</div>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}

const styles = {
  layout: { display: 'grid', gridTemplateColumns: '1fr', gap: 20 },
  searchBar: { marginBottom: 16 },
  searchInput: { padding: 12, borderRadius: 8, border: '1px solid #e2e8f0', width: '100%', maxWidth: 320 },
  list: {},
  sectionTitle: { fontSize: 14, color: '#64748b', marginBottom: 12 },
  card: { background: '#fff', padding: 16, borderRadius: 12, marginBottom: 8, cursor: 'pointer', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' },
  cardName: { fontWeight: 600 },
  cardAmount: { fontSize: 18, fontWeight: 700, marginTop: 4 },
  detail: { background: '#fff', padding: 20, borderRadius: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.04)' },
  receiptArea: { marginBottom: 16 },
  receiptImg: { width: '100%', maxHeight: 200, objectFit: 'contain', borderRadius: 8 },
  noReceipt: { height: 120, background: '#f1f5f9', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' },
  itemInfo: { marginBottom: 16 },
  itemName: { fontWeight: 600, fontSize: 18 },
  itemAmount: { fontSize: 24, fontWeight: 700, marginTop: 4 },
  itemType: { fontSize: 12, color: '#64748b', marginTop: 4 },
  itemDesc: { fontSize: 14, marginTop: 8 },
  paidBySection: { marginTop: 12, padding: 12, background: '#eff6ff', borderRadius: 8, borderLeft: '4px solid #2563EB' },
  paidByBadge: { fontWeight: 600, fontSize: 14, color: '#1d4ed8' },
  paidDate: { fontSize: 12, color: '#64748b', marginTop: 4 },
  attachRow: { fontSize: 12, marginTop: 4 },
  markPaidForm: { marginTop: 16 },
  label: { display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4, marginTop: 8 },
  input: { width: '100%', padding: 8, borderRadius: 8, border: '1px solid #e2e8f0', marginBottom: 8 },
  fileName: { display: 'block', fontSize: 12, color: '#64748b', marginBottom: 8 },
  actions: { display: 'flex', gap: 12, flexWrap: 'wrap' },
  approveBtn: { padding: '12px 20px', background: '#16A34A', color: '#fff', borderRadius: 10, fontWeight: 600 },
  rejectBtn: { padding: '12px 20px', background: '#DC2626', color: '#fff', borderRadius: 10, fontWeight: 600 },
  paidBtn: { padding: '12px 20px', background: '#2563EB', color: '#fff', borderRadius: 10, fontWeight: 600 },
  placeholder: { color: '#64748b', textAlign: 'center', padding: 40 },
};
