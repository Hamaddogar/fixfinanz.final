"use client";

export default function ImprintPage() {

    return (
        <div className="pt-40 pb-32 px-4 max-w-4xl mx-auto">
            <h1 className="text-4xl font-bold text-gray-900 mb-10 text-center">
                Impressum
            </h1>

            <h2 className="text-2xl font-semibold mt-8 mb-2">Angaben gemäß § 5 TMG</h2>
            <div className="mb-6">
                <p className="leading-relaxed">
                    Digitale - Neukunden<br />
                    Martin Zenner<br />
                    Krönerstraße 44<br />
                    04318 Leipzig
                </p>
            </div>

            <h2 className="text-2xl font-semibold mt-8 mb-2">Vertreten durch</h2>
            <div className="mb-6">
                <p className="leading-relaxed">Martin Zenner</p>
            </div>

            <h2 className="text-2xl font-semibold mt-8 mb-2">Kontakt</h2>
            <div className="mb-6">
                <p className="leading-relaxed">
                    Telefonnummer: <a href="tel:+4915775249037" className="text-blue-700 underline">+49 1577 5249037</a><br />
                    E-Mail: <a href="mailto:kontakt@digitale-neukunden.de" className="text-blue-700 underline">kontakt@digitale-neukunden.de</a>
                </p>
            </div>

            <h2 className="text-2xl font-semibold mt-8 mb-2">Umsatzsteuer-ID</h2>
            <div className="mb-6">
                <p className="leading-relaxed">
                    Umsatzsteuer-Identifikationsnummer gemäß §27 a Umsatzsteuergesetz:<br />
                    <strong>DE329931887</strong>
                </p>
            </div>

            <h2 className="text-2xl font-semibold mt-8 mb-2">EU-Streitschlichtung</h2>
            <div className="mb-6">
                <p className="leading-relaxed">
                    Die Europäische Kommission stellt eine Plattform zur Online-Streitbeilegung (OS) bereit:<br />
                    <a href="https://ec.europa.eu/consumers/odr" target="_blank" rel="noopener noreferrer" className="text-blue-700 underline">https://ec.europa.eu/consumers/odr</a>.<br />
                    Unsere E-Mail-Adresse finden Sie oben im Impressum.
                </p>
            </div>

            <h2 className="text-2xl font-semibold mt-8 mb-2">Verbraucher­streit­beilegung / Universal­schlichtungs­stelle</h2>
            <div className="mb-6">
                <p className="leading-relaxed">
                    Wir sind nicht bereit oder verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.
                </p>
            </div>
        </div>
    );
}
