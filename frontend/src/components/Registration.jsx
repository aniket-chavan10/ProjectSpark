import React, { useState } from "react";
import { Link } from "react-router-dom";
import { LuCircleCheck } from "react-icons/lu";
import villageApi from "../api/villageApi";
import AuthLayout from "./layout/AuthLayout";
import { Alert, Button } from "./ui/kit";
import { field, label } from "./ui/classes";

const EMPTY = { village_name: "", team_name: "", admin_name: "", email_address: "", phone_number: "" };

const FIELDS = [
  { name: "village_name", label: "Village", type: "text", placeholder: "Enter village name", auto: "organization" },
  { name: "team_name", label: "Team name", type: "text", placeholder: "Enter team name" },
  { name: "admin_name", label: "Admin name", type: "text", placeholder: "Enter full name", auto: "name" },
  { name: "email_address", label: "Email", type: "email", placeholder: "Enter email address", auto: "email" },
  { name: "phone_number", label: "Phone number", type: "tel", placeholder: "Enter phone number", auto: "tel" },
];

// A village asks to join the association. The association approves it and the team gets its login.
const Registration = () => {
  const [formData, setFormData] = useState(EMPTY);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      await villageApi.registerVillage(formData);
      setSuccess(true);
      setFormData(EMPTY);
    } catch (err) {
      console.error("Error registering village:", err);
      setError("Unable to submit request. Please check your details.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Register your team"
      subtitle="Submit your details for association approval."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/sign-in" className="font-semibold text-[#0b1f3a] hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      {success ? (
        <div className="rounded-2xl border border-green-200 bg-green-50 p-6 text-center">
          <LuCircleCheck className="mx-auto h-10 w-10 text-green-600" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-bold text-slate-950">Request submitted</h2>
          <p className="mt-1 text-sm text-slate-600">Your registration is pending approval.</p>
          <Button variant="secondary" className="mt-5" onClick={() => setSuccess(false)}>
            Register another team
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {error && <Alert tone="error">{error}</Alert>}
          {FIELDS.map((f) => (
            <div key={f.name}>
              <label htmlFor={`reg-${f.name}`} className={label}>
                {f.label}
              </label>
              <input id={`reg-${f.name}`} name={f.name} type={f.type} autoComplete={f.auto} value={formData[f.name]} onChange={handleChange} className={`${field} !h-11 !text-base sm:!text-sm`} placeholder={f.placeholder} required />
            </div>
          ))}
          <Button type="submit" size="lg" busy={isSubmitting} className="!mt-4 w-full !rounded-lg !bg-none !bg-[#0b1f3a] !text-white !shadow-none hover:!bg-[#071529] focus-visible:!ring-[#0b1f3a]">
            Submit request
          </Button>
        </form>
      )}
    </AuthLayout>
  );
};

export default Registration;
