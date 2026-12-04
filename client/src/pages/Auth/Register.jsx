// client/src/pages/Auth/Register.jsx
// Employee self-registration. POST /registrations (multipart): details, password, his skills,
// NIC front/back and profile photo. Skills = work groups from GET /skills (the admin's categories);
// he ticks every group he works in, and gets the services inside those groups. The account stays inactive until an
// admin activates it. Same validation rules as the backend registrationController.
// EMAIL: a mistyped domain (gamail.com) shows "Did you mean ...?" with a one-tap fix; the server also checks the domain.

import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  LuBriefcase,
  LuBug,
  LuCar,
  LuCheck,
  LuDroplets,
  LuPlug,
  LuSnowflake,
  LuSparkles,
  LuWrench,
  LuZap,
} from "react-icons/lu";
import api from "../../services/api";
import { isValidEmail } from "../../utils/validators";
import { suggestEmail } from "../../utils/emailTypos";
import AuthShell from "../../components/auth/AuthShell";
import {
  TextField,
  PasswordField,
  FileField,
} from "../../components/auth/AuthFields";

const phoneRegex = /^\+?\d{9,15}$/;
const nicRegex = /^(\d{9}[VvXx]|\d{12})$/;

const MAX_FILE_SIZE = 3 * 1024 * 1024;

const emptyForm = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  address: "",
  nicNumber: "",
  password: "",
  confirmPassword: "",
};

const emptyImages = { nicFrontImage: null, nicBackImage: null, profilePhoto: null };

function SectionTitle({ children }) {
  return (
    <div className="border-t border-line pt-6">
      <h2 className="font-heading text-sm font-bold text-ink">{children}</h2>
    </div>
  );
}

// Small icon per work group (matched by words in the category name; falls back to a briefcase).
function groupIcon(name) {
  const n = name.toLowerCase();
  if (n.includes("air") || n.includes("cool")) return LuSnowflake;
  if (n.includes("clean")) return LuSparkles;
  if (n.includes("plumb")) return LuDroplets;
  if (n.includes("electr") || n.includes("secur")) return LuZap;
  if (n.includes("pest") || n.includes("garden")) return LuBug;
  if (n.includes("appliance")) return LuPlug;
  if (n.includes("auto") || n.includes("car")) return LuCar;
  if (n.includes("handy") || n.includes("carpent") || n.includes("paint")) return LuWrench;
  return LuBriefcase;
}

// One card per work group. The WHOLE card is the checkbox; he ticks every group he works in.
function SkillPicker({ skills, selectedIds, onToggle, loading, failed, onRetry }) {
  if (loading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2" role="status" aria-label="Loading skills">
        <div className="h-36 animate-pulse rounded-2xl bg-elevated/60" />
        <div className="h-36 animate-pulse rounded-2xl bg-elevated/60" />
      </div>
    );
  }

  if (failed) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
        <span>Could not load the skill list.</span>
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-elevated"
        >
          Try again
        </button>
      </div>
    );
  }

  if (skills.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">
        No skills are available yet. Please contact the administrator.
      </p>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {skills.map((group) => {
        const checked = selectedIds.includes(group.id);
        const Icon = groupIcon(group.name);
        const count = group.services.length;

        return (
          <label
            key={group.id}
            className={`flex h-full cursor-pointer flex-col gap-4 rounded-2xl border p-4 transition focus-within:ring-2 focus-within:ring-primary/60 ${
              checked
                ? "border-primary bg-primary/10"
                : "border-line bg-surface hover:bg-elevated/60"
            }`}
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={() => onToggle(group.id)}
              className="sr-only"
            />

            <div className="flex items-start justify-between">
              <span
                className={`flex h-11 w-11 items-center justify-center rounded-xl transition ${
                  checked ? "bg-primary text-white" : "bg-elevated text-primary"
                }`}
              >
                <Icon size={20} />
              </span>

              <span
                className={`flex h-6 w-6 items-center justify-center rounded-md border transition ${
                  checked
                    ? "border-primary bg-primary text-white"
                    : "border-line text-transparent"
                }`}
              >
                <LuCheck size={14} strokeWidth={3} />
              </span>
            </div>

            <div>
              <p className="text-sm font-semibold text-ink">{group.name}</p>
              <p className="mt-0.5 text-xs text-muted">
                {count} {count === 1 ? "service" : "services"}
              </p>
            </div>

            <div className="mt-auto flex flex-wrap gap-1.5">
              {group.services.map((service) => (
                <span
                  key={service.id}
                  className="rounded-md bg-elevated/70 px-2 py-0.5 text-[11px] text-muted"
                >
                  {service.name}
                </span>
              ))}
            </div>
          </label>
        );
      })}
    </div>
  );
}

