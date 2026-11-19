import type { ErrorHandler, NotFoundHandler } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { AppError } from "../shared/errors";
import type { AppEnv } from "./app-env";
import { Duzen } from "./duzen";

function HataSayfasi({ baslik, ayrinti }: { baslik: string; ayrinti?: string }) {
  return (
    <Duzen baslik={baslik}>
      <p>{ayrinti ?? "İsteğin işlenemedi."}</p>
      <p>
        <a href="/">Ana sayfaya dön</a>
      </p>
    </Duzen>
  );
}

// Tek global yakalayıcı: AppError ve HTTPException kendi durumuyla, beklenmeyen hata 500 ile
// HTML sayfasına döner.
// Beklenmeyen hatanın ayrıntısı istemciye gitmez, yalnız istek kimliğiyle loglanır.
export const onError: ErrorHandler<AppEnv> = (e, c) => {
  if (e instanceof AppError) {
    c.status(e.status as ContentfulStatusCode);
    return c.html(<HataSayfasi baslik={e.title} ayrinti={e.message} />);
  }
  // Hono ara katmanlarının (ör. CSRF 403) kendi durumları korunur.
  if (e instanceof HTTPException) {
    c.status(e.status);
    return c.html(<HataSayfasi baslik="İstek reddedildi" />);
  }
  c.var.logger?.error("beklenmeyen hata", { error: e.name });
  c.status(500);
  return c.html(<HataSayfasi baslik="Beklenmeyen hata" />);
};

export const onNotFound: NotFoundHandler<AppEnv> = (c) => {
  c.status(404);
  return c.html(<HataSayfasi baslik="Sayfa bulunamadı" ayrinti="Aradığın sayfa yok." />);
};
