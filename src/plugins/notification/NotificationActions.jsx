import { Mail, MessageCircle } from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext.jsx';
import { Button } from '../../components/ui/Primitives.jsx';
import {
  buildMailtoUrl,
  buildNotificationMessage,
  buildWhatsAppUrl,
} from './notificationLogic.js';

export function NotificationActions({ context }) {
  const task = context?.task;
  const { projects, members, notify } = useWorkspace();

  if (!task) return null;

  const project = projects.find((p) => p.id === task.projectId);
  const assignee = members.find((m) => m.id === task.assigneeId);

  const message = buildNotificationMessage({
    task,
    projectName: project?.name || 'Proyek SELARAS',
    assigneeName: assignee?.name || '-',
  });

  const handleWhatsApp = () => {
    const url = buildWhatsAppUrl(message, assignee?.phone || '');
    try {
      window.open(url, '_blank', 'noopener,noreferrer');
      notify(
        'Membuka WhatsApp dengan ringkasan tugas siap kirim. Jika tab tidak terbuka, gunakan tombol Kirim Email.',
        'info'
      );
    } catch {
      notify('Gagal membuka tab WhatsApp. Gunakan tombol Kirim Email sebagai alternatif.', 'warning');
    }
  };

  const handleEmail = () => {
    const subject = `[SELARAS] ${task.title}`;
    const url = buildMailtoUrl({
      email: assignee?.email || '',
      subject,
      body: message,
    });
    window.location.href = url;
    notify('Membuka aplikasi email dengan ringkasan tugas.', 'info');
  };

  return (
    <>
      <Button size="sm" variant="secondary" onClick={handleWhatsApp}>
        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Kirim WA</span>
      </Button>
      <Button size="sm" variant="secondary" onClick={handleEmail}>
        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Kirim Email</span>
      </Button>
    </>
  );
}
