import { redirect } from "next/navigation";

/**
 * During the pilot, clinics do not self-register.
 * Redirect any /get-started links cleanly to the demo enquiry section.
 */
export default function GetStartedRedirectPage() {
  redirect("/contact#book-demo");
}
