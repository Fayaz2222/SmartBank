# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

### Responsive layout smoke test

The customer and officer interfaces share an adaptive navigation header, a
scrollable mobile drawer, and content-width-based grids and transaction cards.
Native dialogs keep the OTP, notifications, assistant and audit controls within
the viewport, including landscape phone layouts.

To verify the layouts without a live bank account, start the Vite development
server on port 5173, then run the optional browser smoke test:

```bash
python -m pip install playwright
python -m playwright install chromium
python tests/responsive_smoke.py
```

This uses synthetic API responses and checks horizontal overflow and header
action collisions at 12 viewport sizes from 320px to 2560px. It does not submit
real transfers or modify any customer records.
