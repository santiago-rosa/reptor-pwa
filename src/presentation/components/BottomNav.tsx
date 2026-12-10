import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { ProfileMenu } from './ProfileMenu';
import { useT } from '../i18n/useT';

const itemClass = (isActive: boolean) =>
  `flex flex-col items-center justify-center flex-1 py-1 text-xs transition-colors ${
    isActive ? 'text-blue-500 font-medium' : 'text-gray-400 hover:text-gray-300'
  }`;

export function BottomNav() {
  const t = useT();
  const navItems = [
    {
      to: '/routines',
      label: t.nav.routines,
      icon: (
        <svg className="w-5 h-5 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
        </svg>
      ),
    },
    {
      to: '/history',
      label: t.nav.history,
      icon: (
        <svg className="w-5 h-5 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      ),
    },
    {
      to: '/progress',
      label: t.nav.progress,
      icon: (
        <svg className="w-5 h-5 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
        </svg>
      ),
    },
  ];

  const user = useAuthStore((s) => s.user);
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      {/* z-40: below the modal layer (z-50), so a bottom sheet's footer is never hidden behind the nav */}
      <nav className="fixed bottom-0 left-0 right-0 h-16 bg-gray-900 border-t border-gray-800 flex justify-around items-center z-40">
        {navItems.map((item) => (
          <NavLink key={item.to} to={item.to} className={({ isActive }) => itemClass(isActive)}>
            {item.icon}
            <span>{item.label}</span>
          </NavLink>
        ))}
        {user && (
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-haspopup="dialog"
            className={itemClass(menuOpen)}
          >
            <svg className="w-5 h-5 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            <span>{t.nav.profile}</span>
          </button>
        )}
      </nav>
      <ProfileMenu isOpen={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}
