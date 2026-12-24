import { withAuth } from "@/lib/with-auth";
import { loadAllServiceHistory } from "@/lib/agreement-audit-data";
import { OwnerReportsClient } from "./owner-reports-client";
import { ReportsClient } from "./reports-client";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const { role } = await withAuth({
    roles: ["owner", "client", "employee", "administrator"],
  });
  if (role === "owner") {
    const history = await loadAllServiceHistory();
    return <OwnerReportsClient history={history} />;
  }
  return <ReportsClient />;
}
