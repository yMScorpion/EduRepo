export async function sendPasswordResetEmail(email: string, token: string) {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const url = `${baseUrl}/reset/confirm?token=${encodeURIComponent(token)}`;
  for (let i = 0; i < 3; i++) {
    try {
      console.log(`[mail] reset link for ${email}: ${url}`);
      const { incLabeled } = await import("@/lib/metrics")
      incLabeled("mail_send_total", { type: "password_reset" })
      return true;
    } catch {}
    await new Promise(r => setTimeout(r, 200 * (i + 1)))
  }
  return false;
}
