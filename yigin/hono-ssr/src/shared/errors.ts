// Beklenmeyen ya da kenarda yakalanan durumlar için tek hata türü; tek global yakalayıcı
// (src/platform/hata.tsx) bunu durum koduyla bir HTML hata sayfasına çevirir.
export class AppError extends Error {
  readonly status: number;
  readonly title: string;
  constructor(status: number, title: string, detail?: string) {
    super(detail ?? title);
    this.name = "AppError";
    this.status = status;
    this.title = title;
  }
}
