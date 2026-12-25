import assert from "node:assert/strict";
import test from "node:test";
import { sendCode } from "../src/account.js";

const run = async ({ session, update, otp = [] }) => {
  const calls = [],
    auth = {
      getSession: async () => ({ data: { session } }),
      updateUser: async () => (calls.push("update"), { error: update }),
      signInWithOtp: async ({ options }) => {
        assert.equal(options.shouldCreateUser, false);
        calls.push("otp");
        return { error: otp.shift() };
      },
    };
  const type = await sendCode(auth, "a@b.ro", { ensureUser: async () => calls.push("anon"), captcha: async () => "t" });
  return [type, ...calls];
};

test("codul pe e-mail: leagă contul sau intră în cel existent", async () => {
  assert.deepEqual(await run({ session: {} }), ["email_change", "update"]);
  assert.deepEqual(await run({ session: {}, update: { code: "email_exists" } }), ["email", "update", "otp"]);
  assert.deepEqual(await run({ session: null }), ["email", "otp"]);
  assert.deepEqual(await run({ session: null, otp: [{ code: "otp_disabled" }] }), ["email_change", "otp", "anon", "update"]);
  await assert.rejects(run({ session: null, otp: [{ code: "captcha_failed" }] }), /ești om/);
});
