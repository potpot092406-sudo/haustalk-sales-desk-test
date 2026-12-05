# Always the light look

The desk used to switch to its dark colours automatically when a computer or
phone was set to dark mode. It now always shows the light look, so every
broker and office user sees the same screens:

- `build.py`: the page starts with `<html data-theme="light">` and
  `<meta name="color-scheme" content="light">`.
- `src/10-styles.css.html`: `:root{color-scheme:light}`, so form boxes and
  scroll bars stay light too.

The dark colours are still in the stylesheet, unused, in case they are wanted
later.