function Register() {
  const [form, setForm] = useState(emptyForm);
  const [images, setImages] = useState(emptyImages);

  const [selectedGroups, setSelectedGroups] = useState([]); // ticked work-group (category) ids
  const [skills, setSkills] = useState([]);
  const [loadingSkills, setLoadingSkills] = useState(true);
  const [skillsFailed, setSkillsFailed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState("");

  // "anas@gamail.com" -> "anas@gmail.com" (empty when the address looks fine)
  const emailSuggestion = suggestEmail(form.email);

  // Skill groups + their services (GET /api/skills).
  const loadSkills = useCallback(async () => {
    setLoadingSkills(true);
    setSkillsFailed(false);

    try {
      const res = await api.get("/skills");
      setSkills(res.data.skills || []);
    } catch (err) {
      console.error("Skills load error:", err);
      setSkillsFailed(true);
    } finally {
      setLoadingSkills(false);
    }
  }, []);

  useEffect(() => {
    loadSkills();
  }, [loadSkills]);

  const setField = (name) => (value) => setForm((prev) => ({ ...prev, [name]: value }));
  const setImage = (name) => (file) => {
    setError("");
    setImages((prev) => ({ ...prev, [name]: file }));
  };

  const toggleGroup = (id) =>
    setSelectedGroups((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  // Ticked groups -> every service inside them (this list is what the server receives)
  const chosenGroups = skills.filter((group) => selectedGroups.includes(group.id));
  const serviceIds = chosenGroups.flatMap((group) => group.services.map((service) => service.id));

  const fail = (message) => {
    setError(message);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const firstName = form.firstName.trim();
    const lastName = form.lastName.trim();
    const email = form.email.trim().toLowerCase();
    const phone = form.phone.replace(/\s/g, "");
    const address = form.address.trim();
    const nicNumber = form.nicNumber.trim().toUpperCase();

    if (!firstName || !lastName || !address) {
      return fail("First name, last name and address are required.");
    }
    if (!isValidEmail(email)) {
      return fail("Please enter a valid email address, e.g. name@example.com");
    }
    if (suggestEmail(email)) {
      return fail(`Did you mean ${suggestEmail(email)}? Please check your email address.`);
    }
    if (!phoneRegex.test(phone)) return fail("Please enter a valid phone number (9-15 digits).");
    if (!nicRegex.test(nicNumber)) return fail("Please enter a valid NIC number.");
    if (serviceIds.length === 0) return fail("Select at least one skill.");
    if (form.password.length < 8) return fail("Password must be at least 8 characters.");
    if (form.password !== form.confirmPassword) return fail("Passwords do not match.");
    if (!images.nicFrontImage || !images.nicBackImage || !images.profilePhoto) {
      return fail("NIC front, NIC back and profile photo are required.");
    }

    const formData = new FormData();
    formData.append("firstName", firstName);
    formData.append("lastName", lastName);
    formData.append("email", email);
    formData.append("phone", phone);
    formData.append("address", address);
    formData.append("nicNumber", nicNumber);
    formData.append("services", JSON.stringify(serviceIds));
    formData.append("password", form.password);
    formData.append("nicFrontImage", images.nicFrontImage);
    formData.append("nicBackImage", images.nicBackImage);
    formData.append("profilePhoto", images.profilePhoto);

    try {
      setSubmitting(true);
      const res = await api.post("/registrations", formData);

      setSubmitted(
        res.data.message ||
          "Registration submitted. You will be able to sign in after admin approval."
      );
      setForm(emptyForm);
      setSelectedGroups([]);
      setImages(emptyImages);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      fail(err.response?.data?.message || "Registration failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  // Success screen
  if (submitted) {
    return (
      <AuthShell title="Registration submitted">
        <div className="rounded-2xl border border-line bg-surface p-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-teal/10 text-teal">
            <LuCheck size={28} />
          </div>
          <p className="mt-4 text-sm leading-6 text-ink">{submitted}</p>
          <p className="mt-2 text-sm leading-6 text-muted">
            An administrator will review your details and activate your account.
          </p>
          <Link
            to="/login"
            className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-primary py-3 text-sm font-semibold text-white transition hover:bg-primary/90"
          >
            Back to sign in
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      wide
      title="Register as Employee"
      subtitle="Fill in your details. An admin reviews every request before the account is activated."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {error && (
          <p
            role="alert"
            className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-3 text-sm text-red-300"
          >
            {error}
          </p>
        )}

        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            label="First name"
            value={form.firstName}
            onChange={setField("firstName")}
            autoComplete="given-name"
          />
          <TextField
            label="Last name"
            value={form.lastName}
            onChange={setField("lastName")}
            autoComplete="family-name"
          />
          <TextField
            label="Email address"
            type="email"
            value={form.email}
            onChange={setField("email")}
            autoComplete="email"
          />
          <TextField
            label="Phone number"
            type="tel"
            inputMode="tel"
            value={form.phone}
            onChange={setField("phone")}
            autoComplete="tel"
            placeholder="0771234567"
          />
        </div>

        {emailSuggestion && (
          <p className="-mt-2 text-sm text-amber-300" role="status">
            Did you mean{" "}
            <button
              type="button"
              onClick={() => setField("email")(emailSuggestion)}
              className="font-semibold underline underline-offset-2 hover:text-amber-200"
            >
              {emailSuggestion}
            </button>
            ?
          </p>
        )}

        <TextField
          label="Residential address"
          value={form.address}
          onChange={setField("address")}
          autoComplete="street-address"
        />

        <SectionTitle>Identity</SectionTitle>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            label="NIC number"
            value={form.nicNumber}
            onChange={setField("nicNumber")}
            placeholder="123456789V or 12 digits"
          />
        </div>

        <SectionTitle>Your skills</SectionTitle>
        <p className="-mt-3 text-sm leading-6 text-muted">
          Select every kind of work you do. You will receive jobs for the selected skills only.
        </p>
        <SkillPicker
          skills={skills}
          selectedIds={selectedGroups}
          onToggle={toggleGroup}
          loading={loadingSkills}
          failed={skillsFailed}
          onRetry={loadSkills}
        />
        {chosenGroups.length > 0 && (
          <p className="-mt-3 text-xs text-muted">
            {chosenGroups.length} {chosenGroups.length === 1 ? "skill" : "skills"} selected
            {" · "}
            {serviceIds.length} {serviceIds.length === 1 ? "service" : "services"}
          </p>
        )}

        <SectionTitle>Account password</SectionTitle>
        <div className="grid gap-5 sm:grid-cols-2">
          <PasswordField
            label="Password"
            value={form.password}
            onChange={setField("password")}
            autoComplete="new-password"
            hint="At least 8 characters."
          />
          <PasswordField
            label="Confirm password"
            value={form.confirmPassword}
            onChange={setField("confirmPassword")}
            autoComplete="new-password"
          />
        </div>

        <SectionTitle>Documents</SectionTitle>
        <div className="grid gap-5 sm:grid-cols-2">
          <FileField
            label="NIC front"
            hint="JPG or PNG, up to 3MB"
            accept="image/jpeg,image/png"
            maxSize={MAX_FILE_SIZE}
            file={images.nicFrontImage}
            onChange={setImage("nicFrontImage")}
            onError={fail}
          />
          <FileField
            label="NIC back"
            hint="JPG or PNG, up to 3MB"
            accept="image/jpeg,image/png"
            maxSize={MAX_FILE_SIZE}
            file={images.nicBackImage}
            onChange={setImage("nicBackImage")}
            onError={fail}
          />
          <div className="sm:col-span-2">
            <FileField
              label="Profile photo"
              hint="A clear photo of your face, JPG or PNG, up to 3MB"
              accept="image/jpeg,image/png"
              maxSize={MAX_FILE_SIZE}
              file={images.profilePhoto}
              onChange={setImage("profilePhoto")}
              onError={fail}
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting || loadingSkills || skillsFailed}
          className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-white transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Submitting..." : "Submit registration"}
        </button>

        <p className="text-center text-sm text-muted">
          Already registered?{" "}
          <Link to="/login" className="font-semibold text-primary hover:text-primary/80">
            Sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export default Register;