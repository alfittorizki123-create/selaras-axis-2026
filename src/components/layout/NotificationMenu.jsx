import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  CheckCheck,
  Clock,
  Inbox,
  UserCheck,
} from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext.jsx';
import { buildUserNotifications } from '../../utils/notifications.js';
import { playSfx } from '../../utils/soundFx.js';

function NotificationItemButton({ item, onSelect }) {
  const badgeColor =
    item.tone === 'blocker'
      ? 'text-amber-700 dark:text-amber-300'
      : item.tone === 'overdue'
        ? 'text-[#BE123C] dark:text-rose-400'
        : item.tone === 'soon'
          ? 'text-amber-700 dark:text-amber-400'
          : item.tone === 'assigned'
            ? 'text-sky-700 dark:text-sky-300'
            : 'text-neutral-500 dark:text-neutral-400';

  const Icon =
    item.tone === 'blocker'
      ? AlertTriangle
      : item.tone === 'overdue'
        ? CalendarClock
        : item.tone === 'soon'
          ? Clock
          : item.tone === 'assigned'
            ? UserCheck
            : Bell;

  const iconColor =
    item.tone === 'blocker'
      ? 'text-amber-600 dark:text-amber-400'
      : item.tone === 'overdue'
        ? 'text-[#BE123C] dark:text-rose-400'
        : item.tone === 'soon'
          ? 'text-amber-600 dark:text-amber-400'
          : item.tone === 'assigned'
            ? 'text-sky-600 dark:text-sky-400'
            : 'text-neutral-500 dark:text-neutral-400';

  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      className={`flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2.5 text-left transition cursor-pointer ${
        item.read
          ? 'opacity-75 hover:bg-[#F4F4F4]/70 dark:hover:bg-[#242422]'
          : 'bg-[#F6F7ED]/90 hover:bg-[#ECEEE0] dark:bg-[#242420] dark:hover:bg-[#2E2E29]'
      }`}
    >
      <span className="mt-0.5 shrink-0">
        <Icon className={`h-4 w-4 ${iconColor}`} aria-hidden="true" />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className={`text-[10px] font-semibold uppercase tracking-wide ${badgeColor}`}>
            {item.badge}
          </span>
          {!item.read && (
            <span
              className="h-2 w-2 shrink-0 rounded-full bg-[#1F1F1F] dark:bg-[#F6F7ED]"
              aria-label="Belum dibaca"
            />
          )}
        </div>
        <p className="mt-0.5 line-clamp-2 [overflow-wrap:anywhere] text-xs font-medium leading-snug text-[#1F1F1F] dark:text-[#F6F7ED]">
          {item.title}
        </p>
        <p className="mt-0.5 truncate text-[11px] tabular-nums text-neutral-600 dark:text-neutral-400">
          {item.meta}
        </p>
      </div>
    </button>
  );
}

export function NotificationMenu({ onNavigate }) {
  const {
    activeUser,
    tasks,
    projects,
    activities,
    readNotifKeysByUser,
    openTaskDetail,
    markNotificationRead,
    markAllNotificationsRead,
  } = useWorkspace();

  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc, true);
    };
  }, [open]);

  const { personal, team, all } = useMemo(
    () =>
      buildUserNotifications({
        activeUser,
        tasks,
        projects,
        activities,
        readNotifKeysByUser,
      }),
    [activeUser, tasks, projects, activities, readNotifKeysByUser]
  );

  const unreadKeys = useMemo(
    () => all.filter((item) => !item.read).map((item) => item.key),
    [all]
  );

  const handleSelectItem = (item) => {
    markNotificationRead(item.key);
    setOpen(false);
    if (item.taskId) {
      openTaskDetail(item.taskId);
    } else if (onNavigate) {
      onNavigate('aktivitas', { tab: 'linimasa' });
    }
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          setOpen((prev) => {
            const next = !prev;
            if (next) playSfx('tick');
            return next;
          });
        }}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={
          unreadKeys.length > 0
            ? `Buka notifikasi (${unreadKeys.length} belum dibaca)`
            : 'Buka notifikasi'
        }
        title="Pengingat & Notifikasi"
        className="relative inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-neutral-200/90 bg-white text-neutral-600 transition hover:bg-[#F4F4F4] hover:text-[#1F1F1F] dark:border-neutral-800 dark:bg-[#191918] dark:text-neutral-300 dark:hover:bg-[#242422] cursor-pointer"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadKeys.length > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#BE123C] px-1 text-[10px] font-bold tabular-nums text-white dark:bg-rose-600">
            {unreadKeys.length > 9 ? '9+' : unreadKeys.length}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Daftar pengingat dan notifikasi"
          data-overlay-open="true"
          className="popover-enter fixed inset-x-3 top-[70px] z-40 flex max-h-[calc(100dvh-5.5rem)] flex-col rounded-2xl border border-neutral-200 bg-white p-3 shadow-xl sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-96 dark:border-neutral-800 dark:bg-[#191918]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-neutral-200/80 pb-2.5 dark:border-neutral-800">
            <div>
              <p className="text-xs font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                Pengingat {activeUser?.name?.split(' ')[0] || 'Anda'}
              </p>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {unreadKeys.length > 0
                  ? `${unreadKeys.length} pengingat belum dibaca`
                  : 'Semua pengingat sudah dibaca'}
              </p>
            </div>

            {unreadKeys.length > 0 && (
              <button
                type="button"
                onClick={() => markAllNotificationsRead(unreadKeys)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[#1F1F1F] hover:bg-[#F4F4F4] dark:text-[#F6F7ED] dark:hover:bg-[#242422] cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tandai dibaca</span>
              </button>
            )}
          </div>

          <div className="mt-2 max-h-96 space-y-3 overflow-y-auto">
            {all.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Inbox className="h-7 w-7 text-neutral-400" aria-hidden="true" />
                <p className="mt-2 text-xs font-medium text-neutral-700 dark:text-neutral-200">
                  Belum ada pengingat
                </p>
                <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                  Tenggat dekat, penugasan baru, dan laporan hambatan akan muncul di sini.
                </p>
              </div>
            ) : (
              <>
                {personal.length > 0 && (
                  <div className="space-y-1">
                    <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                      Untuk Anda ({personal.length})
                    </p>
                    {personal.map((item) => (
                      <NotificationItemButton
                        key={item.key}
                        item={item}
                        onSelect={handleSelectItem}
                      />
                    ))}
                  </div>
                )}

                {team.length > 0 && (
                  <div className="space-y-1">
                    <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                      Aktivitas Tim ({team.length})
                    </p>
                    {team.map((item) => (
                      <NotificationItemButton
                        key={item.key}
                        item={item}
                        onSelect={handleSelectItem}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
