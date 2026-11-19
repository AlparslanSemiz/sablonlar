import { describe, expect, it, vi } from "vitest";
import { type BildirimKurucu, createWebBildirimPortu } from "./bildirim.ts";

function kurucu(izin: NotificationPermission, sorulunca: NotificationPermission = "denied") {
  const k = {
    permission: izin,
    requestPermission: vi.fn(async () => {
      k.permission = sorulunca;
      return sorulunca;
    }),
  } satisfies BildirimKurucu;
  return k;
}

describe("izinIste", () => {
  it("destek yoksa desteklenmiyor döner", async () => {
    expect(await createWebBildirimPortu(undefined, vi.fn()).izinIste()).toBe("desteklenmiyor");
  });

  it("verilmiş izin için sormaz", async () => {
    const k = kurucu("granted");
    expect(await createWebBildirimPortu(k, vi.fn()).izinIste()).toBe("verildi");
    expect(k.requestPermission).not.toHaveBeenCalled();
  });

  it("reddedilmiş izin için yeniden sormaz", async () => {
    const k = kurucu("denied", "granted");
    expect(await createWebBildirimPortu(k, vi.fn()).izinIste()).toBe("reddedildi");
    expect(k.requestPermission).not.toHaveBeenCalled();
  });

  it("henüz sorulmamışsa sorar ve cevabı çevirir", async () => {
    expect(await createWebBildirimPortu(kurucu("default", "granted"), vi.fn()).izinIste()).toBe(
      "verildi",
    );
    expect(await createWebBildirimPortu(kurucu("default", "denied"), vi.fn()).izinIste()).toBe(
      "reddedildi",
    );
  });
});

describe("goster", () => {
  it("izin varsa gösterir ve true döner", async () => {
    const goster = vi.fn();
    expect(await createWebBildirimPortu(kurucu("granted"), goster).goster("Başlık", "Gövde")).toBe(
      true,
    );
    expect(goster).toHaveBeenCalledWith("Başlık", "Gövde");
  });

  it("izin yoksa ya da destek yoksa göstermez", async () => {
    const goster = vi.fn();
    expect(await createWebBildirimPortu(kurucu("default"), goster).goster("a", "b")).toBe(false);
    expect(await createWebBildirimPortu(kurucu("denied"), goster).goster("a", "b")).toBe(false);
    expect(await createWebBildirimPortu(undefined, goster).goster("a", "b")).toBe(false);
    expect(goster).not.toHaveBeenCalled();
  });
});
