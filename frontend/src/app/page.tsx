import { SiteHeader } from "@/components/layout/SiteHeader";
import { ButtonLink } from "@/components/ui/Button";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-6 py-16 text-center">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Split the bill. <span className="text-brand">Stay quitt.</span>
        </h1>
        <p className="mt-4 max-w-xl text-lg text-muted">
          Add shared expenses with your group, see who owes whom, and settle up
          with a bank QR code or PayPal.me.
        </p>
        <div className="mt-8 flex gap-3">
          <ButtonLink href="/signup">Get started</ButtonLink>
          <ButtonLink href="/login" variant="secondary">
            Log in
          </ButtonLink>
        </div>
      </main>
    </>
  );
}
