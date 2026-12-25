// Contul opțional cu e-mail: un cod primit pe e-mail, fără parolă.
const ERRORS = {
  captcha_failed: "Nu am putut verifica automat că ești om. Oprește blocarea reclamelor pentru acest site sau încearcă din alt browser.",
  otp_expired: "Cod greșit sau expirat. Cere altul.",
  over_email_send_rate_limit: "S-au trimis prea multe e-mailuri. Încearcă peste o oră.",
  over_request_rate_limit: "Prea multe încercări. Încearcă peste câteva minute.",
  email_address_invalid: "Adresa de e-mail nu pare corectă.",
  validation_failed: "Adresa de e-mail nu pare corectă.",
};
const fail = (error) => {
  console.error(error);
  throw new Error(ERRORS[error.code] || "Nu am putut trimite cererea. Încearcă din nou.");
};

// Trimite codul și spune cum trebuie verificat: „email_change” leagă adresa de contul de pe acest
// dispozitiv (anunțurile rămân), „email” intră într-un cont care există deja.
export async function sendCode(auth, email, { ensureUser, captcha }) {
  const login = async () => {
    const captchaToken = await captcha();
    const { error } = await auth.signInWithOtp({ email, options: { shouldCreateUser: false, captchaToken } });
    return error;
  };
  if (!(await auth.getSession()).data.session) {
    const error = await login();
    if (!error) return "email";
    // „otp_disabled”: nu există cont cu această adresă, deci facem unul.
    if (error.code !== "otp_disabled") fail(error);
    await ensureUser();
  }
  const { error } = await auth.updateUser({ email });
  if (!error) return "email_change";
  if (error.code !== "email_exists") fail(error);
  const again = await login();
  if (again) fail(again);
  return "email";
}
export async function checkCode(auth, email, token, type) {
  const { error } = await auth.verifyOtp({ email, token, type });
  if (error) fail(error);
}
