import { Fragment, Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BadgeCheck,
  Users,
  CircleHelp,
  ClipboardList,
  LayoutDashboard,
  LayoutTemplate,
  Megaphone,
  Menu,
  X,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Sun,
} from 'lucide-react';

import AdminSignOutButton from '../components/AdminSignOutButton';
import CommandPalette from '../components/CommandPalette';
import { formatCurrentTime } from '../lib/adminTime';
import { useHeaderClocks } from '../lib/headerClocks';

const COLLAPSE_KEY = 'interview-sidebar-collapsed';

/*
 * The page title lives in the header rather than in each page, so it sits
 * beside the clocks and stays put while the page scrolls.
 */
function pageTitle(pathname) {
  if (pathname.startsWith('/admin/settings')) return 'Settings';
  if (pathname.startsWith('/admin/help')) return 'Help';
  if (pathname.startsWith('/admin/announcements')) return 'Announcements';
  if (pathname.startsWith('/admin/visual-board')) return 'Visual Board';
  if (pathname.startsWith('/admin/hired')) return 'Hired';
  if (pathname.startsWith('/admin/staff')) return 'Staff';
  if (pathname.startsWith('/admin/records')) return 'Interviews';
  if (pathname.startsWith('/admin/history')) return 'Interviews';
  return 'Dashboard';
}

