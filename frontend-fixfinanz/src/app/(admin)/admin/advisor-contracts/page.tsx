"use client";

const ContractOverviewPage = () => {
  return (
    <div className="p-6">
      <h2 className="text-2xl text-primary font-semibold">
        Vertragsübersicht
      </h2>
      <br />
      <div className="overflow-x-auto bg-white shadow-lg rounded-lg">
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[900px] border border-gray-300">
            <thead className="bg-gray-100">
              <tr className="text-left">
                {[
                  "Vertragsnummer",
                  "Benutzername",
                  "Gesellschaft",
                  "Betrag",
                  "Zahlung",
                  "Vertragsdauer",
                ].map((header) => (
                  <th
                    key={header}
                    className="px-4 py-2 font-semibold border-b border-gray-300"
                  >
                    {header}
                  </th>
                ))}

                <th className="px-4 py-2 font-semibold border-b border-gray-300">
                  Kategorie
                </th>

                {[
                  "Vertragsbeginn",
                  "Vertragsende",
                ].map((header) => (
                  <th
                    key={header}
                    className="px-4 py-2 font-semibold border-b border-gray-300"
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td
                  colSpan={9}
                  className="px-4 py-3 text-center bg-[#DC3545] text-white font-semibold"
                >
                  Kein Vertrag vorhanden
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ContractOverviewPage;
