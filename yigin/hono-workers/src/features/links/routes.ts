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

const problemContent = { "application/problem+json": { schema: ProblemSchema } };

const createLinkRoute = createRoute({
  method: "post",
  path: "/",
  request: {
    body: { content: { "application/json": { schema: CreateLinkBody } }, required: true },
  },
  responses: {
    201: {
      description: "Kısa bağlantı oluşturuldu",
      content: { "application/json": { schema: LinkSchema } },
    },
    409: { description: "Kod başkasında", content: problemContent },
    422: { description: "Geçersiz girdi", content: problemContent },
  },
});

const listLinksRoute = createRoute({
  method: "get",
  path: "/",
  request: { query: z.object({ limit: z.coerce.number().int().min(1).max(100).default(20) }) },
  responses: {
    200: {
      description: "Son eklenen bağlantılar",
      content: { "application/json": { schema: z.object({ items: z.array(LinkSchema) }) } },
    },
  },
});

const HATALAR: Record<LinkError, { status: 409 | 422; slug: string; title: string }> = {
  invalid_url: { status: 422, slug: "invalid-url", title: "Geçersiz adres" },
  invalid_code: { status: 422, slug: "invalid-code", title: "Geçersiz kod" },
  code_taken: { status: 409, slug: "code-taken", title: "Kod kullanımda" },
};

export function createLinksRouter(depsFor: (c: Context<AppEnv>) => LinkDeps) {
  const router = new OpenAPIHono<AppEnv>();

  router.openapi(createLinkRoute, async (c) => {
    const sonuc = await createLink(depsFor(c), c.req.valid("json"));
    if (sonuc.ok) return c.json(sonuc.value, 201);
    const h = HATALAR[sonuc.error];
    throw new AppError(h.status, h.slug, h.title);
  });

  router.openapi(listLinksRoute, async (c) => {
    const { limit } = c.req.valid("query");
    return c.json({ items: await listLinks(depsFor(c), limit) }, 200);
  });

  return router;
}
