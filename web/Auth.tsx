import { useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, RadioTower } from "lucide-react";
import { api, useAction, type User } from "./api";
import { ErrorMessage, Submit } from "./common";

export function Brand() {
  return (
    <span className="brand">
      <img src="/icon.svg" width="42" height="42" alt="" />
      AapdaSetu
    </span>
  );
}

// Decorative contours are deliberately abstract and contain no operational information.
function Terrain() {
  return (
    <svg
      viewBox="0 0 700 850"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className="terrain"
    >
      <defs>
        <pattern id="grid" width="78" height="78" patternUnits="userSpaceOnUse">
          <path
            d="M0 7V0H7M78 71V78H71"
            fill="none"
            stroke="#d6fff6"
            opacity=".42"
          />
        </pattern>
      </defs>
      <rect width="700" height="850" fill="url(#grid)" />
      <g fill="none" stroke="#71c5b4" strokeWidth="1.2">
        {Array.from({ length: 26 }, (_, n) => (
          <path
            key={n}
            opacity={n % 5 === 0 ? 0.52 : 0.25}
            transform={"translate(" + 18 * n + " " + 10 * n + ")"}
            d="M240 -330 C400 -270 153 -183 245 -74 S452 -36 370 126 S137 192 192 337 S323 454 184 554 S-53 553 -92 703 S-148 831 -210 994"
          />
        ))}
        {Array.from({ length: 14 }, (_, n) => (
          <path
            key={n}
            opacity=".27"
            transform={"translate(" + 10 * n + " " + 13 * n + ")"}
            d="M16 -65 Q-15 140 -92 204 T-94 465 T-241 558"
          />
        ))}
      </g>
      <path fill="#0a373a" opacity=".55" d="M0 250H700V627H0Z" />
      <g fill="none" stroke="#e0fff8" strokeWidth="2">
        <path
          strokeDasharray="6 9"
          d="M-20 271L144 183L341 219L510 113L652 143L760 40"
        />
        <path
          strokeDasharray="6 9"
          d="M83 910L158 770L331 700L479 747L588 661L747 596"
        />
        {[
          [144, 183],
          [341, 219],
          [652, 143],
          [158, 770],
          [331, 700],
          [479, 747],
        ].map(([cx, cy]) => (
          <circle key={cx} cx={cx} cy={cy} r="6" fill="#093f43" />
        ))}
      </g>
      {[
        [510, 113],
        [588, 661],
      ].map(([x, y], i) => (
        <g
          key={x}
          transform={"translate(" + x + " " + y + ")"}
          fill={i ? "#71e7c7" : "#ff8379"}
        >
          <circle r="43" opacity=".1" />
          <circle r="27" opacity=".23" />
          <circle r="10" stroke="white" strokeWidth="3" />
        </g>
      ))}
    </svg>
  );
}

export default function Auth({
  enter,
  message,
}: {
  enter: (user: User) => void;
  message: string;
}) {
  const [register, setRegister] = useState(false);
  const [visible, setVisible] = useState(false);
  const task = useAction();
  return (
    <main className="auth">
      <div className="intro">
        <Terrain />
        <Brand />
        <div className="pitch">
          <RadioTower size={34} />
          <h2>
            Local response,
            <br />
            in one place.
          </h2>
          <p>
            Report an incident, find nearby hospitals and follow the response on
            a shared map.
          </p>
        </div>
      </div>
      <div className="gate">
        <section>
          <Brand />
          <h1>{register ? "Create an account" : "Sign in"}</h1>
          <p>
            {register
              ? "Start as a citizen. An administrator can grant operator access."
              : "Enter your AapdaSetu account details."}
          </p>
          {!register && message && (
            <p role="status" className="notice">
              {message}
            </p>
          )}
          <form
            className="stack"
            key={String(register)}
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              task.run(async () => {
                enter(
                  await api<User>(
                    register ? "/register" : "/login",
                    "POST",
                    Object.fromEntries(data),
                  ),
                );
              });
            }}
          >
            <label>
              Email
              <input
                type="email"
                name="email"
                autoComplete="email"
                maxLength={254}
                required
              />
            </label>
            <label>
              Password
              <span className="password">
                <input
                  name="password"
                  type={visible ? "text" : "password"}
                  required
                  minLength={register ? 12 : undefined}
                  maxLength={128}
                  autoComplete={register ? "new-password" : "current-password"}
                />
                <button
                  type="button"
                  className="icon plain"
                  aria-label={visible ? "Hide password" : "Show password"}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff /> : <Eye />}
                </button>
              </span>
            </label>
            {register && <small>Use at least 12 characters.</small>}
            <ErrorMessage message={task.error} />
            <Submit busy={task.busy}>
              {register ? "Create account" : "Sign in"}
              <ArrowRight />
            </Submit>
          </form>
          <div className="switch">
            {register ? "Already registered?" : "New to AapdaSetu?"}{" "}
            <button
              type="button"
              className="text"
              disabled={task.busy}
              onClick={() => {
                setRegister(!register);
                setVisible(false);
                task.setError("");
              }}
            >
              {register ? "Sign in" : "Create account"}
            </button>
          </div>
          <p className="legal">
            <LockKeyhole />
            For urgent help, contact emergency services directly. Reports here
            go to platform operators.
          </p>
        </section>
      </div>
    </main>
  );
}
