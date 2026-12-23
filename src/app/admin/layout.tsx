import "../workspace-base.css";
import "../workspace.css";
import "../admin-workspace.css";
import "../prismatic-admin.css";
import "../admin-template.css";

export const metadata = { title: { default: "Admin", template: "%s | Tap Rater Admin" } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
