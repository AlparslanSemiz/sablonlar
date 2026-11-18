// RFC 9457 (Problem Details) gövdesi. Saf veri; HTTP çerçevesini bilmez.
export type ProblemDetails = {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  errors?: { path: string; message: string }[];
};

// Kullanım durumu ve route katmanı bu hatayı atabilir; tek global yakalayıcı problem+json'a çevirir.
export class AppError extends Error {
  readonly status: number;
  readonly slug: string;
  readonly title: string;

  constructor(status: number, slug: string, title: string, detail?: string) {
    super(detail ?? title);
    this.name = "AppError";
    this.status = status;
    this.slug = slug;
    this.title = title;
  }
}
