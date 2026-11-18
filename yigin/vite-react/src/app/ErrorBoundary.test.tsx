// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ErrorBoundary } from "./ErrorBoundary.tsx";

function Bomba(): never {
  throw new Error("patladı");
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("ErrorBoundary", () => {
  it("hata yoksa çocuğu gösterir", () => {
    render(
      <ErrorBoundary>
        <p>merhaba</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText("merhaba")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("render hatasında açıklama ve yenile düğmesi gösterir, hatayı günlüğe yazar", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const onReload = vi.fn();
    render(
      <ErrorBoundary onReload={onReload}>
        <Bomba />
      </ErrorBoundary>,
    );
    expect(screen.getByRole("alert").textContent).toContain("Bir şeyler ters gitti");
    expect(log).toHaveBeenCalled();
    await userEvent.setup().click(screen.getByRole("button", { name: "Sayfayı yenile" }));
    expect(onReload).toHaveBeenCalledTimes(1);
  });
});
