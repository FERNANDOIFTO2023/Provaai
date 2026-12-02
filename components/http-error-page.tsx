import { useEffect, useRef } from 'react';

type HttpErrorStatus = 403 | 404;

function ErrorArtwork({ status }: { status: HttpErrorStatus }) {
  const forbidden = status === 403;
  return <div className="http-error-art" aria-hidden="true">
    <span className="http-error-number">{status}</span>
    <div className="http-error-character">
      <span className="http-error-body" />
      <svg className="http-error-face" viewBox="-125 -125 250 250" focusable="false">
        <g className="http-error-gaze" fill="#0d1823">
          <g className="http-error-eyes">
            {forbidden ? <>
              <rect x="-45" y="-10" width="33" height="14" rx="7" transform="rotate(28 -28 -3)" />
              <rect x="12" y="-10" width="33" height="14" rx="7" transform="rotate(-28 28 -3)" />
            </> : <>
              <rect x="-31" y="-13" width="15" height="31" rx="7.5" />
              <rect x="16" y="-18" width="14" height="27" rx="7" />
            </>}
          </g>
        </g>
      </svg>
    </div>
    <div className="http-error-object">
      {forbidden ? <svg viewBox="0 0 150 190" focusable="false">
        <g stroke="currentColor" strokeWidth="5" strokeLinejoin="round" fill="white">
          <path d="M32 79V54a43 43 0 0 1 86 0v25h-14V54a29 29 0 0 0-58 0v25Z" />
          <rect x="15" y="78" width="120" height="101" rx="21" />
        </g>
        <path d="M62 117a14 14 0 1 1 23 11l5 27H60l5-27a14 14 0 0 1-3-11Z" fill="currentColor" />
      </svg> : <svg viewBox="0 0 150 190" focusable="false">
        <g stroke="currentColor" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" fill="white">
          <path d="M20 8h80l35 35v127a10 10 0 0 1-10 10H20a10 10 0 0 1-10-10V18A10 10 0 0 1 20 8Z" />
          <path d="M100 8v35h35" fill="#eee8ff" />
          <path d="M34 58h66M34 76h78" />
        </g>
        <text x="74" y="151" textAnchor="middle" fill="currentColor" fontSize="66" fontFamily="Trebuchet MS, sans-serif" fontWeight="700">?</text>
      </svg>}
    </div>
    {!forbidden && <span className="http-error-question">?</span>}
  </div>;
}

export function HttpErrorPage({ status }: { status: HttpErrorStatus }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const forbidden = status === 403;
  const title = forbidden ? 'Esse acesso está restrito.' : 'Ops, essa página não está aqui.';
  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${status} · ${forbidden ? 'Acesso restrito' : 'Página não encontrada'} | Provaai`;
    // Diálogos nativos ficam na camada superior e não devem encobrir o aviso.
    document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(dialog => dialog.close());
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    return () => { document.title = previousTitle; };
  }, [status, forbidden]);
  return <main className="http-error-page" data-status={status} aria-labelledby="http-error-heading">
    <div className="http-error-content">
      <p className="http-error-label">{status} · {forbidden ? 'Acesso restrito' : 'Página não encontrada'}</p>
      <ErrorArtwork status={status} />
      <h1 id="http-error-heading" ref={heading} tabIndex={-1}>{title}</h1>
      <p className="http-error-description">{forbidden
        ? 'Este endereço está protegido e não pode ser acessado.'
        : 'O endereço pode ter mudado ou a página não está mais disponível.'}</p>
      <a className="http-error-home" href="/">Voltar ao início</a>
    </div>
  </main>;
}

