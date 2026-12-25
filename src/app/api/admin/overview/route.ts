import { NextResponse } from "next/server";
import { assertRole, handleApiError, requireSession } from "@/lib/auth/guards";
import { invalidateAdminCache } from "@/lib/cache/server-cache";
import {
  loadInitialAdminOverview,
  loadMoreAdminSection,
  type AdminPaginatedSection,
} from "@/lib/cache/admin-loader";

const VALID_SECTIONS = new Set<AdminPaginatedSection>([
  "clinics",
  "inquiries",
  "users",
  "audit",
]);

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["super_admin"]);

    const url = new URL(request.url);
    const section = url.searchParams.get("section") as AdminPaginatedSection | null;
    const cursor = url.searchParams.get("cursor");

    if (section && cursor) {
      if (!VALID_SECTIONS.has(section)) {
        return NextResponse.json({ error: "Invalid section." }, { status: 400 });
      }
      const limitParam = Number(url.searchParams.get("limit") || "10");
      const page = await loadMoreAdminSection({
        section,
        cursor,
        limit: Number.isFinite(limitParam) ? limitParam : 10,
      });
      return NextResponse.json(page);
    }

    if (url.searchParams.get("refresh") === "1") {
      invalidateAdminCache();
    }

    const payload = await loadInitialAdminOverview();
    return NextResponse.json(payload);
  } catch (err) {
    return handleApiError(err);
  }
}
