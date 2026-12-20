import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { initials } from './format';
import { useAuth, useSettings } from './context';

const links = [
  { to: '/dashboard', label: 'Overview', permission: 'super' },
  { to: '/billing', label: 'Generate bill', permission: 'billing' },
  { to: '/stock', label: 'Stock details', permission: 'stock' },
  { to: '/reports', label: 'Sales details', permission: 'sales' },
  { to: '/change-password', label: 'Change password', permission: 'password' },
  { to: '/products', label: 'Products', permission: 'super' },
  { to: '/settings', label: 'Shop & invoice', permission: 'super' },
  { to: '/admins', label: 'Admin access', permission: 'super' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { settings } = useSettings();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const shopName = settings?.shopName || 'Mobile Shop';
  const visibleLinks = links.filter(link => user?.role === 'superadmin' ? true : link.permission !== 'super' && (user?.permissions || []).includes(link.permission));

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  return (
    <div className="shell">
      <aside className={open ? 'side open' : 'side'}>
        <div className="brand">
          <div className="logo-mark">{initials(shopName)}</div>
          <div>
            <strong>{shopName}</strong>
            <span>{user?.role === 'superadmin' ? 'Owner workspace' : 'Staff workspace'}</span>
          </div>
        </div>
        <nav className="menu">
          {visibleLinks.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end} className={({ isActive }) => (isActive ? 'active' : undefined)}>
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">
          <div>
            <strong>{user?.name || 'Super Admin'}</strong>
            <span>{user?.role === 'superadmin' ? 'Super admin' : 'Admin'}</span>
          </div>
          <button
            className="btn ghost light"
            type="button"
            onClick={() => {
              logout();
              navigate('/login');
            }}
          >
            Sign out
          </button>
        </div>
      </aside>
      {open ? <button className="scrim" type="button" aria-label="Close menu" onClick={() => setOpen(false)} /> : null}
      <div className="main">
        <div className="mobile-bar">
          <button className="btn ghost" type="button" onClick={() => setOpen(true)}>
            Menu
          </button>
          <strong>{shopName}</strong>
        </div>
        <div className="main-body">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
