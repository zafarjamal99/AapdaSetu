import { afterEach, describe, it, expect, vi } from "vitest";
import { useState } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Auth from "./Auth";
import { api, beds, canDispatch } from "./api";
import { Position, fields, fileOK, toPoint, History } from "./common";
import { offlineAccount, rememberAccount } from "./offline";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("First-party access", () => {
  it("sends signup without a privileged role and handles an authenticated response", async () => {
    const enter = vi.fn();
    const user = userEvent.setup();
    const identity = { id: 1, email: "a@example.org", role: "citizen" };
    const request = vi.fn().mockResolvedValue(Response.json(identity));
    vi.stubGlobal("fetch", request);
    render(<Auth enter={enter} message="" />);
    await user.click(screen.getByRole("button", { name: "Create account" }));
    await user.type(screen.getByLabelText("Email"), identity.email);
    await user.type(
      screen.getByLabelText(/^Password/),
      "long-enough-for-tests",
    );
    await user.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(enter).toHaveBeenCalledWith(identity));
    const [url, options] = request.mock.calls[0];
    expect(url).toBe("/api/register");
    expect(options.headers["X-Aapda-Request"]).toBe("1");
    expect(JSON.parse(options.body)).toEqual({
      email: identity.email,
      password: "long-enough-for-tests",
    });
  });
  it("displays denial without entering the workspace", async () => {
    const enter = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ detail: "Denied" }, { status: 401 }),
        ),
    );
    render(<Auth enter={enter} message="" />);
    fireEvent.submit(
      screen.getByRole("button", { name: "Sign in" }).closest("form")!,
    );
    expect((await screen.findByRole("alert")).textContent).toBe("Denied");
    expect(enter).not.toHaveBeenCalled();
  });
  it("includes the account guard and surfaces a stale edit conflict", async () => {
    const request = vi
      .fn()
      .mockResolvedValue(
        Response.json({ detail: "Record changed" }, { status: 409 }),
      );
    vi.stubGlobal("fetch", request);
    await expect(
      api("/vehicles/1", "PATCH", { capacity: 4 }, 2),
    ).rejects.toMatchObject({ status: 409 });
    expect(request.mock.calls[0][1].headers["X-Account-Id"]).toBe("2");
  });
  it("offline identity never grants a staff workspace and logout clears it", () => {
    rememberAccount({ id: 1, email: "operator@example.org", role: "admin" });
    expect(canDispatch(offlineAccount()!)).toBe(false);
    rememberAccount(null);
    expect(offlineAccount()).toBeNull();
  });
  it("malformed or inaccessible storage cannot authenticate a session", () => {
    localStorage.setItem("aapda.offline-user", "broken");
    expect(offlineAccount()).toBeNull();
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("disabled");
    });
    expect(offlineAccount()).toBeNull();
  });
});

function Coordinates() {
  const [point, setPoint] = useState(fields());
  return <Position value={point} change={setPoint} />;
}
describe("Inputs and operations", () => {
  it("requires two finite in-range numbers including zero", () => {
    expect(toPoint({ lat: "0", lng: "0" })).toEqual({ lat: 0, lng: 0 });
    for (const bad of ["", "  ", "NaN", "93", "-91", "Infinity"])
      expect(toPoint({ lat: bad, lng: "1" })).toBeUndefined();
    expect(toPoint({ lat: "-80", lng: "180.01" })).toBeUndefined();
  });
  it("preserves a manual correction when a delayed device reading arrives", async () => {
    let deliver!: (position: GeolocationPosition) => void;
    vi.stubGlobal("navigator", {
      geolocation: {
        getCurrentPosition: (cb: typeof deliver) => {
          deliver = cb;
        },
      },
    });
    render(<Coordinates />);
    fireEvent.click(screen.getByRole("button", { name: "Use my location" }));
    fireEvent.change(screen.getByLabelText("Latitude"), {
      target: { value: "12" },
    });
    await act(async () =>
      deliver({
        coords: { latitude: 33, longitude: 23 },
      } as GeolocationPosition),
    );
    expect((screen.getByLabelText("Latitude") as HTMLInputElement).value).toBe(
      "12",
    );
  });
  it("explains denied device permission and keeps coordinates editable", async () => {
    vi.stubGlobal("navigator", {
      geolocation: {
        getCurrentPosition: (
          _: unknown,
          fail: (err: { code: number }) => void,
        ) => fail({ code: 1 }),
      },
    });
    render(<Coordinates />);
    fireEvent.click(screen.getByRole("button", { name: "Use my location" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /permission denied.*manually/,
    );
    expect(
      (screen.getByLabelText("Latitude") as HTMLInputElement).disabled,
    ).toBe(false);
  });
  it("rejects unsafe file types and oversized files before upload", () => {
    expect(() =>
      fileOK(new File(["svg"], "image.svg", { type: "image/svg+xml" }), 5),
    ).toThrow();
    expect(() =>
      fileOK(new File(["too big"], "photo.png", { type: "image/png" }), 0),
    ).toThrow();
  });
  it("subtracts active reservations from the reported capacity", () => {
    expect(
      beds({ available_beds: 5, reserved_beds: 3 } as Parameters<
        typeof beds
      >[0]),
    ).toBe(2);
  });
  it("refreshes an open audit and identifies local maintenance", async () => {
    const entry = {
      id: 1,
      action: "role_changed",
      actor_id: null,
      entity: "user",
      entity_id: 2,
      changes: {},
      created_at: "2026-01-01T00:00:00Z",
    };
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(Response.json([entry]))
        .mockResolvedValueOnce(Response.json([])),
    );
    const view = render(<History path="/audit" accountId={2} updatedAt="1" />);
    await screen.findByText(/Maintenance CLI/);
    view.rerender(<History path="/audit" accountId={2} updatedAt="2" />);
    await screen.findByText(/No events recorded/);
  });
});
