import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  getAdminNotifications,
  markAdminNotificationRead,
  markAllAdminNotificationsRead,
} from '../../../lib/api-client';

/** Formats date for display. */
function dateLabel(value: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

/** Renders the notifications page. */
export default function NotificationsPage() {
  const queryClient = useQueryClient();
  const notifications = useQuery({
    queryKey: ['admin-notifications'],
    queryFn: getAdminNotifications,
    refetchInterval: 30_000,
    retry: false,
  });
  const markAllRead = useMutation({
    mutationFn: markAllAdminNotificationsRead,
    /** Handles success in page. */
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries(
          { queryKey: ['admin-notifications'] },
        ),
        queryClient.invalidateQueries(
          { queryKey: ['admin-notification-count'] },
        ),
      ]);
    },
  });
  const markRead = useMutation({
    mutationFn: markAdminNotificationRead,
    /** Handles success in page. */
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries(
          { queryKey: ['admin-notifications'] },
        ),
        queryClient.invalidateQueries(
          { queryKey: ['admin-notification-count'] },
        ),
      ]);
    },
  });
  const items = notifications.data?.items ?? [];
  const hasUnread = items.some(
    (notification) => notification.readAt === null,
  );

  return (
    <div className="admin-notifications-page">
      <div
        className="admin-page-heading admin-page-heading-with-action"
      >
        <div>
          <h1>Notifikasi</h1>
          <p>Pembaruan penting tentang laporan yang berada dalam akses Anda.</p>
        </div>
        <button
          className="admin-outline-button"
          type="button"
          disabled={!hasUnread || markAllRead.isPending}
          onClick={() => markAllRead.mutate()}
        >
          {markAllRead.isPending
            ? 'Menyimpan...'
            : 'Tandai semua dibaca'}
        </button>
      </div>
      {notifications.isPending && (
        <p className="admin-muted">Memuat notifikasi...</p>
      )}
      {notifications.isError && (
        <p
          className="admin-error"
          role="alert"
        >
          Notifikasi tidak dapat dimuat. Coba lagi.
        </p>
      )}
      {(markAllRead.isError || markRead.isError) && (
        <p
          className="admin-error"
          role="alert"
        >
          Notifikasi gagal ditandai dibaca. Periksa koneksi lalu coba lagi.
        </p>
      )}
      {items.length > 0 && (
        <section className="admin-notification-list">
          {items.map((notification) => (
            <article
              className={notification.readAt === null
                ? 'is-unread'
                : ''}
              key={notification.id}
            >
              <span
                className={`admin-notification-icon ${
                  notification.readAt === null
                    ? 'is-warning'
                    : 'is-success'
                }`}
                aria-hidden="true"
              >
                {notification.readAt === null ? '!' : '✓'}
              </span>
              <div>
                <strong>{notification.title}</strong>
                <p>{notification.message}</p>
                <time dateTime={notification.createdAt}>
                  {dateLabel(notification.createdAt)}
                </time>
                <a
                  href={notification.href}
                  onClick={(event) => {
                    if (
                      notification.readAt !== null ||
                      event.ctrlKey ||
                      event.metaKey ||
                      event.shiftKey ||
                      event.altKey
                    )
                      return;
                    event.preventDefault();
                    if (markRead.isPending) return;
                    void markRead
                      .mutateAsync(notification.id)
                      .then(
                        () => window.location.assign(
                          notification.href,
                        ),
                      )
                      .catch(() => undefined);
                  }}
                >
                  Buka laporan
                </a>
              </div>
            </article>
          ))}
        </section>
      )}
      {!notifications.isPending && !notifications.isError &&
        items.length === 0 && (
        <p className="admin-empty">Belum ada notifikasi.</p>
      )}
    </div>
  );
}
