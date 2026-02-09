# React Select widget (with Tailwind CSS)

This folder contains the React + react-select widget and Tailwind CSS. Build output goes to `dist/` and is loaded by the Drupal module.

## Setup and build

```bash
cd web/modules/custom/uos_select_enhanced/js
npm install
npm run build
```

For development with watch:

```bash
npm run dev
```

After building, clear Drupal cache so the updated JS/CSS is loaded:

```bash
drush cr
```

## Tailwind

- **Config:** `tailwind.config.js` (content: `./src/**/*.{js,jsx}`)
- **PostCSS:** `postcss.config.js` (tailwindcss + autoprefixer)
- **Styles:** `src/styles.css` uses `@tailwind` directives and `@apply` for the widget container

You can use Tailwind utility classes in any component under `src/`; they will be included in the built CSS.

## TODO

- [ ] Check frontend output
- [ ] Add settings for sortable
- [ ] Group and hierarchy 
