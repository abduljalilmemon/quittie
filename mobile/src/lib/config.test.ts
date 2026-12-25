import { configProblems } from "./config";

const good = {
  apiUrl: "https://quittie.onrender.com",
  supabaseUrl: "https://abcd.supabase.co",
  supabaseKey: "sb_publishable_example",
};

describe("configProblems", () => {
  it("is empty for good settings", () => {
    expect(configProblems(good)).toEqual([]);
  });

  it("names every missing value", () => {
    expect(configProblems({ ...good, supabaseUrl: "", supabaseKey: "" })).toEqual([
      "EXPO_PUBLIC_SUPABASE_URL is missing.",
      "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing.",
    ]);
  });

  it("refuses the secret key, which must never be in the app", () => {
    const [problem] = configProblems({ ...good, supabaseKey: "sb_secret_example" });
    expect(problem).toMatch(/SECRET key/);
  });

  it("wants https for Supabase and a web address for the API", () => {
    expect(configProblems({ ...good, supabaseUrl: "http://abcd.supabase.co" })).toHaveLength(1);
    expect(configProblems({ ...good, apiUrl: "quittie.onrender.com" })).toHaveLength(1);
  });
});
