import { ApiError, apiFetch, setOnLoginRefused } from "./client";

// Jest only lets mock factories use variables whose names start with "mock".
const mockGetSession = jest.fn();
jest.mock("@/lib/supabase", () => ({ getSupabase: () => ({ auth: { getSession: mockGetSession } }) }));
jest.mock("@/lib/config", () => ({ config: { apiUrl: "https://api.test" } }));

const fetchMock = jest.fn();
globalThis.fetch = fetchMock;

/** The ApiError a call fails with; fails the test if the call succeeds. */
const failure = (call: Promise<unknown>): Promise<ApiError> =>
  call.then(
    () => Promise.reject(new Error("expected the call to fail")),
    (error: unknown) => error as ApiError,
  );

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

beforeEach(() => {
  fetchMock.mockReset();
  mockGetSession.mockResolvedValue({ data: { session: { access_token: "token-1" } }, error: null });
  setOnLoginRefused(null);
});

describe("apiFetch", () => {
  it("sends the login token and returns the JSON", async () => {
    fetchMock.mockResolvedValue(json(200, { id: "u1", name: "Sara" }));

    await expect(apiFetch("/me")).resolves.toEqual({ id: "u1", name: "Sara" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.test/me");
    expect(init.headers.Authorization).toBe("Bearer token-1");
  });

  it("sends a body as JSON", async () => {
    fetchMock.mockResolvedValue(json(201, {}));
    await apiFetch("/groups", { method: "POST", body: { name: "Flat 4B" } });
    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(init.body).toBe('{"name":"Flat 4B"}');
  });

  it("turns the backend's error format into an ApiError with fields", async () => {
    fetchMock.mockResolvedValue(
      json(422, {
        error: { code: "validation_error", message: "Check the highlighted fields.", fields: { name: "Too long." } },
      }),
    );
    const error = await failure(apiFetch("/me", { method: "PATCH", body: {} }));
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(422);
    expect(error.code).toBe("validation_error");
    expect(error.fields).toEqual({ name: "Too long." });
  });

  it("reports no connection as status 0, not as a crash", async () => {
    fetchMock.mockRejectedValue(new TypeError("Network request failed"));
    const error = await failure(apiFetch("/me"));
    expect(error.status).toBe(0);
    expect(error.message).toBe("Can't reach Quittie. Check your connection.");
  });

  it("tries a GET once more when the backend is still starting (503)", async () => {
    fetchMock.mockResolvedValueOnce(json(503, {})).mockResolvedValueOnce(json(200, { ok: true }));
    await expect(apiFetch("/me")).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("ends the login when the backend answers 401", async () => {
    const refused = jest.fn();
    setOnLoginRefused(refused);
    fetchMock.mockResolvedValue(json(401, { error: { code: "not_authenticated", message: "Log in again." } }));
    await expect(apiFetch("/me")).rejects.toBeInstanceOf(ApiError);
    expect(refused).toHaveBeenCalledTimes(1);
  });

  it("doesn't call the backend at all without a login", async () => {
    mockGetSession.mockResolvedValue({ data: { session: null }, error: null });
    const error = await failure(apiFetch("/me"));
    expect(error.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns nothing for 204 No Content", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(apiFetch("/me/bank-account", { method: "DELETE" })).resolves.toBeUndefined();
  });
});
