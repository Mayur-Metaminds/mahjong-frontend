import { authenticate } from "@/modules/session/sessionApi";
import { normalizeApiError } from "@/lib/http/axiosClient";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Button, FormField, Input } from "@/components";
import { useAppDispatch } from "@/app/hooks";
import { signedIn } from "@/modules/session/sessionSlice";

interface LoginValues {
  email: string;
  password: string;
}

export default function LoginScreen() {
  const dispatch = useAppDispatch();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>();

  const onSubmit = async (values: LoginValues) => {
    try {
      const session = await authenticate(
        "email",
        values.email.trim(),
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

      <FormField label="Email" required error={errors.email?.message}>
        <Input
          type="email"
          placeholder="user@example.com"
          maxLength={254}
          error={Boolean(errors.email)}
          {...register("email", {
            required: "Email is required",
          })}
        />
      </FormField>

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
