import AdminDashboard from "@/components/admin/AdminDashboard";

export const metadata = {
  title: "Janushan Admin",
  robots: { index: false, follow: false, noarchive: true, nocache: true },
};

export default function AdminPage() {
  // A branch preview may inherit an existing Firebase configuration. Do not
  // expose the editing interface there until a separate staging project is verified.
  if (process.env.VERCEL_ENV === "preview") {
    return (
      <main style={{ maxWidth: 680, margin: "0 auto", padding: "6rem 1.5rem", color: "white" }}>
        <h1>Administration is disabled in this preview</h1>
        <p>The admin editor is unavailable in this review build. Festival design samples are available on the preview page.</p>
        <a href="/festival-preview">View festival samples</a>
      </main>
    );
  }
  return <AdminDashboard />;
}
