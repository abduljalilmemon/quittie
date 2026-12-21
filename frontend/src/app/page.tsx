import { SiteHeader } from "@/components/layout/SiteHeader";
import { ButtonLink } from "@/components/ui/Button";

const features = [
  {
    icon: "🧾",
    title: "Add expenses",
    text: "Log who paid for what, split equally or by exact amounts.",
  },
  {
    icon: "⚖️",
    title: "See balances",
    text: "Always know who owes whom, simplified to the fewest payments.",
  },
  {
    icon: "📱",
    title: "Settle up",
    text: "Pay back with a bank QR code (GiroCode) or PayPal.me.",
  },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 py-12 text-center sm:px-6 sm:py-16">
        <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
          Split the bill. <span className="text-accent">Stay quitt.</span>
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

        <ul className="mt-12 grid w-full gap-4 text-left sm:mt-16 sm:grid-cols-3">
          {features.map((f) => (
            <li key={f.title} className="glass rounded-2xl p-5 sm:p-6">
              <span aria-hidden className="text-2xl">
                {f.icon}
              </span>
              <h2 className="mt-3 font-semibold">{f.title}</h2>
              <p className="mt-1 text-sm text-muted">{f.text}</p>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
