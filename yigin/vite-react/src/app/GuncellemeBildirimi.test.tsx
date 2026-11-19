// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { GuncellemeDurumu, GuncellemePortu } from "../features/tasks/portlar.ts";
import { setLocale } from "../shared/i18n.ts";
import type { SurumBilgisi } from "../shared/surum.ts";
import { GuncellemeBildirimi } from "./GuncellemeBildirimi.tsx";

afterEach(cleanup);

function sahtePort() {
  const dinleyiciler = new Set<(d: GuncellemeDurumu) => void>();
  const uygula = vi.fn(async () => undefined);
  const port: GuncellemePortu = {
    abone: (d) => {
      dinleyiciler.add(d);
      return () => void dinleyiciler.delete(d);
    },
    uygula,
  };
  return {
    port,
    uygula,
    dinleyiciler,
    duyur: (d: GuncellemeDurumu) => {
      for (const f of dinleyiciler) f(d);
    },
  };
}

const bilgi = (min: string): SurumBilgisi => ({ version: "9.9.9", min_version: min });
const yok = async () => null;

describe("GuncellemeBildirimi", () => {
  it("yeni sürüm yokken hiçbir şey göstermez", () => {
    setLocale("tr");
    const { port } = sahtePort();
    const { container } = render(
      <GuncellemeBildirimi guncelleme={port} mevcutSurum="1.0.0" surumBilgisi={yok} />,
    );
    expect(container.innerHTML).toBe("");
  });

  it("yeni sürüm hazır olunca durum bildirir; Güncelle eylemi portu çağırır", async () => {
    setLocale("tr");
    const { port, uygula, duyur } = sahtePort();
    render(<GuncellemeBildirimi guncelleme={port} mevcutSurum="1.0.0" surumBilgisi={yok} />);
    duyur({ tur: "hazir" });
    expect((await screen.findByRole("status")).textContent).toContain("Yeni sürüm hazır.");
    await userEvent.click(screen.getByRole("button", { name: "Güncelle" }));
    expect(uygula).toHaveBeenCalledTimes(1);
  });

  it("hazır sürüm geri alınırsa (yok) bildirim kalkar", async () => {
    setLocale("tr");
    const { port, duyur } = sahtePort();
    render(<GuncellemeBildirimi guncelleme={port} mevcutSurum="1.0.0" surumBilgisi={yok} />);
    duyur({ tur: "hazir" });
    await screen.findByRole("status");
    duyur({ tur: "yok" });
    await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
  });

  it("çalışan sürüm min_version'dan eskiyse uyarı (alert) gösterir", async () => {
    setLocale("en");
    const { port } = sahtePort();
    render(
      <GuncellemeBildirimi
        guncelleme={port}
        mevcutSurum="1.0.0"
        surumBilgisi={async () => bilgi("1.1.0")}
      />,
    );
    expect((await screen.findByRole("alert")).textContent).toContain("no longer supported");
    expect(screen.getByRole("button", { name: "Update" })).toBeTruthy();
  });

  it("min_version karşılanıyorsa ya da bilgi yoksa uyarı yok", async () => {
    setLocale("tr");
    const { port } = sahtePort();
    const getir = vi.fn(async () => bilgi("1.0.0"));
    render(<GuncellemeBildirimi guncelleme={port} mevcutSurum="1.0.0" surumBilgisi={getir} />);
    await waitFor(() => expect(getir).toHaveBeenCalled());
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("surumBilgisi hata verirse sessizce yok sayar; kaldırılınca aboneliği bırakır", async () => {
    setLocale("tr");
    const { port, dinleyiciler } = sahtePort();
    const { unmount } = render(
      <GuncellemeBildirimi
        guncelleme={port}
        mevcutSurum="1.0.0"
        surumBilgisi={async () => {
          throw new Error("ag");
        }}
      />,
    );
    expect(dinleyiciler.size).toBe(1);
    unmount();
    expect(dinleyiciler.size).toBe(0);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
