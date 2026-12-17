"use server";

import { redirect } from "next/navigation";
import { owner } from "@/server/catalogue";
import { checkOrigin } from "@/server/checkout";
import { isUuid } from "@/lib/validation/checkout";

export async function retryMail(form:FormData) {
  await checkOrigin();
  const api=await owner();
  const target=form.get("target");
  if(!isUuid(target) || form.getAll("target").length!==1 || form.get("checked")!=="yes")
    redirect("/admin/mail?status=blocked");
  const {data,error}=await api.rpc("mail_review",{target});
  const status=error ? "blocked" : data?.status;
  redirect("/admin/mail?status="+(status==="queued" || status==="reauth" ? status : "blocked"));
}
