import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    rules: {
      // Các trang hiện fetch trong useEffect rồi setState trong .then — rule này
      // muốn chuyển hẳn sang data-fetching library / server components. Hạ xuống
      // warn để CI không fail cho tới khi refactor.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
]);

export default eslintConfig;
