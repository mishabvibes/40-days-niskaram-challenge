import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin-ui";
import { Header } from "@/components/header";
import { isAdmin } from "@/lib/auth";

export default async function AdminLoginPage() {
  if (await isAdmin()) redirect("/admin");
  return <main className="mx-auto max-w-md"><Header title="ഉസ്താദിന്റെ ഡാഷ്ബോർഡ്" sub="40 ദിവസം നിസ്കാര ചലഞ്ച്" /><div className="p-4"><LoginForm /></div></main>;
}