export default function AdminProtectedLayout() {
  // nested routes render through <Outlet /> where `children` used to go
  const { pathname } = useLocation();
  const [currentTime, setCurrentTime] = useState(null);
  const [lightMode, setLightMode] = useState(false);
  const clocks = useHeaderClocks();

  // the mobile drawer; separate from the desktop collapse below
  const [sidebarOpen, setSidebarOpen] = useState(false);

  /*
   * Collapsing the sidebar to an icon rail is a deliberate choice, so it is
   * remembered - read during the first render to avoid the sidebar flashing
   * open before the stored preference is applied.
   */
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(COLLAPSE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  function toggleCollapsed() {
    setCollapsed((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(COLLAPSE_KEY, String(next));
      } catch {
        /* a browser refusing storage should not break the toggle */
      }
      return next;
    });
  }

  useEffect(() => {
    const updateCurrentTime = () => setCurrentTime(new Date());

    updateCurrentTime();
    const intervalId = window.setInterval(updateCurrentTime, 1000);

    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    const loadTheme = () => {
      const storedSettings = window.localStorage.getItem('interview-board-settings');

      if (!storedSettings) return;

      try {
        const settings = JSON.parse(storedSettings);
        setLightMode(settings.lightMode === true);
      } catch {
        window.localStorage.removeItem('interview-board-settings');
      }
    };

    loadTheme();
    window.addEventListener('interview-board-settings-updated', loadTheme);

    return () => window.removeEventListener('interview-board-settings-updated', loadTheme);
  }, []);

  function applyTheme(nextLightMode) {
    if (nextLightMode === lightMode) return;

    setLightMode(nextLightMode);

    const storedSettings = window.localStorage.getItem('interview-board-settings');
    let settings = {};

    try {
      settings = storedSettings ? JSON.parse(storedSettings) : {};
    } catch {
      settings = {};
    }

    window.localStorage.setItem(
      'interview-board-settings',
      JSON.stringify({ ...settings, lightMode: nextLightMode })
    );
    window.dispatchEvent(new Event('interview-board-settings-updated'));
  }

  const layoutClasses = [
    'admin-layout',
    lightMode ? 'light-mode' : '',
    collapsed ? 'sidebar-collapsed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={layoutClasses}>

      {/* =========================================
          SIDEBAR
      ========================================= */}

      <aside className={`sidebar ${sidebarOpen ? 'mobile-open' : ''}`}>

        <div className="logo-area">
          <img
            className="logo-icon"
            src="/visual/logo.png"
            alt=""
          />
          <div className="logo-text" role="img" aria-label="Hyacinth" />
        </div>

        <div className="sidebar-section">

          <NavLink
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            to="/admin"
            end
            onClick={() => setSidebarOpen(false)}
            title={collapsed ? 'Dashboard' : undefined}
          >
            <LayoutDashboard size={19} strokeWidth={2.1} />
            <span>Dashboard</span>
          </NavLink>

          <NavLink
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            to="/admin/records"
            onClick={() => setSidebarOpen(false)}
            title={collapsed ? 'Interviews' : undefined}
          >
            <ClipboardList size={19} strokeWidth={2.1} />
            <span>Interviews</span>
          </NavLink>

          <NavLink
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            to="/admin/hired"
            onClick={() => setSidebarOpen(false)}
            title={collapsed ? 'Hired' : undefined}
          >
            <BadgeCheck size={19} strokeWidth={2.1} />
            <span>Hired</span>
          </NavLink>

          <NavLink
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            to="/admin/staff"
            onClick={() => setSidebarOpen(false)}
            title={collapsed ? 'Staff' : undefined}
          >
            <Users size={19} strokeWidth={2.1} />
            <span>Staff</span>
          </NavLink>

          <NavLink
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            to="/admin/announcements"
            onClick={() => setSidebarOpen(false)}
            title={collapsed ? 'Announcements' : undefined}
          >
            <Megaphone size={19} strokeWidth={2.1} />
            <span>Announcements</span>
          </NavLink>

          <NavLink
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            to="/admin/visual-board"
            onClick={() => setSidebarOpen(false)}
            title={collapsed ? 'Visual Board' : undefined}
          >
            <LayoutTemplate size={19} strokeWidth={2.1} />
            <span>Visual Board</span>
          </NavLink>

          <NavLink
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            to="/admin/settings"
            onClick={() => setSidebarOpen(false)}
            title={collapsed ? 'Settings' : undefined}
          >
            <Settings size={19} strokeWidth={2.1} />
            <span>Settings</span>
          </NavLink>

          <NavLink
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            to="/admin/help"
            onClick={() => setSidebarOpen(false)}
            title={collapsed ? 'Help' : undefined}
          >
            <CircleHelp size={19} strokeWidth={2.1} />
            <span>Help</span>
          </NavLink>
        </div>

        <div className="sidebar-account">

          <button
            type="button"
            className="sidebar-link sidebar-theme-toggle"
            onClick={() => applyTheme(!lightMode)}
            aria-label={lightMode ? 'Switch to dark mode' : 'Switch to light mode'}
            title={lightMode ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            {lightMode ? (
              <Sun size={19} strokeWidth={2.1} />
            ) : (
              <Moon size={19} strokeWidth={2.1} />
            )}
            <span>{lightMode ? 'Light mode' : 'Dark mode'}</span>
          </button>

          <span className="sidebar-separator" aria-hidden="true" />

          <button
            type="button"
            className="sidebar-link sidebar-collapse-toggle"
            onClick={toggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-pressed={collapsed}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen size={19} strokeWidth={2.1} />
            ) : (
              <PanelLeftClose size={19} strokeWidth={2.1} />
            )}
            <span>{collapsed ? 'Expand' : 'Collapse'}</span>
          </button>

          <AdminSignOutButton />
        </div>

      </aside>

      {/* =========================================
          CONTENT
      ========================================= */}

      <main className="dashboard-content">

        {sidebarOpen && (
          <button
            type="button"
            className="sidebar-backdrop"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          />
        )}

        {/* =========================================
            HEADER (sticky)
        ========================================= */}

        <header className="admin-header">

          <div className="admin-header-left">

            <button
              type="button"
              className="mobile-menu-button"
              onClick={() => setSidebarOpen((current) => !current)}
              aria-label={sidebarOpen ? 'Close navigation' : 'Open navigation'}
              aria-expanded={sidebarOpen}
            >
              {sidebarOpen ? <X size={19} /> : <Menu size={19} />}
            </button>

            <h1 className="header-title">{pageTitle(pathname)}</h1>

          </div>

          <div className="admin-header-right">

            <button
              type="button"
              className="command-palette-trigger"
              onClick={() => window.dispatchEvent(new Event('open-command-palette'))}
              aria-label="Search (Ctrl+K)"
            >
              <Search size={13} aria-hidden="true" />
              <span>Search</span>
              <kbd>Ctrl K</kbd>
            </button>

            <div className="timezone-clocks" aria-label="Current time">
              {clocks.map((clock, i) => (
                <Fragment key={i}>
                  {i > 0 && <span className="timezone-divider" aria-hidden="true" />}
                  <div className="timezone-clock">
                    <span className="timezone-label">{clock.label}</span>
                    <span className="timezone-value">
                      {currentTime ? formatCurrentTime(currentTime, clock.timeZone) : '--'}
                    </span>
                  </div>
                </Fragment>
              ))}
            </div>

          </div>

        </header>

        <Suspense fallback={null}><Outlet /></Suspense>

        <CommandPalette lightMode={lightMode} onToggleTheme={() => applyTheme(!lightMode)} />

      </main>
    </div>
  );
}
