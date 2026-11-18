import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import type { Context } from "hono";
import type { AppEnv } from "../../platform/app-env";
import { AppError } from "../../shared/errors";
import type { LinkError } from "./core";
import { createLink, type LinkDeps, listLinks } from "./use-cases";

// Sözleşme önce: şema hem doğrulamayı hem /openapi.json'u üretir (tek doğruluk kaynağı).
const LinkSchema = z
  .object({
    id: z.string(),
    code: z.string().openapi({ example: "abc123x" }),
    url: z.url(),
    createdAt: z.iso.datetime(),
  })
  .openapi("Link");

const CreateLinkBody = z
  .object({
    url: z.string().min(1).openapi({ example: "https://example.com/uzun/bir/adres" }),
    code: z.string().optional().openapi({ example: "ozel-kod" }),
  })
  .openapi("CreateLinkBody");

const ProblemSchema = z
  .object({
    type: z.string(),
    title: z.string(),
    status: z.number(),
    detail: z.string().optional(),
  })
  .openapi("Problem");

const PageSchema = z
  .object({ items: z.array(LinkSchema), nextCursor: z.string().nullable() })
  .openapi("LinkPage");

const problemContent = { "application/problem+json": { schema: ProblemSchema } };

const IdempotencyHeaders = z.object({
  "idempotency-key": z.string().optional().openapi({
    description:
      "Aynı anahtarla yeniden gönderim ilk yanıtı döner; farklı gövdeyle 409. Yol ile kapsamlanır, 24 saat geçerli.",
    example: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  }),
});

const createLinkRoute = createRoute({
  method: "post",
  path: "/",
  request: {
    headers: IdempotencyHeaders,
    body: { content: { "application/json": { schema: CreateLinkBody } }, required: true },
  },
  responses: {
    201: {
      description: "Kısa bağlantı oluşturuldu",
      content: { "application/json": { schema: LinkSchema } },
    },
    409: {
      description: "Kod başkasında ya da anahtar başka gövdeyle kullanıldı",
      content: problemContent,
    },
    422: { description: "Geçersiz girdi ya da anahtar", content: problemContent },
  },
});

const listLinksRoute = createRoute({
  method: "get",
  path: "/",
  request: {
    query: z.object({
      limit: z.coerce.number().int().min(1).max(100).default(20),
      cursor: z.string().min(1).max(512).optional().openapi({
        description: "Önceki yanıttaki nextCursor; opaktır, içeriğine güvenilmez.",
      }),
    }),
  },
  responses: {
    200: {
      description: "Son eklenen bağlantılar, en yeniden eskiye",
      content: { "application/json": { schema: PageSchema } },
    },
    400: { description: "Bozuk imleç", content: problemContent },
    422: { description: "Geçersiz girdi", content: problemContent },
  },
});

const HATALAR: Record<LinkError, { status: 400 | 409 | 422; slug: string; title: string }> = {
  invalid_url: { status: 422, slug: "invalid-url", title: "Geçersiz adres" },
  invalid_code: { status: 422, slug: "invalid-code", title: "Geçersiz kod" },
  code_taken: { status: 409, slug: "code-taken", title: "Kod kullanımda" },
  invalid_cursor: { status: 400, slug: "invalid-cursor", title: "Bozuk imleç" },
  invalid_idempotency_key: {
    status: 422,
    slug: "invalid-idempotency-key",
    title: "Geçersiz Idempotency-Key",
  },
  idempotency_conflict: {
    status: 409,
    slug: "idempotency-conflict",
    title: "Idempotency-Key başka gövdeyle kullanıldı",
  },
};

function fail(error: LinkError): never {
  const h = HATALAR[error];
  throw new AppError(h.status, h.slug, h.title);
}

export function createLinksRouter(depsFor: (c: Context<AppEnv>) => LinkDeps) {
  const router = new OpenAPIHono<AppEnv>();

  router.openapi(createLinkRoute, async (c) => {
    const key = c.req.valid("header")["idempotency-key"];
    const idempotency = key === undefined ? undefined : { scope: c.req.path, key };
    const sonuc = await createLink(depsFor(c), { ...c.req.valid("json"), idempotency });
    return sonuc.ok ? c.json(sonuc.value, 201) : fail(sonuc.error);
  });

  router.openapi(listLinksRoute, async (c) => {
    const { limit, cursor } = c.req.valid("query");
    const sonuc = await listLinks(depsFor(c), limit, cursor);
    return sonuc.ok ? c.json(sonuc.value, 200) : fail(sonuc.error);
  });

  return router;
}
