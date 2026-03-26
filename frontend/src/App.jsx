import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/Login';
import EmployeeDashboard from './pages/employee/Dashboard';
import AddExpense from './pages/employee/AddExpense';
import TransactionHistory from './pages/employee/TransactionHistory';
import Profile from './pages/employee/Profile';
import AdminDashboard from './pages/admin/Dashboard';
import EmployeeManagement from './pages/admin/EmployeeManagement';
import ExpenseApproval from './pages/admin/ExpenseApproval';
import Reports from './pages/admin/Reports';

function Protected({ children, adminOnly, employeeOnly }) {
  const { user, loading } = useAuth();
  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}>Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/" replace />;
  if (employeeOnly && user.role !== 'employee') return <Navigate to="/admin" replace />;
  return children;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<Protected employeeOnly><EmployeeDashboard /></Protected>} />
      <Route path="/add" element={<Protected employeeOnly><AddExpense /></Protected>} />
      <Route path="/add-petty-cash" element={<Protected employeeOnly><AddExpense /></Protected>} />
      <Route path="/history" element={<Protected employeeOnly><TransactionHistory /></Protected>} />
      <Route path="/profile" element={<Protected employeeOnly><Profile /></Protected>} />
      <Route path="/admin" element={<Protected adminOnly><AdminDashboard /></Protected>} />
      <Route path="/admin/employees" element={<Protected adminOnly><EmployeeManagement /></Protected>} />
      <Route path="/admin/approvals" element={<Protected adminOnly><ExpenseApproval /></Protected>} />
      <Route path="/admin/reports" element={<Protected adminOnly><Reports /></Protected>} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
