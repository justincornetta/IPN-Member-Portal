import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { getMailchimpStatus } from "@/lib/mailchimp/actions"
import type { MailchimpStatus } from "@/lib/mailchimp/status"
import ProfileForm from "./ProfileForm"

export default async function ProfilePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const [profileResult, educationResult] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase
      .from("member_education")
      .select("id, institution, education_level, degree_credential, area_of_study, status, graduation_year, sort_order")
      .eq("user_id", user.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
  ])
  const profile = profileResult.data

  const storedMailchimpStatus = profile?.mailchimp_status as MailchimpStatus | null
  const mailchimpStatus =
    storedMailchimpStatus ?? (user.email ? await getMailchimpStatus(user.email) : "unknown")

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-zinc-900 sm:text-4xl">Your profile</h1>
        <p className="mt-2 max-w-xl text-base leading-7 text-zinc-600">
          A complete profile helps members with your interests find you, and helps IPN suggest the right events and people.
        </p>
      </div>
      <ProfileForm
        profile={profile}
        contact={profile}
        education={educationResult.data ?? []}
        userId={user.id}
        userEmail={user.email ?? ""}
        mailchimpStatus={mailchimpStatus}
        linkedinOptOut={user.user_metadata?.linkedin_opt_out === true}
        whatsappOptOut={user.user_metadata?.whatsapp_opt_out === true}
        supportNeedsFallback={
          typeof user.user_metadata?.support_needs === "string"
            ? user.user_metadata.support_needs
            : ""
        }
      />
    </div>
  )
}
