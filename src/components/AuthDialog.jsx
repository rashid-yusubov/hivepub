import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useApp } from "../context/AppContext";
import { getReadableError } from "../lib/utils";
import { ModalDialog, ModalHeader } from "./ModalDialog";

export function AuthDialog() {
  const { authOpen, setAuthOpen, signIn, showToast } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleClose = () => {
    setPassword("");
    setShowPassword(false);
    setAuthOpen(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      showToast("Введите логин и пароль.", "error", "auth");
      return;
    }

    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
      setEmail("");
      setPassword("");
      setShowPassword(false);
    } catch (error) {
      showToast(getReadableError(error), "error", "auth");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog open={authOpen} onClose={handleClose} className="auth-dialog">
      <form className="dialog-card modal-shell auth-card" onSubmit={handleSubmit}>
        <ModalHeader
          title="Вход в аккаунт"
          subtitle="Войдите, чтобы добавлять фильмы и ставить оценки"
          onClose={handleClose}
        />
        <div className="modal-body modal-stack">
          <label>
            <span>Логин</span>
            <input
              type="email"
              autoComplete="username"
              placeholder="Введите логин"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            <span>Пароль</span>
            <div className="password-field">
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Введите пароль"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                className="password-toggle"
                type="button"
                aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>
          <div className="dialog-actions">
            <button className="button button-primary" type="submit" disabled={submitting}>
              {submitting ? "Входим..." : "Войти"}
            </button>
          </div>
        </div>
      </form>
    </ModalDialog>
  );
}
