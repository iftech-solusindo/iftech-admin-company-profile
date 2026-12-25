import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/auth";
import Brand from "../../components/brand";
import LoginForm from "../../components/loginform";

export const metadata: Metadata = { title: "Masuk" };

export default async function LoginPage() {
  if (await getAdmin()) redirect("/main");

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="page-enter w-full max-w-[23rem]">
        <div className="mb-7 flex justify-center">
          <Brand />
        </div>
        <div className="panel p-6 sm:p-7">
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
