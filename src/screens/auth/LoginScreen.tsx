import { authenticate } from "@/modules/session/sessionApi";
import { normalizeApiError } from "@/lib/http/axiosClient";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  Button,
  FormField,
  Input,
  PhoneInput,
  isValidTenDigitPhone,
} from "@/components";
import { useAppDispatch } from "@/app/hooks";
import { signedIn } from "@/modules/session/sessionSlice";

interface LoginValues {
  email: string;
  mobileNumber: string;
  password: string;
}

export default function LoginScreen() {
  const dispatch = useAppDispatch();
  const [mode, setMode] = useState<"email" | "mobile">("email");
  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>();

  const onSubmit = async (values: LoginValues) => {
    try {
      const session = await authenticate(
        mode,
        (mode === "email" ? values.email : values.mobileNumber).trim(),
        values.password,
      );
      dispatch(signedIn(session));
    } catch (error) {
      toast.error(normalizeApiError(error).message);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <h1 className="typo-h2">Sign in</h1>
        <p className="typo-body mt-0.5">Access your parlor dashboard.</p>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-muted)] p-1">
        <button
          type="button"
          onClick={() => setMode("email")}
          className={`cursor-pointer rounded-[var(--radius-sm)] py-1.5 text-xs font-medium transition-colors ${
            mode === "email"
              ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]"
              : "text-[var(--text-secondary)]"
          }`}
        >
          Email
        </button>
        <button
          type="button"
          onClick={() => setMode("mobile")}
          className={`cursor-pointer rounded-[var(--radius-sm)] py-1.5 text-xs font-medium transition-colors ${
            mode === "mobile"
              ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]"
              : "text-[var(--text-secondary)]"
          }`}
        >
          Mobile (E.164)
        </button>
      </div>

      {mode === "email" ? (
        <FormField label="Email" required error={errors.email?.message}>
          <Input
            type="email"
            placeholder="user@example.com"
            maxLength={254}
            error={Boolean(errors.email)}
            {...register("email", {
              required: mode === "email" ? "Email is required" : false,
            })}
          />
        </FormField>
      ) : (
        <FormField
          label="Mobile Number"
          required
          error={errors.mobileNumber?.message}
        >
          <Controller
            name="mobileNumber"
            control={control}
            rules={{
              required: mode === "mobile" ? "Mobile number is required" : false,
              validate: (v) =>
                mode !== "mobile" ||
                isValidTenDigitPhone(v ?? "") ||
                "Enter country code and 10-digit mobile number",
            }}
            render={({ field }) => (
              <PhoneInput
                value={field.value ?? ""}
                onChange={field.onChange}
                error={Boolean(errors.mobileNumber)}
              />
            )}
          />
        </FormField>
      )}

      <FormField label="Password" required error={errors.password?.message}>
        <Input
          type="password"
          placeholder="••••••••"
          error={Boolean(errors.password)}
          {...register("password", {
            required: "Password is required",
            maxLength: { value: 72, message: "Max 72 characters" },
          })}
        />
      </FormField>

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        Sign in
      </Button>

      <Link to="/forgot-password" className="typo-label">
        Forgot password?
      </Link>

      <div className="flex items-center justify-center text-xs text-[var(--text-secondary)]">
        <Link to="/register" className="hover:text-[var(--color-primary)]">
          Create an account
        </Link>
      </div>
    </form>
  );
}
