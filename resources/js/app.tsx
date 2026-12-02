/*
 * Inicialização / aplicação React
 * Carrega os estilos na ordem de precedência e monta a aplicação dentro do elemento criado pelo
 * Blade. StrictMode ajuda a detectar efeitos sem limpeza durante o desenvolvimento.
 */
import React from 'react';
import { createRoot } from 'react-dom/client';
import TeacherApp from '../../components/teacher-app';
import { MotionProvider } from '../../components/motion';
import { HttpErrorPage } from '../../components/http-error-page';
import '../css/sala.css';
import '../css/bloub.css';
import '../css/icon-motion.css';
import '../css/class-appearance.css';
import '../css/workspace-header.css';
import '../css/collections.css';
import '../css/teacher-dashboard.css';
import '../css/studio.css';
import '../css/student-level.css';
import '../css/http-errors.css';
const root = document.getElementById('app')!;
const status = Number(root.dataset.errorStatus);
createRoot(root).render(
  <React.StrictMode>
    <MotionProvider>
      {status === 403 || status === 404 ? <HttpErrorPage status={status} /> : <TeacherApp />}
    </MotionProvider>
  </React.StrictMode>,
);
