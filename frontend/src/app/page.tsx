import { SiteHeader } from "@/components/layout/SiteHeader";
import { ButtonLink } from "@/components/ui/Button";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-6 py-16 text-center">
        <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
          Split the bill. <span className="text-brand">Stay quitt.</span>
        </h1>
        <p className="mt-4 max-w-xl text-base text-muted sm:text-lg">
          Add shared expenses with your group, see who owes whom, and settle up
          with a bank QR code or PayPal.me.
        </p>
        <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <ButtonLink href="/signup">Get started</ButtonLink>
          <ButtonLink href="/login" variant="secondary">
            Log in
          </ButtonLink>
        </div>
      </main>
    </>
  );
}
