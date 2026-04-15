import React from "react";

const TableHeader: React.FC = () => {
  const headers = [
    { label: "Nutzer", width: "w-64" }, // Name + Profile Image combined
    { label: "Kontakt", width: "w-48" }, // Email + Phone combined
    { label: "Rolle", width: "w-32" }, // Role only
    { label: "Status", width: "w-40" }, // Active + Approval + Email Verification combined
    { label: "Aktivität", width: "w-36" }, // Last Login + Register Date combined
    { label: "Vertrag", width: "w-24" }, // Contract status only
    { label: "Aktionen", width: "w-32" }, // Actions
  ];

  return (
    <thead className="bg-gray-50">
      <tr>
        {headers.map((header, index) => (
          <th
            key={index}
            scope="col"
            className={`${header.width} px-4 py-3 text-left text-sm font-bold text-primary whitespace-nowrap tracking-wider`}
          >
            {header.label}
          </th>
        ))}
      </tr>
    </thead>
  );
};

export default TableHeader;