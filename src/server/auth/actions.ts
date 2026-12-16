"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authClient, verified } from "./client";
import { allowed } from "./limits";

async function checkOrigin() {
  const request = await headers();
  if (!process.env.APP_ORIGIN || request.get("origin") !== process.env.APP_ORIGIN) {
    throw new Error("Invalid form origin");
  }
}

function field(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

export async function identify(mode: string, form: FormData) {
  await checkOrigin();
  if (!["signin","register","resend","confirm","recover","reset"].includes(mode)) redirect("/auth/signin");
  const email = field(form,"email").trim().toLowerCase();
  const password = field(form,"password");
  const token = field(form,"code").trim();
  const failure = "/auth/" + mode + "?status=error";
  if (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) redirect(failure);
  if (["register","reset","signin"].includes(mode) &&
    (password.length < (mode === "signin" ? 1 : 12) || Buffer.byteLength(password)>72)) redirect(failure);
  const recovery = "/auth/reset?status=sent";
  const confirmation = "/auth/confirm?status=sent";
  if (!await allowed(mode,email)) {
    if (mode === "recover") redirect(recovery);
    if (mode === "resend" || mode === "register") redirect(confirmation);
    redirect(failure);
  }
  const client = await authClient(true);
  const auth = client.auth;
  if (mode === "signin") {
    const { error } = await auth.signInWithPassword({email,password});
    redirect(error ? failure : "/account");
  }
  if (mode === "register") {
    await auth.signUp({email,password});
    redirect(confirmation);
  }
  if (mode === "resend") {
    await auth.resend({ type:"signup", email });
    redirect(confirmation);
  }
  if (mode === "recover") {
    await auth.resetPasswordForEmail(email);
    redirect(recovery);
  }
  if (!/^\d{8}$/.test(token)) redirect(failure);
  const { data, error } = await auth.verifyOtp({email,token,type:mode==="reset"?"recovery":"signup"});
  if (error || !data.user?.email_confirmed_at || !data.session) redirect(failure);
  if (mode === "confirm") redirect("/account");
  // Only the just-exchanged recovery session can reach the password write.
  const audit = await client.schema("api").rpc("audit_recovery");
  const updated = audit.data === true && !(await auth.updateUser({password})).error;
  await auth.signOut({scope:"global"});
  redirect(updated ? "/auth/signin?status=changed" : failure);
}

export async function signOut() {
  await checkOrigin();
  const client = await authClient(true);
  const {error} = await client.auth.signOut({scope:"global"});
  redirect(error ? "/account?status=error" : "/auth/signin");
}

export async function saveProfile(form: FormData) {
  await checkOrigin();
  const client = await authClient(true);
  if (!await verified(client)) redirect("/auth/signin");
  const name = field(form,"name").trim();
  const phone = field(form,"phone").trim();
  if (!name || name.length>100 || (phone && !/^\+[1-9]\d{7,14}$/.test(phone))) redirect("/account?status=error");
  const { data } = await client.schema("api").rpc("save_profile",{display_name:name,contact_phone:phone||null});
  redirect(data === true ? "/account?status=saved" : "/account?status=error");
}

async function factorClient() {
  await checkOrigin();
  const client = await authClient(true);
  const user = await verified(client);
  if (!user) redirect("/auth/signin");
  if (!await allowed("factor",user.id)) redirect("/account?status=error");
  return client;
}

export async function enrol() {
  const client = await factorClient();
  const {data,error} = await client.auth.mfa.enroll({factorType:"totp",friendlyName:"Authenticator "+crypto.randomUUID().slice(0,6)});
  if (error) redirect("/account?status=error");
  return { id:data.id, secret:data.totp.secret };
}

export async function challenge(form: FormData) {
  const client = await factorClient();
  const factorId = field(form,"factor");
  const code = field(form,"code").trim();
  if (!/^[a-f0-9-]{36}$/.test(factorId) || !/^\d{6}$/.test(code)) redirect("/account?status=error");
  const {error} = await client.auth.mfa.challengeAndVerify({factorId,code});
  redirect(error ? "/account?status=error" : "/account?status=verified");
}
