// src/components/Layout.jsx
// The frame around every dashboard page: sidebar on the left, top bar, content.
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutGrid, FolderKanban, Plus, Tags, Wrench, GraduationCap, Briefcase, Sparkles,
  Award, Mail, Settings, LogOut, Menu, Bell, ExternalLink, User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { Logo } from './ui';

// Every sidebar link lives in this list: easy to add one later
const NAV = [
  { label: 'Overview', items: [
    { to: '/', label: 'Dashboard Overview', icon: LayoutGrid, end: true },
  ]},
  { label: 'Projects', items: [
    { to: '/projects', label: 'All Projects', icon: FolderKanban, end: true },
    { to: '/projects/new', label: 'Add Project', icon: Plus },
    { to: '/categories', label: 'Categories', icon: Tags },
    { to: '/technologies', label: 'Technologies', icon: Wrench },
  ]},
  { label: 'About me', items: [
    { to: '/education', label: 'Education', icon: GraduationCap },
    { to: '/experience', label: 'Experience', icon: Briefcase },
    { to: '/skills', label: 'Skills', icon: Sparkles },
    { to: '/achievements', label: 'Achievements', icon: Award },
  ]},
  { label: 'Inbox', items: [
    { to: '/messages', label: 'Messages', icon: Mail, badge: true },
  ]},
];

export default function Layout() {
  const { admin, user, signOut } = useAuth();
  const [open, setOpen] = useState(false); // mobile menu
  const [unread, setUnread] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();

  // close the mobile menu when we change page
  useEffect(() => setOpen(false), [location.pathname]);

  // number of unread messages (shown next to "Messages")
  useEffect(() => {
    let alive = true;
    supabase
      .from('contact_messages')
      .select('message_id', { count: 'exact', head: true })
      .eq('status', 'unread')
      .then(({ count }) => alive && setUnread(count || 0));
    return () => { alive = false; };
  }, [location.pathname]);

  const name = admin?.full_name || 'Admin';

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-top"><Logo /></div>
        <nav className="nav" aria-label="Main">
          {NAV.map((group) => (
            <div key={group.label} className="nav-group">
              <span className="nav-label">{group.label}</span>
              {group.items.map(({ to, label, icon: Icon, end, badge }) => (
                <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                  <Icon size={18} />
                  <span>{label}</span>
                  {badge && unread > 0 && <b className="nav-badge">{unread}</b>}
                </NavLink>
              ))}
            </div>
          ))}
          <div className="nav-group nav-bottom">
            <NavLink to="/settings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Settings size={18} /><span>Settings</span>
            </NavLink>
            <button className="nav-link" onClick={signOut}>
              <LogOut size={18} /><span>Logout</span>
            </button>
          </div>
        </nav>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}

      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu size={20} />
          </button>
          <div className="topbar-space" />
          <a className="btn btn-ghost btn-sm" href="https://janamashhour.com" target="_blank" rel="noreferrer" title="Open your portfolio website">
            <ExternalLink size={15} /> View site
          </a>
          <button className="icon-btn" onClick={() => navigate('/messages')} aria-label="Messages">
            <Bell size={18} />
            {unread > 0 && <i className="dot" />}
          </button>
          <div className="topbar-user">
            <div className="who">
              <strong>{name}</strong>
              <span>{user?.email}</span>
            </div>
            <div className="avatar"><User size={18} /></div>
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
