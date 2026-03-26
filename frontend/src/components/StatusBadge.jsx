export default function StatusBadge({ status }) {
  const colors = {
    pending: { bg: '#FEF3C7', color: '#F59E0B' },
    approved: { bg: '#DBEAFE', color: '#2563EB' },
    paid: { bg: '#D1FAE5', color: '#16A34A' },
    rejected: { bg: '#FEE2E2', color: '#DC2626' },
  };
  const s = colors[status] || colors.pending;
  return (
    <span style={{ ...styles.badge, background: s.bg, color: s.color }}>
      {status?.charAt(0).toUpperCase() + status?.slice(1)}
    </span>
  );
}

const styles = {
  badge: { padding: '4px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600 },
};
