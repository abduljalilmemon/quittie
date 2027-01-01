import { rememberInvite, takePendingInvite } from "./pending";

it("gives a remembered invite back once", () => {
  expect(takePendingInvite()).toBeNull();
  rememberInvite("abc");
  expect(takePendingInvite()).toBe("abc");
  expect(takePendingInvite()).toBeNull();
});
