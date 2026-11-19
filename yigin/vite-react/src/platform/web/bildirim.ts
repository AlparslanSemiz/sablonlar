import type { BildirimIzni, BildirimPortu } from "../../features/tasks/portlar.ts";

/** `Notification` yapıcısının izin yüzeyi; yapıcının kendisi `goster` ile ayrı verilir. */
export interface BildirimKurucu {
  permission: NotificationPermission;
  requestPermission(): Promise<NotificationPermission>;
}

/**
 * Web Notification adaptörü. Reddedilmiş izin için yeniden sormaz; izin yoksa `goster` sessizce
 * false döner. İzin penceresi yalnız `izinIste` ile açılır (kullanıcı eyleminden sonra çağrılır).
 */
export function createWebBildirimPortu(
  kurucu: BildirimKurucu | undefined,
  goster: (baslik: string, govde: string) => void,
): BildirimPortu {
  return {
    async izinIste(): Promise<BildirimIzni> {
      if (kurucu === undefined) return "desteklenmiyor";
      if (kurucu.permission === "granted") return "verildi";
      if (kurucu.permission === "denied") return "reddedildi";
      return (await kurucu.requestPermission()) === "granted" ? "verildi" : "reddedildi";
    },
    async goster(baslik, govde) {
      if (kurucu?.permission !== "granted") return false;
      goster(baslik, govde);
      return true;
    },
  };
}

/** Gerçek tarayıcı ortamı. */
export function tarayiciBildirimPortu(): BildirimPortu {
  const var_ = typeof Notification !== "undefined";
  return createWebBildirimPortu(var_ ? Notification : undefined, (baslik, govde) => {
    new Notification(baslik, { body: govde });
  });
}
