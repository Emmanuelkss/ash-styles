import { PageHeader } from "../components/PageHeader";
import { useI18n } from "../i18n";
import { usePageTitle, useSettings } from "../lib/hooks";

const PRIVACY = {
  fr: [
    ["Renseignements recueillis", "Nous recueillons uniquement ce qui est nécessaire pour gérer vos rendez-vous : nom, courriel, téléphone, préférences de coiffure, historique de rendez-vous et de paiements."],
    ["Paiements", "Les paiements en ligne sont traités par un fournisseur certifié (Stripe). Nous ne stockons jamais vos numéros de carte ni vos codes de sécurité."],
    ["Utilisation", "Vos renseignements servent à confirmer et rappeler vos rendez-vous, émettre vos reçus et, si vous y consentez, vous envoyer nos promotions."],
    ["Conservation et sécurité", "Les données sont hébergées de façon sécurisée, avec un accès réservé à l'administration d'Ash Styles."],
    ["Vos droits (Loi 25)", "Vous pouvez demander l'accès, la rectification ou la suppression de vos renseignements en nous contactant. Vous pouvez vous désabonner de l'infolettre à tout moment."],
  ],
  en: [
    ["Information we collect", "We only collect what we need to manage your appointments: name, email, phone, hairstyle preferences, appointment and payment history."],
    ["Payments", "Online payments are processed by a certified provider (Stripe). We never store your card numbers or security codes."],
    ["Use", "Your information is used to confirm and remind you of appointments, issue receipts and, if you agree, send you promotions."],
    ["Storage and security", "Data is hosted securely, with access limited to Ash Styles administration."],
    ["Your rights (Québec Law 25)", "You may request access, correction or deletion of your information by contacting us. You can unsubscribe from the newsletter at any time."],
  ],
};
const TERMS = {
  fr: [
    ["Réservations", "Une réservation est confirmée une fois le dépôt reçu. Les prix affichés peuvent varier selon la longueur et le volume souhaités; toute différence est discutée avant le début du service."],
    ["Dépôts et annulations", "Les dépôts ne sont pas remboursables. Toute annulation ou modification doit être faite au moins 24 heures à l'avance."],
    ["Retards", "Des frais de retard s'appliquent selon nos politiques. Un retard important peut entraîner l'annulation du rendez-vous."],
    ["Mèches", "Sauf indication contraire, les mèches ne sont pas incluses et doivent être apportées par la cliente ou le client."],
    ["Responsabilité", "Informez-nous de toute sensibilité du cuir chevelu ou allergie avant votre rendez-vous."],
  ],
  en: [
    ["Bookings", "A booking is confirmed once the deposit is received. Displayed prices may vary with the desired length and volume; any difference is discussed before the service begins."],
    ["Deposits and cancellations", "Deposits are non-refundable. Any cancellation or change must be made at least 24 hours in advance."],
    ["Lateness", "Late fees apply according to our policies. Significant lateness may result in cancellation."],
    ["Hair", "Unless stated otherwise, braiding hair is not included and must be brought by the client."],
    ["Liability", "Please tell us about any scalp sensitivity or allergy before your appointment."],
  ],
};

export function LegalPage({ kind }: { kind: "privacy" | "terms" }) {
  const { t, lang } = useI18n();
  const { data: s } = useSettings();
  const title = kind === "privacy" ? t("privacy.title") : t("terms.title");
  usePageTitle(title);
  const sections = (kind === "privacy" ? PRIVACY : TERMS)[lang];
  return (
    <div>
      <PageHeader title={title} />
      <div className="container-page max-w-3xl py-16">
        <div className="card space-y-8 p-8 sm:p-12">
          {sections.map(([h, p]) => (
            <section key={h}>
              <h2 className="text-2xl">{h}</h2>
              <p className="mt-2 leading-relaxed text-ink/75">{p}</p>
            </section>
          ))}
          <p className="border-t border-line pt-6 text-sm text-mauve">
            {s?.businessName} · {[s?.address.line, s?.address.city].filter(Boolean).join(", ")} · {s?.phone}
          </p>
        </div>
      </div>
    </div>
  );
}
