import CompanyProfileEditor from "@/components/CompanyProfileEditor";
import BusinessDetailsSection from "@/components/BusinessDetailsSection";
export default function Check() {
  return (
    <div className="mx-auto max-w-3xl p-6">
      <BusinessDetailsSection details={{ summary: "Flooring contractor specialising in vinyl, carpet, wooden and epoxy flooring.", established: 2020, employees: "Up to 10 people", turnover: "₹1.5 to 5 crore", gstin: "33**********1ZK", udyam: "UDYAM-TN-**-*****29", payment_modes: ["UPI", "Net banking", "Cheque / Demand draft", "Cash"], property_types: ["Commercial", "Industrial"] }} />
      <div className="mt-8"><CompanyProfileEditor endpoint="/api/zz-fake" /></div>
    </div>
  );
}
