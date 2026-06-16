import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';
import { ModelBOM } from './Frontend/src/features/machines/ModelBOM.tsx';

try {
  // We can't easily SSR it here without vite/babel setup, so we'll just check for syntax errors via node.
} catch (e) {
  console.error(e);
}
