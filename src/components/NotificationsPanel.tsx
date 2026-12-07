/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { 
  Bell, 
  CheckCircle, 
  AlertTriangle, 
  Info, 
  X,
  FileCheck,
  ShieldCheck
} from "lucide-react";
import { Notification, AuditLog } from "../types";

interface NotificationsPanelProps {
  notifications: Notification[];
  auditLogs: AuditLog[];
  onMarkAsRead: (notificationId: string) => void;
  onClose: () => void;
}

export default function NotificationsPanel({
  notifications,
  auditLogs,
  onMarkAsRead,
  onClose
}: NotificationsPanelProps) {

  const getAlertIcon = (type: string) => {
    switch (type) {
      case "SUCCESS":
        return <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />;
      case "WARNING":
        return <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />;
      case "DANGER":
        return <AlertTriangle className="w-5 h-5 text-red-500 shrink-0" />;
      default:
        return <Info className="w-5 h-5 text-blue-500 shrink-0" />;
    }
  };

  const getAlertBg = (type: string) => {
    switch (type) {
      case "SUCCESS":
        return "bg-emerald-50/50 dark:bg-zinc-800/40 border-emerald-100 dark:border-emerald-900/30";
      case "WARNING":
        return "bg-amber-50/50 dark:bg-zinc-800/40 border-amber-100 dark:border-amber-900/30";
      case "DANGER":
        return "bg-red-50/50 dark:bg-zinc-800/40 border-red-100 dark:border-red-900/30";
      default:
        return "bg-blue-50/50 dark:bg-zinc-800/40 border-blue-100 dark:border-blue-900/30";
    }
  };

  return (
    <div id="notifications-and-audit-sidebar" className="fixed top-0 right-0 w-96 bg-white dark:bg-zinc-900 shadow-2xl h-screen border-l border-gray-200 dark:border-zinc-800 z-50 flex flex-col overflow-hidden">
      
      {/* Header bar */}
      <div className="p-4 border-b border-gray-100 dark:border-zinc-800 flex items-center justify-between bg-gray-50/50 dark:bg-zinc-800/20">
        <div className="flex gap-2 items-center">
          <Bell className="w-5 h-5 text-blue-500" />
          <h3 className="text-sm font-bold text-gray-800 dark:text-zinc-100 uppercase tracking-wide">Trung tâm thông báo</h3>
        </div>
        <button
          id="close-notifications-panel-btn"
          onClick={onClose}
          className="p-1.5 hover:bg-gray-100 dark:hover:bg-zinc-800 text-gray-400 hover:text-gray-500 rounded-lg transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tabs list inside */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        
        {/* Notifications list */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5" />
            Tin nhắn hệ thống ({notifications.length})
          </h4>
          
          {notifications.length === 0 ? (
            <p className="text-xs text-gray-400 italic text-center py-6">Không có thông báo mới nào dành cho bạn.</p>
          ) : (
            <div className="space-y-2">
              {notifications.map((not) => (
                <div
                  id={`notification-card-${not.id}`}
                  key={not.id}
                  onClick={() => onMarkAsRead(not.id)}
                  className={`p-3 rounded-xl border flex items-start gap-3 transition-all cursor-pointer ${getAlertBg(not.type)} ${
                    !not.isRead ? "shadow-sm border-blue-200 font-medium" : "opacity-80"
                  }`}
                >
                  {getAlertIcon(not.type)}
                  <div className="flex-1 space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold text-gray-800 dark:text-zinc-200">{not.title}</span>
                      {!not.isRead && <span className="w-2 h-2 bg-blue-500 rounded-full shrink-0" />}
                    </div>
                    <p className="text-[11px] text-gray-600 dark:text-zinc-400 leading-relaxed">{not.content}</p>
                    <span className="text-[9px] text-gray-400 block font-mono">
                      {new Date(not.createdAt).toLocaleDateString("vi-VN")} {new Date(not.createdAt).toLocaleTimeString("vi-VN", { hour: "numeric", minute: "numeric" })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Audit Logs roster */}
        <div className="space-y-3 pt-4 border-t border-gray-100 dark:border-zinc-850">
          <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
            Nhật ký kiểm toán (Audit Logs)
          </h4>

          <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1">
            {auditLogs.slice(0, 15).map((log) => (
              <div key={log.id} className="p-2.5 bg-gray-50/50 dark:bg-zinc-800/20 border border-gray-100 dark:border-zinc-850 rounded-lg text-[10px] space-y-1">
                <div className="flex justify-between items-center font-mono">
                  <span className="font-bold text-blue-600 dark:text-blue-400">{log.action}</span>
                  <span className="text-gray-400">{new Date(log.createdAt).toLocaleTimeString("vi-VN")}</span>
                </div>
                <p className="text-gray-700 dark:text-zinc-300"><b>{log.fullName}</b>: {log.details}</p>
                <div className="flex justify-between text-[9px] text-gray-400 font-mono">
                  <span>@{log.username}</span>
                  <span>IP: {log.ipAddress}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

    </div>
  );
}
export { NotificationsPanel };
