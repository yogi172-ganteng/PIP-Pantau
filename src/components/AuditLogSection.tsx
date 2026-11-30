import React from 'react';
import { AuditLog } from '../pip/types';
import { formatDateTimeId } from '../pip/schema';

const ACTOR_ROLE_LABELS: Record<AuditLog['actorRole'], string> = {
  admin: 'Admin PIP',
  wali_kelas: 'Wali Kelas',
};

export function AuditLogSection({ logs }: { logs: AuditLog[] }) {
  return (
    <section aria-labelledby="heading-audit-log" className="bg-white border border-[#E5E2DC] rounded-xl">
      <div className="p-5 border-b border-[#E5E2DC]">
        <h2 id="heading-audit-log" className="text-base font-semibold text-[#16242B]">
          Riwayat Audit Perubahan
        </h2>
      </div>

      {logs.length === 0 ? (
        <div className="py-12 px-6 text-center text-sm text-[#6B7A82]">
          Belum ada riwayat perubahan data yang tercatat.
        </div>
      ) : (
        <ul className="divide-y divide-[#EDEAE4]">
          {logs.map((log) => (
            <li key={log.id} className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-sm font-medium text-[#16242B]">
                  {log.tarunaNama}{' '}
                  <span className="text-xs font-normal text-[#6B7A82]">
                    · {log.kelas} · {log.action}
                  </span>
                </p>
                <p className="text-xs text-[#4A5A63]">{log.summary}</p>
              </div>
              <div className="text-xs text-[#6B7A82] sm:text-right shrink-0">
                <p className="font-medium text-[#16242B]">
                  {log.actorName} ({ACTOR_ROLE_LABELS[log.actorRole]})
                </p>
                <p className="font-mono tabular-nums">{formatDateTimeId(log.createdAt)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
