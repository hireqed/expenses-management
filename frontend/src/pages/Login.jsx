import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(username, password);
      navigate(user.role === 'admin' ? '/admin' : '/');
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <h1 style={styles.title}>
          <span style={styles.companyName}>Art of Healing Cancer</span>
          <span style={styles.toolName}>Expense Manager</span>
        </h1>
        <p style={styles.subtitle}>Sign in to continue</p>
        <form onSubmit={handleSubmit} style={styles.form}>
          {error && <div style={styles.error}>{error}</div>}
          <input
            type="text"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            style={styles.input}
            autoComplete="username"
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={styles.input}
            autoComplete="current-password"
          />
          <button type="submit" disabled={loading} style={styles.btn}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, background: 'linear-gradient(135deg,#2563EB22,#16A34A11)' },
  card: { background: '#fff', borderRadius: 16, padding: 32, width: '100%', maxWidth: 360, boxShadow: '0 4px 24px rgba(0,0,0,0.08)' },
  title: { marginBottom: 4, display: 'flex', flexDirection: 'column', gap: 2 },
  companyName: { fontSize: 14, fontWeight: 500, color: '#64748b', letterSpacing: '0.02em' },
  toolName: { fontSize: 24, fontWeight: 700, color: '#2563EB' },
  subtitle: { color: '#64748b', marginBottom: 24 },
  form: { display: 'flex', flexDirection: 'column', gap: 16 },
  error: { background: '#FEE2E2', color: '#DC2626', padding: 12, borderRadius: 8, fontSize: 14 },
  input: { padding: 14, borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 16 },
  btn: { padding: 14, background: '#2563EB', color: '#fff', borderRadius: 10, fontWeight: 600, fontSize: 16 },
};
